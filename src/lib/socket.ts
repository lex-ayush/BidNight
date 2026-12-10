import { io, type Socket } from 'socket.io-client';
import type { SocketAck } from '../../shared/types';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io({
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 800,
    });
  }
  return socket;
}

export function emitAck<TReq, TRes = unknown>(
  event: string,
  payload?: TReq,
): Promise<SocketAck<TRes>> {
  const s = getSocket();
  return new Promise((resolve) => {
    if (payload !== undefined) {
      s.emit(event, payload, (res: SocketAck<TRes>) => resolve(res));
    } else {
      s.emit(event, (res: SocketAck<TRes>) => resolve(res));
    }
  });
}

const SESSION_KEY = 'bidnight_session_v1';

export interface SavedSession {
  roomCode: string;
  playerId: string;
  playerName: string;
  playerAvatar: string;
  playerColor: string;
}

export function saveSession(session: SavedSession) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

export function loadSession(): SavedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedSession;
  } catch {
    return null;
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}
