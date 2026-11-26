import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
  transactionId: {
    type: String,
    required: [true, 'Transaction ID is required'],
    unique: true,
    index: true,
    immutable: true
  },
  memberId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Member',
    required: [true, 'Member ID is required'],
    index: true,
    immutable: true
  },
  membershipId: {
    type: String,
    required: [true, 'Membership ID is required'],
    index: true,
    immutable: true
  },
  type: {
    type: String,
    required: [true, 'Transaction type is required'],
    enum: {
      values: ['CREDIT', 'DEBIT'],
      message: '{VALUE} must be either CREDIT or DEBIT'
    },
    immutable: true
  },
  amount: {
    type: Number,
    required: [true, 'Transaction amount is required'],
    validate: {
      validator: function(v) {
        return Number.isInteger(v) && v > 0;
      },
      message: 'Amount must be a positive integer greater than zero'
    },
    immutable: true
  },
  reason: {
    type: String,
    required: [true, 'A reason for points adjustment is mandatory'],
    trim: true,
    minlength: [5, 'Reason must be at least 5 characters'],
    maxlength: [200, 'Reason cannot exceed 200 characters'],
    immutable: true
  },
  balanceBefore: {
    type: Number,
    required: [true, 'Balance before is required'],
    min: [0, 'Balance before cannot be negative'],
    immutable: true
  },
  balanceAfter: {
    type: Number,
    required: [true, 'Balance after is required'],
    min: [0, 'Balance after cannot be negative'],
    immutable: true
  },
  idempotencyKey: {
    type: String,
    required: [true, 'Idempotency key is required'],
    unique: true,
    index: true,
    immutable: true
  },
  payloadHash: {
    type: String,
    required: [true, 'Payload hash is required'],
    immutable: true
  },
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true,
    index: true
  }
}, {
  timestamps: false // Strictly append-only
});

// Guard: Prevent any document updates or deletions
const blockMutation = function() {
  throw new Error('Transaction ledger records are strictly append-only and cannot be updated or deleted');
};

transactionSchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany', 'findOneAndDelete'], blockMutation);

transactionSchema.pre('save', function(next) {
  if (!this.isNew) {
    return next(new Error('Transaction ledger records are strictly append-only and cannot be updated or deleted'));
  }
  next();
});

transactionSchema.index({ memberId: 1, createdAt: -1 });

export const Transaction = mongoose.model('Transaction', transactionSchema);
