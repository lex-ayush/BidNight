import { Redis } from '@upstash/redis';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  closeCurrentAuctionState,
  createRoomState,
  endGameEarlyState,
  generateRoomCode,
  joinRoomState,
  kickPlayerState,
  nextItemState,
  placeBidState,
  resetToLobbyState,
  settleExpiredTimer,
  startGameState,
  togglePauseState,
  updateConfigState,
  updateIdentityState,
} from '../shared/auctionEngine.js';
import type {
  CreateRoomPayload,
  GameConfig,
  JoinRoomPayload,
  RoomState,
} from '../shared/types.js';

const ROOM_TTL_SEC = 60 * 60 * 24; // 24 hours
const memoryStore = new Map<string, RoomState>();

let cachedRedis: Redis | null | undefined;
function getRedis(): Redis | null {
  if (cachedRedis !== undefined) return cachedRedis;
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) {
    cachedRedis = new Redis({ url, token });
  } else {
    cachedRedis = null;
  }
  return cachedRedis;
}

async function loadRoom(code: string): Promise<RoomState | null> {
  const key = `bidnight:room:${code.toUpperCase()}`;
  const redis = getRedis();
  if (redis) {
    const data = await redis.get<RoomState>(key);
    return data ?? null;
  }
  return memoryStore.get(key) ?? null;
}

async function saveRoom(room: RoomState): Promise<void> {
  const key = `bidnight:room:${room.code.toUpperCase()}`;
  const redis = getRedis();
  if (redis) {
    await redis.set(key, room, { ex: ROOM_TTL_SEC });
  } else {
    memoryStore.set(key, room);
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body || '{}') as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

export default async function handler(
  req: IncomingMessage & { query?: Record<string, unknown>; body?: unknown },
  res: ServerResponse,
) {
  try {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const method = (req.method || 'GET').toUpperCase();

    if (method === 'GET') {
      const rawCode =
        (typeof req.query?.code === 'string'
          ? req.query.code
          : urlObj.searchParams.get('code')) || '';
      const code = rawCode.trim().toUpperCase();
      if (!code) {
        return sendJson(res, 400, { ok: false, error: 'Missing room code.' });
      }

      const room = await loadRoom(code);
      if (!room) {
        return sendJson(res, 404, { ok: false, error: `Room "${code}" not found.` });
      }

      if (settleExpiredTimer(room)) {
        await saveRoom(room);
      }

      return sendJson(res, 200, { ok: true, data: room });
    }

    if (method !== 'POST') {
      return sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    }

    const body = await readBody(req);
    const action = String(body.action || '');

    if (action === 'create') {
      const payload = body.payload as CreateRoomPayload;
      if (!payload || !payload.config) {
        return sendJson(res, 400, { ok: false, error: 'Invalid room payload.' });
      }

      let code = generateRoomCode();
      for (let i = 0; i < 6; i++) {
        const exists = await loadRoom(code);
        if (!exists) break;
        code = generateRoomCode();
      }

      const { room, playerId } = createRoomState(code, payload);
      await saveRoom(room);
      return sendJson(res, 200, {
        ok: true,
        data: { roomCode: room.code, playerId, state: room },
      });
    }

    if (action === 'join') {
      const payload = body.payload as JoinRoomPayload;
      const code = payload?.roomCode?.trim().toUpperCase();
      if (!code) {
        return sendJson(res, 400, { ok: false, error: 'Room code is required.' });
      }
      const room = await loadRoom(code);
      if (!room) {
        return sendJson(res, 404, { ok: false, error: `Room "${code}" was not found.` });
      }
      settleExpiredTimer(room);
      const resJoin = joinRoomState(room, payload);
      if (!resJoin.ok) {
        return sendJson(res, 400, resJoin);
      }
      await saveRoom(room);
      return sendJson(res, 200, {
        ok: true,
        data: { roomCode: room.code, playerId: resJoin.playerId, state: room },
      });
    }

    const roomCode = String(body.roomCode || '').trim().toUpperCase();
    const playerId = String(body.playerId || '');
    if (!roomCode || !playerId) {
      return sendJson(res, 400, { ok: false, error: 'Missing roomCode or playerId.' });
    }

    const room = await loadRoom(roomCode);
    if (!room) {
      return sendJson(res, 404, { ok: false, error: `Room "${roomCode}" not found.` });
    }

    let result: { ok: boolean; error?: string };

    switch (action) {
      case 'update_config':
        result = updateConfigState(room, playerId, body.config as GameConfig);
        break;
      case 'update_identity':
        result = updateIdentityState(room, playerId, String(body.identityTitle || ''));
        break;
      case 'kick':
        result = kickPlayerState(room, playerId, String(body.targetPlayerId || ''));
        break;
      case 'start':
        result = startGameState(room, playerId);
        break;
      case 'bid':
        result = placeBidState(room, playerId, Number(body.amount));
        break;
      case 'next':
        result = nextItemState(room, playerId);
        break;
      case 'toggle_pause':
        result = togglePauseState(room, playerId);
        break;
      case 'close_early':
        if (room.hostId !== playerId) {
          result = { ok: false, error: 'Only the host can close the lot early.' };
        } else {
          result = closeCurrentAuctionState(room);
        }
        break;
      case 'end_early':
        result = endGameEarlyState(room, playerId);
        break;
      case 'reset':
        result = resetToLobbyState(room, playerId);
        break;
      default:
        return sendJson(res, 400, { ok: false, error: `Unknown action "${action}".` });
    }

    // Even if a bid failed due to expired timer, persist the settled state
    await saveRoom(room);

    if (!result.ok) {
      return sendJson(res, 400, { ok: false, error: result.error, data: room });
    }

    return sendJson(res, 200, { ok: true, data: room });
  } catch (err) {
    console.error('API /api/room error:', err);
    return sendJson(res, 500, {
      ok: false,
      error: (err as Error).message || 'Internal server error.',
    });
  }
}
