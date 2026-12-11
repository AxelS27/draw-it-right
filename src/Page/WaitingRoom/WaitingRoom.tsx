import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Copy, Crown, Link, LockKeyhole, MessageCircle, QrCode, Settings2, UnlockKeyhole, Users, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { AvatarPreview } from '../Profile/AvatarPreview';
import { roomError, type LiveMessage, type Room, type RoomOptions } from '../Room/rooms';
import { sendRoomChat, watchRoomChat, watchRoomPresence } from './room-realtime';
import { RoomChat, useUnreadChat, type ChatMessage } from './RoomChat';
import { RoomReactions } from './RoomReactions';
import { nextHost } from '../Room/room-order';
import { matchRequest } from '../../shared/match-api';
import { useAudioScene } from '../Settings/useAudio';
import './waiting-room.css';

type Props = { room: Room; uid: string; code: string; duration: string; busy: boolean; locking?: boolean; hidden?: boolean; notice: string; onEdit: () => void; onCopy: (value: string, label: string) => Promise<void>; onAction: (action: 'settings' | 'lock' | 'start' | 'leave' | 'kick' | 'ban' | 'transfer' | 'close', value?: RoomOptions | string) => void };
export function WaitingRoom({ room, uid, code, duration, busy, locking = false, hidden = false, notice, onEdit, onCopy, onAction }: Props) {
  useAudioScene('waiting', 1);
  useEffect(() => { void matchRequest('/health').catch(() => undefined); }, []);
  const playerDialog = useRef<HTMLDialogElement>(null);
  const qrDialog = useRef<HTMLDialogElement>(null);
  const chatDialog = useRef<HTMLDialogElement>(null);
  const qrButton = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [onlineUids, setOnlineUids] = useState<Set<string>>(() => new Set());
  const [roomLogs, setRoomLogs] = useState<{ id: string; text: string; at: number }[]>([]);
  const [chatError, setChatError] = useState('');
  const prevPlayers = useRef<Record<string, typeof room.players[string]> | null>(null);
  const logSeq = useRef(0);
  const players = Object.entries(room.players).sort(([a], [b]) => a === room.host ? -1 : b === room.host ? 1 : 0);
  const count = players.length;
  const isHost = uid === room.host;
  const inviteUrl = `${window.location.origin}/room/${code}`;
  const localInvite = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  function closeQr() { qrDialog.current?.close(); qrButton.current?.focus(); }
  async function send(text: string) {
    try { await sendRoomChat(code, text); setChatError(''); }
    catch (error) { throw new Error(roomError(error)); }
  }
  const chatMessages: ChatMessage[] = useMemo(() => {
    const items = [
      ...messages.map((message, idx) => ({
        at: message.createdAt ?? idx,
        order: idx,
        msg: { id: message.id, author: room.players[message.sender]?.username ?? 'Former player', text: message.text, isYou: message.sender === uid, senderId: message.sender } satisfies ChatMessage,
      })),
      ...roomLogs.map((entry, idx) => ({
        at: entry.at,
        order: messages.length + idx,
        msg: { id: entry.id, author: '🚪 Room', text: entry.text, sample: true } satisfies ChatMessage,
      })),
    ];
    return items.sort((a, b) => a.at - b.at || a.order - b.order).map(item => item.msg);
  }, [messages, roomLogs, room.players, uid]);
  const { unread, openChat, closeChat, onDialogClose } = useUnreadChat(chatMessages, chatDialog);

  useEffect(() => watchRoomChat(code, setMessages), [code]);
  useEffect(() => watchRoomPresence(code, setOnlineUids), [code]);
  useEffect(() => {
    if (!prevPlayers.current) {
      prevPlayers.current = room.players;
      return;
    }
    const previous = prevPlayers.current;
    const additions: { id: string; text: string; at: number }[] = [];
    const now = Date.now();
    for (const [id, player] of Object.entries(room.players)) {
      if (!(id in previous)) additions.push({ id: `room-join-${logSeq.current++}`, text: `${player.username} joined the room.`, at: now });
    }
    for (const [id, player] of Object.entries(previous)) {
      if (!(id in room.players)) additions.push({ id: `room-leave-${logSeq.current++}`, text: `${player.username} left the room.`, at: now });
    }
    prevPlayers.current = room.players;
    if (additions.length) setRoomLogs(current => [...current.slice(-40), ...additions]);
  }, [room.players]);

  useEffect(() => {
    if (selected && room.players[selected]) playerDialog.current?.showModal();
    else { playerDialog.current?.close(); if (selected) setSelected(null); }
  }, [selected, room.players]);

  const selectedProfile = selected ? room.players[selected] : null;
  const leave = () => { if (!busy && (!isHost || count === 1 || window.confirm(`Leave room? ${room.players[nextHost(room.joinOrder, uid) ?? '']?.username ?? 'The next player'} will become host.`))) onAction('leave'); };
  return <main className="waiting-page" hidden={hidden}>
    <div className="waiting-top">
      <div className="waiting-room-name"><button type="button" className="waiting-icon-button" aria-label="Leave room and return to lobby" onClick={leave}><ArrowLeft size={20}/></button><div><span>ROOM {room.status === 'started' ? '· MATCH STARTED' : '· WAITING FOR PLAYERS'}</span><h1 title={room.options.name || 'The doodle club'}>{room.options.name || 'The doodle club'}</h1></div></div>
      <div className="waiting-invite"><div><span>ROOM CODE</span><strong>{code}</strong></div><button type="button" className="waiting-icon-button" aria-label="Copy code" onClick={() => void onCopy(code, 'Code')}><Copy size={18}/></button><button type="button" className="waiting-icon-button waiting-copy-link" aria-label="Copy invite link" onClick={() => void onCopy(inviteUrl, 'Invite link')}><Link size={18}/></button><button ref={qrButton} type="button" className="waiting-icon-button" aria-label="Show invite QR code" aria-haspopup="dialog" onClick={() => qrDialog.current?.showModal()}><QrCode size={20}/></button></div>
    </div>
    <p className="waiting-preview-note">{room.status === 'started' ? 'Match started. Live drawing and scoring are not available yet.' : room.locked ? 'Room locked. New players cannot join.' : 'Share the code or invite link to bring friends in.'}</p>
    <div className="waiting-layout waiting-live-layout"><div className="waiting-player-column"><section className="waiting-crew" aria-labelledby="waiting-crew-title">
      <div className="waiting-crew-heading"><h2 id="waiting-crew-title"><Users size={18}/><span>{count}<small> / {room.options.capacity} players</small></span></h2>{isHost && room.status === 'waiting' && <button type="button" className="waiting-icon-button" disabled={locking} aria-label={room.locked ? 'Unlock room' : 'Lock room'} aria-pressed={room.locked} onClick={() => onAction('lock')}>{room.locked ? <LockKeyhole size={17}/> : <UnlockKeyhole size={17}/>}</button>}</div>
      <div className="waiting-settings-strip" aria-label="Room settings">
        <strong className="waiting-settings-label">Room settings</strong>
        <span>{room.options.rounds} {room.options.rounds === 1 ? 'round' : 'rounds'}</span>
        <span>{duration}</span>
        <span>{room.options.doublePoints ? '2× finale' : '1× finale'}</span>
        <span>{room.options.reactions ? 'Reactions on' : 'Reactions off'}</span>
        <span>{room.options.lateJoin ? 'Late join on' : 'No late join'}</span>
      </div>
      <div className="waiting-player-grid">
        {players.map(([id, player]) => {
          const isOnline = id === uid || onlineUids.size === 0 || onlineUids.has(id);
          return <button type="button" key={id} className={`waiting-player${id === room.host ? ' is-host' : ''}`} aria-label={`${player.username}${id === room.host ? ', host' : ''}${id === uid ? ', you' : ''}, ${isOnline ? 'connected' : 'reconnecting'}`} onClick={() => setSelected(id)}><span className={`waiting-presence-dot${isOnline ? ' is-online' : ''}`} title={isOnline ? 'Connected' : 'Reconnecting'} aria-hidden="true"/>{id === room.host && <Crown className="waiting-crown" size={13} aria-hidden="true"/>}<AvatarPreview avatar={player.avatar}/><span>{player.username}{id === uid && <small> · you</small>}</span></button>;
        })}
      </div><div className="waiting-crew-footer"><span><Crown size={13}/>{isHost ? 'You’re the host' : `${room.players[room.host]?.username ?? 'Host'} is hosting`}</span><span>{room.status === 'waiting' ? 'Waiting for players' : 'Match started'}</span><button type="button" className="waiting-mobile-chat-button" onClick={openChat}><MessageCircle size={16}/>Chat{unread > 0 && <span className="chat-unread-badge" aria-label={`${unread} unread messages`}>{unread > 9 ? '9+' : unread}</span>}</button></div>
    </section>{room.options.reactions && room.status === 'waiting' && <RoomReactions code={code} uid={uid} players={room.players}/>}</div><aside className="waiting-chat-desktop waiting-live-sidebar"><RoomChat live messages={chatMessages} onSend={send}/>{chatError && <p className="waiting-chat-error" role="alert">{chatError}</p>}</aside></div>
    <div className="waiting-bottom"><div className="waiting-start"><button className="room-secondary waiting-leave-room" type="button" disabled={busy} onClick={leave}>Leave room</button>{isHost && <button className="room-secondary waiting-end-room" type="button" disabled={busy} onClick={() => { if (window.confirm('End this room for everyone?')) onAction('close'); }}>End room</button>}{isHost && room.status === 'waiting' && <button type="button" className="waiting-settings" onClick={onEdit}><Settings2 size={18}/>Edit room</button>}</div>{isHost && room.status === 'waiting' && <div className="waiting-start"><span>{count < 2 ? 'Need at least 2 players' : 'Everyone ready?'}</span><button className="room-primary" type="button" disabled={busy || count < 2} onClick={() => onAction('start')}>Start game</button></div>}</div>
    <div className="waiting-toast" role="alert">{notice}</div>
    <dialog ref={chatDialog} className="waiting-chat-dialog" aria-label="Room chat" onClose={onDialogClose}><RoomChat live messages={chatMessages} onSend={send} onClose={closeChat}/>{chatError && <p className="waiting-chat-error" role="alert">{chatError}</p>}</dialog>
    <dialog ref={qrDialog} className="waiting-qr-dialog" aria-labelledby="waiting-qr-title" aria-describedby="waiting-qr-description" onClose={() => qrButton.current?.focus()} onClick={event => { if (event.target === event.currentTarget) closeQr(); }}>
      <button type="button" className="waiting-qr-close" aria-label="Close QR code" onClick={closeQr}><X size={22}/></button>
      <span className="waiting-qr-eyebrow">DRAW IT RIGHT!</span>
      <h2 id="waiting-qr-title">Scan to join the room</h2>
      <p id="waiting-qr-description">Point your camera at this code, then log in to join.</p>
      <div className="waiting-qr-image"><QRCodeSVG value={inviteUrl} size={440} level="M" marginSize={4} title={`Invite link for room ${code}`}/></div>
      <p className="waiting-qr-code">Room code <strong>{code}</strong></p>
      <p className="waiting-qr-link">{inviteUrl}</p>
      {localInvite && <p className="waiting-qr-local">For phones to join, open this room on your published site. A localhost link only works on this computer.</p>}
    </dialog>
    <dialog ref={playerDialog} className="waiting-player-dialog" aria-labelledby="waiting-player-title" onClose={() => setSelected(null)}>{selectedProfile && <><button type="button" className="waiting-icon-button waiting-dialog-close" aria-label="Close player options" onClick={() => setSelected(null)}><X size={20}/></button><AvatarPreview avatar={selectedProfile.avatar}/><h2 id="waiting-player-title">{selectedProfile.username}</h2><p>{selected === room.host ? 'Room host' : selected === uid ? 'That’s you!' : 'Player in this room'}</p>{isHost && selected !== uid && <button className="room-primary" disabled={busy} type="button" onClick={() => { if (window.confirm(`Make ${selectedProfile.username} the new host?`)) { onAction('transfer', selected!); setSelected(null); } }}>Make host</button>}{isHost && selected !== uid && room.status === 'waiting' && <><button className="room-secondary" disabled={busy} type="button" onClick={() => { onAction('kick', selected!); setSelected(null); }}>Kick player</button><button className="room-secondary waiting-end-room" disabled={busy} type="button" onClick={() => { onAction('ban', selected!); setSelected(null); }}>Ban player</button></>}</>}</dialog>
  </main>;
}
