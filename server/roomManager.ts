import { nanoid } from 'nanoid';
import type {
  ActivityEvent,
  CreateRoomPayload,
  GameConfig,
  JoinRoomPayload,
  Player,
  RoomState,
} from '../shared/types.js';

export type RoomBroadcastFn = (roomCode: string, state: RoomState) => void;

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export class RoomManager {
  private rooms = new Map<string, RoomState>();
  private socketToRoom = new Map<string, { roomCode: string; playerId: string }>();
  private timers = new Map<string, NodeJS.Timeout>();
  private onBroadcast: RoomBroadcastFn;

  constructor(onBroadcast: RoomBroadcastFn) {
    this.onBroadcast = onBroadcast;
  }

  private addActivity(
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

  private clearTimer(roomCode: string) {
    const existing = this.timers.get(roomCode);
    if (existing) {
      clearTimeout(existing);
      this.timers.delete(roomCode);
    }
  }

  private scheduleAuctionClose(room: RoomState) {
    this.clearTimer(room.code);
    if (room.phase !== 'bidding' || room.paused || !room.endsAt) return;

    const delay = Math.max(0, room.endsAt - Date.now());
    const timer = setTimeout(() => {
      if (room.phase !== 'bidding' || room.paused) return;
      if (room.endsAt === null) return;
      if (room.endsAt > Date.now()) {
        this.scheduleAuctionClose(room);
        return;
      }
      this.closeCurrentAuction(room.code);
    }, delay);
    this.timers.set(room.code, timer);
  }

  private broadcast(room: RoomState) {
    room.revision = (room.revision ?? 0) + 1;
    this.onBroadcast(room.code, room);
  }

  getRoom(roomCode: string): RoomState | undefined {
    return this.rooms.get(roomCode.toUpperCase());
  }

  getSocketMapping(socketId: string) {
    return this.socketToRoom.get(socketId);
  }

  createRoom(
    payload: CreateRoomPayload,
    socketId: string,
  ): { room: RoomState; playerId: string } {
    let code = generateRoomCode();
    while (this.rooms.has(code)) {
      code = generateRoomCode();
    }

    const playerId = nanoid(10);
    const startingBalance = Math.max(100, Math.round(payload.config.startingCurrency));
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

    this.addActivity(room, 'join', `${host.name} created the room`, host.color);
    this.rooms.set(code, room);
    this.socketToRoom.set(socketId, { roomCode: code, playerId });
    return { room, playerId };
  }

  joinRoom(
    payload: JoinRoomPayload,
    socketId: string,
  ): { ok: true; room: RoomState; playerId: string } | { ok: false; error: string } {
    const code = payload.roomCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Room "${code}" was not found.` };
    }

    // Reconnect existing player if matching reconnectPlayerId
    if (payload.reconnectPlayerId) {
      const existing = room.players.find((p) => p.id === payload.reconnectPlayerId);
      if (existing) {
        existing.isConnected = true;
        if (payload.playerName.trim()) existing.name = payload.playerName.trim();
        if (payload.playerAvatar) existing.avatar = payload.playerAvatar;
        if (payload.playerColor) existing.color = payload.playerColor;
        this.socketToRoom.set(socketId, { roomCode: code, playerId: existing.id });
        this.addActivity(room, 'join', `${existing.name} reconnected`, existing.color);
        this.broadcast(room);
        return { ok: true, room, playerId: existing.id };
      }
    }

    if (room.phase === 'finished') {
      return { ok: false, error: 'This game has already concluded.' };
    }

    const playerId = nanoid(10);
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
    this.socketToRoom.set(socketId, { roomCode: code, playerId });
    this.addActivity(room, 'join', `${player.name} joined the room`, player.color);
    this.broadcast(room);
    return { ok: true, room, playerId };
  }

  handleDisconnect(socketId: string) {
    const mapping = this.socketToRoom.get(socketId);
    if (!mapping) return;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(mapping.roomCode);
    if (!room) return;

    const player = room.players.find((p) => p.id === mapping.playerId);
    if (!player) return;

    player.isConnected = false;
    this.addActivity(room, 'leave', `${player.name} disconnected`);
    this.broadcast(room);
  }

  updateConfig(
    roomCode: string,
    playerId: string,
    newConfig: GameConfig,
  ): { ok: true } | { ok: false; error: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== playerId) return { ok: false, error: 'Only the host can edit game settings.' };
    if (room.phase !== 'lobby') return { ok: false, error: 'Cannot edit settings after game starts.' };
    if (!newConfig.items.length) return { ok: false, error: 'At least one auction item is required.' };

    const startingBalance = Math.max(100, Math.round(newConfig.startingCurrency));
    room.config = {
      ...newConfig,
      startingCurrency: startingBalance,
      items: newConfig.items.map((item) => ({
        ...item,
        id: item.id || nanoid(8),
      })),
    };
    room.configRevision = (room.configRevision ?? 0) + 1;

    for (const p of room.players) {
      p.balance = startingBalance;
      p.startingBalance = startingBalance;
    }

    this.addActivity(room, 'config', `Host updated game to "${room.config.title}"`);
    this.broadcast(room);
    return { ok: true };
  }

  updatePlayerIdentity(
    roomCode: string,
    playerId: string,
    identityTitle: string,
  ): { ok: true } | { ok: false; error: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return { ok: false, error: 'Player not found.' };

    player.identityTitle = identityTitle.trim() || undefined;
    this.broadcast(room);
    return { ok: true };
  }

  kickPlayer(
    roomCode: string,
    hostId: string,
    targetPlayerId: string,
  ): { ok: true } | { ok: false; error: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== hostId) return { ok: false, error: 'Only the host can remove players.' };
    if (targetPlayerId === hostId) return { ok: false, error: 'Host cannot remove themselves.' };

    const idx = room.players.findIndex((p) => p.id === targetPlayerId);
    if (idx === -1) return { ok: false, error: 'Player not found.' };

    const [removed] = room.players.splice(idx, 1);
    this.addActivity(room, 'leave', `${removed.name} was removed by host`);
    this.broadcast(room);
    return { ok: true };
  }

  startGame(
    roomCode: string,
    playerId: string,
  ): { ok: true } | { ok: false; error: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== playerId) return { ok: false, error: 'Only the host can start the game.' };
    if (room.phase !== 'lobby') return { ok: false, error: 'Game has already started.' };
    if (!room.config.items.length) return { ok: false, error: 'Add at least one item before starting.' };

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
    this.addActivity(room, 'start', `Auction started! Lot #1: ${firstItem.name}`);
    this.scheduleAuctionClose(room);
    this.broadcast(room);
    return { ok: true };
  }

  placeBid(
    roomCode: string,
    playerId: string,
    amount: number,
  ): { ok: true } | { ok: false; error: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.phase !== 'bidding') return { ok: false, error: 'No active auction right now.' };
    if (room.paused) return { ok: false, error: 'Auction is currently paused.' };
    if (room.lotStartsAt && Date.now() < room.lotStartsAt) {
      return { ok: false, error: 'The lot is about to begin. Please wait for the countdown.' };
    }
    if (room.endsAt !== null && Date.now() >= room.endsAt) {
      this.closeCurrentAuction(room.code);
      return { ok: false, error: 'Time expired! This lot has just closed.' };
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

    // Anti-snipe extension
    const now = Date.now();
    const antiSnipeMs = Math.max(0, Math.floor(room.config.antiSnipeSec)) * 1000;
    const remainingMs = room.endsAt === null ? Number.POSITIVE_INFINITY : room.endsAt - now;
    if (antiSnipeMs > 0) {
      room.endsAt = now + Math.min(25_000, remainingMs + antiSnipeMs);
      this.scheduleAuctionClose(room);
    }

    this.addActivity(
      room,
      'bid',
      `${player.name} bid ${room.config.currencySymbol}${cleanAmount} on ${item.name}`,
      player.color,
    );
    this.broadcast(room);
    return { ok: true };
  }

  closeCurrentAuction(roomCode: string): { ok: true } | { ok: false; error: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.phase !== 'bidding') return { ok: false, error: 'Auction is not in bidding phase.' };

    this.clearTimer(room.code);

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

      this.addActivity(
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
      this.addActivity(room, 'unsold', `${item.name} went unsold.`);
    }

    room.phase = 'item_sold';
    room.endsAt = null;
    room.lotStartsAt = null;
    room.paused = false;
    room.remainingPausedMs = null;
    room.remainingPausedStartMs = null;

    this.broadcast(room);
    return { ok: true };
  }

  nextItem(
    roomCode: string,
    playerId: string,
  ): { ok: true } | { ok: false; error: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== playerId) return { ok: false, error: 'Only the host can advance the auction.' };
    if (room.phase !== 'item_sold') return { ok: false, error: 'Current lot has not closed yet.' };

    const nextIdx = room.currentItemIndex + 1;
    if (nextIdx >= room.config.items.length) {
      room.phase = 'finished';
      room.soldSummary = null;
      room.endsAt = null;
      room.lotStartsAt = null;
      room.remainingPausedMs = null;
      room.remainingPausedStartMs = null;
      this.addActivity(room, 'finish', 'All auctions complete! Viewing final collections.');
      this.broadcast(room);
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
    this.addActivity(room, 'start', `Lot #${nextIdx + 1}: ${nextLot.name} is now live!`);
    this.scheduleAuctionClose(room);
    this.broadcast(room);
    return { ok: true };
  }

  togglePause(
    roomCode: string,
    playerId: string,
  ): { ok: true } | { ok: false; error: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== playerId) return { ok: false, error: 'Only the host can pause.' };
    if (room.phase !== 'bidding') return { ok: false, error: 'Can only pause during live bidding.' };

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
      this.clearTimer(room.code);
    } else {
      room.paused = false;
      const now = Date.now();
      const countdownMs = room.remainingPausedStartMs ?? 0;
      const ms = room.remainingPausedMs ?? room.config.auctionDurationSec * 1000;
      room.lotStartsAt = now + countdownMs;
      room.endsAt = room.lotStartsAt + ms;
      room.remainingPausedMs = null;
      room.remainingPausedStartMs = null;
      this.scheduleAuctionClose(room);
    }

    this.broadcast(room);
    return { ok: true };
  }

  closeAuctionEarly(
    roomCode: string,
    playerId: string,
  ): { ok: true } | { ok: false; error: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== playerId) return { ok: false, error: 'Only the host can close the lot early.' };
    return this.closeCurrentAuction(roomCode);
  }

  endGameEarly(
    roomCode: string,
    playerId: string,
  ): { ok: true } | { ok: false; error: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== playerId) return { ok: false, error: 'Only the host can end the game.' };

    this.clearTimer(room.code);
    room.phase = 'finished';
    room.endsAt = null;
    room.lotStartsAt = null;
    room.paused = false;
    room.remainingPausedMs = null;
    room.remainingPausedStartMs = null;
    room.soldSummary = null;
    this.addActivity(room, 'finish', 'Host concluded the game early.');
    this.broadcast(room);
    return { ok: true };
  }

  resetToLobby(
    roomCode: string,
    playerId: string,
  ): { ok: true } | { ok: false; error: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== playerId) return { ok: false, error: 'Only the host can reset the room.' };

    this.clearTimer(room.code);
    room.phase = 'lobby';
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

    this.addActivity(room, 'config', 'Room reset to lobby for a new game!');
    this.broadcast(room);
    return { ok: true };
  }
}
