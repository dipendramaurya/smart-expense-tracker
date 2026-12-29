import mongoose from 'mongoose';

const expenseShareSchema = new mongoose.Schema(
	{
		userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
		amount: { type: Number, required: true, min: 0 },
		_id: false,
	},
);

const sharedExpenseSchema = new mongoose.Schema(
	{
		householdId: { type: mongoose.Schema.Types.ObjectId, ref: 'Household', required: true, index: true },
		paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
		title: { type: String, required: true, trim: true, maxlength: 120 },
		amount: { type: Number, required: true, min: 0.01 },
		category: { type: String, required: true, trim: true, maxlength: 60 },
		date: { type: Date, default: Date.now },
		shares: { type: [expenseShareSchema], required: true, validate: (shares) => shares.length > 0 },
	},
	{ timestamps: true },
);

export default mongoose.model('SharedExpense', sharedExpenseSchema);
