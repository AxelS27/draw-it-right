import hmac
import json
import os
from http.server import BaseHTTPRequestHandler

from ._inference import predict

# Stay safely under Vercel's 4.5 MB Function request body limit.
MAX_BODY_BYTES = 4_200_000


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        """Authenticated warmup endpoint that ensures model.onnx is loaded in memory."""
        secret = os.environ.get("INFERENCE_SECRET", "")
        authorized = bool(secret) and hmac.compare_digest(
            self.headers.get("X-Inference-Secret", ""), secret
        )
        if not authorized:
            self.respond(403, {"error": "Forbidden"})
            return
        self.respond(200, {"ok": True, "ready": True})

    def do_POST(self):
        secret = os.environ.get("INFERENCE_SECRET", "")
        if not secret or not hmac.compare_digest(
            self.headers.get("X-Inference-Secret", ""), secret
        ):
            self.respond(403, {"error": "Forbidden"})
            return

        length = int(self.headers.get("Content-Length", "0"))
        if not 0 < length <= MAX_BODY_BYTES:
            self.respond(413, {"error": "Request too large"})
            return

        try:
            body = json.loads(self.rfile.read(length))
            predictions = predict(body["images"], body["prompt"])
            self.respond(200, {"predictions": predictions})
        except (KeyError, TypeError, ValueError) as exc:
            self.respond(400, {"error": str(exc)})

    def respond(self, status: int, body: dict):
        encoded = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)
