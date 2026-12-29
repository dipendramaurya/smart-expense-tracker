import mongoose from 'mongoose';

const accountTransferSchema = new mongoose.Schema(
	{
		userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
		fromAccountId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
		toAccountId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
		amount: { type: Number, required: true, min: 0.01 },
		date: { type: Date, default: Date.now },
		note: { type: String, trim: true, maxlength: 120, default: '' },
	},
	{ timestamps: true },
);

export default mongoose.model('AccountTransfer', accountTransferSchema);
