import mongoose from 'mongoose';

const accountSchema = new mongoose.Schema(
	{
		userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
		name: { type: String, required: true, trim: true, maxlength: 60 },
		type: { type: String, enum: ['cash', 'bank', 'savings', 'credit-card'], default: 'bank' },
		currency: { type: String, enum: ['INR', 'USD', 'EUR', 'GBP'], default: 'INR' },
		openingBalance: { type: Number, default: 0 },
		isDefault: { type: Boolean, default: false },
	},
	{ timestamps: true },
);

accountSchema.index({ userId: 1, isDefault: 1 }, { unique: true, partialFilterExpression: { isDefault: true } });

export default mongoose.model('Account', accountSchema);
