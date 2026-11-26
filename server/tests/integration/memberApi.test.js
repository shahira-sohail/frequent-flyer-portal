import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app.js';
import { Member } from '../../src/models/Member.js';
import { Transaction } from '../../src/models/Transaction.js';

describe('Integration: Member Management REST API (/api/v1/members)', () => {
  it('registers a new member successfully with 0 initial points by default', async () => {
    const payload = {
      firstName: 'Samantha',
      lastName: 'Reed',
      email: 'samantha.reed@example.com',
      phone: '+1-555-0144',
      tier: 'SILVER',
      idempotencyKey: 'idemp-reg-001'
    };

    const res = await request(app)
      .post('/api/v1/members')
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.membershipId).toMatch(/^FF-[0-9A-Z]{6}$/);
    expect(res.body.data.pointsBalance).toBe(0);
    expect(res.body.data.tier).toBe('SILVER');
    expect(res.body.data.status).toBe('ACTIVE');

    // Verify no initial transaction was recorded when initialPoints is 0
    const txCount = await Transaction.countDocuments({ memberId: res.body.data._id });
    expect(txCount).toBe(0);
  });

  it('registers a member with initial points and creates an atomic immutable ledger transaction', async () => {
    const payload = {
      firstName: 'Marcus',
      lastName: 'Vance',
      email: 'marcus.vance@example.com',
      phone: '+1-555-0155',
      tier: 'GOLD',
      initialPoints: 2500,
      idempotencyKey: 'idemp-reg-002'
    };

    const res = await request(app)
      .post('/api/v1/members')
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.pointsBalance).toBe(2500);

    // Verify initial ledger entry in Transaction collection
    const tx = await Transaction.findOne({ memberId: res.body.data._id });
    expect(tx).toBeDefined();
    expect(tx.type).toBe('CREDIT');
    expect(tx.amount).toBe(2500);
    expect(tx.balanceBefore).toBe(0);
    expect(tx.balanceAfter).toBe(2500);
    expect(tx.reason).toContain('Initial member registration balance');
  });

  it('rejects registration with invalid initialPoints (> 100,000, negative, or decimal)', async () => {
    const invalidPointsList = [100001, -50, 45.5, 'one-thousand'];
    for (const pts of invalidPointsList) {
      const res = await request(app)
        .post('/api/v1/members')
        .send({
          firstName: 'Invalid',
          lastName: 'Tester',
          email: 'invalid@example.com',
          phone: '+1-555-0100',
          initialPoints: pts,
          idempotencyKey: `idemp-invalid-${pts}`
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    }
  });

  it('replaying registration with the same idempotencyKey and identical payload returns existing member (Idempotent Replay)', async () => {
    const payload = {
      firstName: 'Oliver',
      lastName: 'Queen',
      email: 'oliver@starling.com',
      phone: '+1-555-0199',
      initialPoints: 1000,
      idempotencyKey: 'idemp-replay-001'
    };

    const res1 = await request(app).post('/api/v1/members').send(payload);
    expect(res1.status).toBe(201);

    const res2 = await request(app).post('/api/v1/members').send(payload);
    expect([200, 201]).toContain(res2.status);
    expect(res2.body.data.membershipId).toBe(res1.body.data.membershipId);

    // Verify only ONE member was created and only ONE transaction recorded
    const memberCount = await Member.countDocuments({ email: 'oliver@starling.com' });
    expect(memberCount).toBe(1);
    const txCount = await Transaction.countDocuments({ memberId: res1.body.data._id });
    expect(txCount).toBe(1);
  });

  it('reusing an idempotencyKey with a different payload returns HTTP 409 Conflict', async () => {
    const payload1 = {
      firstName: 'Barry',
      lastName: 'Allen',
      email: 'barry@centralcity.com',
      phone: '+1-555-0111',
      idempotencyKey: 'idemp-conflict-001'
    };
    const payload2 = {
      firstName: 'Barry',
      lastName: 'Allen',
      email: 'different.email@centralcity.com', // Modified payload
      phone: '+1-555-0111',
      idempotencyKey: 'idemp-conflict-001'
    };

    const res1 = await request(app).post('/api/v1/members').send(payload1);
    expect(res1.status).toBe(201);

    const res2 = await request(app).post('/api/v1/members').send(payload2);
    expect(res2.status).toBe(409);
    expect(res2.body.success).toBe(false);
    expect(res2.body.error.code).toBe('IDEMPOTENCY_PAYLOAD_MISMATCH');
  });

  it('searches members by membership ID, name, and email with filters', async () => {
    await Member.create([
      {
        membershipId: 'FF-888001',
        firstName: 'Clark',
        lastName: 'Kent',
        email: 'clark@dailyplanet.com',
        phone: '+1-555-0001',
        tier: 'PLATINUM',
        status: 'ACTIVE',
        registrationIdempotencyKey: 'k1',
        registrationPayloadHash: 'h1'
      },
      {
        membershipId: 'FF-888002',
        firstName: 'Bruce',
        lastName: 'Wayne',
        email: 'bruce@wayne.com',
        phone: '+1-555-0002',
        tier: 'PLATINUM',
        status: 'INACTIVE',
        registrationIdempotencyKey: 'k2',
        registrationPayloadHash: 'h2'
      },
      {
        membershipId: 'FF-888003',
        firstName: 'Diana',
        lastName: 'Prince',
        email: 'diana@themyscira.com',
        phone: '+1-555-0003',
        tier: 'GOLD',
        status: 'ACTIVE',
        registrationIdempotencyKey: 'k3',
        registrationPayloadHash: 'h3'
      }
    ]);

    // Search by name
    const searchRes = await request(app).get('/api/v1/members?search=Clark');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.length).toBe(1);
    expect(searchRes.body.data[0].membershipId).toBe('FF-888001');

    // Filter by tier and status
    const filterRes = await request(app).get('/api/v1/members?tier=PLATINUM&status=ACTIVE');
    expect(filterRes.status).toBe(200);
    expect(filterRes.body.data.length).toBe(1);
    expect(filterRes.body.data[0].membershipId).toBe('FF-888001');
  });

  it('updates member details but disallows direct manipulation of pointsBalance or membershipId', async () => {
    const member = await Member.create({
      membershipId: 'FF-777001',
      firstName: 'Hal',
      lastName: 'Jordan',
      email: 'hal@ferris.com',
      phone: '+1-555-0007',
      tier: 'BRONZE',
      status: 'ACTIVE',
      pointsBalance: 500,
      registrationIdempotencyKey: 'k-hal',
      registrationPayloadHash: 'h-hal'
    });

    const updateRes = await request(app)
      .patch(`/api/v1/members/${member._id}`)
      .send({
        firstName: 'Harold',
        tier: 'SILVER',
        pointsBalance: 999999, // Should be ignored/forbidden
        membershipId: 'FF-MUTATE' // Should be ignored/forbidden
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.firstName).toBe('Harold');
    expect(updateRes.body.data.tier).toBe('SILVER');
    expect(updateRes.body.data.pointsBalance).toBe(500); // Unchanged
    expect(updateRes.body.data.membershipId).toBe('FF-777001'); // Unchanged
  });

  it('deactivates and reactivates members while preserving records in database', async () => {
    const member = await Member.create({
      membershipId: 'FF-666001',
      firstName: 'Arthur',
      lastName: 'Curry',
      email: 'arthur@atlantis.com',
      phone: '+1-555-0008',
      status: 'ACTIVE',
      registrationIdempotencyKey: 'k-arthur',
      registrationPayloadHash: 'h-arthur'
    });

    // Deactivate member
    const deactRes = await request(app)
      .patch(`/api/v1/members/${member._id}/status`)
      .send({ status: 'INACTIVE' });

    expect(deactRes.status).toBe(200);
    expect(deactRes.body.data.status).toBe('INACTIVE');

    // Verify record still exists in DB
    const dbCheck = await Member.findById(member._id);
    expect(dbCheck).toBeDefined();
    expect(dbCheck.status).toBe('INACTIVE');

    // Reactivate member
    const reactRes = await request(app)
      .patch(`/api/v1/members/${member._id}/status`)
      .send({ status: 'ACTIVE' });

    expect(reactRes.status).toBe(200);
    expect(reactRes.body.data.status).toBe('ACTIVE');
  });
});
