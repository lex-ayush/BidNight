import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Crown,
  Eye,
  FastForward,
  Flag,
  Gavel,
  LogOut,
  Pause,
  Play,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { Player, RoomState } from '../../shared/types';
import { getLotCountdownAudio } from '../lib/audio';
import { ItemVisual } from './ItemVisual';
import { PlayerAvatar } from './PlayerAvatar';

interface LiveAuctionViewProps {
  room: RoomState;
  playerId: string;
  onPlaceBid: (amount: number) => Promise<void>;
  onNextItem: () => Promise<void>;
  onTogglePause: () => Promise<void>;
  onCloseEarly: () => Promise<void>;
  onEndGameEarly: () => Promise<void>;
  onLeaveRoom: () => Promise<void>;
  onUpdateIdentity: (title: string) => Promise<void>;
  onChat: (message: string) => Promise<void>;
  bidError: string | null;
}

export function LiveAuctionView({
  room,
  playerId,
  onPlaceBid,
  onNextItem,
  onTogglePause,
  onCloseEarly,
  onEndGameEarly,
  onLeaveRoom,
  onUpdateIdentity,
  onChat,
  bidError,
}: LiveAuctionViewProps) {
  const [now, setNow] = useState(() => Date.now());
  const [customBid, setCustomBid] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'chat' | 'collection' | 'lineup' | 'players' | 'feed'>('chat');
  const [hasUnreadChat, setHasUnreadChat] = useState(false);
  const [hasUnreadPlayers, setHasUnreadPlayers] = useState(false);
  const [hasUnreadCollection, setHasUnreadCollection] = useState(false);
  const [inspectedPlayer, setInspectedPlayer] = useState<Player | null>(null);
  const [heroTitleInput, setHeroTitleInput] = useState('');
  const [editingHeroTitle, setEditingHeroTitle] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [speechEnabled, setSpeechEnabled] = useState(() => localStorage.getItem('bidnight-tts-enabled') !== 'false');
  const lastSpoken = useRef(room.activity[0]?.id);
  const pendingStartSpeechTimer = useRef<number | null>(null);
  const newestChatId = room.chat.at(-1)?.id;
  const lastSeenChatId = useRef(newestChatId);
  const seenPlayerIds = useRef(new Set(room.players.map((player) => player.id)));
  const seenAcquiredItemIds = useRef(new Set(room.players.find((player) => player.id === playerId)?.acquiredItems.map((item) => item.id) ?? []));
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const gavelAudio = useRef<HTMLAudioElement | null>(null);
  const lastCountdownKey = useRef('');

  const speak = (text: string) => {
    if (!speechEnabled) return;
    const synth = window.speechSynthesis;
    if (!synth) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.94;
    utterance.pitch = 1.02;
    synth.cancel();
    synth.speak(utterance);
  };

  const currentItem = room.config.items[room.currentItemIndex];
  const me = room.players.find((p) => p.id === playerId)!;
  const isHost = room.hostId === playerId;
  const highestBidder = room.highestBidderId
    ? room.players.find((p) => p.id === room.highestBidderId)
    : null;

  const minRequiredBid =
    room.currentBid === null
      ? currentItem.startingBid
      : room.currentBid + room.config.minBidIncrement;

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!newestChatId || newestChatId === lastSeenChatId.current) return;
    if (activeTab === 'chat') {
      lastSeenChatId.current = newestChatId;
      setHasUnreadChat(false);
      requestAnimationFrame(() => chatScrollRef.current?.scrollTo({ top: chatScrollRef.current.scrollHeight, behavior: 'smooth' }));
    } else setHasUnreadChat(true);
  }, [newestChatId, activeTab]);

  useEffect(() => {
    const currentPlayerIds = new Set(room.players.map((player) => player.id));
    const joinedPlayers = [...currentPlayerIds].some((id) => !seenPlayerIds.current.has(id));
    seenPlayerIds.current = currentPlayerIds;
    if (activeTab === 'players') setHasUnreadPlayers(false);
    else if (joinedPlayers) setHasUnreadPlayers(true);

    const currentAcquiredItemIds = new Set(room.players.find((player) => player.id === playerId)?.acquiredItems.map((item) => item.id) ?? []);
    const newPurchase = [...currentAcquiredItemIds].some((id) => !seenAcquiredItemIds.current.has(id));
    seenAcquiredItemIds.current = currentAcquiredItemIds;
    if (activeTab === 'collection') setHasUnreadCollection(false);
    else if (newPurchase) setHasUnreadCollection(true);
  }, [room.players, activeTab, playerId]);

  useEffect(() => {
    if (activeTab === 'chat') requestAnimationFrame(() => chatScrollRef.current?.scrollTo({ top: chatScrollRef.current.scrollHeight }));
  }, [activeTab]);

  useEffect(() => {
    const audio = new Audio('/Gavel-sound-effect.mp3');
    audio.preload = 'auto';
    gavelAudio.current = audio;
    const unlockAudio = (element: HTMLAudioElement) => {
      element.muted = true;
      void element.play().then(() => {
        element.pause();
        element.currentTime = 0;
        element.muted = false;
      }).catch(() => { element.muted = false; });
    };
    const unlock = () => unlockAudio(audio);
    window.addEventListener('pointerdown', unlock, { once: true, capture: true });
    window.addEventListener('keydown', unlock, { once: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
  }, []);

  useEffect(() => {
    const audio = getLotCountdownAudio();
    if (room.phase !== 'bidding' || room.paused) {
      if (audio) { audio.pause(); audio.currentTime = 0; }
      return;
    }
    if (!room.lotStartsAt || now >= room.lotStartsAt) return;
    const key = `${room.currentItemIndex}:${room.lotStartsAt}`;
    if (lastCountdownKey.current === key) return;
    lastCountdownKey.current = key;
    if (!audio) return;
    audio.currentTime = 0;
    void audio.play().catch(() => undefined);
  }, [room.currentItemIndex, room.lotStartsAt, room.phase, room.paused, now]);

  useEffect(() => {
    const event = room.activity[0];
    if (!speechEnabled && pendingStartSpeechTimer.current !== null) {
      window.clearTimeout(pendingStartSpeechTimer.current);
      pendingStartSpeechTimer.current = null;
    }
    if (!event || event.id === lastSpoken.current) return;
    lastSpoken.current = event.id;
    if (pendingStartSpeechTimer.current !== null) window.clearTimeout(pendingStartSpeechTimer.current);
    const say = () => speak(event.message);
    if (event.type === 'sold') {
      const gavel = gavelAudio.current ?? new Audio('/Gavel-sound-effect.mp3');
      gavel.currentTime = 0;
      gavel.onended = say;
      void gavel.play().catch(say);
    } else if (event.type === 'start' && room.lotStartsAt && room.lotStartsAt > Date.now()) {
      pendingStartSpeechTimer.current = window.setTimeout(say, room.lotStartsAt - Date.now());
    } else say();
  }, [room.activity, room.lotStartsAt, speechEnabled]);

  useEffect(() => () => {
    if (pendingStartSpeechTimer.current !== null) window.clearTimeout(pendingStartSpeechTimer.current);
  }, []);

  // Reset custom bid input when lot or current bid changes
  useEffect(() => {
    setCustomBid(String(minRequiredBid));
  }, [room.currentItemIndex, minRequiredBid]);

  const remainingMs = room.paused
    ? room.remainingPausedMs ?? 0
    : room.endsAt
      ? Math.max(0, room.endsAt - Math.max(now, room.lotStartsAt ?? now))
      : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const countdownRemainingMs = room.paused
    ? room.remainingPausedStartMs ?? 0
    : room.lotStartsAt
      ? Math.max(0, room.lotStartsAt - now)
      : 0;
  // Each client compares this server timestamp against its own clock. Cap the
  // initial display so clock skew cannot introduce a stray “4” before 3–2–1.
  const countdownNumber = Math.min(3, Math.ceil(countdownRemainingMs / 1000));
  const lotCountdownActive = room.phase === 'bidding' && countdownNumber > 0;
  const totalMs = room.config.auctionDurationSec * 1000;
  const progressPct = Math.min(100, Math.max(0, (remainingMs / totalMs) * 100));

  const isUrgent = room.phase === 'bidding' && !room.paused && remainingSec <= 5;
  const isLeading = room.highestBidderId === playerId;
  const canAffordMin = me.balance >= minRequiredBid;

  const handleQuickBid = async (amount: number) => {
    await onPlaceBid(amount);
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customBid);
    if (!Number.isFinite(val)) return;
    await onPlaceBid(val);
  };

  const isLastLot = room.currentItemIndex + 1 >= room.config.items.length;

  return (
    <main className="auction-shell max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Top Status Bar */}
      <header className="auction-topbar flex flex-wrap items-center justify-between gap-3 bg-[#121324] border border-white/10 rounded-2xl px-4 py-3 shadow-lg">
        <div className="flex items-center gap-3">
          <span className="px-2.5 py-1 rounded-lg bg-violet-500/20 border border-violet-500/40 font-mono text-xs font-bold text-violet-200">
            {room.code}
          </span>
          <div>
            <div className="text-sm font-bold font-display text-white">
              {room.config.title}
            </div>
            <div className="text-xs text-slate-400">
              Lot {room.currentItemIndex + 1} of {room.config.items.length}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300">
            <input type="checkbox" checked={speechEnabled} onChange={(e) => { const enabled = e.target.checked; setSpeechEnabled(enabled); localStorage.setItem('bidnight-tts-enabled', String(enabled)); if (!enabled) window.speechSynthesis?.cancel(); }} />
            Speak activity
          </label>
          {/* Player Balance Pill */}
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35">
            <span className="text-xs text-emerald-200 font-medium">Balance:</span>
            <span className="text-sm font-mono font-bold text-emerald-300">
              {'$'}
              {me.balance}
            </span>
          </div>

          {isHost && (
            <div className="flex items-center gap-1.5">
              {room.phase === 'bidding' && (
                <>
                  <button
                    type="button"
                    onClick={onTogglePause}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200 transition cursor-pointer"
                  >
                    {room.paused ? (
                      <>
                        <Play className="w-3.5 h-3.5 text-emerald-400" />
                        Resume
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5 text-amber-400" />
                        Pause
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onCloseEarly}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-200 transition cursor-pointer"
                    title="Conclude this lot immediately"
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    Close Lot
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onEndGameEarly}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 transition cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                End Game
              </button>
            </div>
          )}
          {!isHost && (
            <button type="button" onClick={onLeaveRoom} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 transition cursor-pointer">
              <LogOut className="w-3.5 h-3.5" /> Leave Room
            </button>
          )}
        </div>
      </header>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left/Center: Live Auction Stage */}
        <div className="auction-play-area lg:col-span-7 space-y-5">
          {/* Item Spotlight Card */}
          <div className="auction-stage relative bg-gradient-to-br from-[#16172e] to-[#0f101f] border border-white/15 rounded-2xl p-5 sm:p-6 shadow-2xl overflow-hidden">
            {/* Timer Bar */}
            {room.phase === 'bidding' && (
              <div className="mb-5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-slate-300">
                    <Clock className={`w-4 h-4 ${isUrgent ? 'text-red-400 animate-pulse' : 'text-cyan-400'}`} />
                    {room.paused ? 'PAUSED' : 'Time Remaining'}
                  </span>
                  <span
                    className={`font-mono text-base font-bold ${
                      room.paused
                        ? 'text-amber-300'
                        : isUrgent
                          ? 'text-red-400 animate-pulse'
                          : 'text-white'
                    }`}
                  >
                    {remainingSec}s
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-900 rounded-full overflow-hidden border border-white/10">
                  <div
                    className={`h-full transition-all duration-1000 ease-linear rounded-full ${
                      room.paused
                        ? 'bg-amber-400'
                        : isUrgent
                          ? 'bg-gradient-to-r from-red-500 to-rose-400'
                          : 'bg-gradient-to-r from-violet-500 via-pink-500 to-cyan-400'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Item Header & Details */}
            <div className="flex flex-col sm:flex-row gap-5 items-start">
              <ItemVisual item={currentItem} size="lg" />
              <div className="flex-1 space-y-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30">
                    {currentItem.category}
                  </span>
                  <span className="text-xs text-slate-400">
                    Opening Bid: {'$'}
                    {currentItem.startingBid}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-white">
                  {currentItem.name}
                </h2>
                {(currentItem.description || currentItem.attributes.length > 0) && (
                  <details className="item-details">
                    <summary>Item details</summary>
                    {currentItem.description && <p>{currentItem.description}</p>}
                    {currentItem.attributes.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {currentItem.attributes.map((attr, idx) => (
                          <div key={idx} className="px-2.5 py-1 rounded-lg bg-[#090a14] border border-white/10 text-xs">
                            <span className="text-slate-400">{attr.label}: </span>
                            <span className="font-semibold text-white">{attr.value}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </details>
                )}
              </div>
            </div>

            {/* Current Bid & Highest Bidder */}
            <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-[#0a0b15] border border-white/10 rounded-xl p-4">
                <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                  {room.currentBid !== null ? 'Current Highest Bid' : 'Starting Bid'}
                </div>
                <div className="text-3xl font-mono font-extrabold text-amber-300 mt-1">
                  {'$'}
                  {room.currentBid !== null ? room.currentBid : currentItem.startingBid}
                </div>
              </div>

              <div
                className={`border rounded-xl p-4 flex items-center gap-3 transition ${
                  isLeading
                    ? 'bg-emerald-500/15 border-emerald-500/50'
                    : 'bg-[#0a0b15] border-white/10'
                }`}
              >
                {highestBidder ? (
                  <>
                    <PlayerAvatar
                      avatar={highestBidder.avatar}
                      color={highestBidder.color}
                      isLeader
                    />
                    <div className="min-w-0">
                      <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                        Highest Bidder
                      </div>
                      <div className="font-bold text-base text-white truncate flex items-center gap-1.5">
                        {highestBidder.name}
                        {isLeading && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/25 text-emerald-300 font-bold">
                            YOU LEAD
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-sm text-slate-400">
                    No bids yet — be the first to open!
                  </div>
                )}
              </div>
            </div>

            {/* Bidding Controls OR Sold Summary */}
            {room.phase === 'bidding' ? (
              <div className="mt-5 space-y-3">
                {bidError && (
                  <div className="bg-red-500/15 border border-red-500/40 text-red-200 px-3.5 py-2 rounded-xl text-xs">
                    {bidError}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {[
                    { label: `Bid ${'$'}${minRequiredBid}`, amount: minRequiredBid },
                    { label: `+25 (${'$'}${minRequiredBid + 25})`, amount: minRequiredBid + 25 },
                    { label: `+50 (${'$'}${minRequiredBid + 50})`, amount: minRequiredBid + 50 },
                    { label: `+100 (${'$'}${minRequiredBid + 100})`, amount: minRequiredBid + 100 },
                  ].map((btn) => {
                    const disabled =
                      lotCountdownActive || room.paused || isLeading || me.balance < btn.amount;
                    return (
                      <button
                        key={btn.label}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleQuickBid(btn.amount)}
                        className="flex-1 min-w-[110px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold bg-violet-600/25 hover:bg-violet-600/45 border border-violet-500/40 text-violet-100 transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        {btn.label}
                      </button>
                    );
                  })}
                </div>

                <form onSubmit={handleCustomSubmit} className="flex gap-2.5">
                  <div className="relative flex-1">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
                      {'$'}
                    </span>
                    <input
                      type="number"
                      min={minRequiredBid}
                      max={me.balance}
                      value={customBid}
                      onChange={(e) => setCustomBid(e.target.value)}
                      className="w-full bg-[#090a14] border border-white/15 rounded-xl pl-9 pr-4 py-3 text-base font-mono font-bold text-white focus:outline-none focus:border-pink-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={lotCountdownActive || room.paused || isLeading || !canAffordMin}
                    className="px-6 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white shadow-lg shadow-pink-600/25 transition inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Gavel className="w-4 h-4" />
                    {isLeading ? 'Leading' : 'Place Bid'}
                  </button>
                </form>
              </div>
            ) : (
              /* Item Sold / Unsold Banner */
              room.soldSummary && (
                <div className="mt-6 bg-[#0a0b16] border border-amber-400/40 rounded-2xl p-5 text-center space-y-4">
                  {room.soldSummary.unsold ? (
                    <>
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-500/20 text-slate-300 text-xs font-bold uppercase">
                        Lot Unsold
                      </div>
                      <p className="text-sm text-slate-300">
                        Nobody placed a bid on <span className="font-bold text-white">{room.soldSummary.item.name}</span>.
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold uppercase tracking-wider">
                        <CheckCircle2 className="w-4 h-4" />
                        SOLD!
                      </div>
                      <div className="flex items-center justify-center gap-3">
                        <span className="text-3xl">{room.soldSummary.winnerAvatar}</span>
                        <div className="text-left">
                          <div className="text-lg font-extrabold font-display text-white">
                            {room.soldSummary.winnerName} acquired {room.soldSummary.item.name}
                          </div>
                          <div className="text-sm font-mono text-amber-300 font-bold">
                            Winning Bid: {'$'}
                            {room.soldSummary.price}
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {isHost ? (
                    <button
                      type="button"
                      onClick={onNextItem}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-violet-600 to-pink-600 hover:brightness-110 text-white shadow-lg transition cursor-pointer"
                    >
                      {isLastLot ? (
                        <>
                          <Trophy className="w-4 h-4" />
                          View Final Overview
                        </>
                      ) : (
                        <>
                          Next Lot ({room.currentItemIndex + 2}/{room.config.items.length})
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Waiting for host to present the next lot...
                    </p>
                  )}
                </div>
              )
            )}
          </div>
          {lotCountdownActive && (
            <div className="auction-countdown-overlay" aria-live="assertive" aria-label={`Lot begins in ${countdownNumber}`}>
              <div className="auction-countdown-card">
                <span className="auction-countdown-kicker">LOT {String(room.currentItemIndex + 1).padStart(2, '0')} · GET READY</span>
                <span key={countdownNumber} className="auction-count-number">{countdownNumber}</span>
                <span className="auction-countdown-caption">Bidding opens in a moment</span>
                <div className="auction-count-preview">
                  <ItemVisual item={currentItem} size="sm" />
                  <div><span>UP NEXT</span><b>{currentItem.name}</b></div>
                  <div className="auction-count-price"><span>BASE PRICE</span><b>${currentItem.startingBid}</b></div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Room tabs */}
        <div className="auction-sidebar lg:col-span-5 bg-[#121324] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col h-[600px] shadow-xl">
          <div className="grid grid-cols-5 gap-1 bg-[#090a14] p-1 rounded-xl border border-white/10 mb-4">
            <button type="button" onClick={() => { setActiveTab('chat'); setHasUnreadChat(false); }} className={`relative py-2 rounded-lg text-xs font-bold transition cursor-pointer ${activeTab === 'chat' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}>Chat{hasUnreadChat && <span aria-label="Unread messages" className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />}</button>
            <button
              type="button"
              onClick={() => { setActiveTab('collection'); setHasUnreadCollection(false); }}
              className={`relative py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === 'collection'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              My {room.config.mode === 'superhero' ? 'Hero' : 'Collection'}{hasUnreadCollection && <span aria-label="Unread purchases" className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />}
            </button>
            <button type="button" onClick={() => setActiveTab('lineup')} className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${activeTab === 'lineup' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}>Auction Lineup</button>
            <button
              type="button"
              onClick={() => { setActiveTab('players'); setHasUnreadPlayers(false); }}
              className={`relative py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === 'players'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Players{hasUnreadPlayers && <span aria-label="New players" className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('feed')}
              className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === 'feed'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Live Bids
            </button>
          </div>

          <div className="flex-1 overflow-y-auto pr-1 space-y-3">
            {activeTab === 'collection' && (
              <div className="space-y-4">
                <div className="bg-[#0b0c16] border border-white/10 rounded-xl p-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                      {room.config.collectionLabel}
                    </div>
                    {editingHeroTitle ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          await onUpdateIdentity(heroTitleInput);
                          setEditingHeroTitle(false);
                        }}
                        className="flex items-center gap-2 mt-1"
                      >
                        <input
                          type="text"
                          value={heroTitleInput}
                          onChange={(e) => setHeroTitleInput(e.target.value)}
                          placeholder="Name your creation..."
                          className="bg-[#14162b] border border-violet-500/50 rounded-lg px-2.5 py-1 text-xs text-white"
                          autoFocus
                        />
                        <button
                          type="submit"
                          className="text-xs font-bold text-emerald-400 cursor-pointer"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-bold text-white text-sm">
                          {me.identityTitle ||
                            (room.config.mode === 'superhero'
                              ? `${me.name}'s Superhero`
                              : `${me.name}'s Collection`)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setHeroTitleInput(me.identityTitle || '');
                            setEditingHeroTitle(true);
                          }}
                          className="text-[11px] text-violet-400 hover:text-violet-300 cursor-pointer"
                        >
                          Rename
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-400">Spent</div>
                    <div className="text-sm font-mono font-bold text-amber-300">
                      {'$'}
                      {me.startingBalance - me.balance}
                    </div>
                  </div>
                </div>

                {me.acquiredItems.length === 0 ? (
                  <div className="text-center py-12 px-4 text-slate-400 text-sm">
                    <Sparkles className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                    You haven&apos;t acquired any items yet. Win an auction to start building your {room.config.collectionLabel.toLowerCase()}!
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {me.acquiredItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start gap-3 p-3 rounded-xl bg-[#0b0c16] border border-white/10"
                      >
                        <ItemVisual item={item} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm text-white truncate">
                              {item.name}
                            </span>
                            <span className="text-xs font-mono text-amber-300 shrink-0">
                              {'$'}
                              {item.purchasePrice}
                            </span>
                          </div>
                          <div className="text-xs text-slate-400 line-clamp-2 mt-0.5">
                            {item.description}
                          </div>
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {item.attributes.map((a, i) => (
                              <span
                                key={i}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-slate-300"
                              >
                                {a.label}: {a.value}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'lineup' && (() => {
              const currentIndex = room.phase === 'bidding' ? room.currentItemIndex : room.currentItemIndex + 1;
              const upcomingItems = room.config.items.slice(Math.min(currentIndex, room.config.items.length));
              const completedItems = room.config.items.slice(0, Math.min(currentIndex, room.config.items.length));
              const renderLot = (item: typeof room.config.items[number], index: number, current: boolean, completed: boolean) => (
                <div key={item.id} className={`flex items-center gap-3 rounded-xl border p-3 ${completed ? 'border-white/5 bg-black/20 opacity-40 grayscale' : current ? 'border-cyan-400/40 bg-cyan-500/10' : 'border-white/10 bg-[#0b0c16]'}`}>
                  <ItemVisual item={item} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2"><span className="text-[10px] font-mono text-slate-500">#{index + 1}</span><b className="truncate text-sm text-white">{item.name}</b>{current && <span className="text-[9px] font-bold uppercase text-cyan-300">Live</span>}</div>
                    <div className="text-xs text-slate-400">{item.category} <span className="px-1">•</span> Min <span className="text-amber-300">${item.startingBid}</span></div>
                  </div>
                </div>
              );
              return <div className="space-y-2.5">
                {upcomingItems.length ? upcomingItems.map((item, offset) => renderLot(item, Math.min(currentIndex, room.config.items.length) + offset, room.phase === 'bidding' && offset === 0, false)) : <p className="py-5 text-center text-sm text-slate-500">No upcoming lots.</p>}
                {!!completedItems.length && <details className="mt-4 border-t border-white/10 pt-3"><summary className="cursor-pointer text-xs font-semibold text-slate-400">Auctioned lots ({completedItems.length})</summary><div className="mt-2 space-y-2">{completedItems.map((item, index) => renderLot(item, index, false, true))}</div></details>}
              </div>;
            })()}

            {activeTab === 'players' && (
              <div className="space-y-2.5">
                {room.players.map((p) => {
                  const isCurrentLeader = room.highestBidderId === p.id;
                  return (
                    <div key={p.id}>
                    <div
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                        isCurrentLeader
                          ? 'bg-amber-500/10 border-amber-400/40'
                          : 'bg-[#0b0c16] border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar
                          avatar={p.avatar}
                          color={p.color}
                          size="sm"
                          isConnected={p.isConnected}
                          isLeader={isCurrentLeader}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-sm text-white truncate">
                              {p.name}
                            </span>
                            {p.isHost && <Crown className="w-3 h-3 text-amber-400" />}
                          </div>
                          <div className="text-xs text-slate-400">
                            {p.acquiredItems.length} item{p.acquiredItems.length === 1 ? '' : 's'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-sm font-bold text-emerald-300">
                          {'$'}
                          {p.balance}
                        </span>
                        <button
                          type="button"
                          onClick={() => setInspectedPlayer(inspectedPlayer?.id === p.id ? null : p)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 transition cursor-pointer"
                          title={inspectedPlayer?.id === p.id ? 'Hide collection' : 'Show collection'}
                          aria-expanded={inspectedPlayer?.id === p.id}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {inspectedPlayer?.id === p.id && (
                      <div className="player-collection-list">
                        {p.acquiredItems.length === 0 ? <p className="text-xs text-slate-500">No items acquired yet.</p> : p.acquiredItems.map((item, itemIndex) => (
                          <div key={item.id} className="player-collection-item" style={{ animationDelay: `${itemIndex * 55}ms` }}>
                            <ItemVisual item={item} size="sm" />
                            <div className="min-w-0 flex-1"><b>{item.name}</b><small>{item.category}</small></div>
                            <span className="font-mono text-xs text-emerald-300">${item.purchasePrice}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === 'feed' && (
              <div className="space-y-2">
                {room.bidHistory.length === 0 ? (
                  <div className="text-center py-10 text-slate-500 text-sm">
                    No bids placed on this lot yet.
                  </div>
                ) : (
                  room.bidHistory.map((b, idx) => (
                    <div
                      key={b.id}
                      className={`flex items-center justify-between p-2.5 rounded-xl border ${
                        idx === 0
                          ? 'bg-violet-500/15 border-violet-500/40'
                          : 'bg-[#0b0c16] border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-lg">{b.playerAvatar}</span>
                        <span className="text-sm font-semibold text-white">
                          {b.playerName}
                        </span>
                      </div>
                      <span className="font-mono text-sm font-bold text-amber-300">
                        {'$'}
                        {b.amount}
                      </span>
                    </div>
                  ))
                )}

                <div className="pt-3 border-t border-white/10">
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Room Activity</div>
                  <div className="space-y-1.5">
                    {room.activity.slice(0, 12).map((ev) => (
                      <div key={ev.id} className="text-xs text-slate-400">
                        • {ev.message}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'chat' && (
              <div className="flex h-full min-h-0 flex-col gap-3">
                <div ref={chatScrollRef} className="flex-1 space-y-2 overflow-y-auto">
                  {room.chat.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No messages yet. Say hello.</p> : room.chat.map((m) => <p key={m.id} className="break-words rounded-lg bg-[#0b0c16] px-3 py-2 text-sm text-slate-300"><b className="text-white">{m.playerName}</b><span className="ml-2 text-xs text-slate-500">{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span><br />{m.message}</p>)}
                </div>
                <form className="flex gap-2 border-t border-white/10 pt-3" onSubmit={async (e) => { e.preventDefault(); const m = chatDraft.trim(); if (m) { await onChat(m); setChatDraft(''); } }}>
                  <input aria-label="Chat message" maxLength={240} value={chatDraft} onChange={(e) => setChatDraft(e.target.value)} placeholder="Message the room" className="min-w-0 flex-1 rounded-lg bg-black/30 px-3 py-2 text-xs text-white" />
                  <button className="rounded-lg bg-violet-600 px-3 text-xs font-bold text-white">Send</button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>

    </main>
  );
}
