import { useCallback, useEffect, useState } from 'react';
import type {
  CreateRoomPayload,
  GameConfig,
  JoinRoomPayload,
  RoomState,
} from '../shared/types';
import { HomeView } from './components/HomeView';
import { LiveAuctionView } from './components/LiveAuctionView';
import { LobbyView } from './components/LobbyView';
import { ResultsView } from './components/ResultsView';
import {
  clearSession,
  fetchRoomState,
  loadSession,
  postRoomAction,
  saveSession,
} from './lib/socket';

export function App() {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bidError, setBidError] = useState<string | null>(null);

  const urlParams = new URLSearchParams(window.location.search);
  const inviteCode = urlParams.get('room')?.toUpperCase() || '';
  const saved = loadSession();

  const syncRoom = useCallback(
    async (code: string, currentPlayerId: string) => {
      const res = await fetchRoomState(code);
      if (res.ok && res.data) {
        const stillInRoom = res.data.players.some((p) => p.id === currentPlayerId);
        if (!stillInRoom) {
          clearSession();
          setRoom(null);
          setPlayerId(null);
          setError('You were removed from the room.');
          return;
        }
        setRoom(res.data);
      }
    },
    [],
  );

  // Attempt auto-reconnect on mount
  useEffect(() => {
    if (saved && (!inviteCode || inviteCode === saved.roomCode)) {
      postRoomAction<{ roomCode: string; playerId: string; state: RoomState }>({
        action: 'join',
        payload: {
          roomCode: saved.roomCode,
          playerName: saved.playerName,
          playerAvatar: saved.playerAvatar,
          playerColor: saved.playerColor,
          reconnectPlayerId: saved.playerId,
        } satisfies JoinRoomPayload,
      }).then((res) => {
        if (res.ok && res.data) {
          setRoom(res.data.state);
          setPlayerId(res.data.playerId);
        } else {
          clearSession();
        }
      });
    }
  }, []);

  // Poll room state in real time while in a room
  useEffect(() => {
    if (!room?.code || !playerId) return;

    const intervalMs =
      room.phase === 'bidding' || room.phase === 'item_sold'
        ? 700
        : room.phase === 'lobby'
          ? 1400
          : 3000;

    const id = setInterval(() => {
      void syncRoom(room.code, playerId);
    }, intervalMs);

    return () => clearInterval(id);
  }, [room?.code, room?.phase, playerId, syncRoom]);

  const handleCreateRoom = async (payload: CreateRoomPayload) => {
    setLoading(true);
    setError(null);
    const res = await postRoomAction<{
      roomCode: string;
      playerId: string;
      state: RoomState;
    }>({
      action: 'create',
      payload,
    });
    setLoading(false);

    if (!res.ok || !res.data) {
      setError(res.error || 'Could not create room.');
      return;
    }

    saveSession({
      roomCode: res.data.roomCode,
      playerId: res.data.playerId,
      playerName: payload.playerName,
      playerAvatar: payload.playerAvatar,
      playerColor: payload.playerColor,
    });
    setPlayerId(res.data.playerId);
    setRoom(res.data.state);
  };

  const handleJoinRoom = async (payload: JoinRoomPayload) => {
    setLoading(true);
    setError(null);
    const res = await postRoomAction<{
      roomCode: string;
      playerId: string;
      state: RoomState;
    }>({
      action: 'join',
      payload,
    });
    setLoading(false);

    if (!res.ok || !res.data) {
      setError(res.error || 'Could not join room.');
      return;
    }

    saveSession({
      roomCode: res.data.roomCode,
      playerId: res.data.playerId,
      playerName: payload.playerName,
      playerAvatar: payload.playerAvatar,
      playerColor: payload.playerColor,
    });
    setPlayerId(res.data.playerId);
    setRoom(res.data.state);
  };

  const runAction = async (
    action: string,
    extra: Record<string, unknown> = {},
    onErr?: (msg: string) => void,
  ) => {
    if (!room || !playerId) return;
    const res = await postRoomAction<RoomState>({
      action,
      roomCode: room.code,
      playerId,
      ...extra,
    });
    if (res.data) {
      setRoom(res.data);
    }
    if (!res.ok) {
      onErr?.(res.error || 'Action failed.');
    }
  };

  const handleLeave = () => {
    clearSession();
    setRoom(null);
    setPlayerId(null);
    setError(null);
    window.history.replaceState({}, '', '/');
  };

  if (!room || !playerId) {
    return (
      <HomeView
        initialRoomCode={inviteCode}
        initialName={saved?.playerName || ''}
        initialAvatar={saved?.playerAvatar}
        initialColor={saved?.playerColor}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        loading={loading}
        error={error}
      />
    );
  }

  if (room.phase === 'lobby') {
    return (
      <LobbyView
        room={room}
        playerId={playerId}
        onUpdateConfig={async (cfg: GameConfig) => {
          await runAction('update_config', { config: cfg }, (m) => setError(m));
        }}
        onStartGame={async () => {
          await runAction('start', {}, (m) => setError(m));
        }}
        onKickPlayer={async (targetId: string) => {
          await runAction('kick', { targetPlayerId: targetId });
        }}
        onLeave={handleLeave}
      />
    );
  }

  if (room.phase === 'bidding' || room.phase === 'item_sold') {
    return (
      <LiveAuctionView
        room={room}
        playerId={playerId}
        onPlaceBid={async (amount: number) => {
          setBidError(null);
          await runAction('bid', { amount }, (m) => setBidError(m));
        }}
        onNextItem={async () => {
          await runAction('next');
        }}
        onTogglePause={async () => {
          await runAction('toggle_pause');
        }}
        onCloseEarly={async () => {
          await runAction('close_early');
        }}
        onEndGameEarly={async () => {
          await runAction('end_early');
        }}
        onUpdateIdentity={async (title: string) => {
          await runAction('update_identity', { identityTitle: title });
        }}
        bidError={bidError}
      />
    );
  }

  return (
    <ResultsView
      room={room}
      playerId={playerId}
      onResetToLobby={async () => {
        await runAction('reset');
      }}
      onLeave={handleLeave}
    />
  );
}

export default App;
