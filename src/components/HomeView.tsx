import { useState } from 'react';
import {
  Gavel,
  LogIn,
  Palette,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import {
  AVATAR_OPTIONS,
  PLAYER_COLORS,
  createDefaultCustomTemplate,
  createSuperheroTemplate,
} from '../../shared/templates';
import type { CreateRoomPayload, GameConfig, JoinRoomPayload } from '../../shared/types';
import { CustomGameEditor } from './CustomGameEditor';
import { PlayerAvatar } from './PlayerAvatar';

interface HomeViewProps {
  initialRoomCode?: string;
  initialName?: string;
  initialAvatar?: string;
  initialColor?: string;
  onCreateRoom: (payload: CreateRoomPayload) => Promise<void>;
  onJoinRoom: (payload: JoinRoomPayload) => Promise<void>;
  loading: boolean;
  error: string | null;
}

export function HomeView({
  initialRoomCode = '',
  initialName = '',
  initialAvatar = AVATAR_OPTIONS[0],
  initialColor = PLAYER_COLORS[0],
  onCreateRoom,
  onJoinRoom,
  loading,
  error,
}: HomeViewProps) {
  const [playerName, setPlayerName] = useState(initialName);
  const [playerAvatar, setPlayerAvatar] = useState(initialAvatar);
  const [playerColor, setPlayerColor] = useState(initialColor);
  const [identityTitle, setIdentityTitle] = useState('');
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [showCustomEditor, setShowCustomEditor] = useState(false);

  const ensureName = () => playerName.trim() || 'Player';

  const handleStartSuperhero = async () => {
    const config = createSuperheroTemplate();
    await onCreateRoom({
      playerName: ensureName(),
      playerAvatar,
      playerColor,
      identityTitle: identityTitle.trim() || undefined,
      config,
    });
  };

  const handleCreateCustom = async (customConfig: GameConfig) => {
    await onCreateRoom({
      playerName: ensureName(),
      playerAvatar,
      playerColor,
      identityTitle: identityTitle.trim() || undefined,
      config: customConfig,
    });
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    await onJoinRoom({
      roomCode: joinCode.trim().toUpperCase(),
      playerName: ensureName(),
      playerAvatar,
      playerColor,
      identityTitle: identityTitle.trim() || undefined,
    });
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Ambient background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-violet-600/20 rounded-full blur-[120px]" />
        <div className="absolute top-1/3 -right-40 w-96 h-96 bg-pink-600/15 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 left-1/3 w-96 h-96 bg-cyan-600/10 rounded-full blur-[120px]" />
      </div>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* Header */}
        <header className="text-center space-y-4 pt-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300 text-xs font-semibold tracking-wide uppercase">
            <Gavel className="w-3.5 h-3.5" />
            Multiplayer Auction Party Platform
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold font-display tracking-tight text-white">
            Bid<span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 via-pink-400 to-amber-300">Night</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto">
            Make tonight a bidding night. Create a private room, start with equal virtual currency, and outbid friends to build superheroes, kingdoms, squads, or anything you imagine.
          </p>
        </header>

        {error && (
          <div className="max-w-3xl mx-auto bg-red-500/15 border border-red-500/40 text-red-200 px-4 py-3 rounded-xl text-sm text-center">
            {error}
          </div>
        )}

        {showCustomEditor ? (
          <CustomGameEditor
            initialConfig={createDefaultCustomTemplate()}
            onSave={handleCreateCustom}
            onCancel={() => setShowCustomEditor(false)}
            submitLabel={loading ? 'Creating Room...' : 'Create Custom Room'}
          />
        ) : (
          <>
            {/* Player Profile Card */}
            <section className="bg-[#121324]/90 backdrop-blur border border-white/10 rounded-2xl p-5 sm:p-6 shadow-xl">
              <div className="flex flex-col lg:flex-row lg:items-center gap-6">
                <div className="flex items-center gap-4">
                  <PlayerAvatar
                    avatar={playerAvatar}
                    color={playerColor}
                    size="lg"
                  />
                  <div>
                    <h2 className="text-base font-bold font-display text-white">
                      Your Player Profile
                    </h2>
                    <p className="text-xs text-slate-400">
                      Pick your name, avatar, and signature color for tonight’s room.
                    </p>
                  </div>
                </div>

                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      maxLength={24}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="Enter your name..."
                      className="w-full bg-[#090a14] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Hero / Collection Name (optional)
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      value={identityTitle}
                      onChange={(e) => setIdentityTitle(e.target.value)}
                      placeholder="e.g. Captain Nova"
                      className="w-full bg-[#090a14] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs text-slate-400 mr-1.5">Avatar:</span>
                  {AVATAR_OPTIONS.map((av) => (
                    <button
                      key={av}
                      type="button"
                      onClick={() => setPlayerAvatar(av)}
                      className={`w-8 h-8 rounded-lg text-base flex items-center justify-center transition cursor-pointer ${
                        playerAvatar === av
                          ? 'bg-violet-500/30 ring-2 ring-violet-400 scale-105'
                          : 'bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      {av}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 mr-1">Color:</span>
                  {PLAYER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPlayerColor(c)}
                      className={`w-6 h-6 rounded-full transition cursor-pointer ${
                        playerColor === c
                          ? 'ring-2 ring-white scale-115'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* Main Actions Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Create Room: 2 Modes */}
              <div className="lg:col-span-8 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold font-display text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-amber-400" />
                    Host a New Game
                  </h2>
                  <span className="text-xs text-slate-400">
                    Choose a template or build from scratch
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Superhero Builder Card */}
                  <div className="group relative bg-gradient-to-br from-[#191636] to-[#111223] border border-violet-500/30 hover:border-violet-400/70 rounded-2xl p-6 flex flex-col justify-between transition shadow-xl">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-violet-500/20 text-violet-300">
                          <Zap className="w-3.5 h-3.5" />
                          Predefined Template
                        </span>
                        <span className="text-2xl">🦸</span>
                      </div>
                      <h3 className="text-xl font-bold font-display text-white mb-2">
                        Superhero Builder
                      </h3>
                      <p className="text-sm text-slate-300 leading-relaxed mb-4">
                        Bid on 12 iconic superpowers—from Flight and Super Speed to Time Manipulation—to craft a one-of-a-kind superhero.
                      </p>
                      <div className="flex flex-wrap gap-1.5 mb-6">
                        {['⚡ 1,000 Credits', '12 Powers', '25s Lots'].map((tag) => (
                          <span
                            key={tag}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-slate-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleStartSuperhero}
                      className="w-full py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-lg shadow-violet-600/25 transition cursor-pointer disabled:opacity-50"
                    >
                      {loading ? 'Creating...' : 'Create Superhero Room'}
                    </button>
                  </div>

                  {/* Custom Game Creation Card */}
                  <div className="group relative bg-gradient-to-br from-[#23152e] to-[#111223] border border-pink-500/30 hover:border-pink-400/70 rounded-2xl p-6 flex flex-col justify-between transition shadow-xl">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-pink-500/20 text-pink-300">
                          <Palette className="w-3.5 h-3.5" />
                          Custom Creation
                        </span>
                        <span className="text-2xl">🎨</span>
                      </div>
                      <h3 className="text-xl font-bold font-display text-white mb-2">
                        Custom Game Studio
                      </h3>
                      <p className="text-sm text-slate-300 leading-relaxed mb-4">
                        Design your own auction night! Draft a football squad, build a medieval kingdom, colonize space, or invent any theme.
                      </p>
                      <div className="flex flex-wrap gap-1.5 mb-6">
                        {['Custom Items', 'Custom Rules', 'Any Theme'].map((tag) => (
                          <span
                            key={tag}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-slate-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => setShowCustomEditor(true)}
                      className="w-full py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white shadow-lg shadow-pink-600/25 transition cursor-pointer disabled:opacity-50"
                    >
                      Build Custom Game
                    </button>
                  </div>
                </div>
              </div>

              {/* Join Existing Room */}
              <div className="lg:col-span-4 space-y-4">
                <h2 className="text-lg font-bold font-display text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-cyan-400" />
                  Join Friends
                </h2>

                <form
                  onSubmit={handleJoin}
                  className="bg-[#121324]/90 border border-cyan-500/30 rounded-2xl p-6 flex flex-col justify-between h-[calc(100%-2.25rem)] shadow-xl"
                >
                  <div className="space-y-4">
                    <p className="text-sm text-slate-300">
                      Got a room code or invite link? Enter the 6-character code below to jump into the lobby.
                    </p>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                        Room Code
                      </label>
                      <input
                        type="text"
                        maxLength={8}
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="e.g. BN4K9P"
                        className="w-full bg-[#090a14] border border-white/15 rounded-xl px-4 py-3 text-center text-xl font-mono font-bold tracking-[0.25em] text-cyan-300 uppercase focus:outline-none focus:border-cyan-400"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !joinCode.trim()}
                    className="mt-6 w-full py-3 rounded-xl font-bold text-sm bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-600/25 transition inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
                  >
                    <LogIn className="w-4 h-4" />
                    {loading ? 'Joining...' : 'Join Room'}
                  </button>
                </form>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
