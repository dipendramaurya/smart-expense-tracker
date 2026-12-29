import mongoose from 'mongoose';

const settlementSchema = new mongoose.Schema(
	{
		householdId: { type: mongoose.Schema.Types.ObjectId, ref: 'Household', required: true, index: true },
		paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
		paidTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
		amount: { type: Number, required: true, min: 0.01 },
		date: { type: Date, default: Date.now },
		note: { type: String, trim: true, maxlength: 120, default: '' },
	},
	{ timestamps: true },
);

export default mongoose.model('Settlement', settlementSchema);
