import { useState } from 'react';
import {
  LogOut,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { Player, RoomState } from '../../shared/types';
import { ItemVisual } from './ItemVisual';
import { PlayerAvatar } from './PlayerAvatar';

interface ResultsViewProps {
  room: RoomState;
  playerId: string;
  onResetToLobby: () => Promise<void>;
  onLeave: () => void;
}

export function ResultsView({
  room,
  playerId,
  onResetToLobby,
  onLeave,
}: ResultsViewProps) {
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const isHost = room.hostId === playerId;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header */}
      <header className="bg-gradient-to-br from-[#191636] to-[#111223] border border-white/15 rounded-2xl p-6 sm:p-8 text-center space-y-3 shadow-2xl">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          Auction Night Complete
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold font-display text-white">
          {room.config.title} — Final Showcase
        </h1>
        <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto">
          Every player took a different path through the auction. Explore everyone’s {room.config.collectionLabel.toLowerCase()}, compare builds, and see how tonight’s strategies played out.
        </p>

        <div className="pt-3 flex items-center justify-center gap-3 flex-wrap">
          {isHost && (
            <button
              type="button"
              onClick={onResetToLobby}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-violet-600 to-pink-600 hover:brightness-110 text-white shadow-lg transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Back to Lobby (Play Again)
            </button>
          )}
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Return Home
          </button>
        </div>
      </header>

      {/* Player Collections Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {room.players.map((p) => {
          const spent = p.startingBalance - p.balance;
          const isMe = p.id === playerId;
          return (
            <div
              key={p.id}
              onClick={() => setSelectedPlayer(p)}
              className={`bg-[#121324] border rounded-2xl p-5 space-y-4 cursor-pointer transition hover:border-violet-400/60 shadow-xl ${
                isMe ? 'border-violet-500/50' : 'border-white/10'
              }`}
            >
              {/* Player Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar avatar={p.avatar} color={p.color} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="font-bold text-base text-white truncate">
                        {p.identityTitle || p.name}
                      </h2>
                      {isMe && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/25 text-violet-200 font-semibold">
                          You
                        </span>
                      )}
                    </div>
                    {p.identityTitle && (
                      <div className="text-xs text-slate-400 truncate">
                        Played by {p.name}
                      </div>
                    )}
                  </div>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white/5 text-slate-300 shrink-0">
                  {p.acquiredItems.length} items
                </span>
              </div>

              {/* Financial Summary */}
              <div className="grid grid-cols-2 gap-2.5 bg-[#0a0b15] border border-white/10 rounded-xl p-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Total Spent
                  </div>
                  <div className="text-base font-mono font-bold text-amber-300">
                    {room.config.currencySymbol}
                    {spent}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Remaining
                  </div>
                  <div className="text-base font-mono font-bold text-emerald-300">
                    {room.config.currencySymbol}
                    {p.balance}
                  </div>
                </div>
              </div>

              {/* Acquired Items */}
              {p.acquiredItems.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-500 bg-[#0a0b15]/60 rounded-xl border border-dashed border-white/10">
                  Saved all {room.config.currencySymbol}
                  {p.balance} — no items acquired.
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {p.acquiredItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-[#0a0b15] border border-white/10"
                    >
                      <ItemVisual item={item} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs text-white truncate">
                            {item.name}
                          </span>
                          <span className="text-[11px] font-mono text-amber-300 shrink-0">
                            {room.config.currencySymbol}
                            {item.purchasePrice}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {item.category}
                          {item.attributes[0]
                            ? ` • ${item.attributes[0].label}: ${item.attributes[0].value}`
                            : ''}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="text-[11px] text-center text-violet-300/80 font-medium">
                Click to inspect full {room.config.collectionLabel.toLowerCase()}
              </div>
            </div>
          );
        })}
      </div>

      {/* Detailed Showcase Modal */}
      {selectedPlayer && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedPlayer(null)}
        >
          <div
            className="bg-[#121324] border border-white/15 rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3.5">
                <PlayerAvatar
                  avatar={selectedPlayer.avatar}
                  color={selectedPlayer.color}
                  size="lg"
                />
                <div>
                  <h2 className="text-xl font-bold font-display text-white">
                    {selectedPlayer.identityTitle ||
                      `${selectedPlayer.name}'s ${room.config.collectionLabel}`}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {selectedPlayer.name} • Spent {room.config.currencySymbol}
                    {selectedPlayer.startingBalance - selectedPlayer.balance} •
                    Remaining {room.config.currencySymbol}
                    {selectedPlayer.balance}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlayer(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedPlayer.acquiredItems.length === 0 ? (
              <p className="text-center text-slate-400 py-8 text-sm">
                This player did not acquire any items during the auction.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectedPlayer.acquiredItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-[#0a0b15] border border-white/10 space-y-2.5"
                  >
                    <div className="flex items-start gap-3">
                      <ItemVisual item={item} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm text-white">
                          {item.name}
                        </div>
                        <div className="text-xs text-amber-300 font-mono">
                          Paid {room.config.currencySymbol}
                          {item.purchasePrice} (Lot #{item.roundNumber})
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {item.description}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {item.attributes.map((a, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] px-2 py-0.5 rounded bg-white/5 border border-white/10 text-slate-300"
                        >
                          {a.label}: {a.value}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
