import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please add a name'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Please add an email'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    avatar: {
      type: String,
      default: '',
    },
    password: {
      type: String,
      required: [true, 'Please add a password'],
      minlength: 6,
    },
    monthlyBudget: {
      type: Number,
      default: 10000, // Default budget limit
    },
    categoryBudgets: {
      type: Map,
      of: Number,
      default: () => new Map(),
    },
    currency: {
      type: String,
      default: 'INR', // e.g., INR, USD, EUR
      enum: ['INR', 'USD', 'EUR', 'GBP'],
    },
  },
  {
    timestamps: true, // Automatically creates createdAt and updatedAt
  }
);

const User = mongoose.model('User', userSchema);
export default User;