import { useEffect, useImperativeHandle, useRef, useState, type PointerEvent, type Ref } from 'react';
import { Eraser, Minus, Pencil, Redo2, Trash2, Undo2 } from 'lucide-react';

type Point = { x: number; y: number };
type Stroke = { points: Point[]; color: string; size: number; line: boolean; sizes?: number[] };

const wobbleSize = () => 2 + Math.round((0.5 + 0.5 * Math.sin(performance.now() * 0.009)) * 22);

export type DrawingCanvasHandle = { snapshot: (format?: 'png' | 'jpeg') => string; hasDrawing: () => boolean; version: () => number };

export function DrawingCanvas({ locked, ref, onEmpty, noUndo = false, wobbleBrush = false, invisibleInk = false, lineOnly = false, oneLine = false, canvasClassName, flipped = false, shaking = false, mirrored = false, ghost = false }: { locked: boolean; ref?: Ref<DrawingCanvasHandle>; onEmpty?: () => void; noUndo?: boolean; wobbleBrush?: boolean; invisibleInk?: boolean; lineOnly?: boolean; oneLine?: boolean; canvasClassName?: string; flipped?: boolean; shaking?: boolean; mirrored?: boolean; ghost?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const exportCanvas = useRef<HTMLCanvasElement | null>(null);
  const strokes = useRef<Stroke[]>([]);
  const undone = useRef<Stroke[]>([]);
  const current = useRef<Stroke | null>(null);
  const pointer = useRef<number | null>(null);
  const strokeVersion = useRef(0);
  const [size, setSize] = useState(8);
  const [tool, setTool] = useState<'brush' | 'line' | 'eraser'>('brush');
  const eraser = !noUndo && !lineOnly && !oneLine && tool === 'eraser';
  const isLine = !oneLine && (lineOnly || tool === 'line');
  const [canvasScale, setCanvasScale] = useState(1);
  const eraserDiameter = Math.max(1, size * 3 * canvasScale);
  const cursorSize = Math.ceil(eraserDiameter / 2 + 2) * 2;
  const cursorCenter = cursorSize / 2;
  const eraserCursor = `<svg xmlns="http://www.w3.org/2000/svg" width="${cursorSize}" height="${cursorSize}" viewBox="0 0 ${cursorSize} ${cursorSize}"><circle cx="${cursorCenter}" cy="${cursorCenter}" r="${eraserDiameter / 2}" fill="none" stroke="white" stroke-width="3"/><circle cx="${cursorCenter}" cy="${cursorCenter}" r="${eraserDiameter / 2}" fill="none" stroke="#243746" stroke-width="1"/></svg>`;
  const cursor = locked ? 'default' : eraser ? `url("data:image/svg+xml,${encodeURIComponent(eraserCursor)}") ${cursorCenter} ${cursorCenter}, crosshair` : 'crosshair';
  const [history, setHistory] = useState({ undo: 0, redo: 0 });
  const clearDialog = useRef<HTMLDialogElement>(null);

  useImperativeHandle(ref, () => ({
    snapshot: (format = 'png') => {
      paint(true);
      const source = canvas.current;
      let url = '';
      if (source && format === 'jpeg') {
        const scaled = exportCanvas.current ?? (exportCanvas.current = document.createElement('canvas'));
        scaled.width = 400;
        scaled.height = 250;
        const ctx = scaled.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, 400, 250);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(source, 0, 0, 400, 250);
          url = scaled.toDataURL('image/jpeg', 0.68);
        }
        // Keep payload above the backend's 2500-char minimum for sparse drawings.
        if (url.length < 2500) url = source.toDataURL('image/jpeg', 0.72);
      } else {
        url = source?.toDataURL(format === 'jpeg' ? 'image/jpeg' : 'image/png', 0.72) ?? '';
      }
      if (invisibleInk && !locked) paint();
      return url;
    },
    hasDrawing: () => strokes.current.length > 0 || current.current !== null,
    version: () => strokeVersion.current,
  }));

  function paint(reveal = false) {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, 800, 500);
    if (invisibleInk && !locked && !reveal) return;
    for (const stroke of [...strokes.current, ...(current.current ? [current.current] : [])]) {
      const first = stroke.points[0];
      if (!first) continue;
      context.fillStyle = stroke.color;
      context.strokeStyle = stroke.color;
      context.lineWidth = stroke.sizes?.[0] ?? stroke.size;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.beginPath();
      context.arc(first.x, first.y, (stroke.sizes?.[0] ?? stroke.size) / 2, 0, Math.PI * 2);
      context.fill();
      if (stroke.sizes) {
        for (let i = 1; i < stroke.points.length; i++) {
          const prev = stroke.points[i - 1]!;
          const next = stroke.points[i]!;
          context.lineWidth = stroke.sizes[i] ?? stroke.size;
          context.beginPath();
          context.moveTo(prev.x, prev.y);
          context.lineTo(next.x, next.y);
          context.stroke();
        }
      } else {
        context.beginPath();
        context.moveTo(first.x, first.y);
        for (const point of stroke.points.slice(1)) context.lineTo(point.x, point.y);
        context.stroke();
      }
    }
  }
  function syncHistory() {
    strokeVersion.current += 1;
    setHistory({ undo: strokes.current.length, redo: undone.current.length });
  }
  function finish() {
    if (current.current) { strokes.current.push(current.current); current.current = null; syncHistory(); }
    pointer.current = null;
  }
  useEffect(() => { paint(); }, []);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setCanvasScale(element.getBoundingClientRect().width / 800));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const baseTransform = `${flipped ? 'rotate(180deg) ' : ''}${mirrored ? 'scaleX(-1)' : ''}`.trim();
    if (!shaking && !ghost) {
      element.style.transform = baseTransform;
      element.style.opacity = '';
      return;
    }
    let frame = 0;
    const tick = (t: number) => {
      if (shaking) {
        const dx = Math.sin(t * 0.055) * 14;
        const dy = Math.cos(t * 0.072) * 10;
        const deg = Math.sin(t * 0.043) * 2.2 + (flipped ? 180 : 0);
        element.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${deg.toFixed(2)}deg)${mirrored ? ' scaleX(-1)' : ''}`;
      } else {
        element.style.transform = baseTransform;
      }
      if (ghost) {
        const alpha = 0.08 + 0.92 * (0.5 + 0.5 * Math.sin(t * 0.0045));
        element.style.opacity = alpha.toFixed(2);
      } else {
        element.style.opacity = '';
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frame);
      element.style.transform = baseTransform;
      element.style.opacity = '';
    };
  }, [flipped, shaking, mirrored, ghost]);
  useEffect(() => {
    if (locked) {
      if (current.current) { strokes.current.push(current.current); current.current = null; }
      pointer.current = null;
      clearDialog.current?.close();
    }
    strokeVersion.current += 1;
    paint();
  }, [locked, invisibleInk]);
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (locked || noUndo || event.altKey) return;
      if (!(event.ctrlKey || event.metaKey)) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const key = event.key.toLowerCase();
      if (key === 'z') {
        event.preventDefault();
        changeHistory(event.shiftKey);
      } else if (key === 'y' && !event.shiftKey) {
        event.preventDefault();
        changeHistory(true);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [locked, noUndo, invisibleInk]);

  function point(event: PointerEvent<HTMLCanvasElement>): Point {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * 800 / bounds.width, y: (event.clientY - bounds.top) * 500 / bounds.height };
  }
  function down(event: PointerEvent<HTMLCanvasElement>) {
    if (locked || pointer.current !== null || event.button !== 0) return;
    if (oneLine && strokes.current.length >= 1) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = event.pointerId;
    undone.current = [];
    const strokeSize = eraser ? size * 3 : wobbleBrush ? wobbleSize() : size;
    const strokeColor = eraser ? '#ffffff' : '#000000';
    current.current = {
      points: [point(event)],
      color: strokeColor,
      size: strokeSize,
      line: isLine,
      ...(wobbleBrush && !eraser && !isLine ? { sizes: [strokeSize] } : {}),
    };
    paint();
    syncHistory();
  }
  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (locked || pointer.current !== event.pointerId || !current.current) return;
    if (current.current.line) current.current.points = [current.current.points[0]!, point(event)];
    else {
      current.current.points.push(point(event));
      if (current.current.sizes) current.current.sizes.push(wobbleSize());
    }
    strokeVersion.current += 1;
    paint();
  }
  function changeHistory(redo: boolean) {
    if (locked) return;
    finish();
    const stroke = (redo ? undone : strokes).current.pop();
    if (stroke) (redo ? strokes : undone).current.push(stroke);
    syncHistory();
    paint();
    if (!strokes.current.length) onEmpty?.();
  }

  return <>
    <div className={`drawing-paper${canvasClassName ? ` ${canvasClassName}` : ''}`}><canvas ref={canvas} width={800} height={500} style={{ cursor }} aria-label="Drawing canvas. Use a mouse, touch, or pen to draw." onPointerDown={down} onPointerMove={move} onPointerUp={event => { if (pointer.current === event.pointerId) { move(event); finish(); } }} onPointerCancel={event => { if (pointer.current === event.pointerId) finish(); }} onLostPointerCapture={event => { if (pointer.current === event.pointerId) finish(); }}/></div>
    <fieldset className="drawing-tools" disabled={locked} aria-label="Drawing tools">
      <div className="drawing-tool-group"><button type="button" title="Brush" aria-label="Brush" disabled={lineOnly} aria-pressed={!lineOnly && (oneLine || tool === 'brush' || ((noUndo || oneLine) && tool === 'eraser'))} onClick={() => setTool('brush')}><Pencil size={19}/></button><button type="button" title="Straight line" aria-label="Straight line" disabled={oneLine} aria-pressed={isLine} onClick={() => setTool('line')}><Minus size={19}/></button><button type="button" title="Eraser" aria-label="Eraser" disabled={noUndo || lineOnly || oneLine} aria-pressed={eraser} onClick={() => setTool('eraser')}><Eraser size={19}/></button></div>
      <div className="drawing-tool-group" role="group" aria-label="Brush size">{[4, 8, 16].map((value, index) => <button key={value} type="button" aria-label={`${['Small', 'Medium', 'Large'][index]} brush`} disabled={wobbleBrush} aria-pressed={!wobbleBrush && size === value} onClick={() => setSize(value)}><span className="drawing-size-dot" style={{ width: value + 2, height: value + 2 }}/></button>)}</div>
      <div className="drawing-tool-group"><button type="button" aria-label="Undo" title="Undo (Ctrl+Z / Cmd+Z)" disabled={noUndo || !history.undo} onClick={() => changeHistory(false)}><Undo2 size={19}/></button><button type="button" aria-label="Redo" title="Redo (Ctrl+Y / Cmd+Shift+Z)" disabled={noUndo || !history.redo} onClick={() => changeHistory(true)}><Redo2 size={19}/></button><button type="button" aria-label="Clear canvas" title="Clear canvas" disabled={noUndo || !history.undo} onClick={() => clearDialog.current?.showModal()}><Trash2 size={19}/></button></div>
    </fieldset>
    <dialog ref={clearDialog} className="waiting-player-dialog drawing-clear" aria-labelledby="clear-title"><h2 id="clear-title">Start fresh?</h2><p>This clears your whole drawing and undo history.</p><div><button className="room-secondary" onClick={() => clearDialog.current?.close()}>Keep drawing</button><button className="room-primary" onClick={() => { if (!locked) { strokes.current = []; undone.current = []; current.current = null; syncHistory(); paint(); onEmpty?.(); } clearDialog.current?.close(); }}>Clear canvas</button></div></dialog>
  </>;
}
