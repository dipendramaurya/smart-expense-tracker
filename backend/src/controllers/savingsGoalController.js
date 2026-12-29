import SavingsGoal from '../models/SavingsGoal.js';

export const getSavingsGoals = async (req, res) => {
	try {
		const goals = await SavingsGoal.find({ userId: req.user._id }).sort({ createdAt: -1 });
		res.status(200).json({ success: true, data: goals });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const createSavingsGoal = async (req, res) => {
	try {
		const { name, targetAmount, targetDate } = req.body;
		const amount = Number(targetAmount);
		if (!name?.trim() || name.trim().length > 80 || !Number.isFinite(amount) || amount < 1) {
			return res.status(400).json({ success: false, message: 'Add a goal name and a target amount of at least 1.' });
		}
		const dueDate = targetDate ? new Date(targetDate) : null;
		if (targetDate && Number.isNaN(dueDate.getTime())) {
			return res.status(400).json({ success: false, message: 'Please provide a valid target date.' });
		}

		const goal = await SavingsGoal.create({
			userId: req.user._id,
			name: name.trim(),
			targetAmount: amount,
			targetDate: dueDate,
		});
		res.status(201).json({ success: true, data: goal });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const contributeToSavingsGoal = async (req, res) => {
	try {
		const amount = Number(req.body.amount);
		if (!Number.isFinite(amount) || amount <= 0) {
			return res.status(400).json({ success: false, message: 'Contribution must be greater than zero.' });
		}
		const goal = await SavingsGoal.findOne({ _id: req.params.id, userId: req.user._id });
		if (!goal) return res.status(404).json({ success: false, message: 'Savings goal not found.' });
		goal.currentAmount += amount;
		await goal.save();
		res.status(200).json({ success: true, data: goal });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const deleteSavingsGoal = async (req, res) => {
	try {
		const goal = await SavingsGoal.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
		if (!goal) return res.status(404).json({ success: false, message: 'Savings goal not found.' });
		res.status(200).json({ success: true, message: 'Savings goal deleted.' });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};
