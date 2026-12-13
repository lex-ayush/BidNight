export type GameMode = 'superhero' | 'custom';

export type RoomPhase = 'lobby' | 'bidding' | 'item_sold' | 'finished';

export interface ItemAttribute {
  label: string;
  value: string;
}

export interface AuctionItem {
  id: string;
  name: string;
  description: string;
  category: string;
  startingBid: number;
  imageUrl?: string;
  emoji?: string;
  accentColor?: string;
  attributes: ItemAttribute[];
}

export interface AcquiredItem extends AuctionItem {
  purchasePrice: number;
  acquiredAt: number;
  roundNumber: number;
}

export interface GameConfig {
  mode: GameMode;
  title: string;
  description: string;
  themeContext: string;
  collectionLabel: string; // e.g. "Superhero Profile" or "Kingdom"
  currencyName: string; // e.g. "Power Credits" or "Gold"
  currencySymbol: string; // e.g. "⚡" or "🪙"
  startingCurrency: number;
  auctionDurationSec: number;
  antiSnipeSec: number; // seconds added per bid; 0 disables; remaining time is capped at 25 seconds
  minBidIncrement: number;
  items: AuctionItem[];
}

export interface Player {
  id: string;
  /** Stored only on the server; never included in public room snapshots. */
  credentialHash?: string;
  name: string;
  avatar: string;
  color: string;
  identityTitle?: string; // e.g. Hero Name in Superhero Builder
  isHost: boolean;
  isConnected: boolean;
  balance: number;
  startingBalance: number;
  acquiredItems: AcquiredItem[];
  totalBidsPlaced: number;
}

export interface BidEntry {
  id: string;
  playerId: string;
  playerName: string;
  playerColor: string;
  playerAvatar: string;
  amount: number;
  timestamp: number;
}

export interface ActivityEvent {
  id: string;
  type: 'join' | 'leave' | 'bid' | 'sold' | 'unsold' | 'start' | 'config' | 'finish';
  message: string;
  timestamp: number;
  accent?: string;
}

export interface ChatMessage { id: string; playerId: string; playerName: string; message: string; timestamp: number }

export interface SoldSummary {
  item: AuctionItem;
  winnerId: string | null;
  winnerName: string | null;
  winnerAvatar: string | null;
  price: number;
  unsold: boolean;
}

export interface RoomState {
  code: string;
  /** Incremented on persisted changes to support conditional polling. */
  revision?: number;
  /** Incremented only when room configuration or item images change. */
  configRevision?: number;
  hostId: string;
  phase: RoomPhase;
  config: GameConfig;
  players: Player[];
  currentItemIndex: number;
  currentBid: number | null;
  highestBidderId: string | null;
  bidHistory: BidEntry[];
  endsAt: number | null;
  /** Time when the current lot's intro countdown ends and bidding opens. */
  lotStartsAt?: number | null;
  paused: boolean;
  remainingPausedMs: number | null;
  remainingPausedStartMs?: number | null;
  soldSummary: SoldSummary | null;
  activity: ActivityEvent[];
  chat: ChatMessage[];
  createdAt: number;
  finishedAt: number | null;
}

export interface CreateRoomPayload {
  playerName: string;
  playerAvatar: string;
  playerColor: string;
  identityTitle?: string;
  config: GameConfig;
}

export interface JoinRoomPayload {
  roomCode: string;
  playerName: string;
  playerAvatar: string;
  playerColor: string;
  identityTitle?: string;
  reconnectPlayerId?: string;
  reconnectToken?: string;
}

export interface SocketAck<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
  unchanged?: boolean;
}
