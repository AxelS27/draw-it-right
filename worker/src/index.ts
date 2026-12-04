import { DurableObject } from 'cloudflare:workers';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { addLatePlayer, advance, applyEventChoice, createMatch, finishJudging, publicMatch, submit, type AttackType, type Match, type Prediction, type RoundEvent } from './engine';
import { changeFirestoreRoom, firestoreRoom, type RoomInfo } from './firestore-room';

interface Env {
  MATCHES: DurableObjectNamespace<MatchRoom>;
  WALLETS: DurableObjectNamespace<PlayerWallet>;
  FIREBASE_PROJECT_ID: string;
  ALLOWED_ORIGINS: string;
  INFERENCE_URL?: string;
  INFERENCE_SECRET?: string;
}
const jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
type RoomChatMessage = { id: string; sender: string; text: string; createdAt: number };
type PublicRoomSummary = { code: string; name: string; hostName: string; playerCount: number; capacity: number; rounds: number; timer: number; status: 'waiting' | 'started'; locked: boolean; lateJoin: boolean; updatedAt: number };
const REACTION_SYMBOLS = new Set(['👋', '😂', '🔥', '❤️', '🎉']);
const LOCKED_WALLET_BALANCES: Record<string, number> = { FBRkxAr7j9ZBo0DbHkctHbaTJtn1: 5201314 };

async function updateDirectory(env: Env, code: string, room: RoomInfo | null) {
  const dir = env.MATCHES.get(env.MATCHES.idFromName('__directory__'));
  await dir.fetch(new Request('https://internal/directory-sync', { method: 'POST', body: JSON.stringify({ code, room }) }));
}
const prices: Record<string, number> = {
  crown: 350, headphones: 250, bow: 150, shades: 200, glasses: 150, halo: 300, beanie: 250, party: 220, santa: 100,
  cat: 400, bunny: 400, robot: 450, bear: 400, blob: 350,
  rose: 100, lilac: 100, gold: 100, blue: 100, peach: 100, cream: 100, teal: 100, coral: 120, sky: 120, rainbow: 500,
  wink: 80, happy: 100, surprised: 80, sleepy: 90, cheeky: 120,
};

async function verify(token: string, projectId: string): Promise<string> {
  const { payload } = await jwtVerify(token, jwks, { issuer: `https://securetoken.google.com/${projectId}`, audience: projectId, algorithms: ['RS256'] });
  if (!payload.sub || typeof payload.auth_time !== 'number' || payload.auth_time > Date.now() / 1000) throw new Error('Invalid token');
  return payload.sub;
}
function error(message: string, status = 400): Response { return Response.json({ error: message }, { status }); }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin') ?? '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map(item => item.trim());
    if (origin && !allowed.includes(origin)) return error('Origin not allowed', 403);
    const cors = { 'Access-Control-Allow-Origin': origin || allowed[0] || '', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', Vary: 'Origin' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const fail = (message: string, status: number) => Response.json({ error: message }, { status, headers: cors });
    try {
      const url = new URL(request.url);
      if (url.pathname === '/health' && request.method === 'GET') {
        const configured = Boolean(env.INFERENCE_URL?.startsWith('https://') && env.INFERENCE_SECRET);
        // Only the laptop can request an end-to-end probe. Ordinary public health
        // checks don't send outbound traffic to the temporary tunnel.
        if (configured && request.headers.get('X-Inference-Secret') === env.INFERENCE_SECRET) {
          try {
            const upstream = await fetch(`${env.INFERENCE_URL!.replace(/\/$/, '')}/health`, {
              headers: { 'X-Inference-Secret': env.INFERENCE_SECRET! }, signal: AbortSignal.timeout(5000),
            });
            const body = await upstream.json() as { ok?: unknown; authorized?: unknown };
            return Response.json({ ok: true, inferenceConfigured: true, inferenceReady: upstream.ok && body.ok === true && body.authorized === true }, { headers: cors });
          } catch { return Response.json({ ok: true, inferenceConfigured: true, inferenceReady: false }, { headers: cors }); }
        }
        return Response.json({ ok: true, inferenceConfigured: configured }, { headers: cors });
      }
      if (url.pathname === '/admin/grant' && request.method === 'POST') {
        if (!env.INFERENCE_SECRET || request.headers.get('X-Inference-Secret') !== env.INFERENCE_SECRET) return fail('Forbidden', 403);
        const body = await request.json() as { uid?: unknown; balance?: unknown };
        if (typeof body.uid !== 'string' || !body.uid || typeof body.balance !== 'number' || !Number.isSafeInteger(body.balance) || body.balance < 0) return fail('Invalid grant', 400);
        const stub = env.WALLETS.get(env.WALLETS.idFromName(body.uid));
        const result = await stub.fetch(new Request('https://internal/grant', { method: 'POST', body: JSON.stringify({ balance: body.balance }) }));
        return new Response(result.body, { status: result.status, headers: { ...cors, 'Content-Type': 'application/json' } });
      }
      const route = /^\/rooms\/(\d{6})\/(presence|socket|submit|draft|event|rematch|next|drawing\/\d+\/[A-Za-z0-9_-]+)$/.exec(url.pathname);
      const socket = route?.[2] === 'socket' || route?.[2] === 'presence';
      const protocols = request.headers.get('Sec-WebSocket-Protocol')?.split(',').map(s => s.trim()) ?? [];
      const token = socket && protocols[0] === 'firebase' ? protocols[1] : request.headers.get('Authorization')?.replace(/^Bearer /, '');
      if (!token || token.length > 4096) return fail('Log in first', 401);
      const uid = await verify(token, env.FIREBASE_PROJECT_ID);
      if (url.pathname === '/wallet' || url.pathname === '/wallet/buy') {
        const stub = env.WALLETS.get(env.WALLETS.idFromName(uid));
        const headers = new Headers(request.headers); headers.set('X-Verified-Uid', uid);
        if (Object.hasOwn(LOCKED_WALLET_BALANCES, uid)) headers.set('X-Locked-Balance', String(LOCKED_WALLET_BALANCES[uid]));
        const result = await stub.fetch(new Request(request, { headers }));
        return new Response(result.body, { status: result.status, headers: { ...cors, 'Content-Type': 'application/json' } });
      }
      if (url.pathname === '/rooms/public' && request.method === 'GET') {
        const dir = env.MATCHES.get(env.MATCHES.idFromName('__directory__'));
        const result = await dir.fetch(new Request('https://internal/directory-list'));
        const { rooms = [], stale = true } = (await result.json()) as { rooms?: PublicRoomSummary[]; stale?: boolean };
        if (!stale || !rooms.length) {
          return Response.json({ rooms }, { headers: cors });
        }
        const verified = (await Promise.all(rooms.map(async item => {
          try {
            const live = await firestoreRoom(item.code, token, env.FIREBASE_PROJECT_ID);
            if (live.status === 'closed') {
              await updateDirectory(env, item.code, null);
              return null;
            }
            const nextCount = Object.keys(live.players).length;
            const nextStatus = live.status === 'started' ? 'started' : 'waiting';
            if (nextCount !== item.playerCount || live.locked !== item.locked || nextStatus !== item.status) {
              await updateDirectory(env, item.code, live);
            }
            return {
              ...item,
              name: live.options.name ?? '',
              hostName: live.players[live.host]?.username ?? item.hostName,
              playerCount: nextCount,
              capacity: live.options.capacity ?? item.capacity,
              rounds: live.options.rounds,
              timer: live.options.timer,
              status: nextStatus,
              locked: live.locked,
              lateJoin: Boolean(live.options.lateJoin),
            } satisfies PublicRoomSummary;
          } catch {
            await updateDirectory(env, item.code, null);
            return null;
          }
        }))).filter((room): room is PublicRoomSummary => room !== null);
        await dir.fetch(new Request('https://internal/directory-verified', { method: 'POST' }));
        return Response.json({ rooms: verified }, { headers: cors });
      }
      const dirSync = /^\/rooms\/(\d{6})\/directory$/.exec(url.pathname);
      if (dirSync && request.method === 'POST') {
        const code = dirSync[1]!;
        let room: RoomInfo | null = null;
        try {
          const fetched = await firestoreRoom(code, token, env.FIREBASE_PROJECT_ID);
          if (fetched.status !== 'closed') room = fetched;
        } catch { room = null; }
        await updateDirectory(env, code, room);
        return Response.json({ ok: true }, { headers: cors });
      }
      if (!route) return fail('Not found', 404);
      const code = route[1]!;
      const room = await firestoreRoom(code, token, env.FIREBASE_PROJECT_ID);
      if (!room.players[uid] || (route[2] === 'presence' ? !['waiting', 'started'].includes(room.status) : room.status !== 'started')) return fail('You are not in this room', 403);
      const headers = new Headers(request.headers);
      headers.set('X-Verified-Uid', uid);
      headers.set('X-Room-Info', encodeURIComponent(JSON.stringify(room)));
      if (socket) headers.set('X-Room-Token', token);
      const stub = env.MATCHES.get(env.MATCHES.idFromName(code));
      const result = await stub.fetch(new Request(request, { headers }));
      if (socket) return result;
      return new Response(result.body, { status: result.status, headers: { ...cors, 'Content-Type': 'application/json' } });
    } catch (failure) { return fail(failure instanceof Error ? failure.message : 'Request failed', 401); }
  },
};

export class MatchRoom extends DurableObject<Env> {
  private chatMessages: RoomChatMessage[] = [];
  private livePredictAt = new Map<string, number>();
  private async state(): Promise<Match | undefined> { return this.ctx.storage.get<Match>('state'); }
  private async schedule(match?: Match) {
    const grace = await this.ctx.storage.get<Record<string, number>>('disconnects') ?? {};
    const deadlines = Object.values(grace);
    if (match?.phase === 'final' && !await this.ctx.storage.get('roomClosed')) deadlines.push(Date.now() + (match.awarded.length === match.order.length ? 120000 : 60000));
    else if (match && match.phase !== 'final') deadlines.push(match.deadline);
    if (deadlines.length) await this.ctx.storage.setAlarm(Math.max(Date.now() + 1000, Math.min(...deadlines)));
    else await this.ctx.storage.deleteAlarm();
  }
  private async updateDisconnect(uid: string, deadline: number | null, expected?: number): Promise<boolean> {
    return this.ctx.storage.transaction(async storage => {
      const grace = await storage.get<Record<string, number>>('disconnects') ?? {};
      if (expected !== undefined && grace[uid] !== expected) return false;
      if (deadline === null) delete grace[uid];
      else grace[uid] = deadline;
      await storage.put('disconnects', grace);
      return true;
    });
  }
  private connected(uid: string, closing?: WebSocket): boolean {
    return this.ctx.getWebSockets().some(socket => {
      if (socket === closing || socket.readyState !== WebSocket.OPEN) return false;
      const attachment = socket.deserializeAttachment() as { uid?: string; kind?: string } | null;
      return attachment?.uid === uid && attachment.kind === 'presence';
    });
  }
  async webSocketError(socket: WebSocket) {
    try { socket.close(1011, 'Connection error'); } catch { /* Already disconnected. */ }
  }
  async webSocketClose(socket: WebSocket, code: number, reason: string) {
    const attachment = socket.deserializeAttachment() as { uid?: string; kind?: string } | null;
    try { socket.close(code === 1006 ? 1000 : code, reason); } catch { /* The client already disconnected. */ }
    if (attachment?.kind !== 'presence' || !attachment.uid || this.connected(attachment.uid, socket)) return;
    this.broadcastOnline(socket);
    await this.updateDisconnect(attachment.uid, Date.now() + 60000);
    await this.schedule(await this.state());
  }
  private onlineUids(closing?: WebSocket): string[] {
    const uids = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === closing || ws.readyState !== WebSocket.OPEN) continue;
      const attachment = ws.deserializeAttachment() as { uid?: string; kind?: string } | null;
      if (attachment?.kind === 'presence' && attachment.uid) uids.add(attachment.uid);
    }
    return [...uids];
  }
  private broadcastOnline(closing?: WebSocket) {
    this.broadcastPresence({ type: 'presence-list', online: this.onlineUids(closing) });
  }
  private broadcastPresence(payload: unknown) {
    const encoded = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as { uid?: string; kind?: string } | null;
      if (attachment?.kind !== 'presence' || ws.readyState !== WebSocket.OPEN) continue;
      try { ws.send(encoded); } catch { ws.close(1011, 'Disconnected'); }
    }
  }
  async webSocketMessage(socket: WebSocket, raw: string | ArrayBuffer) {
    const attachment = socket.deserializeAttachment() as { uid?: string; kind?: string } | null;
    if (attachment?.kind !== 'presence' || !attachment.uid || typeof raw !== 'string') return;
    let data: { type?: unknown; text?: unknown; symbol?: unknown };
    try { data = JSON.parse(raw) as { type?: unknown; text?: unknown; symbol?: unknown }; }
    catch { return; }
    if (data.type === 'chat' && typeof data.text === 'string') {
      const text = data.text.trim();
      if (!text || text.length > 160) return;
      const message: RoomChatMessage = { id: crypto.randomUUID(), sender: attachment.uid, text, createdAt: Date.now() };
      this.chatMessages = [...this.chatMessages, message].slice(-100);
      this.broadcastPresence({ type: 'chat', message });
    } else if (data.type === 'reaction' && typeof data.symbol === 'string' && REACTION_SYMBOLS.has(data.symbol)) {
      this.broadcastPresence({ type: 'reaction', sender: attachment.uid, symbol: data.symbol });
    }
  }
  private broadcast(match: Match) {
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as { uid?: string; kind?: string } | null;
      if (attachment?.kind === 'presence') continue;
      try { ws.send(JSON.stringify({ type: 'match', match: publicMatch(match, attachment?.uid) })); } catch { ws.close(1011, 'Disconnected'); }
    }
  }
  private async save(match: Match) {
    await this.ctx.storage.put('state', match);
    await this.schedule(match);
    this.broadcast(match);
  }
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/directory-list') {
      const directory = (await this.ctx.storage.get<Record<string, PublicRoomSummary>>('directory')) ?? {};
      const lastVerifiedAt = (await this.ctx.storage.get<number>('directoryVerifiedAt')) ?? 0;
      const now = Date.now();
      const rooms = Object.values(directory)
        .filter(item => now - item.updatedAt <= 45 * 60 * 1000)
        .sort((a, b) => (a.status === b.status ? b.playerCount - a.playerCount || b.updatedAt - a.updatedAt : a.status === 'waiting' ? -1 : 1));
      return Response.json({ rooms, stale: now - lastVerifiedAt >= 5000 });
    }
    if (url.pathname === '/directory-verified' && request.method === 'POST') {
      await this.ctx.storage.put('directoryVerifiedAt', Date.now());
      return Response.json({ ok: true });
    }
    if (url.pathname === '/directory-sync' && request.method === 'POST') {
      const { code, room } = (await request.json()) as { code: string; room: RoomInfo | null };
      await this.ctx.storage.transaction(async storage => {
        const directory = (await storage.get<Record<string, PublicRoomSummary>>('directory')) ?? {};
        const now = Date.now();
        for (const [key, item] of Object.entries(directory)) {
          if (now - item.updatedAt > 45 * 60 * 1000) delete directory[key];
        }
        const capacity = room?.options.capacity ?? 20;
        const lateJoin = Boolean(room?.options.lateJoin);
        if (!room || room.status === 'closed') {
          delete directory[code];
        } else {
          directory[code] = {
            code,
            name: room.options.name ?? '',
            hostName: room.players[room.host]?.username ?? 'Host',
            playerCount: Object.keys(room.players).length,
            capacity,
            rounds: room.options.rounds,
            timer: room.options.timer,
            status: room.status === 'started' ? 'started' : 'waiting',
            locked: room.locked,
            lateJoin,
            updatedAt: now,
          };
        }
        await storage.put('directory', directory);
      });
      return Response.json({ ok: true });
    }
    const uid = request.headers.get('X-Verified-Uid');
    if (!uid) return error('Unauthorized', 401);
    let match = await this.state();
    if (url.pathname.endsWith('/presence')) {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return error('WebSocket required');
      const token = request.headers.get('X-Room-Token');
      if (!token) return error('Missing login', 401);
      await this.ctx.storage.put(`token:${uid}`, token);
      await this.updateDisconnect(uid, null);
      await this.schedule(match);
      const pair = new WebSocketPair(); const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server); server.serializeAttachment({ uid, kind: 'presence' });
      if (this.chatMessages.length) {
        try { server.send(JSON.stringify({ type: 'chat-history', messages: this.chatMessages })); } catch { /* Ignore closed socket. */ }
      }
      this.broadcastOnline();
      return new Response(null, { status: 101, webSocket: client, headers: { 'Sec-WebSocket-Protocol': 'firebase' } });
    }
    if (!match && url.pathname.endsWith('/socket')) {
      const room = JSON.parse(decodeURIComponent(request.headers.get('X-Room-Info') ?? '')) as RoomInfo;
      match = await this.ctx.storage.transaction(async storage => {
        const existing = await storage.get<Match>('state');
        if (existing) return existing;
        const nextSession = (await storage.get<number>('nextSession')) ?? 1;
        const initial = createMatch(room.players, room.joinOrder, room.options.rounds, room.options.timer, room.options.doublePoints, Date.now(), nextSession);
        await storage.put('state', initial);
        await storage.put('roomToken', request.headers.get('X-Room-Token'));
        await storage.setAlarm(initial.deadline);
        if (this.env.INFERENCE_URL?.startsWith('https://') && this.env.INFERENCE_SECRET) {
          this.ctx.waitUntil(
            fetch(`${this.env.INFERENCE_URL.replace(/\/$/, '')}/predict`, {
              headers: { 'X-Inference-Secret': this.env.INFERENCE_SECRET },
              signal: AbortSignal.timeout(4000),
            }).catch(() => undefined),
          );
        }
        return initial;
      });
    }
    if (match && !match.players[uid] && url.pathname.endsWith('/socket')) {
      const room = JSON.parse(decodeURIComponent(request.headers.get('X-Room-Info') ?? '')) as RoomInfo;
      if (room.options.lateJoin && room.players[uid] && match.phase !== 'final') {
        const joined = await this.ctx.storage.transaction(async storage => {
          const latest = await storage.get<Match>('state');
          if (!latest || latest.players[uid] || latest.phase === 'final') return latest ?? null;
          const next = addLatePlayer(latest, uid, room.players[uid]!);
          if (!next.added) return latest;
          await storage.put('state', next.match);
          return next.match;
        });
        if (joined) { match = joined; this.broadcast(match); }
      }
    }
    if (!match || !match.players[uid]) return error('Match not found', 404);
    if (url.pathname.endsWith('/socket')) {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return error('WebSocket required');
      const matchToken = request.headers.get('X-Room-Token');
      if (matchToken) await this.ctx.storage.put(`token:${uid}`, matchToken);
      const pair = new WebSocketPair(); const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server); server.serializeAttachment({ uid });
      server.send(JSON.stringify({ type: 'match', match: publicMatch(match, uid) }));
      return new Response(null, { status: 101, webSocket: client, headers: { 'Sec-WebSocket-Protocol': 'firebase' } });
    }
    const drawing = /^\/rooms\/\d{6}\/drawing\/(\d+)\/([A-Za-z0-9_-]+)$/.exec(url.pathname);
    if (drawing && request.method === 'GET') {
      const round = Number(drawing[1]); const owner = drawing[2]!;
      if (round < 1 || round > match.results.length || !match.players[owner]) return error('Drawing not available', 404);
      return Response.json({ image: await this.ctx.storage.get<string>(`image:${match.session}:${round}:${owner}`) ?? '' });
    }
    if (url.pathname.endsWith('/next') && request.method === 'POST') {
      const room = JSON.parse(decodeURIComponent(request.headers.get('X-Room-Info') ?? '')) as RoomInfo;
      if (room.host !== uid) return error('Only the host can advance the stage', 403);
      const next = await this.ctx.storage.transaction(async storage => {
        const latest = await storage.get<Match>('state');
        if (!latest || (latest.phase !== 'results' && latest.phase !== 'leaderboard')) return null;
        const now = Date.now();
        return advance({ ...latest, deadline: now }, now);
      });
      if (!next) return error('Cannot advance right now', 409);
      await this.save(next);
      if (next.phase === 'final') await this.award(next);
      return Response.json({ ok: true });
    }
    if (url.pathname.endsWith('/rematch') && request.method === 'POST') {
      const room = JSON.parse(decodeURIComponent(request.headers.get('X-Room-Info') ?? '')) as RoomInfo;
      if (room.host !== uid) return error('Only the host can start a rematch', 403);
      const cleared = await this.ctx.storage.transaction(async storage => {
        const latest = await storage.get<Match>('state');
        if (!latest || latest.phase !== 'final') return false;
        await storage.put('nextSession', latest.session + 1);
        await storage.delete('state');
        await storage.delete('roomClosed');
        await storage.deleteAlarm();
        const imageKeys = [...(await storage.list({ prefix: 'image:' })).keys()];
        for (let i = 0; i < imageKeys.length; i += 128) {
          await storage.delete(imageKeys.slice(i, i + 128));
        }
        return true;
      });
      if (!cleared) return error('Match is not finished yet', 409);
      return Response.json({ ok: true });
    }
    if (url.pathname.endsWith('/event') && request.method === 'POST') {
      const body = await request.json() as { kind?: unknown; attack?: unknown; roundEvent?: unknown };
      const choice = body.kind === 'sabotage' && typeof body.attack === 'string'
        ? { kind: 'sabotage' as const, attack: body.attack as AttackType }
        : body.kind === 'round_chaos' && typeof body.roundEvent === 'string'
          ? { kind: 'round_chaos' as const, roundEvent: body.roundEvent as Exclude<RoundEvent, 'normal'> }
          : null;
      if (!choice) return error('Invalid event choice');
      const result = await this.ctx.storage.transaction(async storage => {
        const latest = await storage.get<Match>('state');
        if (!latest) return null;
        const next = applyEventChoice(latest, uid, choice);
        if (!next.accepted) return null;
        await storage.put('state', next.match);
        return next.match;
      });
      if (!result) return error('Event choice unavailable', 409);
      this.broadcast(result);
      return Response.json({ ok: true });
    }
    if ((url.pathname.endsWith('/submit') || url.pathname.endsWith('/draft')) && request.method === 'POST') {
      if (Number(request.headers.get('Content-Length') ?? 0) > 190000) return error('Drawing is too large (max 135 KB)', 413);
      const raw = await request.text();
      if (raw.length > 190000) return error('Drawing is too large (max 135 KB)', 413);
      const body = JSON.parse(raw) as { image?: unknown };
      const emptyDraft = url.pathname.endsWith('/draft') && body.image === null;
      if (!emptyDraft) {
        if (typeof body.image !== 'string' || body.image.length > 180000) return error('Invalid drawing (max 135 KB)');
        const isWebp = body.image.startsWith('data:image/webp;base64,');
        const isJpeg = body.image.startsWith('data:image/jpeg;base64,');
        if ((!isWebp && !isJpeg) || (isJpeg && body.image.length < 2500) || (isWebp && body.image.length < 200)) return error('Invalid drawing (max 135 KB)');
        const b64 = body.image.slice(body.image.indexOf(',') + 1);
        if (!/^[A-Za-z0-9+/=]+$/.test(b64)) return error('Invalid drawing encoding');
        const bytes = atob(b64);
        if (isJpeg) {
          if (bytes.charCodeAt(0) !== 255 || bytes.charCodeAt(1) !== 216 || bytes.charCodeAt(2) !== 255 || bytes.charCodeAt(bytes.length - 2) !== 255 || bytes.charCodeAt(bytes.length - 1) !== 217) return error('Invalid JPEG drawing');
        } else if (bytes.length < 12 || bytes.slice(0, 4) !== 'RIFF' || bytes.slice(8, 12) !== 'WEBP') {
          return error('Invalid WebP drawing');
        }
      }
      if (url.pathname.endsWith('/draft')) {
        let currentMatch: Match | null = null;
        const saved = await this.ctx.storage.transaction(async storage => {
          const latest = await storage.get<Match>('state');
          if (!latest || latest.phase !== 'drawing' || Date.now() >= latest.deadline || latest.submitted[uid]) return false;
          currentMatch = latest;
          if (emptyDraft) await storage.delete(`image:${latest.session}:${latest.round}:${uid}`);
          else await storage.put(`image:${latest.session}:${latest.round}:${uid}`, body.image);
          return true;
        });
        if (!saved || !currentMatch) return error('Drawing time has ended', 409);
        const matchSnapshot = currentMatch as Match;
        if (emptyDraft || typeof body.image !== 'string' || !this.env.INFERENCE_URL || !this.env.INFERENCE_SECRET || !this.env.INFERENCE_URL.startsWith('https://')) {
          return Response.json({ saved: true, prediction: null });
        }
        const now = Date.now();
        if (now - (this.livePredictAt.get(uid) ?? 0) < 1500) {
          return Response.json({ saved: true, prediction: null });
        }
        this.livePredictAt.set(uid, now);
        try {
          const inferenceResponse = await fetch(`${this.env.INFERENCE_URL.replace(/\/$/, '')}/predict`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Inference-Secret': this.env.INFERENCE_SECRET },
            body: JSON.stringify({ prompt: matchSnapshot.prompt, images: [body.image] }),
            signal: AbortSignal.timeout(4000),
          });
          if (!inferenceResponse.ok) return Response.json({ saved: true, prediction: null });
          const parsed = await inferenceResponse.json() as { predictions?: Array<{ class: string; confidence: number; targetConfidence: number } | null> };
          const row = parsed.predictions?.[0];
          if (!row) return Response.json({ saved: true, prediction: null });
          const correct = row.class.toLowerCase() === matchSnapshot.prompt.toLowerCase();
          const multiplier = (matchSnapshot.roundEvent === 'double_points' || (matchSnapshot.round === matchSnapshot.rounds && matchSnapshot.doublePoints)) ? 2 : 1;
          const precisionBonus = matchSnapshot.roundEvent === 'precision' && row.confidence >= 0.85 ? 400 : 0;
          const points = ((correct ? 500 : 0) + Math.round(1000 * row.targetConfidence) + precisionBonus) * multiplier;
          return Response.json({ saved: true, prediction: { class: row.class, confidence: row.confidence, targetConfidence: row.targetConfidence, points } });
        } catch {
          return Response.json({ saved: true, prediction: null });
        }
      }
      if (emptyDraft) return error('A blank drawing cannot be submitted');
      const result = await this.ctx.storage.transaction(async storage => {
        const latest = await storage.get<Match>('state');
        if (!latest) return null;
        const next = submit(latest, uid, Date.now());
        if (!next.accepted) return null;
        await storage.put(`image:${latest.session}:${latest.round}:${uid}`, body.image);
        await storage.put('state', next.match);
        return next.match;
      });
      if (!result) return error('Submission closed or already sent', 409);
      this.broadcast(result);
      return Response.json({ accepted: true });
    }
    return error('Not found', 404);
  }
  private async expireDisconnects() {
    const code = this.ctx.id.name;
    if (!code) return;
    const grace = await this.ctx.storage.get<Record<string, number>>('disconnects') ?? {};
    for (const [uid, deadline] of Object.entries(grace).filter(([, time]) => time <= Date.now()).slice(0, 2)) {
      if (this.connected(uid)) { await this.updateDisconnect(uid, null, deadline); continue; }
      try {
        const token = await this.ctx.storage.get<string>(`token:${uid}`);
        if (!token || !await changeFirestoreRoom(code, token, this.env.FIREBASE_PROJECT_ID, uid, false, () => !this.connected(uid))) throw new Error('Retry disconnect');
        if (await this.updateDisconnect(uid, null, deadline) && !this.connected(uid)) await this.ctx.storage.delete(`token:${uid}`);
      } catch { await this.updateDisconnect(uid, Date.now() + 10000, deadline); }
    }
  }
  private async finishRoom(match: Match) {
    const code = this.ctx.id.name;
    if (!code || match.awarded.length < match.order.length) return;
    if (await this.ctx.storage.get('roomClosed')) { await this.schedule(match); return; }
    try {
      const tokens = [await this.ctx.storage.get<string>('roomToken'), ...await Promise.all(match.order.slice(0, 3).map(uid => this.ctx.storage.get<string>(`token:${uid}`)))];
      let room: RoomInfo | undefined;
      for (const token of new Set(tokens.filter((value): value is string => Boolean(value)))) {
        try { room = await firestoreRoom(code, token, this.env.FIREBASE_PROJECT_ID); break; } catch { /* Use another player's refreshed token. */ }
      }
      if (!room) throw new Error('No current room token');
      if (room.status === 'closed') { await this.ctx.storage.put('roomClosed', true); await this.schedule(match); return; }
      const hostToken = await this.ctx.storage.get<string>(`token:${room.host}`);
      if (!hostToken || !await changeFirestoreRoom(code, hostToken, this.env.FIREBASE_PROJECT_ID, room.host, true)) throw new Error('Host is unavailable');
      await updateDirectory(this.env, code, null).catch(() => undefined);
      await this.ctx.storage.put('roomClosed', true);
      await this.schedule(match);
    } catch { await this.ctx.storage.setAlarm(Date.now() + 60000); }
  }
  async alarm() {
    await this.expireDisconnects();
    let match = await this.state();
    if (!match) { await this.schedule(); return; }
    if (match.phase === 'final') {
      if (match.awarded.length < match.order.length) await this.award(match);
      else await this.finishRoom(match);
      return;
    }
    const token = await this.ctx.storage.get<string>('roomToken');
    if (token) {
      try {
        const code = this.ctx.id.name;
        if (code && (await firestoreRoom(code, token, this.env.FIREBASE_PROJECT_ID)).status !== 'started') return;
      } catch { await this.ctx.storage.setAlarm(Date.now() + 10000); return; }
    }
    match = await this.state();
    if (!match || match.phase === 'final') return;
    if (match.phase === 'drawing' && Date.now() >= match.deadline) {
      let updated = match;
      for (const uid of match.order) {
        if (updated.submitted[uid]) continue;
        if (await this.ctx.storage.get(`image:${match.session}:${match.round}:${uid}`)) updated = submit(updated, uid, match.deadline - 1).match;
      }
      if (updated !== match) { match = updated; await this.ctx.storage.put('state', match); }
    }
    if (match.phase === 'judging' && Date.now() >= match.deadline) {
      try {
        const predictions = await this.predict(match);
        const latest = await this.state();
        if (latest?.phase === 'judging' && latest.session === match.session && latest.round === match.round) {
          await this.save(finishJudging(latest, predictions, Date.now()));
        }
      } catch (failure) {
        console.error('Inference failed, retrying', failure);
        const latest = await this.state();
        if (latest?.phase === 'judging') await this.save({ ...latest, deadline: Date.now() + 5000 });
      }
      return;
    }
    const next = advance(match, Date.now());
    if (next !== match) await this.save(next);
    else await this.schedule(match);
    if (next.phase === 'final') await this.award(next);
  }
  private async predict(match: Match): Promise<Record<string, Prediction>> {
    const ids = match.order.filter(uid => match.submitted[uid]);
    if (!ids.length) return {};
    if (!this.env.INFERENCE_URL || !this.env.INFERENCE_SECRET || !this.env.INFERENCE_URL.startsWith('https://')) throw new Error('Inference service not configured');
    const images = await Promise.all(ids.map(uid => this.ctx.storage.get<string>(`image:${match.session}:${match.round}:${uid}`)));
    if (images.some(image => !image)) throw new Error('Submitted image missing');
    const endpoint = `${this.env.INFERENCE_URL.replace(/\/$/, '')}/predict`;
    // Keep every chunk safely under Vercel's 4.5 MB request body limit and <= 20 images.
    const MAX_CHUNK_IMAGES = 20;
    const MAX_CHUNK_BYTES = 3_200_000;
    const chunks: string[][] = [];
    let currentChunk: string[] = [];
    let currentBytes = 0;
    for (const image of images as string[]) {
      const imageBytes = image.length + 4;
      if (currentChunk.length >= MAX_CHUNK_IMAGES || (currentChunk.length > 0 && currentBytes + imageBytes > MAX_CHUNK_BYTES)) {
        chunks.push(currentChunk);
        currentChunk = [];
        currentBytes = 0;
      }
      currentChunk.push(image);
      currentBytes += imageBytes;
    }
    if (currentChunk.length) chunks.push(currentChunk);
    const chunkRows = await Promise.all(chunks.map(async batch => {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Inference-Secret': this.env.INFERENCE_SECRET! },
        body: JSON.stringify({ prompt: match.prompt, images: batch }), signal: AbortSignal.timeout(90000),
      });
      if (!response.ok) throw new Error(`Inference HTTP ${response.status}`);
      const body = await response.json() as { predictions?: unknown };
      if (!Array.isArray(body.predictions) || body.predictions.length !== batch.length) throw new Error('Invalid inference response');
      return body.predictions as unknown[];
    }));
    const predictions: Record<string, Prediction> = {};
    const rows = chunkRows.flat();
    ids.forEach((uid, i) => {
      const value: unknown = rows[i];
      if (value === null) { predictions[uid] = null; return; }
      if (typeof value !== 'object' || value === null || !('class' in value) || !('confidence' in value) || !('targetConfidence' in value) ||
        typeof value.class !== 'string' || typeof value.confidence !== 'number' || typeof value.targetConfidence !== 'number' ||
        !Number.isFinite(value.confidence) || !Number.isFinite(value.targetConfidence) || value.confidence < 0 || value.confidence > 1 || value.targetConfidence < 0 || value.targetConfidence > 1) throw new Error('Invalid prediction');
      predictions[uid] = { class: value.class, confidence: value.confidence, targetConfidence: value.targetConfidence };
    });
    return predictions;
  }
  private async award(match: Match) {
    const roomCode = this.ctx.id.name;
    if (!roomCode) return;
    const awarded = new Set(match.awarded);
    for (const uid of match.order) {
      if (awarded.has(uid)) continue;
      try {
        const stub = this.env.WALLETS.get(this.env.WALLETS.idFromName(uid));
        const headers: Record<string, string> = Object.hasOwn(LOCKED_WALLET_BALANCES, uid) ? { 'X-Locked-Balance': String(LOCKED_WALLET_BALANCES[uid]) } : {};
        const response = await stub.fetch(new Request('https://internal/award', { method: 'POST', headers, body: JSON.stringify({ roomCode: `${roomCode}:${match.session}`, amount: match.awards[uid] ?? 0 }) }));
        if (!response.ok) throw new Error('Wallet unavailable');
        awarded.add(uid);
      } catch { /* Retry remaining awards, idempotently. */ }
    }
    if (awarded.size !== match.awarded.length) await this.save({ ...match, awarded: [...awarded] });
    if (awarded.size < match.order.length) await this.ctx.storage.setAlarm(Date.now() + 60000);
    else await this.schedule({ ...match, awarded: [...awarded] });
  }
}

export class PlayerWallet extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const lockedHeader = request.headers.get('X-Locked-Balance');
    const lockedBalance = lockedHeader !== null && Number.isSafeInteger(Number(lockedHeader))
      ? Number(lockedHeader)
      : (this.ctx.id.name && Object.hasOwn(LOCKED_WALLET_BALANCES, this.ctx.id.name) ? LOCKED_WALLET_BALANCES[this.ctx.id.name]! : null);
    const balance = lockedBalance ?? (await this.ctx.storage.get<number>('balance') ?? 0);
    const owned = await this.ctx.storage.get<string[]>('owned') ?? [];
    if (url.pathname === '/award' && request.method === 'POST') {
      const body = await request.json() as { roomCode: string; amount: number };
      if (!/^\d{6}:\d+$/.test(body.roomCode) || !Number.isInteger(body.amount) || body.amount < 0 || body.amount > 500) return error('Invalid award');
      if (lockedBalance !== null) return Response.json({ balance: lockedBalance });
      const updated = await this.ctx.storage.transaction(async storage => {
        if (await storage.get(`award:${body.roomCode}`)) return await storage.get<number>('balance') ?? 0;
        const current = await storage.get<number>('balance') ?? 0;
        await storage.put(`award:${body.roomCode}`, true);
        await storage.put('balance', current + body.amount);
        return current + body.amount;
      });
      return Response.json({ balance: updated });
    }
    if (url.pathname === '/grant' && request.method === 'POST') {
      const body = await request.json() as { balance: number };
      if (!Number.isSafeInteger(body.balance) || body.balance < 0) return error('Invalid balance');
      await this.ctx.storage.put('balance', body.balance);
      return Response.json({ balance: body.balance, owned });
    }
    if (!request.headers.get('X-Verified-Uid')) return error('Unauthorized', 401);
    if (url.pathname === '/wallet' && request.method === 'GET') return Response.json({ balance, owned });
    if (url.pathname === '/wallet/buy' && request.method === 'POST') {
      const body = await request.json() as { item?: string };
      const item = body.item;
      if (typeof item !== 'string' || !Object.hasOwn(prices, item)) return error('Unknown item');
      const purchase = await this.ctx.storage.transaction(async storage => {
        const current = lockedBalance ?? (await storage.get<number>('balance') ?? 0);
        const inventory = await storage.get<string[]>('owned') ?? [];
        if (inventory.includes(item)) return { balance: current, owned: inventory };
        if (lockedBalance === null && current < prices[item]!) return null;
        const nextBalance = lockedBalance ?? (current - prices[item]!);
        const next = { balance: nextBalance, owned: [...inventory, item] };
        if (lockedBalance === null) await storage.put('balance', next.balance);
        await storage.put('owned', next.owned);
        return next;
      });
      return purchase ? Response.json(purchase) : error('Not enough coins');
    }
    return error('Not found', 404);
  }
}
