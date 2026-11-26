import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app.js';
import { Member } from '../../src/models/Member.js';

describe('Integration: Concurrency, Race Conditions & ID Collision Resilience', () => {
  it('prevents negative balance under concurrent debit requests', async () => {
    // Create member with exactly 100 points
    const member = await Member.create({
      membershipId: 'FF-999001',
      firstName: 'Barry',
      lastName: 'Allen',
      email: 'flash@centralcity.com',
      phone: '+1-555-0999',
      pointsBalance: 100,
      registrationIdempotencyKey: 'k-race-1',
      registrationPayloadHash: 'h-race-1'
    });

    // Fire two concurrent debits of 60 points each (total 120 points requested, only 100 available)
    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/v1/members/${member._id}/transactions`)
        .send({
          type: 'DEBIT',
          amount: 60,
          reason: 'Concurrent debit attempt 1',
          idempotencyKey: 'race-debit-key-1'
        }),
      request(app)
        .post(`/api/v1/members/${member._id}/transactions`)
        .send({
          type: 'DEBIT',
          amount: 60,
          reason: 'Concurrent debit attempt 2',
          idempotencyKey: 'race-debit-key-2'
        })
    ]);

    const statuses = [res1.status, res2.status].sort();
    // Exactly one must succeed (201) and the second must be rejected (422)
    expect(statuses).toEqual([201, 422]);

    // Verify member balance is exactly 40 (100 - 60 = 40) and never dropped below 0
    const finalMember = await Member.findById(member._id);
    expect(finalMember.pointsBalance).toBe(40);
  });

  it('handles simultaneous registrations with the same idempotency key safely without 500 errors', async () => {
    const payload = {
      firstName: 'Simultaneous',
      lastName: 'User',
      email: 'simul@example.com',
      phone: '+1-555-0990',
      initialPoints: 50,
      idempotencyKey: 'concurrent-idemp-001'
    };

    const results = await Promise.all([
      request(app).post('/api/v1/members').send(payload),
      request(app).post('/api/v1/members').send(payload)
    ]);

    // Neither request should return an unhandled 500 error
    expect(results[0].status).toBeLessThan(500);
    expect(results[1].status).toBeLessThan(500);

    // Both should return valid member responses
    expect(results[0].body.data.membershipId).toBe(results[1].body.data.membershipId);

    // Only one member record exists
    const count = await Member.countDocuments({ email: 'simul@example.com' });
    expect(count).toBe(1);
  });
});
