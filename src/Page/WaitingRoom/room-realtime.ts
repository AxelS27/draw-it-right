import { reactionSymbols, type LiveMessage, type ReactionSymbol } from '../Room/rooms';

type ChatListener = (messages: LiveMessage[]) => void;
type ReactionListener = (sender: string, symbol: ReactionSymbol) => void;
type PresenceListener = (online: Set<string>) => void;

type RoomRealtimeChannel = {
  socket: WebSocket | null;
  messages: LiveMessage[];
  online: Set<string>;
  chatListeners: Set<ChatListener>;
  reactionListeners: Set<ReactionListener>;
  presenceListeners: Set<PresenceListener>;
};

const channels = new Map<string, RoomRealtimeChannel>();

function getChannel(code: string): RoomRealtimeChannel {
  let channel = channels.get(code);
  if (!channel) {
    channel = { socket: null, messages: [], online: new Set(), chatListeners: new Set(), reactionListeners: new Set(), presenceListeners: new Set() };
    channels.set(code, channel);
  }
  return channel;
}

function mergeMessages(existing: LiveMessage[], incoming: LiveMessage[]): LiveMessage[] {
  const seen = new Set(existing.map(m => m.id));
  const merged = [...existing];
  for (const msg of incoming) {
    if (!seen.has(msg.id)) {
      seen.add(msg.id);
      merged.push(msg);
    }
  }
  return merged.slice(-100);
}

/** Attach an open presence WebSocket to handle room chat and reactions without Firestore writes. */
export function attachPresenceSocket(code: string, socket: WebSocket): () => void {
  const channel = getChannel(code);
  channel.socket = socket;

  const onMessage = (event: MessageEvent) => {
    if (typeof event.data !== 'string') return;
    let payload: { type?: unknown; messages?: unknown; message?: unknown; sender?: unknown; symbol?: unknown; online?: unknown };
    try { payload = JSON.parse(event.data) as typeof payload; }
    catch { return; }

    if (payload.type === 'chat-history' && Array.isArray(payload.messages)) {
      const valid = payload.messages.filter((m): m is LiveMessage =>
        Boolean(m && typeof m === 'object' && typeof (m as LiveMessage).id === 'string' && typeof (m as LiveMessage).sender === 'string' && typeof (m as LiveMessage).text === 'string'),
      );
      channel.messages = mergeMessages(channel.messages, valid);
      channel.chatListeners.forEach(listener => listener(channel.messages));
    } else if (payload.type === 'chat' && payload.message && typeof payload.message === 'object') {
      const msg = payload.message as LiveMessage;
      if (typeof msg.id === 'string' && typeof msg.sender === 'string' && typeof msg.text === 'string') {
        channel.messages = mergeMessages(channel.messages, [msg]);
        channel.chatListeners.forEach(listener => listener(channel.messages));
      }
    } else if (payload.type === 'reaction' && typeof payload.sender === 'string' && reactionSymbols.includes(payload.symbol as ReactionSymbol)) {
      const sender = payload.sender;
      const symbol = payload.symbol as ReactionSymbol;
      channel.reactionListeners.forEach(listener => listener(sender, symbol));
    } else if (payload.type === 'presence-list' && Array.isArray(payload.online)) {
      channel.online = new Set(payload.online.filter((id): id is string => typeof id === 'string'));
      channel.presenceListeners.forEach(listener => listener(channel.online));
    }
  };

  socket.addEventListener('message', onMessage);
  return () => {
    socket.removeEventListener('message', onMessage);
    if (channel.socket === socket) channel.socket = null;
  };
}

export function watchRoomChat(code: string, onMessages: ChatListener): () => void {
  const channel = getChannel(code);
  channel.chatListeners.add(onMessages);
  onMessages(channel.messages);
  return () => { channel.chatListeners.delete(onMessages); };
}

export async function sendRoomChat(code: string, text: string): Promise<void> {
  const body = text.trim();
  if (!body || body.length > 160) throw new Error('Write a message under 160 characters.');
  const socket = channels.get(code)?.socket;
  if (!socket || socket.readyState !== WebSocket.OPEN) throw new Error('Reconnecting to room chat…');
  socket.send(JSON.stringify({ type: 'chat', text: body }));
}

export function watchRoomReactions(code: string, onReaction: ReactionListener): () => void {
  const channel = getChannel(code);
  channel.reactionListeners.add(onReaction);
  return () => { channel.reactionListeners.delete(onReaction); };
}

export function watchRoomPresence(code: string, onPresence: PresenceListener): () => void {
  const channel = getChannel(code);
  channel.presenceListeners.add(onPresence);
  onPresence(channel.online);
  return () => { channel.presenceListeners.delete(onPresence); };
}

export async function sendRoomReaction(code: string, symbol: ReactionSymbol): Promise<void> {
  const socket = channels.get(code)?.socket;
  if (!socket || socket.readyState !== WebSocket.OPEN) throw new Error('Reconnecting to room…');
  socket.send(JSON.stringify({ type: 'reaction', symbol }));
}
