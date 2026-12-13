import { startTransition, useCallback, useEffect, useRef, useState } from 'react';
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
import { unlockLotCountdownAudio } from './lib/audio';
import {
  clearSession,
  fetchRoomState,
  loadSession,
  postRoomAction,
  saveSession,
} from './lib/socket';

export function App() {
  useEffect(() => {
    window.addEventListener('pointerdown', unlockLotCountdownAudio, { once: true, capture: true });
    window.addEventListener('keydown', unlockLotCountdownAudio, { once: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', unlockLotCountdownAudio, true);
      window.removeEventListener('keydown', unlockLotCountdownAudio, true);
    };
  }, []);

  const urlParams = new URLSearchParams(window.location.search);
  const inviteCode = urlParams.get('room')?.toUpperCase() || '';
  const saved = loadSession();
  const [room, setRoom] = useState<RoomState | null>(null);
  const roomRef = useRef<RoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(saved?.sessionToken || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bidError, setBidError] = useState<string | null>(null);
  const actionVersion = useRef(0);
  const actionInProgress = useRef(false);

  useEffect(() => { roomRef.current = room; }, [room]);

  const restoreCachedItemImages = (next: RoomState): RoomState => {
    const previous = roomRef.current;
    if (!previous) return next;
    const cachedImages = new Map(previous.config.items.filter((item) => item.imageUrl).map((item) => [item.id, item.imageUrl!]));
    const restoreImage = <T extends { id: string; imageUrl?: string }>(item: T): T => {
      const imageUrl = item.imageUrl || cachedImages.get(item.id);
      return imageUrl && !item.imageUrl ? { ...item, imageUrl } : item;
    };
    return {
      ...next,
      config: { ...next.config, items: next.config.items.map(restoreImage) },
      players: next.players.map((player) => ({ ...player, acquiredItems: player.acquiredItems.map(restoreImage) })),
      soldSummary: next.soldSummary ? { ...next.soldSummary, item: restoreImage(next.soldSummary.item) } : null,
    };
  };

  const syncRoom = useCallback(
    async (code: string, currentPlayerId: string, token: string) => {
      const requestVersion = actionVersion.current;
      const res = await fetchRoomState(code, token);
      if (requestVersion !== actionVersion.current) return;
      if (res.unchanged) return;
      if (res.ok && res.data) {
        const stillInRoom = res.data.players.some((p) => p.id === currentPlayerId);
        if (!stillInRoom) {
          clearSession();
          setRoom(null);
          setPlayerId(null);
          setSessionToken(null);
          setError('You were removed from the room.');
          return;
        }
        const updatedRoom = restoreCachedItemImages(res.data);
        if (roomRef.current?.revision === updatedRoom.revision) return;
        // Poll responses are background updates. Let clicks, tab changes, and
        // typing stay responsive while React applies a new room snapshot.
        startTransition(() => setRoom(updatedRoom));
      } else if (res.error?.includes('room session')) {
        clearSession();
        setRoom(null);
        setPlayerId(null);
        setSessionToken(null);
        setError('Your room session expired. Join the room again to continue.');
      }
    },
    [],
  );

  // Attempt auto-reconnect on mount
  useEffect(() => {
    if (saved && !saved.sessionToken) {
      clearSession();
      setSessionToken(null);
    }
    if (saved?.sessionToken && (!inviteCode || inviteCode === saved.roomCode)) {
      postRoomAction<{ roomCode: string; playerId: string; sessionToken: string; state: RoomState }>({
        action: 'join',
        payload: {
          roomCode: saved.roomCode,
          playerName: saved.playerName,
          playerAvatar: saved.playerAvatar,
          playerColor: saved.playerColor,
          reconnectToken: saved.sessionToken,
        } satisfies JoinRoomPayload,
      }).then((res) => {
        if (res.ok && res.data) {
          saveSession({
            roomCode: res.data.roomCode,
            playerId: res.data.playerId,
            sessionToken: res.data.sessionToken,
            playerName: saved.playerName,
            playerAvatar: saved.playerAvatar,
            playerColor: saved.playerColor,
          });
          setRoom(res.data.state);
          setPlayerId(res.data.playerId);
          setSessionToken(res.data.sessionToken);
        } else {
          clearSession();
          setSessionToken(null);
        }
      });
    }
  }, []);

  // Poll room state in real time while in a room
  useEffect(() => {
    if (!room?.code || !playerId || !sessionToken) return;

    const intervalMs =
      room.phase === 'bidding' || room.phase === 'item_sold'
        ? 250
        : room.phase === 'lobby'
          ? 1400
          : 3000;

    let syncing = false;
    const id = setInterval(() => {
      if (syncing || actionInProgress.current) return;
      syncing = true;
      void syncRoom(room.code, playerId, sessionToken).finally(() => {
        syncing = false;
      });
    }, intervalMs);

    return () => clearInterval(id);
  }, [room?.code, room?.phase, playerId, sessionToken, syncRoom]);

  const handleCreateRoom = async (payload: CreateRoomPayload) => {
    setLoading(true);
    setError(null);
    const res = await postRoomAction<{
      roomCode: string;
      playerId: string;
      sessionToken: string;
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
      sessionToken: res.data.sessionToken,
      playerName: payload.playerName,
      playerAvatar: payload.playerAvatar,
      playerColor: payload.playerColor,
    });
    setPlayerId(res.data.playerId);
    setSessionToken(res.data.sessionToken);
    setRoom(res.data.state);
  };

  const handleJoinRoom = async (payload: JoinRoomPayload) => {
    setLoading(true);
    setError(null);
    const res = await postRoomAction<{
      roomCode: string;
      playerId: string;
      sessionToken: string;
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
      sessionToken: res.data.sessionToken,
      playerName: payload.playerName,
      playerAvatar: payload.playerAvatar,
      playerColor: payload.playerColor,
    });
    setPlayerId(res.data.playerId);
    setSessionToken(res.data.sessionToken);
    setRoom(res.data.state);
  };

  const runAction = async (
    action: string,
    extra: Record<string, unknown> = {},
    onErr?: (msg: string) => void,
  ) => {
    if (!room || !playerId || !sessionToken) return;
    actionVersion.current += 1;
    actionInProgress.current = true;
    try {
      const res = await postRoomAction<RoomState>({
        action,
        roomCode: room.code,
        sessionToken,
        ...extra,
      });
      if (res.data) {
        const updatedRoom = action === 'update_config' ? res.data : restoreCachedItemImages(res.data);
        if (roomRef.current?.revision !== updatedRoom.revision) setRoom(updatedRoom);
      }
      if (!res.ok) {
        if (res.error?.includes('session')) {
          clearSession();
          setSessionToken(null);
          setPlayerId(null);
          setRoom(null);
          setError('Your room session expired. Join the room again to continue.');
        }
        onErr?.(res.error || 'Action failed.');
      }
    } finally {
      actionInProgress.current = false;
      actionVersion.current += 1;
    }
  };

  const handleLeave = () => {
    clearSession();
    setRoom(null);
    setPlayerId(null);
    setSessionToken(null);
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
        onChat={async (message: string) => {
          await runAction('chat', { message });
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
        onLeaveRoom={async () => {
          if (room && playerId && sessionToken) {
            const res = await postRoomAction<RoomState>({ action: 'leave', roomCode: room.code, sessionToken });
            if (!res.ok) { setError(res.error || 'Could not leave the room.'); return; }
          }
          handleLeave();
        }}
        onUpdateIdentity={async (title: string) => {
          await runAction('update_identity', { identityTitle: title });
        }}
        onChat={async (message: string) => {
          await runAction('chat', { message });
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
