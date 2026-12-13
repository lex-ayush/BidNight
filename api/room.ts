import { Redis } from '@upstash/redis';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  closeCurrentAuctionState,
  createRoomState,
  endGameEarlyState,
  generateRoomCode,
  joinRoomState,
  kickPlayerState,
  leaveRoomState,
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
  Player,
  RoomState,
} from '../shared/types.js';

const ROOM_TTL_SEC = 60 * 60;
const ROOM_END_TTL_SEC = 5 * 60;
const ROOM_KEY = (code: string) => `bidnight:room:${code.toUpperCase()}`;
const LOCK_KEY = (code: string) => `bidnight:lock:${code.toUpperCase()}`;
const RATE_KEY = (key: string) => `bidnight:rate:${key}`;
const LOCK_TTL_MS = 30_000;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const memoryStore = new Map<string, RoomState>();
const memoryLocks = new Map<string, Promise<void>>();
const memoryLimits = new Map<string, { count: number; expiresAt: number }>();

const RELEASE_LOCK = `if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end`;
const SAVE_AND_RELEASE = `if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end; redis.call('SET', KEYS[2], ARGV[2], 'EX', ARGV[3]); redis.call('DEL', KEYS[1]); return 1`;
const INCREMENT_LIMIT = `local count = redis.call('INCR', KEYS[1]); if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end; return count`;
const releaseLockScript = (redis: Redis) => redis.createScript<number>(RELEASE_LOCK);
const saveAndReleaseScript = (redis: Redis) => redis.createScript<number>(SAVE_AND_RELEASE);
const incrementLimitScript = (redis: Redis) => redis.createScript<number>(INCREMENT_LIMIT);

class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

let cachedRedis: Redis | null | undefined;
export function configureRoomRedisForTests(redis: Redis | null) { cachedRedis = redis; }
function getRedis(): Redis | null {
  if (cachedRedis !== undefined) return cachedRedis;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  cachedRedis = url && token ? new Redis({ url, token }) : null;
  return cachedRedis;
}

function assertProductionStore() {
  const isProduction = process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
  if (isProduction && !getRedis()) {
    throw new ApiError(503, 'Room storage is unavailable. Please try again later.');
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function newSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

async function loadRoom(code: string): Promise<RoomState | null> {
  const redis = getRedis();
  if (redis) return (await redis.get<RoomState>(ROOM_KEY(code))) ?? null;
  return memoryStore.get(ROOM_KEY(code)) ?? null;
}

function publicRoom(room: RoomState, includeImages = true): RoomState {
  const safe = structuredClone(room);
  if (!includeImages) {
    safe.config.items = safe.config.items.map(({ imageUrl: _imageUrl, ...item }) => item);
    if (safe.soldSummary) {
      const { imageUrl: _imageUrl, ...item } = safe.soldSummary.item;
      safe.soldSummary.item = item;
    }
  }
  safe.players = safe.players.map((player) => {
    const { credentialHash: _credentialHash, ...visible } = player;
    if (includeImages) return visible as Player;
    return {
      ...visible,
      acquiredItems: visible.acquiredItems.map(({ imageUrl: _imageUrl, ...item }) => item),
    } as Player;
  });
  return safe;
}

function roomTtl(room: RoomState): number {
  const createdExpiry = room.createdAt + ROOM_TTL_SEC * 1000;
  const endedExpiry = room.finishedAt ? room.finishedAt + ROOM_END_TTL_SEC * 1000 : Infinity;
  return Math.max(1, Math.ceil((Math.min(createdExpiry, endedExpiry) - Date.now()) / 1000));
}

async function withLocalLock<T>(code: string, operation: () => Promise<T>): Promise<T> {
  const key = code.toUpperCase();
  const previous = memoryLocks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => { release = resolve; });
  const tail = previous.then(() => current);
  memoryLocks.set(key, tail);
  await previous;
  try {
    return await operation();
  } finally {
    release();
    if (memoryLocks.get(key) === tail) memoryLocks.delete(key);
  }
}

async function mutateRoom<T>(code: string, operation: (room: RoomState) => T | Promise<T>): Promise<{ room: RoomState; result: T }> {
  const redis = getRedis();
  if (!redis) {
    return withLocalLock(code, async () => {
      const room = await loadRoom(code);
      if (!room) throw new ApiError(404, `Room "${code}" not found.`);
      const result = await operation(room);
      room.revision = (room.revision ?? 0) + 1;
      memoryStore.set(ROOM_KEY(code), room);
      return { room, result };
    });
  }

  const lockKey = LOCK_KEY(code);
  const roomKey = ROOM_KEY(code);
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const token = randomBytes(18).toString('base64url');
    const acquired = await redis.set(lockKey, token, { nx: true, px: LOCK_TTL_MS });
    if (acquired) {
      let savedAndReleased = false;
      try {
        const room = await redis.get<RoomState>(roomKey);
        if (!room) throw new ApiError(404, `Room "${code}" not found.`);
        const result = await operation(room);
        room.revision = (room.revision ?? 0) + 1;
        const ttl = roomTtl(room);
        const saved = await saveAndReleaseScript(redis).eval([lockKey, roomKey], [token, JSON.stringify(room), String(ttl)]);
        if (Number(saved) !== 1) throw new ApiError(503, 'Room update timed out. Please retry your action.');
        savedAndReleased = true;
        return { room, result };
      } finally {
        if (!savedAndReleased) {
          try { await releaseLockScript(redis).eval([lockKey], [token]); } catch { /* Expired leases are reclaimed automatically. */ }
        }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 15 + randomInt(20)));
  }
  throw new ApiError(503, 'This room is busy. Please retry your action.');
}

async function saveNewRoom(room: RoomState): Promise<boolean> {
  const redis = getRedis();
  const key = ROOM_KEY(room.code);
  if (redis) {
    const result = await redis.set(key, room, { nx: true, ex: roomTtl(room) });
    return Boolean(result);
  }
  if (memoryStore.has(key)) return false;
  memoryStore.set(key, room);
  return true;
}

async function enforceLimit(key: string, max: number, windowMs: number) {
  const redis = getRedis();
  let count: number;
  if (redis) {
    count = Number(await incrementLimitScript(redis).eval([RATE_KEY(key)], [String(windowMs)]));
  } else {
    const now = Date.now();
    const entry = memoryLimits.get(key);
    if (!entry || entry.expiresAt <= now) {
      memoryLimits.set(key, { count: 1, expiresAt: now + windowMs });
      count = 1;
    } else {
      count = ++entry.count;
    }
  }
  if (count > max) throw new ApiError(429, 'Too many requests. Please wait a moment and try again.');
}

function requestIp(req: IncomingMessage): string {
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.length < 80) return realIp.trim();
  const forwarded = req.headers['x-forwarded-for'];
  const chain = Array.isArray(forwarded) ? forwarded.join(',') : forwarded;
  const trustedIp = chain?.split(',').map((ip) => ip.trim()).filter(Boolean).at(-1);
  return (trustedIp || req.socket.remoteAddress || 'unknown').trim().slice(0, 80);
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function boundedString(value: unknown, label: string, min: number, max: number): string {
  if (typeof value !== 'string') throw new ApiError(400, `${label} must be text.`);
  const result = value.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (result.length < min || result.length > max) throw new ApiError(400, `${label} must be between ${min} and ${max} characters.`);
  return result;
}

function boundedNumber(value: unknown, label: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new ApiError(400, `${label} must be between ${min} and ${max}.`);
  }
  return Math.floor(value);
}

function validateConfig(input: unknown): GameConfig {
  if (!record(input)) throw new ApiError(400, 'Invalid game configuration.');
  const mode = input.mode;
  if (mode !== 'superhero' && mode !== 'custom') throw new ApiError(400, 'Choose a supported game mode.');
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 60) {
    throw new ApiError(400, 'A game must contain between 1 and 60 auction items.');
  }

  const usedItemIds = new Set<string>();
  const items = input.items.map((rawItem, index) => {
    if (!record(rawItem)) throw new ApiError(400, `Auction item ${index + 1} is invalid.`);
    const attributesInput = rawItem.attributes ?? [];
    if (!Array.isArray(attributesInput) || attributesInput.length > 12) throw new ApiError(400, `Auction item ${index + 1} has too many attributes.`);
    const attributes = attributesInput.map((rawAttribute) => {
      if (!record(rawAttribute)) throw new ApiError(400, 'Invalid item attribute.');
      return {
        label: boundedString(rawAttribute.label, 'Attribute name', 1, 32),
        value: boundedString(rawAttribute.value, 'Attribute value', 1, 64),
      };
    });
    const imageUrl = rawItem.imageUrl;
    if (imageUrl !== undefined && imageUrl !== '') {
      let validImage = false;
      if (typeof imageUrl === 'string' && imageUrl.length <= 1_500_000) {
        if (/^data:image\/(?:webp|png|jpeg);base64,[a-z0-9+/=]+$/i.test(imageUrl)) validImage = true;
        else if (imageUrl.length <= 2048) {
          try {
            const parsedImageUrl = new URL(imageUrl);
            validImage = parsedImageUrl.protocol === 'https:' && Boolean(parsedImageUrl.hostname);
          } catch { /* Invalid URL. */ }
        }
      }
      if (!validImage) {
        throw new ApiError(400, 'Item images must be secure image URLs or supported local image files under 1.5 MB.');
      }
    }
    const emoji = rawItem.emoji;
    if (emoji !== undefined && (typeof emoji !== 'string' || emoji.length > 12)) throw new ApiError(400, 'Item emoji is too long.');
    const proposedId = rawItem.id;
    const itemId = typeof proposedId === 'string' && /^[a-z0-9_-]{1,64}$/i.test(proposedId) && !usedItemIds.has(proposedId)
      ? proposedId
      : '';
    if (itemId) usedItemIds.add(itemId);
    return {
      id: itemId,
      name: boundedString(rawItem.name, 'Item name', 1, 64),
      description: rawItem.description === undefined ? '' : boundedString(rawItem.description, 'Item description', 0, 500),
      category: boundedString(rawItem.category || 'Item', 'Item category', 1, 40),
      startingBid: boundedNumber(rawItem.startingBid, 'Starting bid', 1, 1_000_000),
      imageUrl: typeof imageUrl === 'string' && imageUrl ? imageUrl : undefined,
      emoji: typeof emoji === 'string' ? emoji : undefined,
      accentColor: '#57ffd0',
      attributes,
    };
  });

  return {
    mode,
    title: boundedString(input.title, 'Game title', 1, 64),
    description: input.description === undefined ? '' : boundedString(input.description, 'Game description', 0, 800),
    themeContext: input.themeContext === undefined ? '' : boundedString(input.themeContext, 'Theme context', 0, 1200),
    collectionLabel: boundedString(input.collectionLabel, 'Collection name', 1, 48),
    currencyName: 'Dollars',
    currencySymbol: '$',
    startingCurrency: boundedNumber(input.startingCurrency, 'Starting balance', 100, 10_000_000),
    auctionDurationSec: boundedNumber(input.auctionDurationSec, 'Auction duration', 10, 180),
    antiSnipeSec: boundedNumber(input.antiSnipeSec, 'Anti-snipe time', 0, 30),
    minBidIncrement: boundedNumber(input.minBidIncrement, 'Minimum bid increment', 1, 1_000_000),
    items,
  };
}

function validateIdentity(payload: Record<string, unknown>) {
  const playerName = boundedString(payload.playerName, 'Username', 1, 24);
  const playerAvatar = typeof payload.playerAvatar === 'string' && payload.playerAvatar.length <= 12 ? payload.playerAvatar : '⚡';
  const playerColor = typeof payload.playerColor === 'string' && /^#[0-9a-f]{6}$/i.test(payload.playerColor) ? payload.playerColor : '#57ffd0';
  const identityTitle = typeof payload.identityTitle === 'string' ? payload.identityTitle.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 30) : undefined;
  return { playerName, playerAvatar, playerColor, identityTitle };
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (record(body) && record(body.data)) {
    const data = body.data;
    const candidate = record(data.state) ? data.state : data;
    if (typeof candidate.code === 'string') {
      res.setHeader('ETag', `"${candidate.revision ?? 0}"`);
      res.setHeader('X-BidNight-Config-Revision', String(candidate.configRevision ?? 0));
    }
  }
  res.end(JSON.stringify(body));
}

function sendNotModified(res: ServerResponse, etag: string, configRevision: number) {
  res.statusCode = 304;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('ETag', etag);
  res.setHeader('X-BidNight-Config-Revision', String(configRevision));
  res.end();
}

async function readBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body) > MAX_BODY_BYTES) throw new ApiError(413, 'Request body is too large.');
      try { return JSON.parse(req.body || '{}') as Record<string, unknown>; }
      catch { throw new ApiError(400, 'Request body must be valid JSON.'); }
    }
    if (Buffer.byteLength(JSON.stringify(req.body)) > MAX_BODY_BYTES) throw new ApiError(413, 'Request body is too large.');
    if (record(req.body)) return req.body;
    throw new ApiError(400, 'Request body must be a JSON object.');
  }
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += buffer.length;
    if (bytes > MAX_BODY_BYTES) throw new ApiError(413, 'Request body is too large.');
    chunks.push(buffer);
  }
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    if (!record(parsed)) throw new ApiError(400, 'Request body must be a JSON object.');
    return parsed;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, 'Request body must be valid JSON.');
  }
}

function validRoomCode(value: string): boolean {
  return /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(value);
}

function credentialPlayer(room: RoomState, sessionToken: unknown): Player | undefined {
  if (typeof sessionToken !== 'string' || sessionToken.length < 40 || sessionToken.length > 64) return undefined;
  const digest = hashToken(sessionToken);
  return room.players.find((player) => player.credentialHash === digest);
}

export default async function handler(
  req: IncomingMessage & { query?: Record<string, unknown>; body?: unknown },
  res: ServerResponse,
) {
  try {
    assertProductionStore();
    const url = new URL(req.url || '/', 'http://localhost');
    const method = (req.method || 'GET').toUpperCase();
    const ip = requestIp(req);

    if (method === 'GET') {
      const rawCode = (typeof req.query?.code === 'string' ? req.query.code : url.searchParams.get('code')) || '';
      const code = rawCode.trim().toUpperCase();
      if (!validRoomCode(code)) throw new ApiError(400, 'Enter a valid six-character room code.');
      const authorization = req.headers.authorization || '';
      const sessionToken = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
      if (sessionToken.length < 40 || sessionToken.length > 64) throw new ApiError(401, 'A valid room session is required.');
      const [,, loadedRoom] = await Promise.all([
        enforceLimit(`ip:${ip}`, 12_000, 60_000),
        enforceLimit(`session:${hashToken(sessionToken)}`, 600, 60_000),
        loadRoom(code),
      ]);
      let room = loadedRoom;
      if (!room) throw new ApiError(404, `Room "${code}" not found.`);
      if (!credentialPlayer(room, sessionToken)) throw new ApiError(401, 'Invalid room session. Join the room again.');
      if (room.phase === 'bidding' && !room.paused && room.endsAt !== null && Date.now() >= room.endsAt) {
        const settled = await mutateRoom(code, (lockedRoom) => settleExpiredTimer(lockedRoom));
        room = settled.room;
      }
      const etag = `"${room.revision ?? 0}"`;
      const rawConfigRevision = req.headers['x-bidnight-config-revision'];
      const clientConfigRevision = typeof rawConfigRevision === 'string' ? Number(rawConfigRevision) : -1;
      const configStale = !Number.isFinite(clientConfigRevision) || clientConfigRevision < (room.configRevision ?? 0);
      if (req.headers['if-none-match'] === etag && !configStale) return sendNotModified(res, etag, room.configRevision ?? 0);
      res.setHeader('ETag', etag);
      return sendJson(res, 200, { ok: true, data: publicRoom(room, configStale) });
    }

    if (method !== 'POST') throw new ApiError(405, 'Method not allowed.');
    const body = await readBody(req);
    const action = typeof body.action === 'string' ? body.action : '';

    if (action === 'create') {
      await Promise.all([enforceLimit(`ip:${ip}`, 6000, 60_000), enforceLimit(`ip:${ip}`, 120, 60_000)]);
      if (!record(body.payload)) throw new ApiError(400, 'Invalid room payload.');
      const identity = validateIdentity(body.payload);
      const config = validateConfig(body.payload.config);
      const payload: CreateRoomPayload = { ...identity, config };
      const sessionToken = newSessionToken();
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const code = generateRoomCode();
        const { room, playerId } = createRoomState(code, payload);
        room.players[0].credentialHash = hashToken(sessionToken);
        if (await saveNewRoom(room)) {
          return sendJson(res, 200, { ok: true, data: { roomCode: code, playerId, sessionToken, state: publicRoom(room) } });
        }
      }
      throw new ApiError(503, 'Could not allocate a room. Please retry.');
    }

    if (action === 'join') {
      await Promise.all([enforceLimit(`ip:${ip}`, 6000, 60_000), enforceLimit(`ip:${ip}`, 240, 60_000)]);
      if (!record(body.payload)) throw new ApiError(400, 'Invalid join payload.');
      const payload = body.payload;
      const code = typeof payload.roomCode === 'string' ? payload.roomCode.trim().toUpperCase() : '';
      if (!validRoomCode(code)) throw new ApiError(400, 'Enter a valid six-character room code.');
      const identity = validateIdentity(payload);
      const { room, result } = await mutateRoom(code, (lockedRoom) => {
        if (lockedRoom.players.some((player) => player.id === lockedRoom.hostId && !player.credentialHash)) {
          throw new ApiError(409, 'This room predates secure sessions. Create a new room to continue.');
        }
        let reconnectPlayerId: string | undefined;
        if (payload.reconnectToken !== undefined) {
          const existing = credentialPlayer(lockedRoom, payload.reconnectToken);
          if (!existing) throw new ApiError(401, 'Invalid room session. Join the room again.');
          reconnectPlayerId = existing.id;
        }
        const joinPayload: JoinRoomPayload = { roomCode: code, ...identity, reconnectPlayerId };
        const joined = joinRoomState(lockedRoom, joinPayload);
        if (!joined.ok) throw new ApiError(400, joined.error);
        const sessionToken = typeof payload.reconnectToken === 'string' ? payload.reconnectToken : newSessionToken();
        const player = lockedRoom.players.find((candidate) => candidate.id === joined.playerId);
        if (!player) throw new ApiError(401, 'Room membership could not be verified.');
        player.credentialHash = hashToken(sessionToken);
        return { playerId: joined.playerId, sessionToken };
      });
      return sendJson(res, 200, { ok: true, data: { roomCode: code, ...result, state: publicRoom(room) } });
    }

    const roomCode = typeof body.roomCode === 'string' ? body.roomCode.trim().toUpperCase() : '';
    if (!validRoomCode(roomCode)) throw new ApiError(400, 'Enter a valid six-character room code.');
    const sessionToken = body.sessionToken;
    if (typeof sessionToken !== 'string' || sessionToken.length < 40 || sessionToken.length > 64) {
      throw new ApiError(401, 'A valid room session is required.');
    }
    await Promise.all([
      enforceLimit(`ip:${ip}`, 6000, 60_000),
      enforceLimit(`session:${hashToken(sessionToken)}`, 600, 60_000),
    ]);

    const { room, result } = await mutateRoom(roomCode, (lockedRoom) => {
      const player = credentialPlayer(lockedRoom, sessionToken);
      if (!player) throw new ApiError(401, 'Invalid room session. Join the room again.');
      let actionResult: { ok: boolean; error?: string };
      switch (action) {
        case 'chat': {
          const message = boundedString(body.message, 'Chat message', 1, 240);
          const timestamp = Date.now();
          const normalizedMessage = message.toLowerCase();
          const isRecentDuplicate = lockedRoom.chat.some((previous) =>
            previous.playerId === player.id &&
            previous.message.toLowerCase() === normalizedMessage &&
            timestamp - previous.timestamp >= 0 &&
            timestamp - previous.timestamp < 2000,
          );
          if (!isRecentDuplicate) {
            lockedRoom.chat.push({ id: randomBytes(8).toString('hex'), playerId: player.id, playerName: player.name, message, timestamp });
            if (lockedRoom.chat.length > 100) lockedRoom.chat.splice(0, lockedRoom.chat.length - 100);
          }
          actionResult = { ok: true };
          break;
        }
        case 'update_config':
          actionResult = updateConfigState(lockedRoom, player.id, validateConfig(body.config));
          break;
        case 'update_identity':
          actionResult = updateIdentityState(lockedRoom, player.id, typeof body.identityTitle === 'string' ? body.identityTitle.trim().slice(0, 30) : '');
          break;
        case 'kick':
          actionResult = kickPlayerState(lockedRoom, player.id, typeof body.targetPlayerId === 'string' ? body.targetPlayerId : '');
          break;
        case 'leave':
          actionResult = leaveRoomState(lockedRoom, player.id);
          break;
        case 'start':
          actionResult = startGameState(lockedRoom, player.id);
          break;
        case 'bid':
          if (typeof body.amount !== 'number' || !Number.isFinite(body.amount)) throw new ApiError(400, 'Bid amount must be a valid number.');
          actionResult = placeBidState(lockedRoom, player.id, body.amount);
          break;
        case 'next':
          actionResult = nextItemState(lockedRoom, player.id);
          break;
        case 'toggle_pause':
          actionResult = togglePauseState(lockedRoom, player.id);
          break;
        case 'close_early':
          actionResult = lockedRoom.hostId === player.id
            ? closeCurrentAuctionState(lockedRoom)
            : { ok: false, error: 'Only the host can close the lot early.' };
          break;
        case 'end_early':
          actionResult = endGameEarlyState(lockedRoom, player.id);
          break;
        case 'reset':
          actionResult = resetToLobbyState(lockedRoom, player.id);
          break;
        default:
          throw new ApiError(400, 'Unknown room action.');
      }
      if (action === 'update_config' && actionResult.ok) {
        lockedRoom.configRevision = (lockedRoom.configRevision ?? 0) + 1;
      }
      return actionResult;
    });

    const includeImages = action === 'update_config';
    if (!result.ok) return sendJson(res, 400, { ok: false, error: result.error, data: publicRoom(room, includeImages) });
    return sendJson(res, 200, { ok: true, data: publicRoom(room, includeImages) });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500;
    if (status === 500) console.error('API /api/room error:', error);
    return sendJson(res, status, { ok: false, error: error instanceof Error ? error.message : 'Internal server error.' });
  }
}
