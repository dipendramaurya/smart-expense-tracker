import mongoose from 'mongoose';

const savingsGoalSchema = new mongoose.Schema(
	{
		userId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'User',
			required: true,
			index: true,
		},
		name: {
			type: String,
			required: true,
			trim: true,
			maxlength: 80,
		},
		targetAmount: {
			type: Number,
			required: true,
			min: 1,
		},
		currentAmount: {
			type: Number,
			default: 0,
			min: 0,
		},
		targetDate: {
			type: Date,
			default: null,
		},
	},
	{ timestamps: true },
);

export default mongoose.model('SavingsGoal', savingsGoalSchema);
