import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { Server } from 'socket.io';
import roomApiHandler from '../api/room.js';
import { RoomManager } from './roomManager.js';
import type {
  CreateRoomPayload,
  GameConfig,
  JoinRoomPayload,
  SocketAck,
} from '../shared/types.js';

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const roomManager = new RoomManager((roomCode, state) => {
  io.to(roomCode).emit('room:state', state);
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'bidnight' });
});

app.all('/api/room', (req, res) => {
  void roomApiHandler(req, res);
});

// Serve built frontend in production
if (process.env.NODE_ENV === 'production') {
  const distDir = path.resolve(process.cwd(), 'dist');
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

io.on('connection', (socket) => {
  socket.on(
    'room:create',
    (
      payload: CreateRoomPayload,
      ack?: (res: SocketAck<{ roomCode: string; playerId: string; state: unknown }>) => void,
    ) => {
      try {
        const { room, playerId } = roomManager.createRoom(payload, socket.id);
        socket.join(room.code);
        ack?.({ ok: true, data: { roomCode: room.code, playerId, state: room } });
      } catch (err) {
        ack?.({ ok: false, error: (err as Error).message });
      }
    },
  );

  socket.on(
    'room:join',
    (
      payload: JoinRoomPayload,
      ack?: (res: SocketAck<{ roomCode: string; playerId: string; state: unknown }>) => void,
    ) => {
      const result = roomManager.joinRoom(payload, socket.id);
      if (!result.ok) {
        ack?.({ ok: false, error: result.error });
        return;
      }
      socket.join(result.room.code);
      ack?.({
        ok: true,
        data: { roomCode: result.room.code, playerId: result.playerId, state: result.room },
      });
    },
  );

  socket.on(
    'room:update_config',
    (config: GameConfig, ack?: (res: SocketAck) => void) => {
      const mapping = roomManager.getSocketMapping(socket.id);
      if (!mapping) return ack?.({ ok: false, error: 'Not in a room.' });
      ack?.(roomManager.updateConfig(mapping.roomCode, mapping.playerId, config));
    },
  );

  socket.on(
    'player:update_identity',
    (identityTitle: string, ack?: (res: SocketAck) => void) => {
      const mapping = roomManager.getSocketMapping(socket.id);
      if (!mapping) return ack?.({ ok: false, error: 'Not in a room.' });
      ack?.(roomManager.updatePlayerIdentity(mapping.roomCode, mapping.playerId, identityTitle));
    },
  );

  socket.on(
    'room:kick',
    (targetPlayerId: string, ack?: (res: SocketAck) => void) => {
      const mapping = roomManager.getSocketMapping(socket.id);
      if (!mapping) return ack?.({ ok: false, error: 'Not in a room.' });
      ack?.(roomManager.kickPlayer(mapping.roomCode, mapping.playerId, targetPlayerId));
    },
  );

  socket.on('game:start', (ack?: (res: SocketAck) => void) => {
    const mapping = roomManager.getSocketMapping(socket.id);
    if (!mapping) return ack?.({ ok: false, error: 'Not in a room.' });
    ack?.(roomManager.startGame(mapping.roomCode, mapping.playerId));
  });

  socket.on('auction:bid', (amount: number, ack?: (res: SocketAck) => void) => {
    const mapping = roomManager.getSocketMapping(socket.id);
    if (!mapping) return ack?.({ ok: false, error: 'Not in a room.' });
    ack?.(roomManager.placeBid(mapping.roomCode, mapping.playerId, amount));
  });

  socket.on('auction:next', (ack?: (res: SocketAck) => void) => {
    const mapping = roomManager.getSocketMapping(socket.id);
    if (!mapping) return ack?.({ ok: false, error: 'Not in a room.' });
    ack?.(roomManager.nextItem(mapping.roomCode, mapping.playerId));
  });

  socket.on('auction:toggle_pause', (ack?: (res: SocketAck) => void) => {
    const mapping = roomManager.getSocketMapping(socket.id);
    if (!mapping) return ack?.({ ok: false, error: 'Not in a room.' });
    ack?.(roomManager.togglePause(mapping.roomCode, mapping.playerId));
  });

  socket.on('auction:close_early', (ack?: (res: SocketAck) => void) => {
    const mapping = roomManager.getSocketMapping(socket.id);
    if (!mapping) return ack?.({ ok: false, error: 'Not in a room.' });
    ack?.(roomManager.closeAuctionEarly(mapping.roomCode, mapping.playerId));
  });

  socket.on('game:end_early', (ack?: (res: SocketAck) => void) => {
    const mapping = roomManager.getSocketMapping(socket.id);
    if (!mapping) return ack?.({ ok: false, error: 'Not in a room.' });
    ack?.(roomManager.endGameEarly(mapping.roomCode, mapping.playerId));
  });

  socket.on('room:reset', (ack?: (res: SocketAck) => void) => {
    const mapping = roomManager.getSocketMapping(socket.id);
    if (!mapping) return ack?.({ ok: false, error: 'Not in a room.' });
    ack?.(roomManager.resetToLobby(mapping.roomCode, mapping.playerId));
  });

  socket.on('disconnect', () => {
    roomManager.handleDisconnect(socket.id);
  });
});

const PORT = Number(process.env.PORT) || 3001;
server.listen(PORT, () => {
  console.log(`BidNight server listening on http://localhost:${PORT}`);
});
