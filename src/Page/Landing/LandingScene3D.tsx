import { useEffect, useRef } from 'react';

type Vec3 = { x: number; y: number; z: number };
type Proj = { sx: number; sy: number; s: number; z: number };
type Stroke2D = [number, number][];

interface PromptArt {
  verdict: string;
  scoreCard: string;
  win: boolean;
  strokes: Stroke2D[];
}

// Normalized [0..1] canvas drawings (u across width, v from bottom=0 to top=1)
const PROMPTS: PromptArt[] = [
  {
    verdict: 'cat! 98%',
    scoreCard: '9.8 ★',
    win: true,
    strokes: [
      [[0.26, 0.22], [0.22, 0.56], [0.29, 0.84], [0.43, 0.67], [0.57, 0.67], [0.71, 0.84], [0.78, 0.56], [0.74, 0.22], [0.50, 0.16], [0.26, 0.22]],
      [[0.38, 0.49], [0.42, 0.49]],
      [[0.58, 0.49], [0.62, 0.49]],
      [[0.44, 0.35], [0.50, 0.30], [0.56, 0.35]],
      [[0.14, 0.43], [0.28, 0.41]],
      [[0.72, 0.41], [0.86, 0.43]],
    ],
  },
  {
    verdict: 'rocket! +950',
    scoreCard: '10 / 10',
    win: true,
    strokes: [
      [[0.50, 0.88], [0.36, 0.63], [0.36, 0.30], [0.64, 0.30], [0.64, 0.63], [0.50, 0.88]],
      [[0.36, 0.40], [0.22, 0.20], [0.36, 0.29]],
      [[0.64, 0.40], [0.78, 0.20], [0.64, 0.29]],
      [[0.45, 0.56], [0.55, 0.56], [0.55, 0.46], [0.45, 0.46], [0.45, 0.56]],
      [[0.43, 0.28], [0.50, 0.10], [0.57, 0.28]],
    ],
  },
  {
    verdict: 'pizza! 95%',
    scoreCard: '9.5 ★',
    win: true,
    strokes: [
      [[0.22, 0.76], [0.78, 0.70], [0.48, 0.16], [0.22, 0.76]],
      [[0.25, 0.68], [0.74, 0.63]],
      [[0.43, 0.53], [0.48, 0.53], [0.48, 0.48], [0.43, 0.48], [0.43, 0.53]],
      [[0.53, 0.42], [0.58, 0.42], [0.58, 0.37], [0.53, 0.37], [0.53, 0.42]],
    ],
  },
  {
    verdict: 'potato?? 18%',
    scoreCard: '1.8 ?',
    win: false,
    strokes: [
      [[0.28, 0.30], [0.22, 0.62], [0.45, 0.80], [0.76, 0.67], [0.72, 0.31], [0.48, 0.20], [0.28, 0.30]],
      [[0.41, 0.53], [0.45, 0.51]],
      [[0.56, 0.50], [0.60, 0.48]],
      [[0.42, 0.36], [0.58, 0.39]],
    ],
  },
  {
    verdict: 'crown! +880',
    scoreCard: '9.2 ★',
    win: true,
    strokes: [
      [[0.20, 0.25], [0.18, 0.70], [0.38, 0.46], [0.50, 0.76], [0.62, 0.46], [0.82, 0.70], [0.80, 0.25], [0.20, 0.25]],
      [[0.22, 0.35], [0.78, 0.35]],
    ],
  },
  {
    verdict: 'house! 96%',
    scoreCard: '9.6 ★',
    win: true,
    strokes: [
      [[0.25, 0.18], [0.25, 0.56], [0.75, 0.56], [0.75, 0.18], [0.25, 0.18]],
      [[0.18, 0.55], [0.50, 0.85], [0.82, 0.55]],
      [[0.45, 0.18], [0.45, 0.42], [0.56, 0.42], [0.56, 0.18]],
    ],
  },
  {
    verdict: 'fish! 94%',
    scoreCard: '9.4 ★',
    win: true,
    strokes: [
      [[0.18, 0.50], [0.38, 0.73], [0.64, 0.64], [0.84, 0.75], [0.75, 0.50], [0.84, 0.25], [0.64, 0.36], [0.38, 0.27], [0.18, 0.50]],
      [[0.32, 0.54], [0.36, 0.54]],
    ],
  },
  {
    verdict: '100% ★',
    scoreCard: '10 ★',
    win: true,
    strokes: [
      [[0.50, 0.85], [0.59, 0.58], [0.85, 0.58], [0.64, 0.41], [0.73, 0.15], [0.50, 0.31], [0.27, 0.15], [0.36, 0.41], [0.15, 0.58], [0.41, 0.58], [0.50, 0.85]],
    ],
  },
  {
    verdict: 'noodle?? 21%',
    scoreCard: '2.1 ?',
    win: false,
    strokes: [
      [[0.20, 0.36], [0.32, 0.72], [0.48, 0.28], [0.64, 0.74], [0.80, 0.38]],
      [[0.26, 0.22], [0.76, 0.22]],
      [[0.40, 0.56], [0.44, 0.56]],
      [[0.58, 0.56], [0.62, 0.56]],
    ],
  },
];

// Playful 2-way joke scripts between chatting stickman pairs
const BANTER_SCRIPTS: [string, string][] = [
  ['is that a horse?', "bro that's a toaster"],
  ['watch me get 100%', 'u got 4% last round lol'],
  ['my mouse slipped!!', 'sure buddy haha'],
  ["it's modern art ok?", 'even the AI is confused'],
  ['bet 10 coins on cat', 'looks like a potato'],
  ['let him cook!!', 'he burnt the canvas'],
  ['i am basically picasso', 'picasso with lag maybe'],
  ['why does fish have legs', 'evolution bro'],
  ["don't copy my strat!", 'circles are not a strat'],
  ['wait... upside down?', 'ohhh now i see it!'],
  ['ez 10/10 incoming', 'famous last words'],
  ['who gave bro a pencil', "chill i'm warming up!"],
  ['judge loves my shading', 'what shading?? haha'],
  ['i drew a masterpiece', 'stickman != mona lisa'],
];

const SPECTATOR_QUIPS = [
  'let them cook!',
  'wait... is that a cat?',
  'draw the ears!!',
  'picasso is shaking',
  '10s left hurry!!',
  'actually kinda fire!',
  'abstract art haha',
  'trust the process',
  'my grandma draws faster',
  'oooh clean lines!',
  'bro forgot the tail',
  'bold choice lol',
  'hang it in a museum!',
  'squint and it works',
];

const PASSING_QUIPS = [
  'my turn next!',
  'outta my way picasso!',
  'who is winning?',
  'dibs on next easel!',
  'save some ink for me!',
  'rematch after this!',
];

const ARTIST_DRAW_QUIPS = [
  'let me cook...',
  "don't peek yet!",
  'trust the process',
  'ez 10/10 watch',
  'oops wrong line haha',
  'pure talent here',
  'locked in rn',
  'no pressure lol',
];

const JUDGE_INSPECT_QUIPS = [
  'hmm... bold lines',
  'squinting real hard...',
  'is it upside down?',
  'fascinating geometry...',
  'wait a second...',
  'counting the pixels...',
  'very... abstract',
  'let us see here...',
];

const ARTIST_WIN_REPLIES = [
  'told you!! ez',
  'call me picasso!',
  'never doubted it',
  'museum worthy!',
  'first try haha',
  'too easy!!',
];

const ARTIST_FAIL_REPLIES = [
  "IT'S A DUCK!!",
  'my mouse slipped!!',
  'clean your glasses!',
  "it's abstract art!!",
  'rigged judge lol',
  'lag!! i swear!',
];

interface ChatPair {
  x: number;
  z: number;
  axisAngle: number;
  lookStation: number;
  cycleSec: number;
  timeOffset: number;
  scriptSeed: number;
  shirtA: boolean;
  shirtB: boolean;
}

const CHAT_PAIRS: ChatPair[] = [
  { x: -2.05, z: 2.15, axisAngle: 0.22, lookStation: 0, cycleSec: 6.4, timeOffset: 0.4, scriptSeed: 0, shirtA: true, shirtB: false },
  { x: 2.15, z: 1.95, axisAngle: -0.24, lookStation: 1, cycleSec: 6.9, timeOffset: 2.7, scriptSeed: 3, shirtA: false, shirtB: true },
  { x: -4.25, z: -0.35, axisAngle: 0.48, lookStation: 2, cycleSec: 6.6, timeOffset: 4.3, scriptSeed: 6, shirtA: false, shirtB: false },
  { x: 4.35, z: -0.45, axisAngle: -0.42, lookStation: 3, cycleSec: 7.2, timeOffset: 1.6, scriptSeed: 9, shirtA: true, shirtB: true },
  { x: 0.35, z: -3.55, axisAngle: 0.12, lookStation: 4, cycleSec: 6.8, timeOffset: 3.5, scriptSeed: 11, shirtA: true, shirtB: false },
];

interface Station {
  x: number;
  z: number;
  facing: number;
  offset: number;
  shirt: boolean;
  promptSeed: number;
}

const STATIONS: Station[] = [
  { x: -4.6, z: 3.4, facing: 0.65, offset: 0.10, shirt: true, promptSeed: 0 },
  { x: 4.8, z: 3.2, facing: 2.45, offset: 0.45, shirt: false, promptSeed: 1 },
  { x: -6.5, z: -2.6, facing: 0.15, offset: 0.73, shirt: false, promptSeed: 2 },
  { x: 6.4, z: -2.8, facing: 2.95, offset: 0.28, shirt: true, promptSeed: 3 },
  { x: -2.2, z: -6.5, facing: 1.25, offset: 0.61, shirt: true, promptSeed: 4 },
  { x: 3.2, z: -6.2, facing: 1.95, offset: 0.88, shirt: false, promptSeed: 5 },
  { x: -9.4, z: 4.2, facing: 0.45, offset: 0.34, shirt: true, promptSeed: 6 },
  { x: 9.2, z: 4.0, facing: 2.65, offset: 0.67, shirt: false, promptSeed: 7 },
];

interface Walker {
  rx: number;
  rz: number;
  cx: number;
  cz: number;
  dir: 1 | -1;
  speed: number; // world units per second while strolling
  cycleSec: number;
  walkRatio: number; // fraction of cycle spent strolling (remainder is a natural pause to admire art!)
  phase: number;
  fig8: boolean;
  shirt: boolean;
  note: string;
}

const WALKERS: Walker[] = [
  { rx: 3.5, rz: 2.6, cx: 0, cz: 0.3, dir: 1, speed: 1.12, cycleSec: 7.8, walkRatio: 0.66, phase: 0.2, fig8: true, shirt: false, note: 'nice sketch!' },
  { rx: 5.3, rz: 3.8, cx: -1.1, cz: -0.7, dir: -1, speed: 1.05, cycleSec: 8.6, walkRatio: 0.68, phase: 1.7, fig8: false, shirt: true, note: 'is that a cat?' },
  { rx: 5.7, rz: 4.1, cx: 1.3, cz: 0.6, dir: 1, speed: 1.15, cycleSec: 7.5, walkRatio: 0.66, phase: 3.5, fig8: false, shirt: false, note: 'draw faster!' },
  { rx: 7.9, rz: 5.4, cx: 0, cz: -1.0, dir: -1, speed: 1.08, cycleSec: 9.2, walkRatio: 0.70, phase: 0.9, fig8: true, shirt: true, note: '10s left!' },
  { rx: 8.5, rz: 5.9, cx: 0.6, cz: 0.5, dir: 1, speed: 1.02, cycleSec: 8.4, walkRatio: 0.65, phase: 2.6, fig8: false, shirt: false, note: 'looks good!' },
  { rx: 9.3, rz: 6.2, cx: -0.8, cz: -0.4, dir: -1, speed: 1.10, cycleSec: 9.0, walkRatio: 0.68, phase: 4.4, fig8: false, shirt: true, note: 'hmm...' },
  { rx: 11.0, rz: 7.4, cx: 0, cz: 0, dir: 1, speed: 1.14, cycleSec: 10.2, walkRatio: 0.72, phase: 1.3, fig8: false, shirt: false, note: 'so close!' },
  { rx: 11.6, rz: 7.8, cx: 0.5, cz: -0.6, dir: -1, speed: 1.06, cycleSec: 9.6, walkRatio: 0.70, phase: 3.9, fig8: false, shirt: true, note: '100%!' },
  { rx: 12.6, rz: 8.5, cx: -0.5, cz: 0.3, dir: 1, speed: 1.12, cycleSec: 10.8, walkRatio: 0.74, phase: 5.2, fig8: false, shirt: false, note: 'my turn next' },
  { rx: 4.3, rz: 3.2, cx: 2.5, cz: -2.0, dir: 1, speed: 1.04, cycleSec: 7.4, walkRatio: 0.63, phase: 2.9, fig8: false, shirt: true, note: 'whoa!' },
  { rx: 4.5, rz: 3.3, cx: -2.6, cz: -1.8, dir: -1, speed: 1.08, cycleSec: 8.0, walkRatio: 0.65, phase: 4.9, fig8: false, shirt: false, note: 'haha' },
];

const TOUR_SECONDS = 12.8;
const TOUR_PAN_FRAC = 0.30;
const INTRO_SOLO_START = 2.35;
const INTRO_DRAW_START = 3.85;
const INTRO_CAM_ZOOM_END = 4.65;
const INTRO_JUDGE_START = 8.15;
const INTRO_ZOOM_OUT_START = 12.15;
const INTRO_WIDE_HOLD_END = 14.35;
const INTRO_DONE = 16.75;

function smooth01(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(a: Vec3, b: Vec3, t: number): Vec3 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) };
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// Smooth stop-and-stroll distance curve: returns { dist, speed01, pauseU }
function strollProgress(timeSec: number, cycleSec: number, walkRatio: number, cruiseSpeed: number) {
  const walkDur = cycleSec * walkRatio;
  const ramp = Math.min(0.85, walkDur * 0.24);
  // Integral of trapezoidal-cosine speed profile over one walkDur window:
  // speed(u) = sin^2(pi/2 * u/ramp) during accel/decel, 1 during cruise -> integral = walkDur - ramp
  const segDist = (walkDur - ramp) * cruiseSpeed;

  const k = Math.floor(timeSec / cycleSec);
  const rem = timeSec - k * cycleSec;

  if (rem >= walkDur) {
    const pauseDur = Math.max(0.01, cycleSec - walkDur);
    return { dist: (k + 1) * segDist, speed01: 0, pauseU: (rem - walkDur) / pauseDur };
  }

  let localIntegral: number;
  let speed01: number;
  if (rem < ramp) {
    const a = (rem / ramp) * (Math.PI * 0.5);
    speed01 = Math.sin(a) * Math.sin(a);
    localIntegral = 0.5 * rem - (ramp / (2 * Math.PI)) * Math.sin((Math.PI * rem) / ramp);
  } else if (rem > walkDur - ramp) {
    const u = walkDur - rem;
    const a = (u / ramp) * (Math.PI * 0.5);
    speed01 = Math.sin(a) * Math.sin(a);
    const tailIntegral = 0.5 * u - (ramp / (2 * Math.PI)) * Math.sin((Math.PI * u) / ramp);
    localIntegral = (walkDur - ramp) - tailIntegral;
  } else {
    speed01 = 1;
    localIntegral = 0.5 * ramp + (rem - ramp);
  }

  return { dist: k * segDist + localIntegral * cruiseSpeed, speed01, pauseU: 0 };
}

// Exact 2-bone 3D Inverse Kinematics solver (constant anatomical bone lengths, natural bend plane)
function solveLimbIK(origin: Vec3, target: Vec3, len1: number, len2: number, bendHint: Vec3): Vec3 {
  let dx = target.x - origin.x;
  let dy = target.y - origin.y;
  let dz = target.z - origin.z;
  const dist = Math.hypot(dx, dy, dz) || 0.0001;
  const reach = Math.min(len1 + len2 - 0.002, Math.max(Math.abs(len1 - len2) + 0.002, dist));
  dx /= dist; dy /= dist; dz /= dist;

  const dot = bendHint.x * dx + bendHint.y * dy + bendHint.z * dz;
  let px = bendHint.x - dx * dot;
  let py = bendHint.y - dy * dot;
  let pz = bendHint.z - dz * dot;
  const pl = Math.hypot(px, py, pz);
  if (pl > 0.0001) {
    px /= pl; py /= pl; pz /= pl;
  } else {
    px = 0; py = 1; pz = 0;
  }

  const cosA = (len1 * len1 + reach * reach - len2 * len2) / (2 * len1 * reach);
  const along = len1 * Math.max(-1, Math.min(1, cosA));
  const perp = Math.sqrt(Math.max(0, len1 * len1 - along * along));

  return {
    x: origin.x + dx * along + px * perp,
    y: origin.y + dy * along + py * perp,
    z: origin.z + dz * along + pz * perp,
  };
}

function drawCapsule(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  radius: number,
  color: string,
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, radius * 2);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
}

interface QueuedBubble {
  sx: number;
  sy: number;
  scale: number;
  text: string;
  highlight: boolean;
  alpha: number;
  z: number;
  pop?: number;
  tailShift?: number; // -1..1 horizontal shift of pointer tail toward speaker
}

function bubbleEnvelope(u: number): { alpha: number; pop: number } {
  if (u <= 0 || u >= 1) return { alpha: 0, pop: 1 };
  const fadeIn = Math.min(1, u / 0.14);
  const fadeOut = Math.min(1, (1 - u) / 0.16);
  const pop = u < 0.16
    ? 0.84 + 0.21 * Math.sin((u / 0.16) * Math.PI * 0.72)
    : 1;
  return { alpha: fadeIn * fadeOut, pop };
}

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  scale: number,
  text: string,
  highlight: boolean,
  alpha: number,
  pop = 1,
  tailShift = 0,
) {
  if (alpha <= 0.02) return;
  const fontPx = Math.max(10, Math.min(15.5, scale * 0.185)) * pop;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `700 ${fontPx.toFixed(1)}px "DM Sans", sans-serif`;
  const padX = fontPx * 0.72;
  const w = ctx.measureText(text).width + padX * 2;
  const h = fontPx * 1.9;
  const r = h * 0.48;
  const x = sx - w * 0.5;
  const y = sy - h;
  const tailX = sx + Math.max(-w * 0.26, Math.min(w * 0.26, tailShift * fontPx * 1.15));

  ctx.fillStyle = highlight ? '#fff7dc' : '#ffffff';
  ctx.strokeStyle = highlight ? '#4b4942' : '#7a7770';
  ctx.lineWidth = Math.max(1.3, fontPx * 0.13);
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(tailX - fontPx * 0.25, y + h - 0.6);
  ctx.lineTo(tailX + tailShift * fontPx * 0.22, y + h + fontPx * 0.36);
  ctx.lineTo(tailX + fontPx * 0.25, y + h - 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(tailX - fontPx * 0.23, y + h - ctx.lineWidth, fontPx * 0.46, ctx.lineWidth * 1.3);

  ctx.fillStyle = highlight ? '#262521' : '#4e4c46';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, sx, y + h * 0.52);
  ctx.restore();
}

function stationPoseForPhase(st: Station, sideSign: number, localU: number): { cam: Vec3; target: Vec3; px: number } {
  const fwdX = Math.cos(st.facing);
  const fwdZ = Math.sin(st.facing);
  const sideX = -fwdZ;
  const sideZ = fwdX;

  const canvasMid: Vec3 = { x: st.x + fwdX * 0.02, y: 1.38, z: st.z + fwdZ * 0.02 };
  const artistFocus: Vec3 = {
    x: st.x + fwdX * 0.46 + sideX * 0.12,
    y: 1.24,
    z: st.z + fwdZ * 0.46 + sideZ * 0.12,
  };
  const judgeFocus: Vec3 = {
    x: st.x + fwdX * 0.52 - sideX * 0.18,
    y: 1.36,
    z: st.z + fwdZ * 0.52 - sideZ * 0.18,
  };

  const camDraw: Vec3 = {
    x: st.x + fwdX * 3.85 + sideX * (2.65 * sideSign),
    y: 2.35,
    z: st.z + fwdZ * 3.85 + sideZ * (2.65 * sideSign),
  };
  const camZoom: Vec3 = {
    x: st.x + fwdX * 2.95 + sideX * (1.25 * sideSign),
    y: 1.82,
    z: st.z + fwdZ * 2.95 + sideZ * (1.25 * sideSign),
  };
  const camVerdict: Vec3 = {
    x: st.x + fwdX * 4.25 + sideX * (2.25 * sideSign),
    y: 2.45,
    z: st.z + fwdZ * 4.25 + sideZ * (2.25 * sideSign),
  };

  const targetPx = sideSign > 0 ? 0.25 : 0.75;

  if (localU < 0.50) {
    const k = smooth01(localU / 0.50);
    return {
      cam: lerp3(camDraw, lerp3(camDraw, camZoom, 0.35), k),
      target: lerp3(artistFocus, canvasMid, k * 0.5),
      px: targetPx,
    };
  }
  if (localU < 0.74) {
    const k = smooth01((localU - 0.50) / 0.24);
    return {
      cam: lerp3(lerp3(camDraw, camZoom, 0.35), camZoom, k),
      target: lerp3(lerp3(artistFocus, canvasMid, 0.5), canvasMid, k),
      px: targetPx,
    };
  }
  const k = smooth01((localU - 0.74) / 0.26);
  return {
    cam: lerp3(camZoom, camVerdict, k),
    target: lerp3(canvasMid, judgeFocus, k),
    px: targetPx,
  };
}

export function LandingScene3D({
  playIntro = false,
  onZoomOut,
}: {
  playIntro?: boolean;
  onZoomOut?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onZoomOutRef = useRef(onZoomOut);
  onZoomOutRef.current = onZoomOut;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let startMs: number | null = null;
    let lastFrameMs: number | null = null;
    let smoothedCam: Vec3 | null = null;
    let smoothedTarget: Vec3 | null = null;
    let smoothedPrincipalX: number | null = null;
    let zoomOutNotified = !playIntro;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
    };

    const renderFrame = (timeMs: number) => {
      if (startMs === null) startMs = timeMs;
      const dt = lastFrameMs === null ? 0 : Math.min(0.05, Math.max(0, (timeMs - lastFrameMs) * 0.001));
      lastFrameMs = timeMs;
      const elapsed = (timeMs - startMs) * 0.001;
      const t = timeMs * 0.001;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (playIntro && elapsed < INTRO_SOLO_START) {
        return;
      }

      if (!zoomOutNotified && elapsed >= INTRO_ZOOM_OUT_START + 0.12) {
        zoomOutNotified = true;
        onZoomOutRef.current?.();
      }

      const inIntro = playIntro && elapsed < INTRO_DONE;
      const crowdAlpha = !playIntro
        ? 1
        : elapsed < INTRO_ZOOM_OUT_START
          ? 0
          : smooth01((elapsed - INTRO_ZOOM_OUT_START) / 1.35);

      const wideCam: Vec3 = { x: 0.8, y: 8.6, z: 16.2 };
      const wideTarget: Vec3 = { x: 0, y: 1.05, z: -0.6 };

      let cam: Vec3;
      let target: Vec3;
      let principalX: number;
      let currStationIdx = 0;
      let tourIdx = 0;
      let tourU = 0;

      if (inIntro) {
        if (elapsed < INTRO_ZOOM_OUT_START) {
          const soloU = elapsed < INTRO_DRAW_START
            ? 0
            : elapsed < INTRO_JUDGE_START
              ? 0.50 * ((elapsed - INTRO_DRAW_START) / (INTRO_JUDGE_START - INTRO_DRAW_START))
              : 0.50 + 0.50 * ((elapsed - INTRO_JUDGE_START) / (INTRO_ZOOM_OUT_START - INTRO_JUDGE_START));
          const pose = stationPoseForPhase(STATIONS[0], 1, soloU);

          if (elapsed < INTRO_CAM_ZOOM_END) {
            // Start right behind the solo stickman's head, then smoothly zoom out to the drawing view!
            const st0 = STATIONS[0];
            const fwdX0 = Math.cos(st0.facing);
            const fwdZ0 = Math.sin(st0.facing);
            const sideX0 = -fwdZ0;
            const sideZ0 = fwdX0;
            const camBehindHead: Vec3 = {
              x: st0.x + fwdX0 * 2.55 + sideX0 * 0.28,
              y: 1.48,
              z: st0.z + fwdZ0 * 2.55 + sideZ0 * 0.28,
            };
            const headLookTarget: Vec3 = {
              x: st0.x + fwdX0 * 0.25 + sideX0 * 0.10,
              y: 1.24,
              z: st0.z + fwdZ0 * 0.25 + sideZ0 * 0.10,
            };
            const zOut = smooth01((elapsed - INTRO_SOLO_START) / (INTRO_CAM_ZOOM_END - INTRO_SOLO_START));
            cam = lerp3(camBehindHead, pose.cam, zOut);
            target = lerp3(headLookTarget, pose.target, zOut);
            principalX = lerp(0.28, pose.px, zOut);
          } else {
            cam = pose.cam;
            target = pose.target;
            principalX = pose.px;
          }
        } else if (elapsed < INTRO_WIDE_HOLD_END) {
          const zU = smooth01((elapsed - INTRO_ZOOM_OUT_START) / (INTRO_WIDE_HOLD_END - INTRO_ZOOM_OUT_START));
          const fromPose = stationPoseForPhase(STATIONS[0], 1, 1.0);
          cam = lerp3(fromPose.cam, wideCam, zU);
          target = lerp3(fromPose.target, wideTarget, zU);
          principalX = lerp(fromPose.px, 0.5, zU);
        } else {
          const hU = smooth01((elapsed - INTRO_WIDE_HOLD_END) / (INTRO_DONE - INTRO_WIDE_HOLD_END));
          const toPose = stationPoseForPhase(STATIONS[1], -1, 0.0);
          cam = lerp3(wideCam, toPose.cam, hU);
          target = lerp3(wideTarget, toPose.target, hU);
          principalX = lerp(0.5, toPose.px, hU);
          currStationIdx = 1;
        }
      } else {
        const tourTime = playIntro ? elapsed - INTRO_DONE + TOUR_SECONDS * (1 + TOUR_PAN_FRAC) : t;
        const tourFloat = tourTime / TOUR_SECONDS;
        tourIdx = Math.floor(tourFloat);
        tourU = tourFloat - tourIdx;

        currStationIdx = tourIdx % STATIONS.length;
        const prevStationIdx = (tourIdx - 1 + STATIONS.length * 1000) % STATIONS.length;
        const currSide = tourIdx % 2 === 0 ? 1 : -1;
        const prevSide = currSide * -1;

        if (tourU < TOUR_PAN_FRAC) {
          const g = smooth01(tourU / TOUR_PAN_FRAC);
          const fromPose = stationPoseForPhase(STATIONS[prevStationIdx], prevSide, 1.0);
          const toPose = stationPoseForPhase(STATIONS[currStationIdx], currSide, 0.0);
          const arcLift = Math.sin(g * Math.PI);
          cam = lerp3(fromPose.cam, toPose.cam, g);
          cam.y += arcLift * 2.6;
          cam.x *= 1 + arcLift * 0.14;
          cam.z *= 1 + arcLift * 0.14;
          target = lerp3(fromPose.target, toPose.target, g);
          target.y += arcLift * 0.18;
          principalX = lerp(fromPose.px, toPose.px, g);
        } else {
          const localU = (tourU - TOUR_PAN_FRAC) / (1 - TOUR_PAN_FRAC);
          const pose = stationPoseForPhase(STATIONS[currStationIdx], currSide, localU);
          cam = pose.cam;
          target = pose.target;
          principalX = pose.px;
        }
      }

      // Apply continuous handheld sway across all phases so transitions never jump.
      const swayCam: Vec3 = {
        x: cam.x + Math.sin(t * 0.9) * 0.055,
        y: cam.y + Math.cos(t * 0.7) * 0.038,
        z: cam.z + Math.cos(t * 0.85) * 0.055,
      };
      if (width < 700) {
        principalX = lerp(0.5, principalX, 0.35);
      }
      if (!smoothedCam || !smoothedTarget || smoothedPrincipalX === null || dt <= 0) {
        smoothedCam = swayCam;
        smoothedTarget = { ...target };
        smoothedPrincipalX = principalX;
      } else {
        const follow = 1 - Math.exp(-dt * 7.5);
        smoothedCam = lerp3(smoothedCam, swayCam, follow);
        smoothedTarget = lerp3(smoothedTarget, target, follow);
        smoothedPrincipalX = lerp(smoothedPrincipalX, principalX, follow);
      }
      cam = smoothedCam;
      target = smoothedTarget;
      principalX = smoothedPrincipalX;

      let fx = target.x - cam.x;
      let fy = target.y - cam.y;
      let fz = target.z - cam.z;
      const fl = Math.hypot(fx, fy, fz) || 1;
      fx /= fl; fy /= fl; fz /= fl;

      let rx = -fz;
      let rz = fx;
      const rl = Math.hypot(rx, rz) || 1;
      rx /= rl; rz /= rl;

      const ux = -rz * fy;
      const uy = rz * fx - rx * fz;
      const uz = rx * fy;

      const fov = Math.min(width, height * 1.35) * 0.94;
      const pitchApprox = Math.max(0.22, Math.min(0.85, -fy + 0.32));

      const project = (x: number, y: number, z: number): Proj | null => {
        const vx = x - cam.x;
        const vy = y - cam.y;
        const vz = z - cam.z;
        const zCam = vx * fx + vy * fy + vz * fz;
        if (zCam < 0.85) return null;
        const s = fov / zCam;
        return {
          sx: width * principalX + (vx * rx + vz * rz) * s,
          sy: height * 0.54 - (vx * ux + vy * uy + vz * uz) * s,
          s,
          z: zCam,
        };
      };

      const depthAlpha = (zCam: number) => Math.max(0.18, Math.min(1, 1 - (zCam - 18) / 18));

      const drawGroundShadow = (x: number, z: number, radX: number, radZ: number, alpha: number) => {
        const p = project(x + 0.14, 0.01, z - 0.08);
        if (!p || alpha <= 0.01) return;
        const rxPx = radX * p.s;
        const ryPx = Math.max(2, radZ * p.s * pitchApprox);
        ctx.save();
        ctx.globalAlpha = alpha * 0.09;
        ctx.fillStyle = '#141414';
        ctx.beginPath();
        ctx.ellipse(p.sx, p.sy, rxPx, ryPx, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      // Natural Biomechanical 3D Toon Character (2-bone IK limbs, 4-phase gait, planted feet, head gaze & weight shift!)
      const drawStickman = (opts: {
        x: number;
        yBase: number;
        z: number;
        angle: number;
        headAngle?: number;
        headPitch?: number;
        shirt: boolean;
        isJudge?: boolean;
        gaitPhase: number; // lockstep with distance walked!
        walkAmp: number;   // 0 = planted standing stance, 1 = full natural stride
        lean?: number;
        weightShift?: number; // subtle hip sway when standing/drawing
        crouch?: number;      // knee bend on landing/anticipation
        handOnHip?: boolean;
        rightTarget?: Vec3 | null;
        tool?: 'pencil' | 'magnifier' | 'scorecard' | 'none';
        scoreText?: string;
        scoreWin?: boolean;
        celebratePhase?: number; // > 0 when cheering
        confused?: boolean;
        talkPhase?: number;      // > 0 when actively speaking/gesturing
        laughPhase?: number;     // 0..1 chuckle shoulder bounce
        alpha: number;
      }) => {
        const {
          x, yBase, z, angle, headAngle = angle, headPitch = 0, shirt, isJudge = false,
          gaitPhase, walkAmp, lean = 0, weightShift = 0, crouch = 0, handOnHip = false,
          rightTarget = null, tool = 'none', scoreText = '', scoreWin = true,
          celebratePhase = 0, confused = false, talkPhase = 0, laughPhase = 0, alpha,
        } = opts;

        // 4-phase human walk bounce: highest at mid-stance (cos(2*gait) = +1), lowest at double-support contact!
        const gaitBob = walkAmp * (Math.cos(gaitPhase * 2) * 0.022 + 0.012);
        const breath = Math.sin(t * 2.1 + x * 0.7 + z * 0.5) * 0.010;
        const laughBob = laughPhase > 0 ? Math.abs(Math.sin(t * 13.5 + x * 1.9 + z)) * 0.028 * laughPhase : 0;
        const talkNod = talkPhase > 0 ? Math.sin(talkPhase * 10.5) * 0.085 : 0;
        const effHeadPitch = headPitch + talkNod + laughPhase * 0.14;
        const pelvisDrop = crouch * 0.08;
        const root = project(x, yBase + 0.4 + gaitBob, z);
        if (!root || alpha <= 0.02) return;
        if (root.sx < -240 || root.sx > width + 240 || root.sy < -240 || root.sy > height + 260) return;

        const dirX = Math.cos(angle);
        const dirZ = Math.sin(angle);
        const sideX = -dirZ;
        const sideZ = dirX;

        const swingL = Math.sin(gaitPhase) * walkAmp;
        const swingR = -swingL;
        // Foot lifts ONLY while swinging forward (cos(gait) > 0), planted flat on y=0 during stance!
        const swingLiftL = Math.max(0, Math.cos(gaitPhase));
        const swingLiftR = Math.max(0, -Math.cos(gaitPhase));
        const liftL = Math.pow(swingLiftL, 1.35) * walkAmp * 0.115;
        const liftR = Math.pow(swingLiftR, 1.35) * walkAmp * 0.115;

        // Lateral hip sway onto stance leg + subtle pelvis yaw twist
        const lateralSway = -Math.sin(gaitPhase) * walkAmp * 0.025 + weightShift * 0.045;
        const pelvisTwist = swingL * 0.10;
        const hipY = yBase + 0.43 + gaitBob - pelvisDrop;

        const hipL3: Vec3 = {
          x: x + sideX * (0.105 + lateralSway) + dirX * pelvisTwist * 0.08,
          y: hipY,
          z: z + sideZ * (0.105 + lateralSway) + dirZ * pelvisTwist * 0.08,
        };
        const hipR3: Vec3 = {
          x: x + sideX * (-0.105 + lateralSway) - dirX * pelvisTwist * 0.08,
          y: hipY,
          z: z + sideZ * (-0.105 + lateralSway) - dirZ * pelvisTwist * 0.08,
        };

        const strideLen = 0.24;
        const stanceSpread = (1 - walkAmp) * 0.02;
        const ankleL3: Vec3 = {
          x: x + sideX * (0.11 + stanceSpread) + dirX * swingL * strideLen,
          y: yBase + 0.045 + liftL,
          z: z + sideZ * (0.11 + stanceSpread) + dirZ * swingL * strideLen,
        };
        const ankleR3: Vec3 = {
          x: x - sideX * (0.11 + stanceSpread) + dirX * swingR * strideLen,
          y: yBase + 0.045 + liftR,
          z: z - sideZ * (0.11 + stanceSpread) + dirZ * swingR * strideLen,
        };

        // 3D rounded shoe toe tips (pitching slightly with stride!)
        const toePitchL = (swingL * 0.025 - liftL * 0.15) * walkAmp;
        const toePitchR = (swingR * 0.025 - liftR * 0.15) * walkAmp;
        const toeL3: Vec3 = {
          x: ankleL3.x + dirX * 0.105 + sideX * 0.012,
          y: Math.max(0.028, ankleL3.y - 0.01 + toePitchL),
          z: ankleL3.z + dirZ * 0.105 + sideZ * 0.012,
        };
        const toeR3: Vec3 = {
          x: ankleR3.x + dirX * 0.105 - sideX * 0.012,
          y: Math.max(0.028, ankleR3.y - 0.01 + toePitchR),
          z: ankleR3.z + dirZ * 0.105 - sideZ * 0.012,
        };

        // Solve anatomical 2-bone 3D knee IK (thigh=0.215, shin=0.205, knee always bends forward!)
        const kneeHint: Vec3 = { x: dirX, y: 0.15, z: dirZ };
        const kneeL3 = solveLimbIK(hipL3, ankleL3, 0.215, 0.205, kneeHint);
        const kneeR3 = solveLimbIK(hipR3, ankleR3, 0.215, 0.205, kneeHint);

        // Spine & counter-rotating shoulders
        const forwardLean = lean + walkAmp * 0.055;
        const leanX = dirX * forwardLean + sideX * (lateralSway * 0.5);
        const leanZ = dirZ * forwardLean + sideZ * (lateralSway * 0.5);

        const waist3: Vec3 = {
          x: x + sideX * lateralSway * 0.85,
          y: yBase + 0.48 + gaitBob - pelvisDrop,
          z: z + sideZ * lateralSway * 0.85,
        };
        const chest3: Vec3 = {
          x: waist3.x + leanX * 0.72,
          y: yBase + 0.79 + gaitBob + breath + laughBob - pelvisDrop * 0.8,
          z: waist3.z + leanZ * 0.72,
        };

        const hDirX = Math.cos(headAngle);
        const hDirZ = Math.sin(headAngle);
        const hSideX = -hDirZ;
        const hSideZ = hDirX;
        const head3: Vec3 = {
          x: chest3.x + leanX * 0.35 + hDirX * (0.03 + effHeadPitch * 0.05),
          y: chest3.y + 0.34 + effHeadPitch * 0.035 + laughBob * 0.35,
          z: chest3.z + leanZ * 0.35 + hDirZ * (0.03 + effHeadPitch * 0.05),
        };

        // Shoulders counter-rotate opposite to pelvis!
        const shTwist = -swingL * 0.07;
        const shL3: Vec3 = {
          x: chest3.x + sideX * 0.205 + dirX * shTwist,
          y: chest3.y - 0.01,
          z: chest3.z + sideZ * 0.205 + dirZ * shTwist,
        };
        const shR3: Vec3 = {
          x: chest3.x - sideX * 0.205 - dirX * shTwist,
          y: chest3.y - 0.01,
          z: chest3.z - sideZ * 0.205 - dirZ * shTwist,
        };

        // Natural pendulum arm targets + 2-bone 3D elbow IK (upper=0.195, forearm=0.185)
        // Left arm swings opposite to left leg (forward when swingL < 0), with natural forward forearm bend!
        const armSwingL = -swingL;
        const armSwingR = swingL;

        let handLTarget: Vec3;
        let elbowLHint: Vec3 = { x: -dirX * 0.65 + sideX * 0.45, y: -0.4, z: -dirZ * 0.65 + sideZ * 0.45 };
        if (celebratePhase > 0) {
          const wave = Math.sin(celebratePhase * 11) * 0.08;
          handLTarget = { x: shL3.x + sideX * (0.16 + wave), y: shL3.y + 0.34, z: shL3.z + sideZ * (0.16 + wave) };
          elbowLHint = { x: sideX, y: -0.3, z: sideZ };
        } else if (confused) {
          handLTarget = { x: head3.x + sideX * 0.18, y: head3.y + 0.08, z: head3.z + sideZ * 0.18 };
          elbowLHint = { x: sideX + dirX * 0.3, y: -0.2, z: sideZ + dirZ * 0.3 };
        } else if (isJudge) {
          handLTarget = { x: shL3.x + dirX * 0.22 + sideX * 0.02, y: shL3.y - 0.13, z: shL3.z + dirZ * 0.22 + sideZ * 0.02 };
        } else if (handOnHip) {
          handLTarget = { x: waist3.x + sideX * 0.19 - dirX * 0.02, y: waist3.y + 0.05, z: waist3.z + sideZ * 0.19 - dirZ * 0.02 };
          elbowLHint = { x: sideX - dirX * 0.25, y: 0.05, z: sideZ - dirZ * 0.25 };
        } else if (talkPhase > 0 && walkAmp < 0.25 && Math.sin(talkPhase * 3.4) > 0.2) {
          const gL = Math.cos(talkPhase * 8.2) * 0.04;
          handLTarget = {
            x: shL3.x + dirX * (0.17 + gL) + sideX * 0.09,
            y: shL3.y - 0.14 + gL,
            z: shL3.z + dirZ * (0.17 + gL) + sideZ * 0.09,
          };
          elbowLHint = { x: sideX * 0.8 - dirX * 0.35, y: -0.45, z: sideZ * 0.8 - dirZ * 0.35 };
        } else {
          const fwdSwing = armSwingL * 0.20 + Math.max(0, armSwingL) * 0.05 + 0.04;
          const lift = Math.abs(armSwingL) * 0.04;
          handLTarget = {
            x: shL3.x + sideX * 0.045 + dirX * fwdSwing,
            y: shL3.y - 0.33 + lift,
            z: shL3.z + sideZ * 0.045 + dirZ * fwdSwing,
          };
        }
        const elbL3 = solveLimbIK(shL3, handLTarget, 0.195, 0.185, elbowLHint);

        let handRTarget: Vec3;
        let elbowRHint: Vec3 = { x: -dirX * 0.65 - sideX * 0.45, y: -0.4, z: -dirZ * 0.65 - sideZ * 0.45 };
        if (celebratePhase > 0) {
          const wave = Math.cos(celebratePhase * 11) * 0.08;
          handRTarget = { x: shR3.x - sideX * (0.16 + wave), y: shR3.y + 0.35, z: shR3.z - sideZ * (0.16 + wave) };
          elbowRHint = { x: -sideX, y: -0.3, z: -sideZ };
        } else if (tool === 'scorecard') {
          handRTarget = { x: shR3.x - sideX * 0.14 + dirX * 0.12, y: shR3.y + 0.34, z: shR3.z - sideZ * 0.14 + dirZ * 0.12 };
          elbowRHint = { x: -sideX, y: -0.35, z: -sideZ };
        } else if (rightTarget) {
          const pullBack = tool === 'pencil' ? 0.21 : 0.16;
          handRTarget = {
            x: rightTarget.x - dirX * pullBack,
            y: rightTarget.y - 0.03,
            z: rightTarget.z - dirZ * pullBack,
          };
          elbowRHint = { x: -sideX * 0.7 - dirX * 0.3, y: -0.65, z: -sideZ * 0.7 - dirZ * 0.3 };
        } else if (talkPhase > 0 && walkAmp < 0.45) {
          const gestA = Math.sin(talkPhase * 9.5);
          const gestB = Math.cos(talkPhase * 6.4);
          handRTarget = {
            x: shR3.x + dirX * (0.21 + gestA * 0.045) - sideX * (0.06 + gestB * 0.045),
            y: shR3.y - 0.09 + gestA * 0.055,
            z: shR3.z + dirZ * (0.21 + gestA * 0.045) - sideZ * (0.06 + gestB * 0.045),
          };
          elbowRHint = { x: -sideX * 0.75 - dirX * 0.35, y: -0.5, z: -sideZ * 0.75 - dirZ * 0.35 };
        } else {
          const fwdSwing = armSwingR * 0.20 + Math.max(0, armSwingR) * 0.05 + 0.04;
          const lift = Math.abs(armSwingR) * 0.04;
          handRTarget = {
            x: shR3.x - sideX * 0.045 + dirX * fwdSwing,
            y: shR3.y - 0.33 + lift,
            z: shR3.z - sideZ * 0.045 + dirZ * fwdSwing,
          };
        }
        const elbR3 = solveLimbIK(shR3, handRTarget, 0.195, 0.185, elbowRHint);

        const hipL = project(hipL3.x, hipL3.y, hipL3.z);
        const hipR = project(hipR3.x, hipR3.y, hipR3.z);
        const kneeL = project(kneeL3.x, kneeL3.y, kneeL3.z);
        const kneeR = project(kneeR3.x, kneeR3.y, kneeR3.z);
        const ankleL = project(ankleL3.x, ankleL3.y, ankleL3.z);
        const ankleR = project(ankleR3.x, ankleR3.y, ankleR3.z);
        const toeL = project(toeL3.x, toeL3.y, toeL3.z);
        const toeR = project(toeR3.x, toeR3.y, toeR3.z);
        const waist = project(waist3.x, waist3.y, waist3.z);
        const chest = project(chest3.x, chest3.y, chest3.z);
        const head = project(head3.x, head3.y, head3.z);
        const shL = project(shL3.x, shL3.y, shL3.z);
        const shR = project(shR3.x, shR3.y, shR3.z);
        const elbL = project(elbL3.x, elbL3.y, elbL3.z);
        const elbR = project(elbR3.x, elbR3.y, elbR3.z);
        const handL = project(handLTarget.x, handLTarget.y, handLTarget.z);
        const handR = project(handRTarget.x, handRTarget.y, handRTarget.z);

        if (!hipL || !hipR || !kneeL || !kneeR || !ankleL || !ankleR || !toeL || !toeR || !waist || !chest || !head || !shL || !shR || !elbL || !elbR || !handL || !handR) return;

        // Sort near vs far legs AND near vs far arms by camera depth for authentic 3D self-occlusion!
        const leftLegFront = ankleL.z < ankleR.z;
        const bHip = leftLegFront ? hipR : hipL;
        const bKnee = leftLegFront ? kneeR : kneeL;
        const bAnkle = leftLegFront ? ankleR : ankleL;
        const bToe = leftLegFront ? toeR : toeL;
        const fHip = leftLegFront ? hipL : hipR;
        const fKnee = leftLegFront ? kneeL : kneeR;
        const fAnkle = leftLegFront ? ankleL : ankleR;
        const fToe = leftLegFront ? toeL : toeR;

        const leftArmFront = handL.z < handR.z;
        const bSh = leftArmFront ? shR : shL;
        const bElb = leftArmFront ? elbR : elbL;
        const bHand = leftArmFront ? handR : handL;
        const fSh = leftArmFront ? shL : shR;
        const fElb = leftArmFront ? elbL : elbR;
        const fHand = leftArmFront ? handL : handR;

        const s = waist.s;
        const outPx = Math.max(1.3, Math.min(3.6, s * 0.032));
        const ink = '#58554e';
        const white = '#ffffff';
        const darkShirt = isJudge ? '#3c3b36' : '#5e5b54';

        ctx.save();
        ctx.globalAlpha = alpha;

        // Back leg + Back arm + Torso silhouette
        drawCapsule(ctx, bHip.sx, bHip.sy, bKnee.sx, bKnee.sy, s * 0.074 + outPx, ink);
        drawCapsule(ctx, bKnee.sx, bKnee.sy, bAnkle.sx, bAnkle.sy, s * 0.070 + outPx, ink);
        drawCapsule(ctx, bAnkle.sx, bAnkle.sy, bToe.sx, bToe.sy, s * 0.068 + outPx, ink);
        drawCapsule(ctx, bSh.sx, bSh.sy, bElb.sx, bElb.sy, s * 0.065 + outPx, ink);
        drawCapsule(ctx, bElb.sx, bElb.sy, bHand.sx, bHand.sy, s * 0.062 + outPx, ink);
        drawCapsule(ctx, waist.sx, waist.sy, chest.sx, chest.sy, s * 0.212 + outPx, ink);

        // Back leg + Back arm white fill
        drawCapsule(ctx, bHip.sx, bHip.sy, bKnee.sx, bKnee.sy, s * 0.074, white);
        drawCapsule(ctx, bKnee.sx, bKnee.sy, bAnkle.sx, bAnkle.sy, s * 0.070, white);
        drawCapsule(ctx, bAnkle.sx, bAnkle.sy, bToe.sx, bToe.sy, s * 0.068, white);
        drawCapsule(ctx, bSh.sx, bSh.sy, bElb.sx, bElb.sy, s * 0.065, white);
        drawCapsule(ctx, bElb.sx, bElb.sy, bHand.sx, bHand.sy, s * 0.062, white);

        // Near leg (overlaps far leg cleanly in 3D profile view!)
        drawCapsule(ctx, fHip.sx, fHip.sy, fKnee.sx, fKnee.sy, s * 0.074 + outPx * 0.92, ink);
        drawCapsule(ctx, fKnee.sx, fKnee.sy, fAnkle.sx, fAnkle.sy, s * 0.070 + outPx * 0.92, ink);
        drawCapsule(ctx, fAnkle.sx, fAnkle.sy, fToe.sx, fToe.sy, s * 0.068 + outPx * 0.92, ink);
        drawCapsule(ctx, fHip.sx, fHip.sy, fKnee.sx, fKnee.sy, s * 0.074, white);
        drawCapsule(ctx, fKnee.sx, fKnee.sy, fAnkle.sx, fAnkle.sy, s * 0.070, white);
        drawCapsule(ctx, fAnkle.sx, fAnkle.sy, fToe.sx, fToe.sy, s * 0.068, white);

        // Torso fill (with 3D cylindrical shirt hem)
        if (shirt || isJudge) {
          const mid = project(lerp(waist3.x, chest3.x, 0.28), lerp(waist3.y, chest3.y, 0.28), lerp(waist3.z, chest3.z, 0.28)) ?? waist;
          drawCapsule(ctx, waist.sx, waist.sy, mid.sx, mid.sy, s * 0.212, white);
          drawCapsule(ctx, lerp(mid.sx, chest.sx, 0.26), lerp(mid.sy, chest.sy, 0.26), chest.sx, chest.sy, s * 0.213, darkShirt);
        } else {
          drawCapsule(ctx, waist.sx, waist.sy, chest.sx, chest.sy, s * 0.212, white);
        }

        // Head sphere
        ctx.fillStyle = white;
        ctx.strokeStyle = ink;
        ctx.lineWidth = outPx * 0.92;
        ctx.beginPath();
        ctx.arc(head.sx, head.sy, head.s * 0.235, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (isJudge) {
          const capP = project(head3.x - hDirX * 0.03, head3.y + 0.21, head3.z - hDirZ * 0.03);
          if (capP) {
            ctx.fillStyle = '#3c3b36';
            ctx.strokeStyle = ink;
            ctx.lineWidth = outPx * 0.85;
            ctx.beginPath();
            ctx.ellipse(capP.sx, capP.sy, head.s * 0.25, head.s * 0.10, -0.15, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }

        // Eyes track headAngle & effHeadPitch!
        const faceDot = hDirX * (cam.x - head3.x) + hDirZ * (cam.z - head3.z);
        if (faceDot > -0.15) {
          const eyeY = head3.y + 0.02 + effHeadPitch * 0.045;
          const eyeL = project(head3.x + hDirX * 0.20 + hSideX * 0.072, eyeY, head3.z + hDirZ * 0.20 + hSideZ * 0.072);
          const eyeR = project(head3.x + hDirX * 0.20 - hSideX * 0.072, eyeY, head3.z + hDirZ * 0.20 - hSideZ * 0.072);
          const er = Math.max(1.2, head.s * 0.028);
          ctx.fillStyle = ink;
          if (eyeL) { ctx.beginPath(); ctx.arc(eyeL.sx, eyeL.sy, er, 0, Math.PI * 2); ctx.fill(); }
          if (eyeR) { ctx.beginPath(); ctx.arc(eyeR.sx, eyeR.sy, er, 0, Math.PI * 2); ctx.fill(); }
        }

        if (isJudge) {
          const cbw = s * 0.18;
          const cbh = s * 0.23;
          ctx.fillStyle = '#f2e4bc';
          ctx.strokeStyle = ink;
          ctx.lineWidth = Math.max(1.1, outPx * 0.7);
          ctx.beginPath();
          ctx.roundRect(handL.sx - cbw * 0.5, handL.sy - cbh * 0.5, cbw, cbh, Math.max(2, s * 0.03));
          ctx.fill();
          ctx.stroke();
        }

        // Near arm overlapping torso in 3D
        drawCapsule(ctx, fSh.sx, fSh.sy, fElb.sx, fElb.sy, s * 0.065 + outPx * 0.9, ink);
        drawCapsule(ctx, fElb.sx, fElb.sy, fHand.sx, fHand.sy, s * 0.062 + outPx * 0.9, ink);
        drawCapsule(ctx, fSh.sx, fSh.sy, fElb.sx, fElb.sy, s * 0.065, white);
        drawCapsule(ctx, fElb.sx, fElb.sy, fHand.sx, fHand.sy, s * 0.062, white);

        if (tool === 'pencil' && rightTarget) {
          const tip = project(rightTarget.x, rightTarget.y, rightTarget.z);
          if (tip) {
            drawCapsule(ctx, handR.sx, handR.sy, tip.sx, tip.sy, Math.max(1.5, s * 0.028), '#efcd6c');
            ctx.fillStyle = '#262521';
            ctx.beginPath();
            ctx.arc(tip.sx, tip.sy, Math.max(1.3, tip.s * 0.024), 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (tool === 'magnifier' && rightTarget) {
          const lens = project(rightTarget.x, rightTarget.y, rightTarget.z);
          if (lens) {
            drawCapsule(ctx, handR.sx, handR.sy, lens.sx, lens.sy, Math.max(1.4, s * 0.025), ink);
            const lr = Math.max(5, lens.s * 0.14);
            ctx.fillStyle = 'rgba(255, 249, 224, 0.65)';
            ctx.strokeStyle = ink;
            ctx.lineWidth = Math.max(1.6, lens.s * 0.032);
            ctx.beginPath();
            ctx.arc(lens.sx, lens.sy, lr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (tool === 'scorecard' && scoreText) {
          const cardTop = project(handRTarget.x, handRTarget.y + 0.24, handRTarget.z);
          if (cardTop) {
            drawCapsule(ctx, handR.sx, handR.sy, cardTop.sx, cardTop.sy, Math.max(1.3, s * 0.022), ink);
            const cw = Math.max(36, cardTop.s * 0.56);
            const ch = Math.max(22, cardTop.s * 0.34);
            ctx.fillStyle = scoreWin ? '#efcd6c' : '#ffffff';
            ctx.strokeStyle = '#3b3934';
            ctx.lineWidth = Math.max(1.5, cardTop.s * 0.028);
            ctx.beginPath();
            ctx.roundRect(cardTop.sx - cw * 0.5, cardTop.sy - ch, cw, ch, Math.max(4, ch * 0.22));
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#201f1c';
            ctx.font = `800 ${Math.max(9.5, ch * 0.46).toFixed(1)}px "DM Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(scoreText, cardTop.sx, cardTop.sy - ch * 0.48);
          }
        }

        ctx.restore();
      };

      const drawables: { z: number; render: () => void }[] = [];
      const queuedBubbles: QueuedBubble[] = [];

      const enqueueBubble = (
        worldX: number,
        worldY: number,
        worldZ: number,
        text: string,
        highlight: boolean,
        baseAlpha: number,
        envU = 0.5,
        screenOffsetX = 0,
        tailShift = 0,
      ) => {
        const env = bubbleEnvelope(envU);
        const finalAlpha = baseAlpha * env.alpha;
        if (finalAlpha <= 0.04) return;
        const p = project(worldX, worldY, worldZ);
        if (!p || p.s < 26) return;
        if (p.sx < -80 || p.sx > width + 80 || p.sy < 24 || p.sy > height + 40) return;
        queuedBubbles.push({
          sx: p.sx + screenOffsetX * p.s * 0.16,
          sy: p.sy,
          scale: p.s,
          text,
          highlight,
          alpha: finalAlpha,
          z: p.z,
          pop: env.pop,
          tailShift,
        });
      };

      // 1. Roaming 3D studio stickmen: distance-locked gait + frequent playful spectator & passing banter!
      if (crowdAlpha > 0.01) {
        const walkerStates = WALKERS.map((w, wIdx) => {
          const localTime = t + w.phase * 3.1;
          const stroll = strollProgress(localTime, w.cycleSec, w.walkRatio, w.speed);
          const meanRadius = (w.rx + w.rz) * 0.5;
          const ang = w.phase + (stroll.dist / meanRadius) * w.dir;
          const wx = w.cx + Math.cos(ang) * w.rx;
          const wz = w.cz + (w.fig8 ? Math.sin(ang * 2) * (w.rz * 0.65) : Math.sin(ang) * w.rz);
          const dx = -Math.sin(ang) * w.rx * w.dir;
          const dz = (w.fig8 ? Math.cos(ang * 2) * 2 * (w.rz * 0.65) : Math.cos(ang) * w.rz) * w.dir;
          const walkHeading = Math.atan2(dz, dx);
          const cycleCount = Math.floor(localTime / w.cycleSec);
          return { w, wIdx, stroll, wx, wz, walkHeading, cycleCount };
        });

        for (let wIdx = 0; wIdx < walkerStates.length; wIdx++) {
          const { w, stroll, wx, wz, walkHeading, cycleCount } = walkerStates[wIdx];
          const p = project(wx, 0.55, wz);
          if (!p) continue;
          const a = depthAlpha(p.z) * crowdAlpha;

          // Nearest easel to watch & joke about while paused
          let nearestSt = STATIONS[0];
          let bestD2 = Infinity;
          for (const cand of STATIONS) {
            const d2 = (cand.x - wx) ** 2 + (cand.z - wz) ** 2;
            if (d2 < bestD2) { bestD2 = d2; nearestSt = cand; }
          }

          // Check if passing closely by another strolling stickman for spontaneous passing banter!
          let nearBuddy: { wx: number; wz: number; idx: number } | null = null;
          let buddyD2 = 3.2;
          for (let j = 0; j < walkerStates.length; j++) {
            if (j === wIdx) continue;
            const other = walkerStates[j];
            const d2 = (other.wx - wx) ** 2 + (other.wz - wz) ** 2;
            if (d2 < buddyD2) {
              buddyD2 = d2;
              nearBuddy = { wx: other.wx, wz: other.wz, idx: j };
            }
          }

          const lookAtEasel = Math.atan2(nearestSt.z - wz, nearestSt.x - wx);
          const pauseBlend = stroll.speed01 < 0.99 ? Math.sin(stroll.pauseU * Math.PI) : 0;
          const passingBlend = nearBuddy && stroll.speed01 > 0.45 ? smooth01((3.2 - buddyD2) / 1.4) : 0;
          const lookAtBuddy = nearBuddy ? Math.atan2(nearBuddy.wz - wz, nearBuddy.wx - wx) : walkHeading;

          const bodyAngle = lerpAngle(walkHeading, lookAtEasel, pauseBlend * 0.38);
          const headAngle = pauseBlend > 0.1
            ? lerpAngle(walkHeading, lookAtEasel, pauseBlend * 0.88)
            : lerpAngle(walkHeading, lookAtBuddy, passingBlend * 0.72);

          // Exact stride phase locked to physical distance traveled (1 step = 0.265 world units -> zero foot slip!)
          const gaitPhase = stroll.dist / 0.265 + w.phase;
          const pauseTalking = stroll.pauseU > 0.10 && stroll.pauseU < 0.92;
          const pauseEnvU = pauseTalking ? (stroll.pauseU - 0.10) / 0.82 : 0;
          const quip = cycleCount % 4 === 0
            ? w.note
            : SPECTATOR_QUIPS[(wIdx * 3 + cycleCount * 5) % SPECTATOR_QUIPS.length];

          const buddySpeaking = !pauseTalking && nearBuddy !== null && passingBlend > 0.25 && wIdx < nearBuddy.idx;
          const passQuip = PASSING_QUIPS[(wIdx + Math.floor(t * 0.35)) % PASSING_QUIPS.length];

          if (pauseTalking) {
            enqueueBubble(wx, 1.56, wz, quip, false, a, pauseEnvU);
          } else if (buddySpeaking) {
            enqueueBubble(wx, 1.56, wz, passQuip, false, a * passingBlend, 0.5);
          }

          drawables.push({
            z: p.z,
            render: () => {
              drawGroundShadow(wx, wz, 0.32, 0.26, a);
              drawStickman({
                x: wx,
                yBase: 0,
                z: wz,
                angle: bodyAngle,
                headAngle,
                headPitch: pauseBlend * (0.16 + Math.sin(t * 2.4 + wIdx) * 0.10),
                shirt: w.shirt,
                gaitPhase,
                walkAmp: stroll.speed01,
                weightShift: (1 - stroll.speed01) * Math.sin(t * 1.4 + wIdx) * 0.5,
                handOnHip: pauseBlend > 0.55 && wIdx % 2 === 0,
                talkPhase: pauseTalking ? t + wIdx : 0,
                laughPhase: pauseTalking && quip.includes('haha') ? 0.65 : 0,
                alpha: a,
              });
            },
          });
        }

        // 1b. Dedicated Chatting & Joking Stickman Pairs (2-way setup -> punchline -> laugh!)
        for (let pIdx = 0; pIdx < CHAT_PAIRS.length; pIdx++) {
          const pair = CHAT_PAIRS[pIdx];
          const stLook = STATIONS[pair.lookStation % STATIONS.length];
          const axX = Math.cos(pair.axisAngle);
          const axZ = Math.sin(pair.axisAngle);
          const sep = 0.43;

          const axPos = pair.x - axX * sep;
          const azPos = pair.z - axZ * sep;
          const bxPos = pair.x + axX * sep;
          const bzPos = pair.z + axZ * sep;

          const pairLocal = t + pair.timeOffset;
          const pairCycle = Math.floor(pairLocal / pair.cycleSec);
          const u = (pairLocal - pairCycle * pair.cycleSec) / pair.cycleSec;
          const script = BANTER_SCRIPTS[(pair.scriptSeed + pairCycle * 3) % BANTER_SCRIPTS.length];

          const aSpeaking = u >= 0.04 && u < 0.47;
          const bSpeaking = u >= 0.50 && u < 0.94;
          const aEnvU = aSpeaking ? (u - 0.04) / 0.43 : 0;
          const bEnvU = bSpeaking ? (u - 0.50) / 0.44 : 0;
          const sharedLaugh = u >= 0.66 && u < 0.95 ? Math.sin(((u - 0.66) / 0.29) * Math.PI) : 0;

          // Slightly angle both bodies open toward camera/easel while facing each other
          const easelYawA = Math.atan2(stLook.z - azPos, stLook.x - axPos);
          const easelYawB = Math.atan2(stLook.z - bzPos, stLook.x - bxPos);
          const faceAtoB = Math.atan2(bzPos - azPos, bxPos - axPos);
          const faceBtoA = faceAtoB + Math.PI;

          const bodyA = lerpAngle(faceAtoB, easelYawA, 0.22);
          const bodyB = lerpAngle(faceBtoA, easelYawB, 0.22);
          // A glances at easel at start of question, then looks at B; B looks at A!
          const glanceEasel = aSpeaking && u < 0.22 ? Math.sin(((u - 0.04) / 0.18) * Math.PI) * 0.65 : 0;
          const headA = lerpAngle(faceAtoB, easelYawA, 0.15 + glanceEasel);
          const headB = lerpAngle(faceBtoA, easelYawB, 0.15);

          const pA = project(axPos, 0.55, azPos);
          if (pA) {
            const alphaA = depthAlpha(pA.z) * crowdAlpha;
            if (aSpeaking) {
              const screenDir = pA.sx <= (project(bxPos, 0.55, bzPos)?.sx ?? pA.sx) ? -1 : 1;
              enqueueBubble(axPos, 1.56, azPos, script[0], false, alphaA, aEnvU, screenDir * 0.85, -screenDir * 0.65);
            }
            drawables.push({
              z: pA.z,
              render: () => {
                drawGroundShadow(axPos, azPos, 0.32, 0.26, alphaA);
                drawStickman({
                  x: axPos,
                  yBase: 0,
                  z: azPos,
                  angle: bodyA,
                  headAngle: headA,
                  headPitch: bSpeaking ? 0.08 : 0.04,
                  shirt: pair.shirtA,
                  gaitPhase: pIdx * 1.7,
                  walkAmp: 0,
                  weightShift: Math.sin(t * 1.3 + pIdx) * 0.55,
                  handOnHip: !aSpeaking && pIdx % 2 === 0,
                  talkPhase: aSpeaking ? t + pIdx : 0,
                  laughPhase: sharedLaugh * 0.75,
                  alpha: alphaA,
                });
              },
            });
          }

          const pB = project(bxPos, 0.55, bzPos);
          if (pB) {
            const alphaB = depthAlpha(pB.z) * crowdAlpha;
            if (bSpeaking) {
              const screenDir = pB.sx >= (pA?.sx ?? pB.sx) ? 1 : -1;
              enqueueBubble(bxPos, 1.58, bzPos, script[1], true, alphaB, bEnvU, screenDir * 0.85, -screenDir * 0.65);
            }
            drawables.push({
              z: pB.z,
              render: () => {
                drawGroundShadow(bxPos, bzPos, 0.32, 0.26, alphaB);
                drawStickman({
                  x: bxPos,
                  yBase: 0,
                  z: bzPos,
                  angle: bodyB,
                  headAngle: headB,
                  headPitch: aSpeaking ? 0.08 : 0.05,
                  shirt: pair.shirtB,
                  gaitPhase: pIdx * 2.3 + 1,
                  walkAmp: 0,
                  weightShift: Math.cos(t * 1.25 + pIdx) * 0.55,
                  handOnHip: !bSpeaking && pIdx % 2 === 1,
                  talkPhase: bSpeaking ? t + pIdx + 2.1 : 0,
                  laughPhase: sharedLaugh,
                  alpha: alphaB,
                });
              },
            });
          }
        }
      }

      // 2. 3D Drawing Stations
      for (let i = 0; i < STATIONS.length; i++) {
        if (i !== 0 && crowdAlpha <= 0.01) continue;
        const st = STATIONS[i];
        const stationOpacity = i === 0
          ? (playIntro ? smooth01((elapsed - INTRO_SOLO_START) / 0.35) : 1)
          : crowdAlpha;

        let soloWalkIn = 1;
        let phase: number;
        let cycleIdx: number;

        if (inIntro && i === 0) {
          cycleIdx = 0;
          if (elapsed < INTRO_DRAW_START) {
            soloWalkIn = smooth01((elapsed - INTRO_SOLO_START) / (INTRO_DRAW_START - INTRO_SOLO_START));
            phase = 0;
          } else if (elapsed < INTRO_JUDGE_START) {
            phase = 0.50 * ((elapsed - INTRO_DRAW_START) / (INTRO_JUDGE_START - INTRO_DRAW_START));
          } else if (elapsed < INTRO_ZOOM_OUT_START) {
            phase = 0.50 + 0.46 * ((elapsed - INTRO_JUDGE_START) / (INTRO_ZOOM_OUT_START - INTRO_JUDGE_START));
          } else {
            const post = (elapsed - INTRO_ZOOM_OUT_START) * 0.14;
            cycleIdx = 1 + Math.floor(post);
            phase = post - Math.floor(post);
          }
        } else {
          const isFeatured = !inIntro && i === currStationIdx && tourU >= 0.16;
          if (isFeatured) {
            phase = Math.max(0.04, Math.min(0.99, (tourU - 0.16) / 0.84));
            cycleIdx = tourIdx;
          } else {
            const raw = st.offset + t * 0.095;
            cycleIdx = Math.floor(raw);
            phase = raw - cycleIdx;
          }
        }

        const art = PROMPTS[(st.promptSeed + cycleIdx) % PROMPTS.length];
        const fwdX = Math.cos(st.facing);
        const fwdZ = Math.sin(st.facing);
        const sideX = -fwdZ;
        const sideZ = fwdX;

        const bCx = st.x + fwdX * 0.10;
        const bCy = 0.92;
        const bCz = st.z + fwdZ * 0.10;
        const tCx = st.x - fwdX * 0.08;
        const tCy = 1.84;
        const tCz = st.z - fwdZ * 0.08;
        const halfW = 0.50;

        const canvasPoint = (u: number, v: number): Vec3 => {
          const cx = bCx + (tCx - bCx) * v;
          const cy = bCy + (tCy - bCy) * v;
          const cz = bCz + (tCz - bCz) * v;
          const off = (u - 0.5) * 2 * halfW;
          return { x: cx + sideX * off, y: cy, z: cz + sideZ * off };
        };

        const easelCenter = project(st.x, 1.1, st.z);
        if (!easelCenter) continue;
        const a = depthAlpha(easelCenter.z) * stationOpacity;

        const drawProgress = soloWalkIn < 1 ? 0 : phase < 0.50 ? Math.min(1, phase / 0.47) : 1;
        const totalSegs = art.strokes.reduce((sum, s) => sum + Math.max(0, s.length - 1), 0);
        const targetSegFloat = drawProgress * totalSegs;
        let pencilTarget: Vec3 | null = null;
        let activeStrokeUV: [number, number] = [0.5, 0.5];

        if (soloWalkIn >= 1 && phase < 0.50 && totalSegs > 0) {
          let acc = 0;
          for (const stroke of art.strokes) {
            for (let k = 0; k < stroke.length - 1; k++) {
              if (targetSegFloat <= acc + 1 || acc + 1 === totalSegs) {
                // Natural hand rhythm: ease each stroke segment slightly so the hand accelerates & decelerates organically!
                const rawF = Math.max(0, Math.min(1, targetSegFloat - acc));
                const easedF = rawF * rawF * (3 - 2 * rawF);
                const u = lerp(stroke[k][0], stroke[k + 1][0], easedF);
                const v = lerp(stroke[k][1], stroke[k + 1][1], easedF);
                activeStrokeUV = [u, v];
                pencilTarget = canvasPoint(u, v);
                break;
              }
              acc += 1;
            }
            if (pencilTarget) break;
          }
        }

        // 3D Easel & Tilted Canvas
        drawables.push({
          z: easelCenter.z,
          render: () => {
            drawGroundShadow(st.x, st.z, 0.54, 0.42, a);

            const apex = project(st.x - fwdX * 0.09, 2.0, st.z - fwdZ * 0.09);
            const legL = project(st.x + sideX * 0.46 + fwdX * 0.22, 0, st.z + sideZ * 0.46 + fwdZ * 0.22);
            const legR = project(st.x - sideX * 0.46 + fwdX * 0.22, 0, st.z - sideZ * 0.46 + fwdZ * 0.22);
            const legBack = project(st.x - fwdX * 0.56, 0, st.z - fwdZ * 0.56);
            const bl = canvasPoint(0, 0);
            const br = canvasPoint(1, 0);
            const tr = canvasPoint(1, 1);
            const tl = canvasPoint(0, 1);
            const pBL = project(bl.x, bl.y, bl.z);
            const pBR = project(br.x, br.y, br.z);
            const pTR = project(tr.x, tr.y, tr.z);
            const pTL = project(tl.x, tl.y, tl.z);
            if (!apex || !legL || !legR || !legBack || !pBL || !pBR || !pTR || !pTL) return;

            ctx.save();
            ctx.globalAlpha = a;
            const lw = Math.max(1.3, Math.min(4.8, easelCenter.s * 0.03));
            const frameInk = '#5a5750';

            drawCapsule(ctx, apex.sx, apex.sy, legBack.sx, legBack.sy, lw * 0.68, '#77746c');
            drawCapsule(ctx, apex.sx, apex.sy, legL.sx, legL.sy, lw * 0.76, frameInk);
            drawCapsule(ctx, apex.sx, apex.sy, legR.sx, legR.sy, lw * 0.76, frameInk);

            const frontFacing = (cam.x - bCx) * fwdX + (cam.z - bCz) * fwdZ > -0.10;

            ctx.beginPath();
            ctx.moveTo(pBL.sx, pBL.sy);
            ctx.lineTo(pBR.sx, pBR.sy);
            ctx.lineTo(pTR.sx, pTR.sy);
            ctx.lineTo(pTL.sx, pTL.sy);
            ctx.closePath();
            ctx.fillStyle = frontFacing ? '#ffffff' : '#ede8da';
            ctx.strokeStyle = frameInk;
            ctx.lineWidth = lw * 1.15;
            ctx.lineJoin = 'round';
            ctx.fill();
            ctx.stroke();

            if (frontFacing) {
              ctx.strokeStyle = '#33312d';
              ctx.lineWidth = Math.max(1.3, Math.min(4.5, easelCenter.s * 0.027));
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              let rem = targetSegFloat;
              for (const stroke of art.strokes) {
                if (rem <= 0) break;
                ctx.beginPath();
                const start3 = canvasPoint(stroke[0][0], stroke[0][1]);
                const p0 = project(start3.x, start3.y, start3.z);
                if (!p0) continue;
                ctx.moveTo(p0.sx, p0.sy);
                for (let k = 0; k < stroke.length - 1; k++) {
                  if (rem <= 0) break;
                  const rawF = Math.min(1, rem);
                  const segFrac = rawF < 1 ? rawF * rawF * (3 - 2 * rawF) : 1;
                  const pt3 = canvasPoint(
                    lerp(stroke[k][0], stroke[k + 1][0], segFrac),
                    lerp(stroke[k][1], stroke[k + 1][1], segFrac),
                  );
                  const pk = project(pt3.x, pt3.y, pt3.z);
                  if (pk) ctx.lineTo(pk.sx, pk.sy);
                  rem -= 1;
                }
                ctx.stroke();
              }

              if (phase >= 0.50 && phase < 0.74) {
                const scanT = (phase - 0.50) / 0.24;
                const scanV = 0.5 - 0.42 * Math.cos(scanT * Math.PI * 2);
                const sL3 = canvasPoint(0.06, scanV);
                const sR3 = canvasPoint(0.94, scanV);
                const sL = project(sL3.x, sL3.y, sL3.z);
                const sR = project(sR3.x, sR3.y, sR3.z);
                if (sL && sR) {
                  ctx.strokeStyle = '#d9a938';
                  ctx.lineWidth = Math.max(1.8, easelCenter.s * 0.036);
                  ctx.beginPath();
                  ctx.moveTo(sL.sx, sL.sy);
                  ctx.lineTo(sR.sx, sR.sy);
                  ctx.stroke();
                }
              }
            } else {
              const mB = project(bCx, bCy, bCz);
              const mT = project(tCx, tCy, tCz);
              if (mB && mT) drawCapsule(ctx, mB.sx, mB.sy, mT.sx, mT.sy, lw * 0.45, '#cfc8b6');
            }

            drawCapsule(ctx, pBL.sx, pBL.sy, pBR.sx, pBR.sy, lw * 0.85, frameInk);
            ctx.restore();
          },
        });

        // Artist Stickman: planted stance while drawing (0 foot-skating!), distance-locked steps when stepping aside!
        const judgeStep = phase >= 0.50 ? smooth01((phase - 0.50) / 0.09) : 0;
        const stepSpeed = judgeStep > 0.02 && judgeStep < 0.98 ? Math.sin(judgeStep * Math.PI) : 0;
        const isSoloWalkIn = inIntro && i === 0;
        const walkEntryDist = (1 - soloWalkIn) * (isSoloWalkIn ? 0.65 : 2.35);
        const walkEntrySpeed = soloWalkIn < 0.99 ? Math.sin(Math.min(1, Math.max(0, soloWalkIn)) * Math.PI) : 0;

        const ax = isSoloWalkIn
          ? st.x + fwdX * (0.86 + judgeStep * 0.24 + walkEntryDist) + sideX * (0.14 + judgeStep * 0.34 + walkEntryDist * 0.14)
          : st.x + fwdX * (0.86 + judgeStep * 0.24 + walkEntryDist * 0.45) + sideX * (0.14 + judgeStep * 0.34 + walkEntryDist);
        const az = isSoloWalkIn
          ? st.z + fwdZ * (0.86 + judgeStep * 0.24 + walkEntryDist) + sideZ * (0.14 + judgeStep * 0.34 + walkEntryDist * 0.14)
          : st.z + fwdZ * (0.86 + judgeStep * 0.24 + walkEntryDist * 0.45) + sideZ * (0.14 + judgeStep * 0.34 + walkEntryDist);

        // Gravity-arced celebration hops with soft knee-crouch landing anticipation!
        const celebratePhase = phase >= 0.74 && art.win ? (phase - 0.74) / 0.26 : 0;
        let jumpY = 0;
        let crouch = 0;
        if (celebratePhase > 0) {
          const hopCycle = (celebratePhase * 2.4) % 1;
          if (hopCycle < 0.22) {
            crouch = Math.sin((hopCycle / 0.22) * Math.PI) * 0.65;
          } else if (hopCycle < 0.82) {
            const air = (hopCycle - 0.22) / 0.60;
            jumpY = 4 * air * (1 - air) * 0.21;
          } else {
            crouch = Math.sin(((hopCycle - 0.82) / 0.18) * Math.PI) * 0.45;
          }
        }

        const confused = phase >= 0.74 && !art.win;
        const walkEntryAngle = isSoloWalkIn
          ? Math.atan2(-fwdZ - sideZ * 0.14, -fwdX - sideX * 0.14)
          : Math.atan2(-fwdZ * 0.45 - sideZ, -fwdX * 0.45 - sideX);
        const standAngle = st.facing + Math.PI - judgeStep * 0.42;
        const bodyAngle = lerpAngle(walkEntryAngle, standAngle, smooth01((soloWalkIn - 0.55) / 0.45));

        // Head naturally tracks the active pencil stroke on the canvas, then watches the Judge!
        const headYawOffset = soloWalkIn >= 1 && phase < 0.50
          ? (activeStrokeUV[0] - 0.5) * 0.35
          : phase >= 0.50
            ? -0.25
            : 0;
        const headPitch = soloWalkIn >= 1 && phase < 0.50
          ? (activeStrokeUV[1] - 0.45) * 0.65
          : celebratePhase > 0
            ? 0.25
            : confused
              ? -0.22
              : 0.08;

        const artistTravelDist = (1 - soloWalkIn) * 2.58 + judgeStep * 0.42;
        const artistWalkAmp = Math.max(walkEntrySpeed, stepSpeed * 0.75);

        const artistP = project(ax, 0.58, az);
        if (artistP) {
          const aa = depthAlpha(artistP.z) * (soloWalkIn < 1 ? Math.min(1, soloWalkIn * 2.2) : stationOpacity);
          const isFocusStation = i === currStationIdx || (inIntro && i === 0);

          // Playful artist remarks while drawing & witty comebacks after the Judge's verdict!
          if (soloWalkIn >= 1 && phase >= 0.14 && phase < 0.43 && (isFocusStation || (cycleIdx + i) % 2 === 0)) {
            const drawQuip = ARTIST_DRAW_QUIPS[(i * 3 + cycleIdx) % ARTIST_DRAW_QUIPS.length];
            enqueueBubble(ax, 1.56, az, drawQuip, false, aa, (phase - 0.14) / 0.29, 0.45, -0.35);
          } else if (phase >= 0.78 && phase < 0.98) {
            if (!art.win) {
              const failReply = ARTIST_FAIL_REPLIES[(i * 2 + cycleIdx) % ARTIST_FAIL_REPLIES.length];
              enqueueBubble(ax, 1.56, az, failReply, false, aa, (phase - 0.78) / 0.20, 0.65, -0.45);
            } else if (isFocusStation || (cycleIdx + i) % 2 === 0) {
              const winReply = ARTIST_WIN_REPLIES[(i * 2 + cycleIdx) % ARTIST_WIN_REPLIES.length];
              enqueueBubble(ax, 1.56 + jumpY, az, winReply, false, aa, (phase - 0.78) / 0.20, 0.65, -0.45);
            }
          }

          drawables.push({
            z: artistP.z,
            render: () => {
              drawGroundShadow(ax, az, 0.32 * (1 - jumpY * 0.6), 0.26 * (1 - jumpY * 0.6), aa);
              drawStickman({
                x: ax,
                yBase: jumpY,
                z: az,
                angle: bodyAngle,
                headAngle: bodyAngle + headYawOffset,
                headPitch,
                shirt: st.shirt,
                gaitPhase: artistTravelDist / 0.25 + i,
                walkAmp: artistWalkAmp,
                lean: soloWalkIn >= 1 && phase < 0.50 ? 0.07 + (activeStrokeUV[1] - 0.5) * 0.06 : -0.02,
                weightShift: soloWalkIn >= 1 && artistWalkAmp < 0.05 ? Math.sin(t * 1.9 + i * 1.7) * 0.7 : 0,
                crouch,
                handOnHip: soloWalkIn >= 1 && phase < 0.74,
                rightTarget: pencilTarget,
                tool: soloWalkIn >= 1 && phase < 0.50 ? 'pencil' : 'none',
                celebratePhase,
                confused,
                talkPhase: confused && phase >= 0.78 ? t + i : 0,
                alpha: aa,
              });
            },
          });
        }

        // 3D Judge Stickman: distance-locked walk-in/walk-out, planted inspection stance, thoughtful head tracking!
        if (phase >= 0.46 && phase <= 0.99) {
          const walkIn = smooth01((phase - 0.46) / 0.10);
          const walkOut = phase > 0.92 ? 1 - smooth01((phase - 0.92) / 0.07) : 1;
          const presence = Math.min(walkIn, walkOut);
          const walkDist = (1 - presence) * 1.55;
          const isWalking = presence > 0.01 && presence < 0.99;
          const judgeWalkAmp = isWalking ? Math.sin(presence * Math.PI) : 0;

          const jx = st.x + fwdX * (0.82 + walkDist * 0.6) - sideX * (0.28 + walkDist * 0.9);
          const jz = st.z + fwdZ * (0.82 + walkDist * 0.6) - sideZ * (0.28 + walkDist * 0.9);
          const jp = project(jx, 0.58, jz);

          if (jp) {
            const ja = depthAlpha(jp.z) * Math.min(1, presence * 1.6) * stationOpacity;
            const inspecting = phase >= 0.52 && phase < 0.74;
            const scored = phase >= 0.74;
            const scanT = inspecting ? (phase - 0.52) / 0.22 : 0.5;
            const scanU = 0.5 + Math.sin(scanT * Math.PI * 2) * 0.22;
            const scanV = 0.5 - 0.30 * Math.cos(scanT * Math.PI * 2);
            const magTarget = inspecting ? canvasPoint(scanU, scanV) : null;

            const standFacing = st.facing + Math.PI + 0.28;
            const walkInAngle = Math.atan2(-fwdZ * 0.6 + sideZ * 0.9, -fwdX * 0.6 + sideX * 0.9);
            const walkOutAngle = walkInAngle + Math.PI;
            const judgeBodyAngle = phase > 0.92
              ? lerpAngle(standFacing, walkOutAngle, 1 - walkOut)
              : lerpAngle(walkInAngle, standFacing, smooth01((walkIn - 0.4) / 0.6));

            if (phase >= 0.53 && phase < 0.73) {
              const inspectLine = JUDGE_INSPECT_QUIPS[(i * 3 + cycleIdx * 2) % JUDGE_INSPECT_QUIPS.length];
              enqueueBubble(jx, 1.66, jz, inspectLine, false, ja, (phase - 0.53) / 0.20, -0.45, 0.35);
            } else if (phase >= 0.74 && phase < 0.97) {
              enqueueBubble(jx, 1.98, jz, art.verdict, art.win, ja, (phase - 0.74) / 0.23, -0.55, 0.40);
            }

            drawables.push({
              z: jp.z,
              render: () => {
                drawGroundShadow(jx, jz, 0.34, 0.27, ja);
                drawStickman({
                  x: jx,
                  yBase: 0,
                  z: jz,
                  angle: judgeBodyAngle,
                  headAngle: judgeBodyAngle + (inspecting ? (scanU - 0.5) * 0.45 : scored ? -0.18 : 0),
                  headPitch: inspecting ? (scanV - 0.45) * 0.75 : scored ? 0.16 : 0,
                  shirt: true,
                  isJudge: true,
                  gaitPhase: walkDist / 0.25 + i * 2.1,
                  walkAmp: judgeWalkAmp,
                  lean: inspecting ? 0.11 : 0,
                  weightShift: !isWalking ? Math.sin(t * 1.6 + i) * 0.4 : 0,
                  rightTarget: magTarget,
                  tool: scored ? 'scorecard' : inspecting ? 'magnifier' : 'none',
                  scoreText: art.scoreCard,
                  scoreWin: art.win,
                  alpha: ja,
                });

                if (scored && art.win) {
                  const ct = (phase - 0.74) / 0.25;
                  for (let c = 0; c < 2; c++) {
                    const dir = c === 0 ? 1 : -1;
                    const cx3 = st.x + fwdX * 0.55 + sideX * dir * (0.20 + ct * 0.48);
                    const cy3 = Math.max(0.14, 1.35 + ct * 1.15 - ct * ct * 3.3);
                    const cz3 = st.z + fwdZ * 0.55 + sideZ * dir * (0.20 + ct * 0.48);
                    const cp = project(cx3, cy3, cz3);
                    if (!cp) continue;
                    const spin = t * 7 + c * 2.1 + i;
                    const crx = cp.s * 0.14;
                    const cry = Math.max(2.2, crx * Math.abs(Math.cos(spin)));
                    const thick = Math.max(1.5, cp.s * 0.032);
                    ctx.save();
                    ctx.globalAlpha = ja;
                    ctx.translate(cp.sx, cp.sy);
                    ctx.rotate(0.35 * dir);
                    ctx.fillStyle = '#625f57';
                    ctx.beginPath();
                    ctx.ellipse(0, thick, crx + 1, cry + 1, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#f5dc8b';
                    ctx.strokeStyle = '#52504a';
                    ctx.lineWidth = Math.max(1.2, cp.s * 0.025);
                    ctx.beginPath();
                    ctx.ellipse(0, 0, crx, cry, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.restore();
                  }
                }
              },
            });
          }
        }
      }

      drawables.sort((a, b) => b.z - a.z);
      for (const item of drawables) item.render();

      // Render speech bubbles cleanly on top with foreground-priority de-overlapping so jokes stay crisp & readable!
      if (queuedBubbles.length > 0) {
        queuedBubbles.sort((a, b) => a.z - b.z);
        const placed: { cx: number; cy: number; hw: number; hh: number; item: QueuedBubble }[] = [];
        for (const b of queuedBubbles) {
          if (placed.length >= 10) break;
          const fontPx = Math.max(10, Math.min(15.5, b.scale * 0.185));
          const estHw = (b.text.length * fontPx * 0.29) + fontPx * 0.85;
          const estHh = fontPx * 1.05;
          let sy = b.sy;
          let cy = sy - estHh;
          let blocked = false;
          for (const prev of placed) {
            if (Math.abs(b.sx - prev.cx) < estHw + prev.hw + 6 && Math.abs(cy - prev.cy) < estHh + prev.hh + 4) {
              // Try stacking slightly higher once (great for Artist + Judge side-by-side banter!)
              const liftedSy = prev.cy - prev.hh - 6;
              const liftedCy = liftedSy - estHh;
              const collidesAgain = placed.some(
                p2 => Math.abs(b.sx - p2.cx) < estHw + p2.hw + 6 && Math.abs(liftedCy - p2.cy) < estHh + p2.hh + 4,
              );
              if (!collidesAgain && b.sy - liftedSy < estHh * 3.2 && liftedSy > 34) {
                sy = liftedSy;
                cy = liftedCy;
              } else {
                blocked = true;
              }
              break;
            }
          }
          if (!blocked) {
            placed.push({ cx: b.sx, cy, hw: estHw, hh: estHh, item: { ...b, sy } });
          }
        }
        // Paint back-to-front among accepted bubbles
        for (let k = placed.length - 1; k >= 0; k--) {
          const b = placed[k].item;
          drawSpeechBubble(ctx, b.sx, b.sy, b.scale, b.text, b.highlight, b.alpha, b.pop, b.tailShift);
        }
      }
    };

    const tick = (now: number) => {
      if (!document.hidden && !document.querySelector('dialog[open]')) {
        renderFrame(now);
      }
      raf = window.requestAnimationFrame(tick);
    };

    resize();
    raf = window.requestAnimationFrame(tick);

    window.addEventListener('resize', resize);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [playIntro]);

  return <canvas ref={canvasRef} className="landing-scene-3d" aria-hidden="true" />;
}
