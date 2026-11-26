import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { Member } from '../models/Member.js';
import { Transaction } from '../models/Transaction.js';
import { generateMembershipId } from '../utils/idGenerator.js';
import { computePayloadHash } from '../utils/hash.js';
import { sanitizeText } from '../utils/sanitizer.js';
import { ApiError } from '../utils/apiError.js';

export async function registerMember(memberData) {
  const {
    firstName,
    lastName,
    email,
    phone,
    tier = 'BRONZE',
    idempotencyKey
  } = memberData;

  // Validate initial points if provided
  let initialPoints = 0;
  if (memberData.initialPoints !== undefined && memberData.initialPoints !== null && memberData.initialPoints !== '') {
    const parsed = Number(memberData.initialPoints);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100000) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Initial points must be an integer between 0 and 100,000');
    }
    initialPoints = parsed;
  }

  // Canonical payload hash for idempotency checking
  const payloadToHash = {
    firstName: sanitizeText(firstName),
    lastName: sanitizeText(lastName),
    email: email ? email.trim().toLowerCase() : '',
    phone: phone ? phone.trim() : '',
    tier: tier ? tier.toUpperCase() : 'BRONZE',
    initialPoints
  };
  const payloadHash = computePayloadHash(payloadToHash);

  // If idempotencyKey provided, check for existing registration
  if (idempotencyKey) {
    const existing = await Member.findOne({ registrationIdempotencyKey: idempotencyKey });
    if (existing) {
      if (existing.registrationPayloadHash && existing.registrationPayloadHash !== payloadHash) {
        throw new ApiError(409, 'IDEMPOTENCY_PAYLOAD_MISMATCH', 'Idempotency key reused with different request payload');
      }
      return { member: existing, isReplay: true };
    }
  }

  // Execute atomic registration within a replica-set transaction with fresh-session retries
  const MAX_RETRIES = 5;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    let session;
    try {
      session = await mongoose.startSession();
    } catch (err) {
      throw new ApiError(503, 'ATOMIC_TRANSACTION_UNAVAILABLE', 'Replica set transaction support is required for atomic operations');
    }

    try {
      let createdMember;
      await session.withTransaction(async () => {
        const candidateId = generateMembershipId();

        const [newMember] = await Member.create([{
          membershipId: candidateId,
          firstName: sanitizeText(firstName),
          lastName: sanitizeText(lastName),
          email: email.trim().toLowerCase(),
          phone: sanitizeText(phone),
          tier: tier ? tier.toUpperCase() : 'BRONZE',
          status: 'ACTIVE',
          pointsBalance: initialPoints,
          registrationIdempotencyKey: idempotencyKey,
          registrationPayloadHash: payloadHash
        }], { session });

        if (initialPoints > 0) {
          await Transaction.create([{
            transactionId: uuidv4(),
            memberId: newMember._id,
            membershipId: candidateId,
            type: 'CREDIT',
            amount: initialPoints,
            reason: 'Initial member registration balance',
            balanceBefore: 0,
            balanceAfter: initialPoints,
            idempotencyKey: `init-${idempotencyKey || newMember._id}`,
            payloadHash
          }], { session });
        }

        createdMember = newMember;
      });

      await session.endSession();
      return { member: createdMember, isReplay: false };
    } catch (error) {
      await session.endSession();

      // Check for membershipId collision: retry with a fresh session & transaction
      if (error.code === 11000 && error.keyPattern?.membershipId) {
        if (attempt === MAX_RETRIES) {
          throw new ApiError(500, 'ID_GENERATION_EXHAUSTED', 'Exhausted retry attempts generating unique membership ID');
        }
        continue;
      }

      // Check for concurrent duplicate idempotencyKey
      if (error.code === 11000 && error.keyPattern?.registrationIdempotencyKey) {
        const committedMember = await Member.findOne({ registrationIdempotencyKey: idempotencyKey });
        if (committedMember) {
          if (committedMember.registrationPayloadHash && committedMember.registrationPayloadHash !== payloadHash) {
            throw new ApiError(409, 'IDEMPOTENCY_PAYLOAD_MISMATCH', 'Idempotency key reused with different request payload');
          }
          return { member: committedMember, isReplay: true };
        }
      }

      throw error;
    }
  }
}

export async function getMembers({ search, tier, status, page = 1, limit = 10 }) {
  const query = {};

  if (search && search.trim()) {
    const s = search.trim();
    const regex = new RegExp(s, 'i');
    query.$or = [
      { membershipId: regex },
      { firstName: regex },
      { lastName: regex },
      { email: regex }
    ];
  }

  if (tier && tier !== 'ALL') {
    query.tier = tier.toUpperCase();
  }

  if (status && status !== 'ALL') {
    query.status = status.toUpperCase();
  }

  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (p - 1) * l;

  const [members, total] = await Promise.all([
    Member.find(query).sort({ createdAt: -1 }).skip(skip).limit(l),
    Member.countDocuments(query)
  ]);

  return {
    members,
    pagination: {
      total,
      page: p,
      limit: l,
      totalPages: Math.ceil(total / l)
    }
  };
}

export async function getMemberById(id) {
  const isObjectId = mongoose.Types.ObjectId.isValid(id);
  const member = isObjectId
    ? await Member.findById(id)
    : await Member.findOne({ membershipId: id.toUpperCase() });

  if (!member) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', `Member not found with ID ${id}`);
  }
  return member;
}

export async function updateMember(id, updateData) {
  const member = await getMemberById(id);

  // Allowed fields only
  if (updateData.firstName !== undefined) member.firstName = sanitizeText(updateData.firstName);
  if (updateData.lastName !== undefined) member.lastName = sanitizeText(updateData.lastName);
  if (updateData.phone !== undefined) member.phone = sanitizeText(updateData.phone);
  if (updateData.tier !== undefined) member.tier = updateData.tier.toUpperCase();
  if (updateData.email !== undefined) member.email = updateData.email.trim().toLowerCase();

  await member.save();
  return member;
}

export async function updateMemberStatus(id, newStatus) {
  const upper = newStatus ? newStatus.toUpperCase() : '';
  if (!['ACTIVE', 'INACTIVE'].includes(upper)) {
    throw new ApiError(400, 'INVALID_STATUS', 'Status must be either ACTIVE or INACTIVE');
  }

  const member = await getMemberById(id);
  member.status = upper;
  await member.save();
  return member;
}
