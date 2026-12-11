import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Crown,
  Edit3,
  LogOut,
  Play,
  Shield,
  Sparkles,
  UserX,
  Users,
} from 'lucide-react';
import type { GameConfig, RoomState } from '../../shared/types';
import { CustomGameEditor } from './CustomGameEditor';
import { ItemVisual } from './ItemVisual';
import { PlayerAvatar } from './PlayerAvatar';

interface LobbyViewProps {
  room: RoomState;
  playerId: string;
  onUpdateConfig: (config: GameConfig) => Promise<void>;
  onStartGame: () => Promise<void>;
  onKickPlayer: (targetId: string) => Promise<void>;
  onChat: (message: string) => Promise<void>;
  onLeave: () => void;
}

export function LobbyView({
  room,
  playerId,
  onUpdateConfig,
  onStartGame,
  onKickPlayer,
  onChat,
  onLeave,
}: LobbyViewProps) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const newestChatId = room.chat.at(-1)?.id;

  useEffect(() => {
    requestAnimationFrame(() => chatScrollRef.current?.scrollTo({ top: chatScrollRef.current.scrollHeight, behavior: 'smooth' }));
  }, [newestChatId]);

  const isHost = room.hostId === playerId;
  const inviteUrl = `${window.location.origin}/?room=${room.code}`;

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  if (editing && isHost) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <CustomGameEditor
          initialConfig={room.config}
          onSave={async (updated) => {
            await onUpdateConfig(updated);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
          submitLabel="Apply Changes to Room"
        />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#121324] border border-white/10 rounded-2xl p-5 shadow-xl">
        <div className="flex items-center gap-4">
          <div className="px-4 py-2 rounded-xl bg-violet-500/15 border border-violet-500/40 text-center">
            <div className="text-[10px] font-bold uppercase tracking-widest text-violet-300">
              Room Code
            </div>
            <div className="text-2xl font-mono font-extrabold tracking-widest text-white">
              {room.code}
            </div>
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-display text-white">
              {room.config.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              {room.config.mode === 'superhero'
                ? 'Superhero Builder Template'
                : 'Custom Auction Game'}{' '}
              • Waiting in Lobby
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={copyInvite}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 transition cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                Invite Link Copied!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy Invite Link
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-white/5 hover:bg-white/10 text-slate-300 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Leave
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Players Roster */}
        <div className="lg:col-span-5 bg-[#121324] border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold font-display text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-400" />
              Players in Room ({room.players.length})
            </h2>
            <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold">
              Start: {'$'}
              {room.config.startingCurrency}
            </span>
          </div>

          <div className="space-y-2.5">
            {room.players.map((p) => (
              <div
                key={p.id}
                className={`flex items-center justify-between p-3 rounded-xl border transition ${
                  p.id === playerId
                    ? 'bg-violet-500/10 border-violet-500/40'
                    : 'bg-[#0b0c16] border-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar
                    avatar={p.avatar}
                    color={p.color}
                    isConnected={p.isConnected}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm text-white truncate">
                        {p.name}
                      </span>
                      {p.id === playerId && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                          You
                        </span>
                      )}
                      {p.isHost && (
                        <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold">
                          <Crown className="w-2.5 h-2.5" />
                          Host
                        </span>
                      )}
                    </div>
                    {p.identityTitle && (
                      <div className="text-xs text-slate-400 truncate">
                        {p.identityTitle}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-slate-300">
                    {'$'}
                    {p.balance}
                  </span>
                  {isHost && !p.isHost && (
                    <button
                      type="button"
                      onClick={() => onKickPlayer(p.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                      title="Remove player"
                    >
                      <UserX className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Host Start Controls */}
          <div className="pt-4 border-t border-white/10 space-y-2.5">
            {isHost ? (
              <>
                <button
                  type="button"
                  onClick={onStartGame}
                  className="w-full py-3.5 rounded-xl font-bold text-sm bg-gradient-to-r from-violet-600 via-pink-600 to-amber-500 hover:brightness-110 text-white shadow-lg shadow-violet-600/25 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Start Auction Night ({room.config.items.length} Lots)
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="w-full py-2.5 rounded-xl font-semibold text-xs bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Customize Game Rules & Items
                </button>
              </>
            ) : (
              <div className="text-center py-3 px-4 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-300">
                Waiting for the host to start the auction...
              </div>
            )}
          </div>
        </div>

        {/* Lobby chat and game overview */}
        <div className="lg:col-span-7 space-y-6">
        <section className="rounded-2xl border border-white/10 bg-[#121324] p-5 shadow-xl">
          <h2 className="mb-3 text-base font-bold text-white">Room Chat</h2>
          <div ref={chatScrollRef} className="mb-3 max-h-48 space-y-2 overflow-y-auto">
            {room.chat.length ? room.chat.map((message) => <p key={message.id} className="rounded-lg bg-[#0b0c16] px-3 py-2 text-sm text-slate-300"><b className="text-white">{message.playerName}</b><span className="ml-2 text-xs text-slate-500">{new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span><br />{message.message}</p>) : <p className="text-sm text-slate-500">No messages yet. Say hello.</p>}
          </div>
          <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); const message = chatDraft.trim(); if (message) { await onChat(message); setChatDraft(''); } }}>
            <input aria-label="Chat message" maxLength={240} value={chatDraft} onChange={(e) => setChatDraft(e.target.value)} placeholder="Message the room" className="min-w-0 flex-1 rounded-lg bg-black/30 px-3 py-2 text-sm text-white" />
            <button className="rounded-lg bg-violet-600 px-4 text-sm font-bold text-white">Send</button>
          </form>
        </section>
        <div className="bg-[#121324] border border-white/10 rounded-2xl p-5 space-y-5 shadow-xl">
          <div>
            <h2 className="text-base font-bold font-display text-white flex items-center gap-2 mb-1.5">
              <Sparkles className="w-4 h-4 text-pink-400" />
              Game Overview
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {room.config.description}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#0b0c16] border border-white/10 rounded-xl p-3">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">
                Starting balance
              </div>
              <div className="text-lg font-bold text-amber-300 mt-0.5">
                {'$'}
                {room.config.startingCurrency}
              </div>
            </div>
            <div className="bg-[#0b0c16] border border-white/10 rounded-xl p-3">
              <div className="text-[11px] text-slate-400 uppercase font-semibold flex items-center gap-1">
                <Clock className="w-3 h-3" /> Lot Timer
              </div>
              <div className="text-lg font-bold text-white mt-0.5">
                {room.config.auctionDurationSec}s
              </div>
            </div>
            <div className="bg-[#0b0c16] border border-white/10 rounded-xl p-3">
              <div className="text-[11px] text-slate-400 uppercase font-semibold flex items-center gap-1">
                <Shield className="w-3 h-3" /> Anti-Snipe
              </div>
              <div className="text-lg font-bold text-cyan-300 mt-0.5">
                +{room.config.antiSnipeSec}s
              </div>
            </div>
            <div className="bg-[#0b0c16] border border-white/10 rounded-xl p-3">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">
                Min Increment
              </div>
              <div className="text-lg font-bold text-violet-300 mt-0.5">
                {'$'}
                {room.config.minBidIncrement}
              </div>
            </div>
          </div>

          <details>
            <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-slate-400">
              Auction Lineup ({room.config.items.length} Items)
            </summary>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
              {room.config.items.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#0b0c16] border border-white/10"
                >
                  <ItemVisual item={item} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono text-slate-500">
                        #{idx + 1}
                      </span>
                      <span className="font-semibold text-sm text-white truncate">
                        {item.name}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 flex items-center gap-2">
                      <span>{item.category}</span>
                      <span>•</span>
                      <span className="text-amber-300">
                        Min {'$'}
                        {item.startingBid}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </details>
        </div>
        </div>
      </div>
    </div>
  );
}
