import mongoose from 'mongoose';

const memberSchema = new mongoose.Schema({
  membershipId: {
    type: String,
    required: [true, 'Membership ID is required'],
    unique: true,
    trim: true,
    uppercase: true,
    match: [/^FF-[0-9A-Z]{6}$/, 'Membership ID must match format FF-XXXXXX'],
    index: true,
    immutable: true
  },
  registrationIdempotencyKey: {
    type: String,
    unique: true,
    sparse: true,
    index: true,
    immutable: true
  },
  registrationPayloadHash: {
    type: String,
    immutable: true
  },
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    minlength: [1, 'First name cannot be empty'],
    maxlength: [50, 'First name cannot exceed 50 characters']
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    minlength: [1, 'Last name cannot be empty'],
    maxlength: [50, 'Last name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: false, // Email uniqueness is not enforced (documented operational assumption)
    trim: true,
    lowercase: true,
    index: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address']
  },
  phone: {
    type: String,
    required: [true, 'Phone number is required'],
    trim: true,
    maxlength: [20, 'Phone number cannot exceed 20 characters']
  },
  tier: {
    type: String,
    required: true,
    enum: {
      values: ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'],
      message: '{VALUE} is not a valid tier'
    },
    default: 'BRONZE',
    index: true
  },
  status: {
    type: String,
    required: true,
    enum: {
      values: ['ACTIVE', 'INACTIVE'],
      message: '{VALUE} is not a valid status'
    },
    default: 'ACTIVE',
    index: true
  },
  pointsBalance: {
    type: Number,
    required: true,
    default: 0,
    min: [0, 'Points balance cannot be negative'],
    validate: {
      validator: Number.isInteger,
      message: 'Points balance must be an integer'
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

memberSchema.index({ firstName: 'text', lastName: 'text', email: 'text', membershipId: 'text' });
memberSchema.index({ tier: 1, status: 1 });

export const Member = mongoose.model('Member', memberSchema);
