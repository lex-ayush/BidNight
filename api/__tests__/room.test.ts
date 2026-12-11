import test from 'node:test';
import assert from 'node:assert/strict';
import type { Redis } from '@upstash/redis';
import handler, { configureRoomRedisForTests } from '../room.js';
import { createSuperheroTemplate } from '../../shared/templates.js';

class FakeRedis {
  values = new Map<string, unknown>();
  createScript(script: string) {
    return { eval: async (keys: string[], args: string[]) => {
      if (script.includes('INCR')) {
        const count = Number(this.values.get(keys[0]) || 0) + 1;
        this.values.set(keys[0], count);
        return count;
      }
      if (script.includes("'SET', KEYS[2]")) {
        if (this.values.get(keys[0]) !== args[0]) return 0;
        this.values.set(keys[1], JSON.parse(args[1]));
        this.values.delete(keys[0]);
        return 1;
      }
      if (this.values.get(keys[0]) === args[0]) return this.values.delete(keys[0]) ? 1 : 0;
      return 0;
    } };
  }
  async get<T>(key: string) { return (this.values.get(key) as T) ?? null; }
  async set(key: string, value: unknown, options?: { nx?: boolean }) {
    if (options?.nx && this.values.has(key)) return null;
    this.values.set(key, value);
    return 'OK';
  }
}

function request(method: string, url: string, body?: unknown, token?: string) {
  return {
    method, url, body, headers: { 'x-real-ip': `test-${Math.random()}`, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    query: {}, socket: { remoteAddress: '127.0.0.1' },
  } as never;
}

async function invoke(req: never) {
  let payload: any;
  const res = { statusCode: 200, setHeader() {}, end(body: string) { payload = JSON.parse(body); } };
  await handler(req, res as never);
  return { status: res.statusCode, ...payload };
}

test('production room API creates rooms and issues authenticated sessions', async () => {
  const redis = new FakeRedis();
  configureRoomRedisForTests(redis as unknown as Redis);
  const response = await invoke(request('POST', '/api/room', { action: 'create', payload: {
    playerName: 'Host', playerAvatar: '⚡', playerColor: '#8b5cf6', config: createSuperheroTemplate(),
  } }));
  assert.equal(response.ok, true);
  assert.equal(typeof response.data.sessionToken, 'string');
  assert.equal(response.data.state.players.length, 1);
  assert.equal([...redis.values.keys()].some((key) => key.startsWith('bidnight:lock:')), false);
});

test('production room API authenticates members and persists chat through the room lock', async () => {
  const redis = new FakeRedis();
  configureRoomRedisForTests(redis as unknown as Redis);
  const created = await invoke(request('POST', '/api/room', { action: 'create', payload: {
    playerName: 'Host', playerAvatar: '⚡', playerColor: '#8b5cf6', config: createSuperheroTemplate(),
  } }));
  const { roomCode, sessionToken } = created.data;
  const posted = await invoke(request('POST', '/api/room', { action: 'chat', roomCode, sessionToken, message: 'Hello room' }));
  assert.equal(posted.ok, true);
  const fetched = await invoke(request('GET', `/api/room?code=${roomCode}`, undefined, sessionToken));
  assert.equal(fetched.data.chat.at(-1).message, 'Hello room');
  assert.equal([...redis.values.keys()].some((key) => key.startsWith('bidnight:lock:')), false);
});

test('production room API rejects invalid sessions and oversized chat messages', async () => {
  configureRoomRedisForTests(new FakeRedis() as unknown as Redis);
  const created = await invoke(request('POST', '/api/room', { action: 'create', payload: {
    playerName: 'Host', playerAvatar: '⚡', playerColor: '#8b5cf6', config: createSuperheroTemplate(),
  } }));
  const { roomCode, sessionToken } = created.data;
  const unauthorized = await invoke(request('POST', '/api/room', { action: 'chat', roomCode, sessionToken: 'x'.repeat(48), message: 'Hi' }));
  assert.equal(unauthorized.status, 401);
  const invalid = await invoke(request('POST', '/api/room', { action: 'chat', roomCode, sessionToken, message: 'x'.repeat(241) }));
  assert.equal(invalid.status, 400);
});

test('production room API lets a non-host leave and prevents the host from leaving', async () => {
  configureRoomRedisForTests(new FakeRedis() as unknown as Redis);
  const created = await invoke(request('POST', '/api/room', { action: 'create', payload: {
    playerName: 'Host', playerAvatar: '⚡', playerColor: '#8b5cf6', config: createSuperheroTemplate(),
  } }));
  const { roomCode, sessionToken: hostToken } = created.data;
  const joined = await invoke(request('POST', '/api/room', { action: 'join', payload: { roomCode, playerName: 'Guest', playerAvatar: '🦅', playerColor: '#06b6d4' } }));
  const { sessionToken } = joined.data;
  const left = await invoke(request('POST', '/api/room', { action: 'leave', roomCode, sessionToken }));
  assert.equal(left.ok, true);
  assert.equal(left.data.players.length, 1);
  const hostLeave = await invoke(request('POST', '/api/room', { action: 'leave', roomCode, sessionToken: hostToken }));
  assert.equal(hostLeave.status, 400);
});
