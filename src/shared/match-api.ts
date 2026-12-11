import { auth } from './firebase';
import type { Profile } from '../Page/Profile/profile';

export type RoundEvent = 'normal' | 'speed_blitz' | 'double_points' | 'no_undo' | 'fat_brush' | 'precision' | 'upside_down' | 'shake' | 'tiny_brush' | 'ghost_ink' | 'mirror_x' | 'line_only' | 'one_line';
export type AttackType = 'upside_down' | 'shake' | 'no_undo' | 'tiny_brush' | 'ghost_ink' | 'mirror_x' | 'line_only' | 'one_line';
export type EventOfferKind = 'sabotage' | 'round_chaos';
export type ActiveAttack = { type: AttackType; from: string };
export type EventAnnouncement = { round: number; from: string; kind: EventOfferKind; detail: string; at?: number };
export type MatchEntry = { points: number; submitted: boolean; prediction: string; confidence?: number; coins: number };
export type MatchResult = { round: number; prompt: string; entries: Record<string, MatchEntry> };
export type MatchState = {
  session: number; phase: 'reveal' | 'drawing' | 'judging' | 'results' | 'leaderboard' | 'final'; round: number; prompt: string; deadline: number;
  serverNow: number; rounds: number; timer: number; doublePoints: boolean; roundEvent?: RoundEvent; judgingMode?: 'model'; players: Record<string, Profile>;
  order: string[]; scores: Record<string, number>; submissions: string[]; results: MatchResult[];
  awards: Record<string, number>; rewardsComplete: boolean;
  myEventOffer?: EventOfferKind | null; myAttack?: ActiveAttack | null; eventLog?: EventAnnouncement[];
};
export type Wallet = { balance: number; owned: string[] };
export type PublicRoomSummary = {
  code: string; name: string; hostName: string; playerCount: number; capacity: number;
  rounds: number; timer: number; status: 'waiting' | 'started'; locked: boolean; lateJoin: boolean; updatedAt: number;
};
// The Worker URL is public. Keep production usable when a Vercel build omits the optional override.
export const matchApi = import.meta.env.VITE_MATCH_API_URL?.trim() || (typeof location !== 'undefined' && location.hostname === 'localhost' ? 'http://localhost:8787' : 'https://draw-it-right-match.farrellaxel2006.workers.dev');

async function token(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Log in to continue.');
  return user.getIdToken();
}
export async function matchRequest<T>(path: string, body?: object, options?: { signal?: AbortSignal; timeoutMs?: number }): Promise<T> {
  if (!matchApi) throw new Error('Match server is not configured for this site.');
  const controller = options?.timeoutMs || options?.signal ? new AbortController() : null;
  const onAbort = () => controller?.abort();
  options?.signal?.addEventListener('abort', onAbort, { once: true });
  const timer = options?.timeoutMs ? setTimeout(() => controller?.abort(), options.timeoutMs) : null;
  try {
    const response = await fetch(`${matchApi}${path}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${await token()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: controller?.signal });
    const result: unknown = await response.json();
    if (!response.ok) throw new Error(result && typeof result === 'object' && 'error' in result ? String(result.error) : 'Match server unavailable.');
    return result as T;
  } finally {
    if (timer) clearTimeout(timer);
    options?.signal?.removeEventListener('abort', onAbort);
  }
}
async function openRoomSocket(code: string, endpoint: 'socket' | 'presence'): Promise<WebSocket> {
  if (!matchApi) throw new Error('Match server is not configured for this site.');
  const url = new URL(`${matchApi}/rooms/${code}/${endpoint}`);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return new WebSocket(url, ['firebase', await token()]);
}
export const openMatchSocket = (code: string) => openRoomSocket(code, 'socket');
export const openPresenceSocket = (code: string) => openRoomSocket(code, 'presence');
export async function fetchPublicRooms(): Promise<PublicRoomSummary[]> {
  const res = await matchRequest<{ rooms?: PublicRoomSummary[] }>('/rooms/public', undefined, { timeoutMs: 6000 });
  return Array.isArray(res.rooms) ? res.rooms : [];
}
export function syncPublicRoom(code: string) {
  if (!matchApi || !auth.currentUser) return;
  void matchRequest(`/rooms/${code}/directory`, {}, { timeoutMs: 5000 }).catch(() => undefined);
}
