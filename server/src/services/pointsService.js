import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { Member } from '../models/Member.js';
import { Transaction } from '../models/Transaction.js';
import { computePayloadHash } from '../utils/hash.js';
import { sanitizeText } from '../utils/sanitizer.js';
import { ApiError } from '../utils/apiError.js';
import { getMemberById } from './memberService.js';

export async function createPointsTransaction(memberId, payload) {
  const { type, amount, reason, idempotencyKey } = payload;

  // Validate type
  if (!['CREDIT', 'DEBIT'].includes(type)) {
    throw new ApiError(400, 'INVALID_TRANSACTION_TYPE', 'Transaction type must be either CREDIT or DEBIT');
  }

  // Validate amount
  const parsedAmount = Number(amount);
  if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
    throw new ApiError(400, 'INVALID_AMOUNT', 'Amount must be a positive integer greater than zero');
  }

  // Validate reason
  const cleanReason = sanitizeText(reason);
  if (!cleanReason || cleanReason.length < 5 || cleanReason.length > 200) {
    throw new ApiError(400, 'INVALID_REASON', 'Reason must be between 5 and 200 characters');
  }

  if (!idempotencyKey) {
    throw new ApiError(400, 'MISSING_IDEMPOTENCY_KEY', 'Idempotency key is required for points operations');
  }

  // Deterministic payload hash
  const payloadToHash = {
    type,
    amount: parsedAmount,
    reason: cleanReason,
    idempotencyKey
  };
  const payloadHash = computePayloadHash(payloadToHash);

  // Check if idempotencyKey was already processed
  const existingTx = await Transaction.findOne({ idempotencyKey });
  if (existingTx) {
    if (existingTx.payloadHash && existingTx.payloadHash !== payloadHash) {
      throw new ApiError(409, 'IDEMPOTENCY_PAYLOAD_MISMATCH', 'Idempotency key reused with different request payload');
    }
    return { transaction: existingTx, isReplay: true };
  }

  // Verify member exists and is ACTIVE
  const member = await getMemberById(memberId);
  if (member.status === 'INACTIVE') {
    throw new ApiError(403, 'MEMBER_INACTIVE', 'Points operations are forbidden on inactive members');
  }

  if (type === 'DEBIT' && member.pointsBalance < parsedAmount) {
    throw new ApiError(422, 'INSUFFICIENT_POINTS', 'Debit amount exceeds current points balance');
  }

  // Execute atomic operation within a replica-set transaction
  let session;
  try {
    session = await mongoose.startSession();
  } catch (err) {
    throw new ApiError(503, 'ATOMIC_TRANSACTION_UNAVAILABLE', 'Replica set transaction support is required for atomic operations');
  }

  try {
    let createdTx;
    await session.withTransaction(async () => {
      const delta = type === 'CREDIT' ? parsedAmount : -parsedAmount;
      const query = {
        _id: member._id,
        status: 'ACTIVE'
      };
      if (type === 'DEBIT') {
        query.pointsBalance = { $gte: parsedAmount };
      }

      const updatedMember = await Member.findOneAndUpdate(
        query,
        { $inc: { pointsBalance: delta } },
        { new: true, session }
      );

      if (!updatedMember) {
        throw new ApiError(422, 'INSUFFICIENT_POINTS', 'Debit amount exceeds current points balance or member is inactive');
      }

      const [tx] = await Transaction.create([{
        transactionId: uuidv4(),
        memberId: member._id,
        membershipId: member.membershipId,
        type,
        amount: parsedAmount,
        reason: cleanReason,
        balanceBefore: updatedMember.pointsBalance - delta,
        balanceAfter: updatedMember.pointsBalance,
        idempotencyKey,
        payloadHash
      }], { session });

      createdTx = tx;
    });

    await session.endSession();
    return { transaction: createdTx, isReplay: false };
  } catch (error) {
    await session.endSession();

    // Check for concurrent collision on idempotencyKey
    if (error.code === 11000 && error.keyPattern?.idempotencyKey) {
      const committedTx = await Transaction.findOne({ idempotencyKey });
      if (committedTx) {
        if (committedTx.payloadHash && committedTx.payloadHash !== payloadHash) {
          throw new ApiError(409, 'IDEMPOTENCY_PAYLOAD_MISMATCH', 'Idempotency key reused with different request payload');
        }
        return { transaction: committedTx, isReplay: true };
      }
    }

    throw error;
  }
}

export async function getTransactionsByMember(memberId, { page = 1, limit = 10 }) {
  const member = await getMemberById(memberId);

  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (p - 1) * l;

  const [transactions, total] = await Promise.all([
    Transaction.find({ memberId: member._id }).sort({ createdAt: -1 }).skip(skip).limit(l),
    Transaction.countDocuments({ memberId: member._id })
  ]);

  return {
    transactions,
    pagination: {
      total,
      page: p,
      limit: l,
      totalPages: Math.ceil(total / l)
    }
  };
}
