import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from '../roomManager.js';
import { createSuperheroTemplate } from '../../shared/templates.js';
import type { RoomState } from '../../shared/types.js';

test('Room creation, joining, equal starting currency, bidding, and closing lot', () => {
  const states: RoomState[] = [];
  const manager = new RoomManager((_code, state) => {
    states.push(state);
  });

  const template = createSuperheroTemplate();
  template.items = template.items.slice(0, 2); // 2 items for fast test

  const { room, playerId: hostId } = manager.createRoom(
    {
      playerName: 'Alice',
      playerAvatar: '⚡',
      playerColor: '#8b5cf6',
      identityTitle: 'Volt Queen',
      config: template,
    },
    'sock-1',
  );

  assert.equal(room.players.length, 1);
  assert.equal(room.players[0].balance, 1000);
  assert.equal(room.phase, 'lobby');

  const joinRes = manager.joinRoom(
    {
      roomCode: room.code,
      playerName: 'Bob',
      playerAvatar: '🦅',
      playerColor: '#06b6d4',
    },
    'sock-2',
  );
  assert.equal(joinRes.ok, true);
  if (!joinRes.ok) return;
  const bobId = joinRes.playerId;

  const latestState = states[states.length - 1];
  assert.equal(latestState?.players.length, 2);
  assert.equal(latestState?.players[1].balance, 1000);

  // Start game
  const startRes = manager.startGame(room.code, hostId);
  assert.equal(startRes.ok, true);
  assert.equal(room.phase, 'bidding');

  // Bid below starting bid should fail
  const lowBid = manager.placeBid(room.code, bobId, 10);
  assert.equal(lowBid.ok, false);

  // Valid opening bid by Bob
  const bobBid = manager.placeBid(room.code, bobId, 60);
  assert.equal(bobBid.ok, true);
  assert.equal(room.currentBid, 60);
  assert.equal(room.highestBidderId, bobId);

  // Bob cannot outbid himself
  const selfOutbid = manager.placeBid(room.code, bobId, 80);
  assert.equal(selfOutbid.ok, false);

  // Alice outbids Bob
  const aliceBid = manager.placeBid(room.code, hostId, 120);
  assert.equal(aliceBid.ok, true);
  assert.equal(room.currentBid, 120);
  assert.equal(room.highestBidderId, hostId);

  // Close auction early
  const closeRes = manager.closeAuctionEarly(room.code, hostId);
  assert.equal(closeRes.ok, true);
  assert.equal(room.phase, 'item_sold');
  assert.equal(room.soldSummary?.winnerId, hostId);
  assert.equal(room.soldSummary?.price, 120);

  const alice = room.players.find((p) => p.id === hostId)!;
  assert.equal(alice.balance, 880);
  assert.equal(alice.acquiredItems.length, 1);
  assert.equal(alice.acquiredItems[0].name, 'Super Strength');

  // Next item (unsold)
  const nextRes = manager.nextItem(room.code, hostId);
  assert.equal(nextRes.ok, true);
  assert.equal(room.phase, 'bidding');
  assert.equal(room.currentItemIndex, 1);

  manager.closeAuctionEarly(room.code, hostId);
  assert.equal(room.soldSummary?.unsold, true);

  // Finish game
  manager.nextItem(room.code, hostId);
  assert.equal(room.phase, 'finished');
});
