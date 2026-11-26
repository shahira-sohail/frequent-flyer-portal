import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import { Transaction } from '../../src/models/Transaction.js';

describe('Unit: Transaction Mongoose Model Schema & Append-Only Rules', () => {
  it('fails validation when required fields are missing', async () => {
    const tx = new Transaction({});
    let error;
    try {
      await tx.validate();
    } catch (err) {
      error = err;
    }
    expect(error).toBeDefined();
    expect(error.errors.transactionId).toBeDefined();
    expect(error.errors.memberId).toBeDefined();
    expect(error.errors.membershipId).toBeDefined();
    expect(error.errors.type).toBeDefined();
    expect(error.errors.amount).toBeDefined();
    expect(error.errors.reason).toBeDefined();
    expect(error.errors.balanceBefore).toBeDefined();
    expect(error.errors.balanceAfter).toBeDefined();
    expect(error.errors.idempotencyKey).toBeDefined();
    expect(error.errors.payloadHash).toBeDefined();
  });

  it('rejects zero or negative transaction amounts', async () => {
    for (const amount of [0, -100, -1]) {
      const tx = new Transaction({
        transactionId: `tx-${amount}`,
        memberId: new mongoose.Types.ObjectId(),
        membershipId: 'FF-111111',
        type: 'CREDIT',
        amount,
        reason: 'Valid adjustment reason',
        balanceBefore: 100,
        balanceAfter: 100 + amount,
        idempotencyKey: `idemp-amt-${amount}`,
        payloadHash: 'hash-amt'
      });
      let error;
      try {
        await tx.validate();
      } catch (err) {
        error = err;
      }
      expect(error).toBeDefined();
      expect(error.errors.amount).toBeDefined();
    }
  });

  it('rejects decimal amounts', async () => {
    const tx = new Transaction({
      transactionId: 'tx-dec',
      memberId: new mongoose.Types.ObjectId(),
      membershipId: 'FF-111111',
      type: 'CREDIT',
      amount: 45.5,
      reason: 'Valid adjustment reason',
      balanceBefore: 100,
      balanceAfter: 145.5,
      idempotencyKey: 'idemp-amt-dec',
      payloadHash: 'hash-amt-dec'
    });
    let error;
    try {
      await tx.validate();
    } catch (err) {
      error = err;
    }
    expect(error).toBeDefined();
    expect(error.errors.amount).toBeDefined();
  });

  it('rejects reasons shorter than 5 characters or longer than 200 characters', async () => {
    const shortTx = new Transaction({
      transactionId: 'tx-short',
      memberId: new mongoose.Types.ObjectId(),
      membershipId: 'FF-111111',
      type: 'CREDIT',
      amount: 100,
      reason: 'Fix',
      balanceBefore: 100,
      balanceAfter: 200,
      idempotencyKey: 'idemp-short',
      payloadHash: 'hash-short'
    });
    let shortErr;
    try {
      await shortTx.validate();
    } catch (err) {
      shortErr = err;
    }
    expect(shortErr).toBeDefined();
    expect(shortErr.errors.reason).toBeDefined();

    const longTx = new Transaction({
      transactionId: 'tx-long',
      memberId: new mongoose.Types.ObjectId(),
      membershipId: 'FF-111111',
      type: 'CREDIT',
      amount: 100,
      reason: 'A'.repeat(201),
      balanceBefore: 100,
      balanceAfter: 200,
      idempotencyKey: 'idemp-long',
      payloadHash: 'hash-long'
    });
    let longErr;
    try {
      await longTx.validate();
    } catch (err) {
      longErr = err;
    }
    expect(longErr).toBeDefined();
    expect(longErr.errors.reason).toBeDefined();
  });

  it('throws an error when attempting to update or delete a transaction record (Append-Only Enforcement)', async () => {
    const tx = await Transaction.create({
      transactionId: 'tx-append-1',
      memberId: new mongoose.Types.ObjectId(),
      membershipId: 'FF-111111',
      type: 'CREDIT',
      amount: 150,
      reason: 'Service delay compensation',
      balanceBefore: 0,
      balanceAfter: 150,
      idempotencyKey: 'idemp-append-1',
      payloadHash: 'hash-append-1'
    });

    await expect(Transaction.updateOne({ _id: tx._id }, { reason: 'Updated reason' }))
      .rejects.toThrow(/append-only/i);

    await expect(Transaction.deleteOne({ _id: tx._id }))
      .rejects.toThrow(/append-only/i);
  });
});
