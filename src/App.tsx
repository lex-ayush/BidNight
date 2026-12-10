import { useEffect, useState } from 'react';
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
  emitAck,
  getSocket,
  loadSession,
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

  useEffect(() => {
    const socket = getSocket();

    const handleState = (nextState: RoomState) => {
      setRoom(nextState);
      setBidError(null);
    };

    socket.on('room:state', handleState);

    // Attempt auto-reconnect if we have a saved session and no conflicting invite code
    if (saved && (!inviteCode || inviteCode === saved.roomCode)) {
      emitAck<JoinRoomPayload, { roomCode: string; playerId: string; state: RoomState }>(
        'room:join',
        {
          roomCode: saved.roomCode,
          playerName: saved.playerName,
          playerAvatar: saved.playerAvatar,
          playerColor: saved.playerColor,
          reconnectPlayerId: saved.playerId,
        },
      ).then((res) => {
        if (res.ok && res.data) {
          setRoom(res.data.state);
          setPlayerId(res.data.playerId);
        } else {
          clearSession();
        }
      });
    }

    return () => {
      socket.off('room:state', handleState);
    };
  }, []);

  const handleCreateRoom = async (payload: CreateRoomPayload) => {
    setLoading(true);
    setError(null);
    const res = await emitAck<
      CreateRoomPayload,
      { roomCode: string; playerId: string; state: RoomState }
    >('room:create', payload);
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
    const res = await emitAck<
      JoinRoomPayload,
      { roomCode: string; playerId: string; state: RoomState }
    >('room:join', payload);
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

  const handleLeave = () => {
    clearSession();
    setRoom(null);
    setPlayerId(null);
    window.history.replaceState({}, '', '/');
    const socket = getSocket();
    socket.disconnect();
    socket.connect();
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
          const res = await emitAck('room:update_config', cfg);
          if (!res.ok) setError(res.error || 'Failed to update config.');
        }}
        onStartGame={async () => {
          const res = await emitAck('game:start');
          if (!res.ok) setError(res.error || 'Failed to start game.');
        }}
        onKickPlayer={async (targetId: string) => {
          await emitAck('room:kick', targetId);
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
          const res = await emitAck('auction:bid', amount);
          if (!res.ok) setBidError(res.error || 'Bid rejected.');
        }}
        onNextItem={async () => {
          await emitAck('auction:next');
        }}
        onTogglePause={async () => {
          await emitAck('auction:toggle_pause');
        }}
        onCloseEarly={async () => {
          await emitAck('auction:close_early');
        }}
        onEndGameEarly={async () => {
          await emitAck('game:end_early');
        }}
        onUpdateIdentity={async (title: string) => {
          await emitAck('player:update_identity', title);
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
        await emitAck('room:reset');
      }}
      onLeave={handleLeave}
    />
  );
}

export default App;
