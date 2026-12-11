import { useEffect, useRef, useState, type FormEvent } from 'react';
import { auth } from '../../shared/firebase';
import { changeRoom, createRoom, defaultRoomOptions, joinRoom, roomError, syncMemberProfile, watchRoom, type Room } from './rooms';
import { ArrowLeft, ArrowRight, Clock3, LoaderCircle, Minus, Plus, Settings2, Sparkles, Trophy, Users } from 'lucide-react';
import type { Profile } from '../Profile/profile';
import { navigate } from '../../shared/navigation';
import { WaitingRoom } from '../WaitingRoom/WaitingRoom';
import { LiveMatch } from '../LiveMatch/LiveMatch';
import { matchRequest, openPresenceSocket } from '../../shared/match-api';
import { attachPresenceSocket } from '../WaitingRoom/room-realtime';
import './room.css';

import type { RoomOptions } from './rooms';
export type { RoomOptions } from './rooms';
const roomLimits = {
  rounds: { min: 1, max: 10, step: 1 },
  timer: { min: 10, max: 300, step: 10 },
  capacity: { min: 2, max: 40, step: 1 },
};
function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes === 0 ? `${seconds} sec` : `${minutes} min${remainder ? ` ${remainder} sec` : ''}`;
}

function RoomStepper({ label, value, limits, display = String(value), hint, onChange }: {
  label: string; value: number; limits: { min: number; max: number; step: number }; display?: string; hint: string; onChange: (value: number) => void;
}) {
  return <div className="room-stepper">
    <div className="room-stepper-controls">
      <button type="button" data-sound="decrement" aria-label={`Decrease ${label}`} disabled={value <= limits.min} onClick={() => onChange(Math.max(limits.min, value - limits.step))}><Minus size={18} aria-hidden="true"/></button>
      <output aria-label={label} aria-live="polite" aria-atomic="true">{display}</output>
      <button type="button" data-sound="increment" aria-label={`Increase ${label}`} disabled={value >= limits.max} onClick={() => onChange(Math.min(limits.max, value + limits.step))}><Plus size={18} aria-hidden="true"/></button>
    </div>
    <p>{hint}</p>
  </div>;
}

function RoomForm({ initial, editing, busy, onSubmit, onCancel }: { initial: RoomOptions; editing: boolean; busy: boolean; onSubmit: (room: RoomOptions) => void; onCancel: () => void }) {
  const [options, setOptions] = useState(initial);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit({ ...options, name: options.name.trim() });
  }
  return <form className="room-card room-form" onSubmit={submit}>
    <div className="room-card-heading"><span className="room-icon"><Settings2 size={22}/></span><h1>{editing ? 'Room settings' : 'Create room'}</h1><div className="room-creator-doodles" aria-hidden="true"><Trophy/><Sparkles/><Clock3/></div></div>
    <label className="room-field">Room name <span>Optional</span><input value={options.name} maxLength={32} placeholder="The doodle club" onChange={event => setOptions({ ...options, name: event.target.value })}/></label>
    <div className="room-form-grid">
      <fieldset className="room-choice"><legend><Trophy size={16}/>Rounds</legend><RoomStepper label="rounds" value={options.rounds} limits={roomLimits.rounds} hint="1-10 rounds" onChange={rounds => setOptions({ ...options, rounds })}/></fieldset>
      <fieldset className="room-choice"><legend><Clock3 size={16}/>Drawing time</legend><RoomStepper label="drawing time" value={options.timer} display={formatDuration(options.timer)} limits={roomLimits.timer} hint="10 sec-5 min · 10 sec steps" onChange={timer => setOptions({ ...options, timer })}/></fieldset>
      <fieldset className="room-choice"><legend><Users size={16}/>Maximum players</legend><RoomStepper label="maximum players" value={options.capacity} limits={roomLimits.capacity} hint="2-40 players" onChange={capacity => setOptions({ ...options, capacity })}/></fieldset>
    </div>
    <div className="room-toggles">{([
      ['doublePoints', 'Double-point finale', 'Make the last round count twice.'],
      ['reactions', 'Emote reactions', 'Allow player reactions.'],
      ['lateJoin', 'Late joining', 'Allow new players to join mid-match before the final podium.'],
    ] as const).map(([key, label, hint]) => <label className="room-toggle" key={key}><span><strong>{label}</strong><small>{hint}</small></span><input type="checkbox" role="switch" checked={options[key]} onChange={event => setOptions({ ...options, [key]: event.target.checked })}/></label>)}</div>
    <div className="room-form-actions"><button type="button" className="room-secondary" data-sound="close" onClick={onCancel}>Cancel</button><button className="room-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save settings' : 'Create room'}<ArrowRight size={18}/></button></div>
  </form>;
}

type Props = { path: string; profile: Profile | null; signedIn: boolean; ready: boolean; onLogin: () => void; onMatchActive?: (active: boolean) => void };
export function RoomPages({ path, profile, signedIn, ready, onLogin, onMatchActive }: Props) {
  const code = /^\/room\/(\d{6})$/.exec(path)?.[1];
  const isNew = path === '/room/new';
  const uid = auth.currentUser?.uid;
  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(Boolean(code));
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locking, setLocking] = useState(false);
  const [notice, setNotice] = useState('');
  const [joined, setJoined] = useState(false);
  const [startedRoom, setStartedRoom] = useState<Room | null>(null);
  const [stayOnFinal, setStayOnFinal] = useState(false);
  const [matchRun, setMatchRun] = useState(0);
  const prevStatus = useRef<Room['status'] | null>(null);
  const autoJoinAttempted = useRef<string | null>(null);
  const noticeTimer = useRef<number | undefined>(undefined);
  const activeMember = Boolean(uid && room?.players[uid] && room.status !== 'closed');

  useEffect(() => () => { if (noticeTimer.current) window.clearTimeout(noticeTimer.current); }, []);
  useEffect(() => { if (code && activeMember) autoJoinAttempted.current = code; }, [code, activeMember]);

  useEffect(() => {
    if (!code || !uid || !profile) return;
    return watchRoom(code, next => {
      if (next?.status === 'started' && prevStatus.current !== 'started') {
        setMatchRun(n => n + 1);
        setStayOnFinal(next.host !== uid);
      }
      if (next?.status === 'closed') setStayOnFinal(false);
      prevStatus.current = next?.status ?? null;
      if (next?.status === 'started') setStartedRoom(next);
      setRoom(next);
      setLoading(false);
    }, message => { setNotice(message); setLoading(false); });
  }, [code, uid, profile]);

  useEffect(() => {
    if (!code || !uid || !profile || !room || room.status === 'closed') return;
    const member = room.players[uid];
    if (!member) return;
    if (member.username === profile.username && JSON.stringify(member.avatar) === JSON.stringify(profile.avatar)) return;
    void syncMemberProfile(code, uid, profile).catch(() => undefined);
  }, [code, uid, profile, room]);

  useEffect(() => {
    if (!code || !uid || !profile || !room || room.status === 'closed' || room.players[uid]) return;
    const canJoin = (room.status === 'waiting' || (room.status === 'started' && room.options.lateJoin)) && !room.locked && !room.banned.includes(uid) && Object.keys(room.players).length < room.options.capacity;
    if (!canJoin || busy || autoJoinAttempted.current === code) return;
    autoJoinAttempted.current = code;
    void perform(() => joinRoom(code, uid), () => setJoined(true));
  }, [code, uid, profile, room, busy]);

  useEffect(() => {
    if (!code || !uid || !activeMember) return;
    let stopped = false;
    let socket: WebSocket | null = null;
    let detach: (() => void) | null = null;
    let retry: number | undefined;
    let renew: number | undefined;
    async function connect() {
      try {
        socket = await openPresenceSocket(code!);
        if (stopped) { socket.close(); return; }
        detach = attachPresenceSocket(code!, socket);
        socket.onopen = () => { renew = window.setTimeout(() => socket?.close(), 25 * 60 * 1000); };
        socket.onclose = () => {
          detach?.(); detach = null;
          if (renew) window.clearTimeout(renew);
          if (!stopped) retry = window.setTimeout(() => void connect(), 2000);
        };
        socket.onerror = () => socket?.close();
      } catch { if (!stopped) retry = window.setTimeout(() => void connect(), 3500); }
    }
    void connect();
    return () => { stopped = true; detach?.(); if (retry) window.clearTimeout(retry); if (renew) window.clearTimeout(renew); socket?.close(); };
  }, [code, uid, activeMember]);

  async function perform(action: () => Promise<void>, success?: () => void) {
    if (busy) return;
    setBusy(true); setNotice('');
    try { await action(); success?.(); }
    catch (error) { setNotice(roomError(error)); }
    finally { setBusy(false); }
  }

  function saveRoom(options: RoomOptions) {
    if (!uid) return;
    if (isNew) void perform(async () => { const created = await createRoom(uid, options); navigate(`/room/${created}`); });
    else if (code) void perform(() => changeRoom(code, uid, 'settings', options), () => setEditing(false));
  }

  async function copy(value: string, label: string) {
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    try {
      await navigator.clipboard.writeText(value);
      setNotice(`${label} copied.`);
      noticeTimer.current = window.setTimeout(() => setNotice(''), 2500);
    }
    catch { setNotice(`Couldn’t copy. Copy this manually: ${value}`); }
  }

  const back = <button className="room-back" type="button" onClick={() => navigate('/')}><ArrowLeft size={17}/>Back to lobby</button>;
  const inLiveMatch = Boolean(code && uid && profile && room && (((room.status === 'started' || (room.status === 'waiting' && stayOnFinal)) && room.players[uid]) || (room.status === 'closed' && startedRoom?.players[uid])));
  useEffect(() => {
    onMatchActive?.(inLiveMatch);
    return () => onMatchActive?.(false);
  }, [inLiveMatch, onMatchActive]);

  if (!ready || !signedIn || !profile || !uid) return <main className="room-page">{back}<section className="room-card room-empty"><h1>{!ready ? 'Just a moment…' : !signedIn ? 'Your party starts here' : 'Finish your player profile'}</h1><p>{!ready ? 'Checking your account.' : !signedIn ? 'Log in to join or create a room.' : 'Choose your name and avatar to continue.'}</p>{ready && !signedIn && <button type="button" className="room-primary" onClick={onLogin}>Log in to continue<ArrowRight size={18}/></button>}</section></main>;
  if (isNew) return <main className="room-page room-creator"><div className="room-topline">{back}</div><div className="room-creator-layout"><RoomForm key="new" initial={defaultRoomOptions} editing={false} busy={busy} onSubmit={saveRoom} onCancel={() => navigate('/')}/></div><p className="room-notice" role="alert">{notice}</p></main>;
  if (code && loading) return <main className="room-page"><div className="joining-backdrop" role="status" aria-live="polite"><div className="joining-popup"><LoaderCircle size={28} className="room-spinner" aria-hidden="true"/><strong>Finding your room…</strong><span>Connecting to {code}</span></div></div></main>;
  if (code && room && (((room.status === 'started' || (room.status === 'waiting' && stayOnFinal)) && room.players[uid]) || (room.status === 'closed' && startedRoom?.players[uid]))) return <LiveMatch key={`match-${code}-${matchRun}`} code={code} uid={uid} isHost={room.host === uid} hostInLobby={room.status === 'waiting'} roomClosed={room.status === 'closed'} options={room.options} activePlayers={room.players} onRematch={async () => { if (room.host === uid) await changeRoom(code, uid, 'reopen'); setStayOnFinal(false); }} onLeave={() => { setStayOnFinal(false); if (room.status === 'closed') navigate('/'); else void perform(() => changeRoom(code, uid, 'leave'), () => navigate('/')); }} onFinish={() => { setStayOnFinal(false); if (room.status === 'closed') navigate('/'); else void perform(() => changeRoom(code, uid, room.host === uid ? 'close' : 'leave'), () => navigate('/')); }}/>;
  if (!code || !room || room.status === 'closed') return <main className="room-page">{back}<section className="room-card room-empty"><h1>Room not found</h1><p>{notice || 'Double-check your invite code or create a new room.'}</p><button className="room-primary" onClick={() => navigate('/room/new')}>Create a room</button></section></main>;
  if (!room.players[uid]) {
    const canJoin = (room.status === 'waiting' || (room.status === 'started' && room.options.lateJoin)) && !room.locked && !room.banned.includes(uid) && Object.keys(room.players).length < room.options.capacity;
    const autoJoining = canJoin && !notice && (busy || joined);
    if (autoJoining) {
      return <main className="room-page"><div className="joining-backdrop" role="status" aria-live="polite"><div className="joining-popup"><LoaderCircle size={28} className="room-spinner" aria-hidden="true"/><strong>Joining room {code}…</strong><span>Entering the waiting room</span></div></div></main>;
    }
    return <main className="room-page">{back}<section className="room-card room-empty"><h1>{room.options.name || 'Couldn’t join room'}</h1><p>{Object.keys(room.players).length} / {room.options.capacity} players · {room.options.rounds} rounds · {formatDuration(room.options.timer)}{room.locked ? ' · Locked' : ''}</p>{canJoin && <button className="room-primary" disabled={busy} onClick={() => void perform(() => joinRoom(code, uid), () => setJoined(true))}>{busy ? 'Joining…' : 'Join room'}<ArrowRight size={18}/></button>}<p className="room-notice" role="alert">{notice || (room.banned.includes(uid) ? 'You were removed from this room.' : room.status !== 'waiting' && !room.options.lateJoin ? 'This match has started.' : room.locked ? 'Ask the host to unlock this room.' : Object.keys(room.players).length >= room.options.capacity ? 'This room is full.' : '')}</p></section></main>;
  }
  return <>
    {editing && <main className="room-page room-creator"><div className="room-topline"><button className="room-back" type="button" onClick={() => setEditing(false)}><ArrowLeft size={17}/>Back to room</button></div><div className="room-creator-layout"><RoomForm key="edit" initial={room.options} editing busy={busy} onSubmit={saveRoom} onCancel={() => setEditing(false)}/></div><p className="room-notice" role="alert">{notice}</p></main>}
    <WaitingRoom room={room} uid={uid} code={code} duration={formatDuration(room.options.timer)} busy={busy} locking={locking} hidden={editing} notice={notice} onEdit={() => setEditing(true)} onCopy={copy} onAction={async (action, value) => {
      if (action === 'lock') {
        if (locking) return;
        setLocking(true); setNotice('');
        try { await changeRoom(code, uid, 'lock'); }
        catch (error) { setNotice(roomError(error)); }
        finally { setLocking(false); }
        return;
      }
      void perform(async () => { if (action === 'start') await matchRequest('/health'); await changeRoom(code, uid, action, value); }, action === 'leave' || action === 'close' ? () => navigate('/') : undefined);
    }}/>
  </>;
}
