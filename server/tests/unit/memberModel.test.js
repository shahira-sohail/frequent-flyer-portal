import { describe, it, expect } from 'vitest';
import { Member } from '../../src/models/Member.js';

describe('Unit: Member Mongoose Model Schema & Validation', () => {
  it('fails validation when required fields are missing', async () => {
    const member = new Member({});
    let error;
    try {
      await member.validate();
    } catch (err) {
      error = err;
    }
    expect(error).toBeDefined();
    expect(error.errors.membershipId).toBeDefined();
    expect(error.errors.firstName).toBeDefined();
    expect(error.errors.lastName).toBeDefined();
    expect(error.errors.email).toBeDefined();
    expect(error.errors.phone).toBeDefined();
  });

  it('normalizes email to lowercase and trims whitespace', async () => {
    const member = new Member({
      membershipId: 'FF-100001',
      firstName: 'Jane',
      lastName: 'Doe',
      email: '  Jane.Doe@Airline.COM  ',
      phone: '+1-555-0199',
      registrationIdempotencyKey: 'idemp-norm-1',
      registrationPayloadHash: 'hash-norm-1'
    });
    expect(member.email).toBe('jane.doe@airline.com');
  });

  it('rejects invalid email formats', async () => {
    const invalidEmails = ['plainaddress', 'user@domain', 'user@.com', '@domain.com'];
    for (const email of invalidEmails) {
      const member = new Member({
        membershipId: 'FF-100002',
        firstName: 'John',
        lastName: 'Smith',
        email,
        phone: '+1-555-0100',
        registrationIdempotencyKey: `idemp-${email}`,
        registrationPayloadHash: `hash-${email}`
      });
      let error;
      try {
        await member.validate();
      } catch (err) {
        error = err;
      }
      expect(error).toBeDefined();
      expect(error.errors.email).toBeDefined();
    }
  });

  it('permits multiple members to share the exact same email address (Assumption Validation)', async () => {
    const member1 = await Member.create({
      membershipId: 'FF-200001',
      firstName: 'Alice',
      lastName: 'Smith',
      email: 'family@example.com',
      phone: '+1-555-0101',
      registrationIdempotencyKey: 'idemp-fam-1',
      registrationPayloadHash: 'hash-fam-1'
    });
    const member2 = await Member.create({
      membershipId: 'FF-200002',
      firstName: 'Bob',
      lastName: 'Smith',
      email: 'family@example.com',
      phone: '+1-555-0102',
      registrationIdempotencyKey: 'idemp-fam-2',
      registrationPayloadHash: 'hash-fam-2'
    });
    expect(member1._id).toBeDefined();
    expect(member2._id).toBeDefined();
    expect(member1.email).toBe(member2.email);
  });

  it('rejects negative points balance', async () => {
    const member = new Member({
      membershipId: 'FF-300001',
      firstName: 'Charlie',
      lastName: 'Brown',
      email: 'charlie@example.com',
      phone: '+1-555-0103',
      pointsBalance: -50,
      registrationIdempotencyKey: 'idemp-neg-1',
      registrationPayloadHash: 'hash-neg-1'
    });
    let error;
    try {
      await member.validate();
    } catch (err) {
      error = err;
    }
    expect(error).toBeDefined();
    expect(error.errors.pointsBalance).toBeDefined();
  });

  it('rejects decimal points balances', async () => {
    const member = new Member({
      membershipId: 'FF-300002',
      firstName: 'David',
      lastName: 'Miller',
      email: 'david@example.com',
      phone: '+1-555-0104',
      pointsBalance: 125.75,
      registrationIdempotencyKey: 'idemp-dec-1',
      registrationPayloadHash: 'hash-dec-1'
    });
    let error;
    try {
      await member.validate();
    } catch (err) {
      error = err;
    }
    expect(error).toBeDefined();
    expect(error.errors.pointsBalance).toBeDefined();
  });

  it('sets default tier to BRONZE and status to ACTIVE', async () => {
    const member = new Member({
      membershipId: 'FF-400001',
      firstName: 'Eva',
      lastName: 'Green',
      email: 'eva@example.com',
      phone: '+1-555-0105',
      registrationIdempotencyKey: 'idemp-def-1',
      registrationPayloadHash: 'hash-def-1'
    });
    expect(member.tier).toBe('BRONZE');
    expect(member.status).toBe('ACTIVE');
    expect(member.pointsBalance).toBe(0);
  });

  it('rejects invalid tier and status enums', async () => {
    const member = new Member({
      membershipId: 'FF-500001',
      firstName: 'Frank',
      lastName: 'Castle',
      email: 'frank@example.com',
      phone: '+1-555-0106',
      tier: 'DIAMOND',
      status: 'DELETED',
      registrationIdempotencyKey: 'idemp-enum-1',
      registrationPayloadHash: 'hash-enum-1'
    });
    let error;
    try {
      await member.validate();
    } catch (err) {
      error = err;
    }
    expect(error).toBeDefined();
    expect(error.errors.tier).toBeDefined();
    expect(error.errors.status).toBeDefined();
  });
});
