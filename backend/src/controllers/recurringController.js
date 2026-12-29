import RecurringTx from '../models/RecurringTx.js';

const frequencies = ['daily', 'weekly', 'monthly', 'yearly'];

export const getRecurringTransactions = async (req, res) => {
	try {
		const schedules = await RecurringTx.find({ userId: req.user._id }).sort({ nextRunDate: 1 });
		res.status(200).json({ success: true, count: schedules.length, data: schedules });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const createRecurringTransaction = async (req, res) => {
	try {
		const { title, amount, type, category, frequency = 'monthly', nextRunDate } = req.body;
		const parsedAmount = Number(amount);
		const parsedDate = new Date(nextRunDate);

		if (!title?.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0 || !['income', 'expense'].includes(type) || !category || !frequencies.includes(frequency) || !nextRunDate || Number.isNaN(parsedDate.getTime())) {
			return res.status(400).json({ success: false, message: 'Enter a title, positive amount, valid type, category, frequency and next date.' });
		}

		const schedule = await RecurringTx.create({
			userId: req.user._id,
			title: title.trim(),
			amount: parsedAmount,
			type,
			category: category.trim(),
			frequency,
			nextRunDate: parsedDate,
		});
		res.status(201).json({ success: true, data: schedule });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const updateRecurringStatus = async (req, res) => {
	try {
		if (typeof req.body.isActive !== 'boolean') {
			return res.status(400).json({ success: false, message: 'isActive must be true or false.' });
		}

		const schedule = await RecurringTx.findOneAndUpdate(
			{ _id: req.params.id, userId: req.user._id },
			{ isActive: req.body.isActive },
			{ new: true, runValidators: true },
		);
		if (!schedule) return res.status(404).json({ success: false, message: 'Recurring schedule not found.' });
		res.status(200).json({ success: true, data: schedule });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const deleteRecurringTransaction = async (req, res) => {
	try {
		const schedule = await RecurringTx.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
		if (!schedule) return res.status(404).json({ success: false, message: 'Recurring schedule not found.' });
		res.status(200).json({ success: true, message: 'Recurring schedule removed.' });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};