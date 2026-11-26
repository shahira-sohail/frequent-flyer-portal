import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../../src/app.js';
import { Member } from '../../src/models/Member.js';

describe('Integration: Replica Set Dependency & Safe Failure', () => {
  it('fails safely with HTTP 503 if MongoDB replica set session transactions cannot be started', async () => {
    const member = await Member.create({
      membershipId: 'FF-444001',
      firstName: 'Arthur',
      lastName: 'Dent',
      email: 'arthur@galaxy.com',
      phone: '+1-555-0042',
      status: 'ACTIVE',
      pointsBalance: 100,
      registrationIdempotencyKey: 'k-arthur-dent',
      registrationPayloadHash: 'h-arthur-dent'
    });

    // Mock startSession to simulate a standalone MongoDB environment that rejects transactions
    const startSessionSpy = vi.spyOn(mongoose, 'startSession').mockImplementationOnce(() => {
      throw new Error('This MongoDB deployment does not support transactions (replica set required)');
    });

    const res = await request(app)
      .post(`/api/v1/members/${member._id}/transactions`)
      .send({
        type: 'CREDIT',
        amount: 50,
        reason: 'Attempted credit without replica set',
        idempotencyKey: 'tx-no-replset-01'
      });

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ATOMIC_TRANSACTION_UNAVAILABLE');

    startSessionSpy.mockRestore();
  });
});
