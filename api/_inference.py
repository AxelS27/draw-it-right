"""ONNX batch inference for the stem-adapted 1-channel YOLOv8n-cls (K+1 reject) model."""
import base64
import io
import json
import os
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image

ROOT = Path(__file__).resolve().parent
CLASSES: list[str] = json.loads((ROOT / "classes.json").read_text(encoding="utf-8"))
GAME_CLASS_COUNT = 100
GAME_CLASS_INDEX: dict[str, int] = {name: i for i, name in enumerate(CLASSES[:GAME_CLASS_COUNT])}
TEMPERATURE = 1.121  # Calibrated on val_calib for yolov8n_cls_reject_seed42

_SESS_OPTS = ort.SessionOptions()
_SESS_OPTS.intra_op_num_threads = max(1, int(os.environ.get("ORT_INTRA_THREADS", "1")))
_SESS_OPTS.inter_op_num_threads = 1
_SESS_OPTS.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
_SESS_OPTS.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL

SESSION = ort.InferenceSession(
    str(ROOT / "model.onnx"),
    sess_options=_SESS_OPTS,
    providers=["CPUExecutionProvider"],
)
INPUT_NAME = SESSION.get_inputs()[0].name


def preprocess(image: str) -> np.ndarray | None:
    """Black ink on white WebP/JPEG -> white stroke on black, 64x64 1-channel float32 [0, 1]."""
    if not isinstance(image, str) or len(image) > 180000:
        raise ValueError("Expected a WebP or JPEG canvas")
    is_webp = image.startswith("data:image/webp;base64,")
    is_jpeg = image.startswith("data:image/jpeg;base64,")
    if not is_webp and not is_jpeg:
        raise ValueError("Expected a WebP or JPEG canvas")
    try:
        data = base64.b64decode(image.partition(",")[2], validate=True)
    except (ValueError, base64.binascii.Error) as exc:
        raise ValueError("Invalid image encoding") from exc
    if len(data) > 135000:
        raise ValueError("Invalid canvas size")
    if is_jpeg and (not data.startswith(b"\xff\xd8\xff") or not data.endswith(b"\xff\xd9")):
        raise ValueError("Invalid JPEG canvas")
    if is_webp and (len(data) < 12 or data[:4] != b"RIFF" or data[8:12] != b"WEBP"):
        raise ValueError("Invalid WebP canvas")

    with Image.open(io.BytesIO(data)) as img:
        gray = img.convert("L")
        if gray.size != (800, 500):
            raise ValueError("Expected an 800x500 canvas")
        pixels = np.asarray(gray, dtype=np.uint8)

    strokes = 255 - pixels
    strokes[strokes < 32] = 0
    ys, xs = np.nonzero(strokes)
    if ys.size == 0:
        return None

    x0 = max(0, int(xs.min()) - 10)
    y0 = max(0, int(ys.min()) - 10)
    x1 = min(800, int(xs.max()) + 1 + 10)
    y1 = min(500, int(ys.max()) + 1 + 10)
    cropped = Image.fromarray(strokes[y0:y1, x0:x1], mode="L")
    resized = np.asarray(cropped.resize((64, 64), Image.Resampling.BOX), dtype=np.float32) / 255.0
    # Single-channel CHW tensor (1, 64, 64) matching the stem-adapted model.
    return resized[np.newaxis, :, :]


def predict(images: list[str], prompt: str) -> list[dict | None]:
    if not isinstance(images, list) or len(images) > 40:
        raise ValueError("Expected at most 40 images")
    target = GAME_CLASS_INDEX.get(prompt)
    if target is None:
        raise ValueError("Unsupported prompt")

    processed: list[np.ndarray | None] = []
    for image in images:
        try:
            processed.append(preprocess(image))
        except ValueError:
            processed.append(None)

    valid = [tensor for tensor in processed if tensor is not None]
    if not valid:
        return [None for _ in images]

    batch = np.stack(valid, axis=0).astype(np.float32)
    logits_batch = SESSION.run(None, {INPUT_NAME: batch})[0]

    # Temperature-scaled softmax over all 251 classes (100 game + 150 distractors + 1 reject).
    scaled = logits_batch / TEMPERATURE
    shifted = scaled - np.max(scaled, axis=1, keepdims=True)
    exp_rows = np.exp(shifted)
    probs_batch = exp_rows / np.sum(exp_rows, axis=1, keepdims=True)

    results: list[dict | None] = []
    index = 0
    num_named_classes = len(CLASSES)
    for tensor in processed:
        if tensor is None:
            results.append(None)
        else:
            row = probs_batch[index]
            top = int(np.argmax(row))
            if top >= num_named_classes:
                # Predicted as the K+1 reject (scribble/OOD) class.
                results.append(None)
            else:
                results.append({
                    "class": CLASSES[top],
                    "confidence": float(row[top]),
                    "targetConfidence": float(row[target]),
                })
            index += 1
    return results
