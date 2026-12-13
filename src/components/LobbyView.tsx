import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Crown,
  Edit3,
  LogOut,
  Play,
  Send,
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
      <div className="lobby-shell max-w-6xl mx-auto px-4 sm:px-6 py-8">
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
    <main className="lobby-shell">
      <div className="lobby-glow lobby-glow-a" /><div className="lobby-glow lobby-glow-b" />
      <div className="lobby-content">
        <header className="lobby-header">
          <div className="lobby-heading">
            <span className="lobby-kicker"><i /> ROOM LOBBY</span>
            <h1>{room.config.title}</h1>
            <p>{room.config.mode === 'superhero' ? 'Superhero Builder' : 'Custom Auction'} <span>·</span> Waiting for the night to begin</p>
          </div>
          <div className="lobby-header-actions">
            <div className="lobby-code"><span>ROOM CODE</span><strong>{room.code}</strong></div>
            <button type="button" onClick={copyInvite} className="lobby-copy">{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Copied' : 'Invite friends'}</button>
            <button type="button" onClick={onLeave} className="lobby-leave"><LogOut size={16} /> Leave</button>
          </div>
        </header>

        <div className="lobby-grid">
          <aside className="lobby-panel lobby-players">
            <div className="lobby-section-head"><div><span className="lobby-eyebrow">THE LINEUP</span><h2><Users size={18} /> Players <span className="lobby-count">{room.players.length}</span></h2></div><span className="lobby-online"><i /> LIVE</span></div>
            <div className="lobby-player-list">
              {room.players.map((p, index) => (
                <article key={p.id} className={`lobby-player ${p.id === playerId ? 'is-you' : ''}`} style={{ animationDelay: `${index * 50}ms` }}>
                  <PlayerAvatar avatar={p.avatar} color={p.color} isConnected={p.isConnected} />
                  <div className="lobby-player-info"><div className="lobby-player-name">{p.name}{p.id === playerId && <span className="lobby-you">YOU</span>}</div><div className="lobby-player-meta">{p.isHost ? <><Crown size={11} /> Host</> : p.identityTitle || 'Ready to bid'}</div></div>
                  <div className="lobby-player-end"><b>${p.balance}</b>{isHost && !p.isHost && <button type="button" onClick={() => onKickPlayer(p.id)} title={`Remove ${p.name}`} aria-label={`Remove ${p.name}`}><UserX size={15} /></button>}</div>
                </article>
              ))}
              <div className="lobby-open-slot"><span>＋</span><div><b>Your crew goes here</b><small>Invite friends with the room code</small></div></div>
            </div>
            <div className="lobby-start-block">
              {isHost ? <>
                <button type="button" onClick={onStartGame} className="lobby-start"><Play size={17} fill="currentColor" /> Start auction <span>{room.config.items.length} lots</span><span className="start-arrow">↗</span></button>
                <button type="button" onClick={() => setEditing(true)} className="lobby-customize"><Edit3 size={15} /> Customize game</button>
              </> : <div className="lobby-wait"><span className="wait-pulse" /><div><b>You’re in the room</b><small>Waiting for the host to start</small></div></div>}
            </div>
          </aside>

          <div className="lobby-main">
            <section className="lobby-panel lobby-chat">
              <div className="lobby-section-head"><div><span className="lobby-eyebrow">MAKE A PLAN</span><h2>Room chat</h2></div><span className="lobby-chat-note">Only your room can see this</span></div>
              <div ref={chatScrollRef} className="lobby-chat-messages">
                {room.chat.length ? room.chat.map((message) => <article key={message.id} className={`lobby-message ${message.playerId === playerId ? 'from-you' : ''}`}><div className="lobby-message-top"><b>{message.playerName}{message.playerId === playerId && <span>YOU</span>}</b><time>{new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></div><p>{message.message}</p></article>) : <div className="lobby-chat-empty"><span>✳</span><b>Break the ice</b><p>Say hello while everyone gets ready.</p></div>}
              </div>
              <form className="lobby-chat-form" onSubmit={async (e) => { e.preventDefault(); const message = chatDraft.trim(); if (message) { await onChat(message); setChatDraft(''); } }}>
                <input aria-label="Chat message" maxLength={240} value={chatDraft} onChange={(e) => setChatDraft(e.target.value)} placeholder="Send a message to the room…" />
                <button type="submit" disabled={!chatDraft.trim()} aria-label="Send message"><Send size={16} /><span>Send</span></button>
              </form>
            </section>

            <section className="lobby-panel lobby-overview">
              <div className="lobby-overview-intro"><div><span className="lobby-eyebrow">TONIGHT’S RULES</span><h2><Sparkles size={18} /> Game overview</h2><p>{room.config.description}</p></div><div className="lobby-template-mark">✦<small>{room.config.mode === 'superhero' ? 'SUPERHERO' : 'CUSTOM GAME'}</small></div></div>
              <div className="lobby-stats">
                <div><span>Starting balance</span><b className="stat-mint">${room.config.startingCurrency}</b></div>
                <div><span><Clock size={12} /> Lot timer</span><b>{room.config.auctionDurationSec}<small>s</small></b></div>
                <div><span><Shield size={12} /> Anti-snipe</span><b className="stat-mint">+{room.config.antiSnipeSec}<small>s</small></b></div>
                <div><span>Min increment</span><b>${room.config.minBidIncrement}</b></div>
              </div>
              <details className="lobby-lineup">
                <summary><span><span className="lineup-icon">↗</span><span><b>Auction lineup</b><small>{room.config.items.length} lots · opening bids from ${Math.min(...room.config.items.map((item) => item.startingBid))}</small></span></span><span className="lineup-toggle">＋</span></summary>
                <div className="lobby-lot-grid">{room.config.items.map((item, idx) => <article key={item.id} className="lobby-lot"><span className="lobby-lot-number">{String(idx + 1).padStart(2, '0')}</span><ItemVisual item={item} size="sm" /><div><b>{item.name}</b><small>{item.category} <i>·</i> <em>Min ${item.startingBid}</em></small></div></article>)}</div>
              </details>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
