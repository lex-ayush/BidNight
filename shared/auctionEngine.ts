import { nanoid } from 'nanoid';
import { randomInt } from 'node:crypto';
import type {
  ActivityEvent,
  CreateRoomPayload,
  GameConfig,
  JoinRoomPayload,
  Player,
  RoomState,
} from './types.js';

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[randomInt(chars.length)];
  }
  return code;
}

export function addActivity(
  room: RoomState,
  type: ActivityEvent['type'],
  message: string,
  accent?: string,
) {
  room.activity.unshift({
    id: nanoid(8),
    type,
    message,
    timestamp: Date.now(),
    accent,
  });
  if (room.activity.length > 50) {
    room.activity.length = 50;
  }
}

export function createRoomState(
  code: string,
  payload: CreateRoomPayload,
): { room: RoomState; playerId: string } {
  const playerId = nanoid(24);
  const startingBalance = Math.max(
    100,
    Math.round(payload.config.startingCurrency),
  );
  const config: GameConfig = {
    ...payload.config,
    startingCurrency: startingBalance,
    items: payload.config.items.map((item) => ({
      ...item,
      id: item.id || nanoid(8),
    })),
  };

  const host: Player = {
    id: playerId,
    name: payload.playerName.trim() || 'Host',
    avatar: payload.playerAvatar || '⚡',
    color: payload.playerColor || '#8b5cf6',
    identityTitle: payload.identityTitle?.trim() || undefined,
    isHost: true,
    isConnected: true,
    balance: startingBalance,
    startingBalance,
    acquiredItems: [],
    totalBidsPlaced: 0,
  };

  const room: RoomState = {
    code,
    revision: 0,
    configRevision: 0,
    hostId: playerId,
    phase: 'lobby',
    config,
    players: [host],
    currentItemIndex: 0,
    currentBid: null,
    highestBidderId: null,
    bidHistory: [],
    endsAt: null,
    lotStartsAt: null,
    paused: false,
    remainingPausedMs: null,
    remainingPausedStartMs: null,
    soldSummary: null,
    activity: [],
    chat: [],
    createdAt: Date.now(),
    finishedAt: null,
  };

  addActivity(room, 'join', `${host.name} created the room`, host.color);
  return { room, playerId };
}

export function joinRoomState(
  room: RoomState,
  payload: JoinRoomPayload,
): { ok: true; room: RoomState; playerId: string } | { ok: false; error: string } {
  if (payload.reconnectPlayerId) {
    const existing = room.players.find((p) => p.id === payload.reconnectPlayerId);
    if (existing) {
      existing.isConnected = true;
      if (payload.playerName.trim()) existing.name = payload.playerName.trim();
      if (payload.playerAvatar) existing.avatar = payload.playerAvatar;
      if (payload.playerColor) existing.color = payload.playerColor;
      addActivity(room, 'join', `${existing.name} reconnected`, existing.color);
      return { ok: true, room, playerId: existing.id };
    }
  }

  if (room.phase === 'finished') {
    return { ok: false, error: 'This game has already concluded.' };
  }

  const playerId = nanoid(24);
  const player: Player = {
    id: playerId,
    name: payload.playerName.trim() || `Player ${room.players.length + 1}`,
    avatar: payload.playerAvatar || '🦸',
    color: payload.playerColor || '#06b6d4',
    identityTitle: payload.identityTitle?.trim() || undefined,
    isHost: false,
    isConnected: true,
    balance: room.config.startingCurrency,
    startingBalance: room.config.startingCurrency,
    acquiredItems: [],
    totalBidsPlaced: 0,
  };

  room.players.push(player);
  addActivity(room, 'join', `${player.name} joined the room`, player.color);
  return { ok: true, room, playerId };
}

export function updateConfigState(
  room: RoomState,
  playerId: string,
  newConfig: GameConfig,
): { ok: true } | { ok: false; error: string } {
  if (room.hostId !== playerId) {
    return { ok: false, error: 'Only the host can edit game settings.' };
  }
  if (room.phase !== 'lobby') {
    return { ok: false, error: 'Cannot edit settings after game starts.' };
  }
  if (!newConfig.items.length) {
    return { ok: false, error: 'At least one auction item is required.' };
  }

  const startingBalance = Math.max(100, Math.round(newConfig.startingCurrency));
  room.config = {
    ...newConfig,
    startingCurrency: startingBalance,
    items: newConfig.items.map((item) => ({
      ...item,
      id: item.id || nanoid(8),
    })),
  };

  for (const p of room.players) {
    p.balance = startingBalance;
    p.startingBalance = startingBalance;
  }

  addActivity(room, 'config', `Host updated game to "${room.config.title}"`);
  return { ok: true };
}

export function updateIdentityState(
  room: RoomState,
  playerId: string,
  identityTitle: string,
): { ok: true } | { ok: false; error: string } {
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Player not found.' };
  player.identityTitle = identityTitle.trim() || undefined;
  return { ok: true };
}

export function kickPlayerState(
  room: RoomState,
  hostId: string,
  targetPlayerId: string,
): { ok: true } | { ok: false; error: string } {
  if (room.hostId !== hostId) {
    return { ok: false, error: 'Only the host can remove players.' };
  }
  if (targetPlayerId === hostId) {
    return { ok: false, error: 'Host cannot remove themselves.' };
  }
  const idx = room.players.findIndex((p) => p.id === targetPlayerId);
  if (idx === -1) return { ok: false, error: 'Player not found.' };

  const [removed] = room.players.splice(idx, 1);
  addActivity(room, 'leave', `${removed.name} was removed by host`);
  return { ok: true };
}

export function leaveRoomState(room: RoomState, playerId: string): { ok: true } | { ok: false; error: string } {
  if (playerId === room.hostId) return { ok: false, error: 'The host cannot leave the room.' };
  const index = room.players.findIndex((player) => player.id === playerId);
  if (index < 0) return { ok: false, error: 'Player not found.' };
  const [player] = room.players.splice(index, 1);
  addActivity(room, 'leave', `${player.name} left the room.`);
  return { ok: true };
}

export function startGameState(
  room: RoomState,
  playerId: string,
): { ok: true } | { ok: false; error: string } {
  if (room.hostId !== playerId) {
    return { ok: false, error: 'Only the host can start the game.' };
  }
  if (room.phase !== 'lobby') {
    return { ok: false, error: 'Game has already started.' };
  }
  if (!room.config.items.length) {
    return { ok: false, error: 'Add at least one item before starting.' };
  }

  room.phase = 'bidding';
  room.currentItemIndex = 0;
  room.currentBid = null;
  room.highestBidderId = null;
  room.bidHistory = [];
  room.soldSummary = null;
  room.paused = false;
  room.remainingPausedMs = null;
  room.remainingPausedStartMs = null;
  room.lotStartsAt = Date.now() + 3000;
  room.endsAt = room.lotStartsAt + room.config.auctionDurationSec * 1000;

  const firstItem = room.config.items[0];
  addActivity(room, 'start', `Auction started! Lot #1: ${firstItem.name}`);
  return { ok: true };
}

export function closeCurrentAuctionState(
  room: RoomState,
): { ok: true } | { ok: false; error: string } {
  if (room.phase !== 'bidding') {
    return { ok: false, error: 'Auction is not in bidding phase.' };
  }

  const item = room.config.items[room.currentItemIndex];
  const winner = room.highestBidderId
    ? room.players.find((p) => p.id === room.highestBidderId)
    : undefined;

  if (winner && room.currentBid !== null) {
    winner.balance -= room.currentBid;
    winner.acquiredItems.push({
      ...item,
      purchasePrice: room.currentBid,
      acquiredAt: Date.now(),
      roundNumber: room.currentItemIndex + 1,
    });

    room.soldSummary = {
      item,
      winnerId: winner.id,
      winnerName: winner.name,
      winnerAvatar: winner.avatar,
      price: room.currentBid,
      unsold: false,
    };

    addActivity(
      room,
      'sold',
      `${item.name} SOLD to ${winner.name} for ${room.config.currencySymbol}${room.currentBid}!`,
      winner.color,
    );
  } else {
    room.soldSummary = {
      item,
      winnerId: null,
      winnerName: null,
      winnerAvatar: null,
      price: 0,
      unsold: true,
    };
    addActivity(room, 'unsold', `${item.name} went unsold.`);
  }

  room.phase = 'item_sold';
  room.endsAt = null;
  room.lotStartsAt = null;
  room.paused = false;
  room.remainingPausedMs = null;
  room.remainingPausedStartMs = null;
  return { ok: true };
}

export function settleExpiredTimer(room: RoomState): boolean {
  if (
    room.phase === 'bidding' &&
    !room.paused &&
    room.endsAt !== null &&
    Date.now() >= room.endsAt
  ) {
    closeCurrentAuctionState(room);
    return true;
  }
  return false;
}

export function placeBidState(
  room: RoomState,
  playerId: string,
  amount: number,
): { ok: true; extended: boolean } | { ok: false; error: string } {
  if (settleExpiredTimer(room)) {
    return { ok: false, error: 'Time expired! This lot has just closed.' };
  }
  if (room.phase !== 'bidding') {
    return { ok: false, error: 'No active auction right now.' };
  }
  if (room.paused) {
    return { ok: false, error: 'Auction is currently paused.' };
  }
  if (room.lotStartsAt && Date.now() < room.lotStartsAt) {
    return { ok: false, error: 'The lot is about to begin. Please wait for the countdown.' };
  }

  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Player not in room.' };

  const item = room.config.items[room.currentItemIndex];
  if (!item) return { ok: false, error: 'No item found for current round.' };

  const cleanAmount = Math.floor(amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    return { ok: false, error: 'Bid must be a positive number.' };
  }

  if (room.highestBidderId === playerId) {
    return { ok: false, error: 'You already hold the highest bid!' };
  }

  const minRequired =
    room.currentBid === null
      ? item.startingBid
      : room.currentBid + room.config.minBidIncrement;

  if (cleanAmount < minRequired) {
    return {
      ok: false,
      error: `Minimum bid is ${room.config.currencySymbol}${minRequired}.`,
    };
  }

  if (player.balance < cleanAmount) {
    return {
      ok: false,
      error: `Insufficient ${room.config.currencyName}. You have ${room.config.currencySymbol}${player.balance}.`,
    };
  }

  room.currentBid = cleanAmount;
  room.highestBidderId = player.id;
  player.totalBidsPlaced += 1;

  room.bidHistory.unshift({
    id: nanoid(8),
    playerId: player.id,
    playerName: player.name,
    playerColor: player.color,
    playerAvatar: player.avatar,
    amount: cleanAmount,
    timestamp: Date.now(),
  });
  if (room.bidHistory.length > 25) {
    room.bidHistory.length = 25;
  }

  const now = Date.now();
  const antiSnipeMs = Math.max(0, Math.floor(room.config.antiSnipeSec)) * 1000;
  const remainingMs = room.endsAt === null ? Number.POSITIVE_INFINITY : room.endsAt - now;
  const shouldExtend = antiSnipeMs > 0;
  if (shouldExtend) {
    room.endsAt = now + Math.min(25_000, remainingMs + antiSnipeMs);
  }

  addActivity(
    room,
    'bid',
    `${player.name} bid ${room.config.currencySymbol}${cleanAmount} on ${item.name}`,
    player.color,
  );
  return { ok: true, extended: shouldExtend };
}

export function nextItemState(
  room: RoomState,
  playerId: string,
): { ok: true } | { ok: false; error: string } {
  if (room.hostId !== playerId) {
    return { ok: false, error: 'Only the host can advance the auction.' };
  }
  if (room.phase !== 'item_sold') {
    return { ok: false, error: 'Current lot has not closed yet.' };
  }

  const nextIdx = room.currentItemIndex + 1;
  if (nextIdx >= room.config.items.length) {
    room.phase = 'finished';
    room.finishedAt = Date.now();
    room.soldSummary = null;
    room.endsAt = null;
    room.lotStartsAt = null;
    addActivity(room, 'finish', 'All auctions complete! Viewing final collections.');
    return { ok: true };
  }

  room.currentItemIndex = nextIdx;
  room.currentBid = null;
  room.highestBidderId = null;
  room.bidHistory = [];
  room.soldSummary = null;
  room.phase = 'bidding';
  room.paused = false;
  room.remainingPausedMs = null;
  room.remainingPausedStartMs = null;
  room.lotStartsAt = Date.now() + 3000;
  room.endsAt = room.lotStartsAt + room.config.auctionDurationSec * 1000;

  const nextLot = room.config.items[nextIdx];
  addActivity(room, 'start', `Lot #${nextIdx + 1}: ${nextLot.name} is now live!`);
  return { ok: true };
}

export function togglePauseState(
  room: RoomState,
  playerId: string,
): { ok: true } | { ok: false; error: string } {
  if (room.hostId !== playerId) {
    return { ok: false, error: 'Only the host can pause.' };
  }
  if (room.phase !== 'bidding') {
    return { ok: false, error: 'Can only pause during live bidding.' };
  }

  if (!room.paused) {
    const now = Date.now();
    room.remainingPausedStartMs = room.lotStartsAt
      ? Math.max(0, room.lotStartsAt - now)
      : 0;
    room.paused = true;
    room.remainingPausedMs = room.endsAt
      ? Math.max(1000, room.endsAt - Math.max(now, room.lotStartsAt ?? now))
      : 10000;
    room.endsAt = null;
    room.lotStartsAt = null;
  } else {
    room.paused = false;
    const now = Date.now();
    const countdownMs = room.remainingPausedStartMs ?? 0;
    const ms = room.remainingPausedMs ?? room.config.auctionDurationSec * 1000;
    room.lotStartsAt = now + countdownMs;
    room.endsAt = room.lotStartsAt + ms;
    room.remainingPausedMs = null;
    room.remainingPausedStartMs = null;
  }
  return { ok: true };
}

export function endGameEarlyState(
  room: RoomState,
  playerId: string,
): { ok: true } | { ok: false; error: string } {
  if (room.hostId !== playerId) {
    return { ok: false, error: 'Only the host can end the game.' };
  }
  room.phase = 'finished';
  room.finishedAt = Date.now();
  room.endsAt = null;
  room.lotStartsAt = null;
  room.paused = false;
  room.remainingPausedMs = null;
  room.remainingPausedStartMs = null;
  room.soldSummary = null;
  addActivity(room, 'finish', 'Host concluded the game early.');
  return { ok: true };
}

export function resetToLobbyState(
  room: RoomState,
  playerId: string,
): { ok: true } | { ok: false; error: string } {
  if (room.hostId !== playerId) {
    return { ok: false, error: 'Only the host can reset the room.' };
  }

  room.phase = 'lobby';
  room.finishedAt = null;
  room.currentItemIndex = 0;
  room.currentBid = null;
  room.highestBidderId = null;
  room.bidHistory = [];
  room.endsAt = null;
  room.lotStartsAt = null;
  room.paused = false;
  room.remainingPausedMs = null;
  room.remainingPausedStartMs = null;
  room.soldSummary = null;

  for (const p of room.players) {
    p.balance = room.config.startingCurrency;
    p.startingBalance = room.config.startingCurrency;
    p.acquiredItems = [];
    p.totalBidsPlaced = 0;
  }

  addActivity(room, 'config', 'Room reset to lobby for a new game!');
  return { ok: true };
}
