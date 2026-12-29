import mongoose from 'mongoose';

const householdSchema = new mongoose.Schema(
	{
		name: { type: String, required: true, trim: true, maxlength: 80 },
		inviteCode: { type: String, required: true, unique: true, index: true },
		currency: { type: String, enum: ['INR', 'USD', 'EUR', 'GBP'], default: 'INR' },
		ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
		members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
	},
	{ timestamps: true },
);

export default mongoose.model('Household', householdSchema);
