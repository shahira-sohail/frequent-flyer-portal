import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app.js';
import { Member } from '../../src/models/Member.js';
import { Transaction } from '../../src/models/Transaction.js';

describe('Integration: Dashboard Stats & Recent Activity API (/api/v1/dashboard/stats)', () => {
  it('returns accurate KPI aggregate figures and recent activity feed', async () => {
    // Create members
    const m1 = await Member.create({
      membershipId: 'FF-101001',
      firstName: 'Alice',
      lastName: 'Wonder',
      email: 'alice@wonder.com',
      phone: '+1-555-1001',
      tier: 'PLATINUM',
      status: 'ACTIVE',
      pointsBalance: 1200,
      registrationIdempotencyKey: 'dash-k1',
      registrationPayloadHash: 'dash-h1'
    });

    await Member.create({
      membershipId: 'FF-101002',
      firstName: 'Bob',
      lastName: 'Builder',
      email: 'bob@builder.com',
      phone: '+1-555-1002',
      tier: 'BRONZE',
      status: 'INACTIVE',
      pointsBalance: 300,
      registrationIdempotencyKey: 'dash-k2',
      registrationPayloadHash: 'dash-h2'
    });

    // Create transactions
    await Transaction.create([
      {
        transactionId: 'dash-tx-1',
        memberId: m1._id,
        membershipId: m1.membershipId,
        type: 'CREDIT',
        amount: 200,
        reason: 'VIP welcome gift',
        balanceBefore: 1000,
        balanceAfter: 1200,
        idempotencyKey: 'dtx-1',
        payloadHash: 'dh-1'
      }
    ]);

    const res = await request(app).get('/api/v1/dashboard/stats');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalMembers).toBe(2);
    expect(res.body.data.activeMembers).toBe(1);
    expect(res.body.data.inactiveMembers).toBe(1);
    expect(res.body.data.totalPointsInCirculation).toBe(1500); // 1200 + 300
    expect(res.body.data.recentTransactions.length).toBe(1);
    expect(res.body.data.recentTransactions[0].transactionId).toBe('dash-tx-1');
  });
});
