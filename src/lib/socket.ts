import type { RoomState, SocketAck } from '../../shared/types';

export async function postRoomAction<T = RoomState>(
  body: Record<string, unknown>,
  timeoutMs = 10000,
): Promise<SocketAck<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('/api/room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    let json: SocketAck<T>;
    try {
      json = JSON.parse(text) as SocketAck<T>;
    } catch {
      return {
        ok: false,
        error: `Unexpected server response (${res.status}).`,
      };
    }
    return json;
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      return { ok: false, error: 'Request timed out. Please try again.' };
    }
    return {
      ok: false,
      error: (err as Error).message || 'Network error reaching server.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchRoomState(
  roomCode: string,
  sessionToken: string,
  timeoutMs = 8000,
): Promise<SocketAck<RoomState>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(
      `/api/room?code=${encodeURIComponent(roomCode.toUpperCase())}`,
      {
        method: 'GET',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${sessionToken}` },
        signal: controller.signal,
      },
    );
    const json = (await res.json()) as SocketAck<RoomState>;
    return json;
  } catch (err) {
    return {
      ok: false,
      error: (err as Error).message || 'Failed to sync room state.',
    };
  } finally {
    clearTimeout(timer);
  }
}

const SESSION_KEY = 'bidnight_session_v1';

export interface SavedSession {
  roomCode: string;
  playerId: string;
  sessionToken: string;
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
