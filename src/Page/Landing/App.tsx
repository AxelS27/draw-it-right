import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, ChevronDown, Globe, HelpCircle, LoaderCircle, Lock, LogOut, Settings, Paintbrush, Pencil, Plus, RefreshCw, ShoppingBag, Users, X } from 'lucide-react';

import { useAuth } from './useAuth';
import { ProfileSetup } from '../Profile/ProfileSetup';
import { Settings as AccountSettings } from '../Settings/Settings';
import { AvatarPreview } from '../Profile/AvatarPreview';
import type { Profile } from '../Profile/profile';
import { RoomPages } from '../Room/RoomPages';
import { navigate, usePathname } from '../../shared/navigation';
import { useWebsiteAudio } from '../Settings/useAudio';
import { gameAudio } from '../Settings/audio';
import { SoundControl } from '../Settings/SoundControl';
import { useWallet } from '../Shop/useWallet';
import { Shop } from '../Shop/Shop';
import { fetchPublicRooms, type PublicRoomSummary } from '../../shared/match-api';
import { getActiveMatchRoom, joinRoom as joinFirestoreRoom, roomError } from '../Room/rooms';
import { LandingScene3D } from './LandingScene3D';
import { LogoTitle } from './LogoTitle';

const roomIntentKey = 'draw-it-right:room-intent';
function readRoomIntent(): string {
  try {
    const value = sessionStorage.getItem(roomIntentKey) ?? '';
    return /^\d{6}$/.test(value) ? value : '';
  } catch { return ''; }
}
function saveRoomIntent(value: string | null) {
  try {
    if (value) sessionStorage.setItem(roomIntentKey, value);
    else sessionStorage.removeItem(roomIntentKey);
  } catch { /* In-memory state still works when storage is unavailable. */ }
}

function GoogleIcon() {
  return <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2.1H12v4h5.4a4.6 4.6 0 0 1-2 3v2.6h3.3c1.9-1.7 2.9-4.3 2.9-7.5Z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.6c-.9.6-2 .9-3.4.9-2.6 0-4.8-1.7-5.6-4H3v2.7A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.4H3a10 10 0 0 0 0 9.2l3.4-2.7Z"/><path fill="#EA4335" d="M12 6.1c1.5 0 2.8.5 3.8 1.5l2.9-2.8A9.6 9.6 0 0 0 12 2a10 10 0 0 0-9 5.4l3.4 2.7c.8-2.3 3-4 5.6-4Z"/></svg>;
}

let landingIntroPlayed = false;

export default function App() {
  useWebsiteAudio();
  const path = usePathname();
  const isRoomPage = path !== '/';
  const [playIntro] = useState(() => {
    if (path !== '/' || landingIntroPlayed) return false;
    landingIntroPlayed = true;
    return true;
  });
  const [titlePlayIntro, setTitlePlayIntro] = useState(() => playIntro);
  const [chromeOpacity, setChromeOpacity] = useState(() => (playIntro ? 0 : 1));
  const [heroOpacity, setHeroOpacity] = useState(() => (playIntro ? 0 : 1));
  const wasRoomPage = useRef(isRoomPage);
  const heroFadeRaf = useRef(0);
  const introMusicReleased = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const playDialog = useRef<HTMLDialogElement>(null);
  const howToDialog = useRef<HTMLDialogElement>(null);
  const serversDialog = useRef<HTMLDialogElement>(null);
  const accountMenu = useRef<HTMLDivElement>(null);
  const accountButton = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const revealHeroButtons = () => {
    if (playIntro) handleIntroZoomOut();
    window.cancelAnimationFrame(heroFadeRaf.current);
    const start = performance.now();
    const fade = (now: number) => {
      const p = Math.min(1, (now - start) / 380);
      setHeroOpacity(p);
      if (playIntro) setChromeOpacity(prev => Math.max(prev, p));
      if (p < 1) heroFadeRaf.current = window.requestAnimationFrame(fade);
    };
    heroFadeRaf.current = window.requestAnimationFrame(fade);
  };

  useEffect(() => () => window.cancelAnimationFrame(heroFadeRaf.current), []);

  useEffect(() => {
    if (!playIntro) return;
    gameAudio.setMusicSuppressed(true);
    return () => {
      gameAudio.setMusicSuppressed(false);
    };
  }, [playIntro]);

  useEffect(() => {
    if (isRoomPage) {
      wasRoomPage.current = true;
      gameAudio.setMusicSuppressed(false);
      window.cancelAnimationFrame(heroFadeRaf.current);
      setTitlePlayIntro(false);
      setChromeOpacity(1);
      setHeroOpacity(1);
    } else if (wasRoomPage.current) {
      wasRoomPage.current = false;
      window.cancelAnimationFrame(heroFadeRaf.current);
      setTitlePlayIntro(false);
      setChromeOpacity(1);
      setHeroOpacity(1);
    }
  }, [isRoomPage]);

  function handleIntroZoomOut() {
    if (introMusicReleased.current) return;
    introMusicReleased.current = true;
    gameAudio.setMusicSuppressed(false);
    const retryUnlock = () => { void gameAudio.unlock(); };
    window.addEventListener('pointermove', retryUnlock, { once: true, passive: true });
    window.addEventListener('wheel', retryUnlock, { once: true, passive: true });
    window.addEventListener('touchstart', retryUnlock, { once: true, passive: true });
  }

  useEffect(() => {
    if (!menuOpen) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !accountMenu.current?.contains(event.target)) setMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        accountButton.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [menuOpen]);
  const account = useAuth();
  const wallet = useWallet(account.user?.uid);
  const [savedProfile, setSavedProfile] = useState<{ uid: string; data: Profile } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inLiveMatch, setInLiveMatch] = useState(false);
  const profile = savedProfile?.uid === account.user?.uid ? savedProfile?.data ?? null : null;
  const [code, setCode] = useState(readRoomIntent);
  const [error, setError] = useState('');
  const [pendingCode, setPendingCode] = useState<string | null>(() => readRoomIntent() || null);
  const [pendingPlayAction, setPendingPlayAction] = useState<'create' | 'servers' | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [serversOpen, setServersOpen] = useState(false);
  const [serversBusy, setServersBusy] = useState(false);
  const [serversError, setServersError] = useState('');
  const [serverFilter, setServerFilter] = useState<'all' | 'open' | 'locked'>('all');
  const [serverSort, setServerSort] = useState<'most' | 'fewest'>('most');
  const [joiningCode, setJoiningCode] = useState<string | null>(null);

  async function enterRoom(targetCode: string, source: 'lobby' | 'servers' | 'modal-code' = 'lobby') {
    if (!account.user || joiningCode) return;
    setJoiningCode(targetCode);
    if (source === 'lobby') setError('');
    else setServersError('');
    try {
      await joinFirestoreRoom(targetCode, account.user.uid);
      serversDialog.current?.close();
      navigate(`/room/${targetCode}`);
    } catch (failure) {
      const msg = roomError(failure);
      if (source === 'lobby') setError(msg);
      else setServersError(msg);
    } finally {
      setJoiningCode(null);
    }
  }

  const filteredRooms = publicRooms
    .filter(room => {
      if (serverFilter === 'locked') return room.locked;
      if (serverFilter === 'open') return !room.locked && room.playerCount < room.capacity && (room.status === 'waiting' || room.lateJoin);
      return true;
    })
    .sort((a, b) => (serverSort === 'most' ? b.playerCount - a.playerCount : a.playerCount - b.playerCount) || b.updatedAt - a.updatedAt);

  async function loadServers(silent = false) {
    if (!silent) setServersBusy(true);
    setServersError('');
    try {
      setPublicRooms(await fetchPublicRooms());
    } catch (failure) {
      if (!silent) setServersError(failure instanceof Error ? failure.message : 'Couldn’t load available servers.');
    } finally {
      if (!silent) setServersBusy(false);
    }
  }

  function openServers() {
    setServersOpen(true);
    serversDialog.current?.showModal();
    void loadServers();
  }

  useEffect(() => {
    if (!serversOpen) return;
    const timer = window.setInterval(() => void loadServers(true), 5000);
    return () => window.clearInterval(timer);
  }, [serversOpen]);

  useEffect(() => {
    if (!account.user || !profile) return;
    if (path !== '/' && path !== '/shop' && path !== '/room/new') return;
    let active = true;
    void getActiveMatchRoom(account.user.uid).then(activeCode => {
      if (active && activeCode) navigate(`/room/${activeCode}`);
    });
    return () => { active = false; };
  }, [account.user, profile, path]);

  useEffect(() => {
    if (!account.user || !profile || !pendingCode) return;
    saveRoomIntent(null);
    navigate(`/room/${pendingCode}`);
    setPendingCode(null);
  }, [account.user, profile, pendingCode]);

  useEffect(() => {
    if (!account.user || !profile || !pendingPlayAction) return;
    const next = pendingPlayAction;
    setPendingPlayAction(null);
    if (next === 'create') navigate('/room/new');
    else openServers();
  }, [account.user, profile, pendingPlayAction]);

  async function login() {
    if (await account.login()) dialog.current?.close();
  }

  async function logout() {
    if (await account.logout()) {
      saveRoomIntent(null);
      setSettingsOpen(false);
      setPendingCode(null);
      setCode('');
    }
  }

  function openLogin(roomCode: string | null) {
    if (roomCode) setPendingCode(roomCode);
    account.clearError();
    if (roomCode) saveRoomIntent(roomCode);
    dialog.current?.showModal();
  }

  function openPlay() {
    setError('');
    playDialog.current?.showModal();
  }

  function startCreateRoom() {
    playDialog.current?.close();
    if (!account.user) {
      setPendingPlayAction('create');
      openLogin(null);
    } else if (profile) {
      navigate('/room/new');
    }
  }

  function startBrowseServers() {
    playDialog.current?.close();
    if (!account.user) {
      setPendingPlayAction('servers');
      openLogin(null);
    } else if (profile) {
      openServers();
    }
  }

  function joinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError('Enter a 6-digit room code.');
      return;
    }
    setError('');
    playDialog.current?.close();
    saveRoomIntent(code);
    setPendingCode(code);
    if (!account.user) openLogin(code);
    else if (profile) {
      saveRoomIntent(null);
      setPendingCode(null);
      void enterRoom(code, 'lobby');
    }
  }

  const uiChromeStyle = !isRoomPage && chromeOpacity < 1
    ? { opacity: chromeOpacity, pointerEvents: (chromeOpacity < 0.25 ? 'none' : 'auto') as 'none' | 'auto' }
    : undefined;
  const heroButtonsStyle = !isRoomPage && heroOpacity < 1
    ? { opacity: heroOpacity, pointerEvents: (heroOpacity < 0.25 ? 'none' : 'auto') as 'none' | 'auto' }
    : undefined;

  return <div className={`game-world${isRoomPage ? ' room-world' : ''}`}>
    {!isRoomPage && <LandingScene3D playIntro={playIntro} onZoomOut={handleIntroZoomOut}/>}
    <div className="background-art" aria-hidden="true"><svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="currentColor" strokeWidth="2"><path d="m-90 300 280-310 105 95L15 395Z M154 32l105 94M-10 372l69-23-43-42"/><path d="M1090-70q-85 185 108 206t147 208q-50 99 126 106"/><path d="m1000 430 34-96 34 96 97 33-97 34-34 96-34-96-96-34Z"/><path d="m173 519 7-84 78 54q54-15 94 4l74-51-4 94q50 109-106 118-164 6-143-135Z M237 548v13m105-13v13m-71 26 20 14 20-14m-128-10-54-12m55 41-54 9m276-38 53-13m-53 42 52 7"/><circle cx="1363" cy="751" r="170"/><circle cx="1363" cy="751" r="120"/><path d="m536 878 105-182 106 182Z M797 115l13-31 13 31 31 13-31 13-13 31-13-31-31-13Z"/></g></svg><span className="background-star star-one">✦</span><span className="background-star star-two">✦</span></div>
    <div className="landing-stickers" aria-hidden="true">
      <div className="doodle-card rocket-card"><span className="tape"/><svg viewBox="0 0 160 140" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M80 20 C60 45 52 75 55 105 L105 105 C108 75 100 45 80 20 Z" fill="#ffffff50"/><circle cx="80" cy="58" r="11" strokeWidth="3"/><path d="M55 85 C40 92 35 108 38 118 L55 105"/><path d="M105 85 C120 92 125 108 122 118 L105 105"/><path d="M68 105 L62 122 L80 114 L98 122 L92 105"/><path d="M73 124 C73 134 80 138 80 138 C80 138 87 134 87 124" stroke="#e07a5f"/></svg><span>to the moon!</span></div>
      <div className="doodle-card brush-card"><span className="tape"/><Paintbrush/><span>make a little mess.</span></div>
      <svg className="orbit-doodle" viewBox="0 0 180 140" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><ellipse cx="90" cy="70" rx="77" ry="25" transform="rotate(-30 90 70)"/><circle cx="90" cy="70" r="40"/><path d="m150 15 3 10 10 3-10 3-3 10-3-10-10-3 10-3Z"/></svg>
      <span className="little-spark spark-pink">✳</span><span className="little-spark spark-gold">✦</span>
    </div>
    <header className="header" style={uiChromeStyle}><div className="header-account">{!account.ready ? <span className="account-skeleton" aria-hidden="true"/> : account.user ? <div className="account-menu" ref={accountMenu} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false); }}><button ref={accountButton} className="account-button" aria-expanded={menuOpen} aria-controls="account-dropdown" onClick={() => setMenuOpen(value => !value)}>{profile && <span className="account-avatar"><AvatarPreview avatar={profile.avatar}/></span>}<span className="account-name" title={profile?.username ?? 'Player'}>{profile?.username ?? 'Player'}</span><ChevronDown size={15} aria-hidden="true"/></button>{menuOpen && <div id="account-dropdown" className="account-dropdown"><button data-sound="open" disabled={!profile} onClick={() => { setMenuOpen(false); accountButton.current?.focus(); setSettingsOpen(true); }}><Settings size={17} aria-hidden="true"/>Settings</button><button disabled={account.busy} onClick={() => { setMenuOpen(false); void logout(); }}><LogOut size={17} aria-hidden="true"/>{account.busy ? 'Logging out…' : 'Log out'}</button></div>}</div> : <button className="login-link" data-sound="open" disabled={account.busy} onClick={() => openLogin(null)}>Log in<ArrowRight size={15}/></button>}</div><nav className="header-actions" aria-label="Main navigation">{account.user && <div className="coin-balance" aria-label={`Coin balance: ${wallet?.balance ?? 0}`}><span className="gold-coin" aria-hidden="true"><span>★</span></span><span>{wallet ? wallet.balance : '…'}</span></div>}<button className="shop-link" data-sound="open" disabled={inLiveMatch} aria-label="Shop" title={inLiveMatch ? 'Finish your match before opening Shop' : 'Shop'} aria-current={path === '/shop' ? 'page' : undefined} onClick={() => navigate('/shop')}><ShoppingBag size={18}/><span>Shop</span></button><span className="nav-divider" aria-hidden="true"/><SoundControl/></nav></header>
    {path === '/shop' ? <Shop uid={account.user?.uid} profile={profile} wallet={wallet} onLogin={() => openLogin(null)} onEquip={avatar => setSavedProfile(current => current ? { ...current, data: { ...current.data, avatar } } : current)}/> : isRoomPage ? <RoomPages key={path} path={path} profile={profile} signedIn={Boolean(account.user)} ready={account.ready} onLogin={() => openLogin(null)} onMatchActive={setInLiveMatch}/> : <main className={`join-main${account.user ? ' signed-in-lobby' : ''}`}><section className="join-content" aria-labelledby="game-title"><div className="game-logo"><h1 id="game-title"><span className="sr-only">Draw It Right!</span><LogoTitle playIntro={titlePlayIntro} onComplete={revealHeroButtons}/></h1></div><div className="hero-actions" style={heroButtonsStyle}><button type="button" className="lets-play-button" data-sound="open" disabled={!account.ready || account.busy} onClick={openPlay}>Lets Play!</button><button type="button" className="hero-secondary-button" data-sound="open" onClick={() => howToDialog.current?.showModal()}>How to play</button></div>{account.error && <p className="session-notice" role="alert">{account.error}</p>}</section></main>}
    {account.user && <ProfileSetup key={account.user.uid} uid={account.user.uid} onProfile={data => setSavedProfile({ uid: account.user!.uid, data })} onLogout={logout} loggingOut={account.busy}/>}
    {settingsOpen && account.user && profile && <AccountSettings key={`settings-${account.user.uid}`} uid={account.user.uid} profile={profile} owned={wallet?.owned} onSave={data => setSavedProfile({ uid: account.user!.uid, data })} onClose={() => setSettingsOpen(false)} onLogout={logout} loggingOut={account.busy} logoutError={account.error}/>}
    <footer style={uiChromeStyle}><span>© {new Date().getFullYear()} Draw It Right!</span><a href="/audio/credits.html" target="_blank" rel="noopener noreferrer">Music credits</a></footer>
    <dialog ref={serversDialog} className="login-dialog servers-dialog" aria-labelledby="servers-title" onClose={() => setServersOpen(false)} onClick={event => { if (event.target === event.currentTarget) serversDialog.current?.close(); }}>
      <button className="dialog-close" data-sound="close" aria-label="Close available servers" onClick={() => serversDialog.current?.close()}><X size={21}/></button>
      <div className="servers-header">
        <span className="dialog-icon"><Globe size={26}/></span>
        <div>
          <h2 id="servers-title">Available servers</h2>
          <p>Pick an open room or enter a code.</p>
        </div>
      </div>
      <form className="servers-code-form" onSubmit={event => {
        event.preventDefault();
        if (!/^\d{6}$/.test(code)) {
          setServersError('Enter a 6-digit room code.');
          return;
        }
        void enterRoom(code, 'modal-code');
      }} noValidate>
        <input placeholder="Enter a room code" inputMode="numeric" autoComplete="off" spellCheck={false} maxLength={6} value={code} onChange={event => { setCode(event.target.value.replace(/\D/g, '').slice(0, 6)); setServersError(''); }}/>
        <button type="submit" disabled={Boolean(joiningCode)}>Join <ArrowRight size={15}/></button>
      </form>
      <div className="servers-filters">
        <div className="servers-filter-chips" role="group" aria-label="Filter servers">
          <button type="button" aria-pressed={serverFilter === 'all'} onClick={() => setServerFilter('all')}>All</button>
          <button type="button" aria-pressed={serverFilter === 'open'} onClick={() => setServerFilter('open')}>Open slots</button>
          <button type="button" aria-pressed={serverFilter === 'locked'} onClick={() => setServerFilter('locked')}>Locked</button>
        </div>
        <select className="servers-sort" aria-label="Sort servers" value={serverSort} onChange={e => setServerSort(e.target.value as 'most' | 'fewest')}>
          <option value="most">Most players</option>
          <option value="fewest">Fewest players</option>
        </select>
      </div>
      {serversError && <p className="servers-error" role="alert">{serversError}</p>}
      <div className="servers-list-bar">
        <span>Servers ({filteredRooms.length})</span>
        <button type="button" className="servers-refresh" disabled={serversBusy} onClick={() => void loadServers()}>
          <RefreshCw size={13} className={serversBusy ? 'is-spinning' : undefined}/>Refresh
        </button>
      </div>
      <div className="servers-body">
        {serversBusy && publicRooms.length === 0 ? (
          <div className="servers-empty"><p>Looking for open rooms…</p></div>
        ) : filteredRooms.length === 0 ? (
          <div className="servers-empty"><p>{publicRooms.length === 0 ? 'No servers right now.' : 'No servers match this filter.'}</p></div>
        ) : (
          <ul className="servers-list">
            {filteredRooms.map(room => {
              const full = room.playerCount >= room.capacity;
              const closedJoin = room.status === 'started' && !room.lateJoin;
              const unavailable = room.locked || full || closedJoin;
              return (
                <li key={room.code} className={`server-card${room.locked ? ' is-locked' : ''}`}>
                  <div className="server-card-info">
                    <strong>{room.locked && <Lock size={13} aria-hidden="true"/>}{room.name || `Room ${room.code}`}</strong>
                    <span>by {room.hostName} · {room.rounds} rounds · {room.timer}s{room.status === 'started' ? ' · In progress' : ''}</span>
                  </div>
                  <div className="server-card-actions">
                    <span className="server-card-players"><Users size={14} aria-hidden="true"/>{room.playerCount}/{room.capacity}</span>
                    <button type="button" className="server-join-button" disabled={unavailable || Boolean(joiningCode)} onClick={() => void enterRoom(room.code, 'servers')}>
                      {room.locked ? 'Locked' : full ? 'Full' : closedJoin ? 'Started' : <>Join <ArrowRight size={15}/></>}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <button type="button" className="create-room-button servers-create-button" onClick={() => { serversDialog.current?.close(); navigate('/room/new'); }}>
        <Plus size={18} aria-hidden="true"/>Create Room
      </button>
    </dialog>
    <dialog ref={playDialog} className="login-dialog play-dialog" aria-labelledby="play-title" onClick={event => { if (event.target === event.currentTarget) playDialog.current?.close(); }}>
      <button className="dialog-close" data-sound="close" aria-label="Close play menu" onClick={() => playDialog.current?.close()}><X size={21}/></button>
      <div className="servers-header">
        <span className="dialog-icon"><Pencil size={24}/></span>
        <div>
          <h2 id="play-title">Lets Play!</h2>
          <p>Start a new room, browse servers, or enter a 6-digit code.</p>
        </div>
      </div>
      <div className="lobby-primary-actions">
        <button className="create-room-button" type="button" disabled={account.busy || (Boolean(account.user) && !profile)} onClick={startCreateRoom}><Plus size={19} aria-hidden="true"/>Create Room</button>
        <button type="button" className="browse-servers-button" data-sound="open" disabled={account.busy || (Boolean(account.user) && !profile)} onClick={startBrowseServers}><Globe size={18} aria-hidden="true"/>Browse Servers</button>
      </div>
      <div className="room-action-divider" aria-hidden="true"><span/>or enter a room code<span/></div>
      <form className="join-form" onSubmit={joinRoom} noValidate>
        <label className="sr-only" htmlFor="room-code">Room code</label>
        <div className={`code-field${error ? ' has-error' : ''}`}>
          <input id="room-code" name="room-code" placeholder="Enter a room code" inputMode="numeric" autoComplete="off" spellCheck={false} maxLength={6} value={code} aria-invalid={Boolean(error)} aria-describedby={error ? 'code-error' : undefined} onChange={event => { setCode(event.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}/>
          <button type="submit" disabled={account.busy}>Join <ArrowRight size={19}/></button>
        </div>
        <p className="code-error" id="code-error" role="alert">{error}</p>
      </form>
    </dialog>
    <dialog ref={howToDialog} className="login-dialog how-to-dialog" aria-labelledby="howto-title" onClick={event => { if (event.target === event.currentTarget) howToDialog.current?.close(); }}><button className="dialog-close" data-sound="close" aria-label="Close how to play" onClick={() => howToDialog.current?.close()}><X size={21}/></button><span className="dialog-icon"><HelpCircle size={27}/></span><h2 id="howto-title">How to play</h2><ol className="howto-steps"><li><strong>Join or create a room</strong><span>Invite 2 to 40 friends with a 6-digit code or QR.</span></li><li><strong>Draw fast &amp; clear</strong><span>Everyone gets the same prompt. Draw it before time runs out!</span></li><li><strong>Beat the AI &amp; dodge twists</strong><span>Faster, clearer drawings earn higher scores and coins for the Shop.</span></li></ol><button type="button" className="room-primary howto-done" data-sound="close" onClick={() => howToDialog.current?.close()}>Got it</button></dialog>
    <dialog ref={dialog} className="login-dialog auth-dialog" aria-labelledby="login-title" aria-describedby="login-description" onClose={() => { if (!account.user) setPendingPlayAction(null); }} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}><button className="dialog-close" data-sound="close" aria-label="Close login" onClick={() => dialog.current?.close()}><X size={21}/></button><span className="dialog-icon"><Pencil size={27}/></span><h2 id="login-title">{pendingCode ? 'Log in to join' : 'Welcome to the party'}</h2><p id="login-description">{pendingCode ? <>Room <strong>{pendingCode}</strong></> : 'Continue with your Google account.'}</p><button className="google-button" disabled={!account.ready || account.busy} aria-busy={account.busy} onClick={() => void login()}><GoogleIcon/>{account.busy ? 'Signing in…' : 'Continue with Google'}<ArrowRight size={17}/></button><p className="auth-notice" role="status">{account.error || (account.busy ? 'Finish signing in in the Google popup.' : 'Sign in securely with your Google account.')}</p></dialog>
    {joiningCode && (
      <div className="joining-backdrop" role="status" aria-live="polite">
        <div className="joining-popup">
          <LoaderCircle size={28} className="is-spinning" aria-hidden="true"/>
          <strong>Joining room {joiningCode}…</strong>
          <span>Entering the waiting room</span>
        </div>
      </div>
    )}
  </div>;
}
