import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app.js';
import { Member } from '../../src/models/Member.js';
import { Transaction } from '../../src/models/Transaction.js';

describe('Integration: Points Operations & Ledger API (/api/v1/members/:id/transactions)', () => {
  let activeMember;
  let inactiveMember;

  beforeEach(async () => {
    activeMember = await Member.create({
      membershipId: 'FF-555001',
      firstName: 'Victor',
      lastName: 'Stone',
      email: 'victor@titans.com',
      phone: '+1-555-0010',
      status: 'ACTIVE',
      pointsBalance: 500,
      registrationIdempotencyKey: 'k-victor',
      registrationPayloadHash: 'h-victor'
    });

    inactiveMember = await Member.create({
      membershipId: 'FF-555002',
      firstName: 'Garfield',
      lastName: 'Logan',
      email: 'gar@titans.com',
      phone: '+1-555-0011',
      status: 'INACTIVE',
      pointsBalance: 300,
      registrationIdempotencyKey: 'k-gar',
      registrationPayloadHash: 'h-gar'
    });
  });

  it('credits points successfully to an active member and appends an immutable transaction', async () => {
    const payload = {
      type: 'CREDIT',
      amount: 250,
      reason: 'Flight delay compensation for gate wait',
      idempotencyKey: 'tx-credit-001'
    };

    const res = await request(app)
      .post(`/api/v1/members/${activeMember._id}/transactions`)
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.amount).toBe(250);
    expect(res.body.data.type).toBe('CREDIT');
    expect(res.body.data.balanceBefore).toBe(500);
    expect(res.body.data.balanceAfter).toBe(750);

    // Verify member balance updated in database
    const updatedMember = await Member.findById(activeMember._id);
    expect(updatedMember.pointsBalance).toBe(750);
  });

  it('debits points successfully from an active member and appends an immutable transaction', async () => {
    const payload = {
      type: 'DEBIT',
      amount: 200,
      reason: 'Lounge pass redemption correction',
      idempotencyKey: 'tx-debit-001'
    };

    const res = await request(app)
      .post(`/api/v1/members/${activeMember._id}/transactions`)
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.amount).toBe(200);
    expect(res.body.data.type).toBe('DEBIT');
    expect(res.body.data.balanceBefore).toBe(500);
    expect(res.body.data.balanceAfter).toBe(300);

    const updatedMember = await Member.findById(activeMember._id);
    expect(updatedMember.pointsBalance).toBe(300);
  });

  it('rejects debit request when member has insufficient points (Preventing Negative Balance)', async () => {
    const payload = {
      type: 'DEBIT',
      amount: 600, // Member has only 500
      reason: 'Excessive points reduction attempt',
      idempotencyKey: 'tx-overdebit-001'
    };

    const res = await request(app)
      .post(`/api/v1/members/${activeMember._id}/transactions`)
      .send(payload);

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INSUFFICIENT_POINTS');

    // Balance remains 500 and no transaction record was added
    const memberCheck = await Member.findById(activeMember._id);
    expect(memberCheck.pointsBalance).toBe(500);
  });

  it('rejects points operations on deactivated (INACTIVE) members with 403 Forbidden', async () => {
    const payload = {
      type: 'CREDIT',
      amount: 100,
      reason: 'Credit attempt on inactive profile',
      idempotencyKey: 'tx-inactive-001'
    };

    const res = await request(app)
      .post(`/api/v1/members/${inactiveMember._id}/transactions`)
      .send(payload);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('MEMBER_INACTIVE');
  });

  it('rejects invalid amounts (0, negative, decimal, non-integer) with 400 Bad Request', async () => {
    const invalidAmounts = [0, -50, 25.75, 'hundred'];
    for (const amount of invalidAmounts) {
      const res = await request(app)
        .post(`/api/v1/members/${activeMember._id}/transactions`)
        .send({
          type: 'CREDIT',
          amount,
          reason: 'Test invalid amount values',
          idempotencyKey: `tx-inv-${amount}`
        });

      expect(res.status).toBe(400);
    }
  });

  it('rejects transaction reasons shorter than 5 characters', async () => {
    const res = await request(app)
      .post(`/api/v1/members/${activeMember._id}/transactions`)
      .send({
        type: 'CREDIT',
        amount: 50,
        reason: 'Err',
        idempotencyKey: 'tx-short-reason'
      });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('Reason');
  });

  it('replaying points transaction with identical key and payload returns existing transaction without re-executing (Idempotency Replay)', async () => {
    const payload = {
      type: 'CREDIT',
      amount: 100,
      reason: 'Courtesy baggage delay compensation',
      idempotencyKey: 'tx-replay-key-01'
    };

    const res1 = await request(app)
      .post(`/api/v1/members/${activeMember._id}/transactions`)
      .send(payload);
    expect(res1.status).toBe(201);

    const res2 = await request(app)
      .post(`/api/v1/members/${activeMember._id}/transactions`)
      .send(payload);
    expect([200, 201]).toContain(res2.status);
    expect(res2.body.data.transactionId).toBe(res1.body.data.transactionId);

    // Balance should only be credited ONCE (500 + 100 = 600, NOT 700)
    const memberCheck = await Member.findById(activeMember._id);
    expect(memberCheck.pointsBalance).toBe(600);
  });

  it('reusing idempotencyKey with mismatched payload returns HTTP 409 Conflict', async () => {
    const payload1 = {
      type: 'CREDIT',
      amount: 100,
      reason: 'Courtesy baggage delay compensation',
      idempotencyKey: 'tx-conflict-key-01'
    };
    const payload2 = {
      type: 'CREDIT',
      amount: 300, // Modified amount
      reason: 'Courtesy baggage delay compensation',
      idempotencyKey: 'tx-conflict-key-01'
    };

    const res1 = await request(app)
      .post(`/api/v1/members/${activeMember._id}/transactions`)
      .send(payload1);
    expect(res1.status).toBe(201);

    const res2 = await request(app)
      .post(`/api/v1/members/${activeMember._id}/transactions`)
      .send(payload2);
    expect(res2.status).toBe(409);
    expect(res2.body.error.code).toBe('IDEMPOTENCY_PAYLOAD_MISMATCH');
  });

  it('rejects PUT and DELETE on transactions endpoint with 405 Method Not Allowed (Strict Append-Only)', async () => {
    const putRes = await request(app)
      .put(`/api/v1/members/${activeMember._id}/transactions`);
    expect(putRes.status).toBe(405);

    const delRes = await request(app)
      .delete(`/api/v1/members/${activeMember._id}/transactions`);
    expect(delRes.status).toBe(405);
  });

  it('returns paginated transaction history in reverse chronological order', async () => {
    // Add multiple transactions
    await Transaction.create([
      {
        transactionId: 'hist-1',
        memberId: activeMember._id,
        membershipId: activeMember.membershipId,
        type: 'CREDIT',
        amount: 100,
        reason: 'First transaction',
        balanceBefore: 500,
        balanceAfter: 600,
        idempotencyKey: 'hk-1',
        payloadHash: 'hh-1',
        createdAt: new Date('2026-01-01T10:00:00Z')
      },
      {
        transactionId: 'hist-2',
        memberId: activeMember._id,
        membershipId: activeMember.membershipId,
        type: 'DEBIT',
        amount: 50,
        reason: 'Second transaction',
        balanceBefore: 600,
        balanceAfter: 550,
        idempotencyKey: 'hk-2',
        payloadHash: 'hh-2',
        createdAt: new Date('2026-01-02T10:00:00Z')
      }
    ]);

    const res = await request(app)
      .get(`/api/v1/members/${activeMember._id}/transactions?page=1&limit=10`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2);
    // Most recent should be first
    expect(res.body.data[0].transactionId).toBe('hist-2');
    expect(res.body.data[1].transactionId).toBe('hist-1');
  });
});
