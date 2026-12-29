import Account from '../models/Account.js';
import AccountTransfer from '../models/AccountTransfer.js';
import Transaction from '../models/Transaction.js';
import { ensureDefaultAccount } from '../utils/accountUtils.js';

async function getAccountBalances(userId) {
	const accounts = await Account.find({ userId }).sort({ isDefault: -1, createdAt: 1 });
	if (!accounts.length) return [];
	const accountIds = accounts.map((account) => account._id);
	const [transactionTotals, transfers] = await Promise.all([
		Transaction.aggregate([
			{ $match: { userId, deletedAt: null, accountId: { $in: accountIds } } },
			{ $group: { _id: { accountId: '$accountId', type: '$type' }, total: { $sum: '$amount' } } },
		]),
		AccountTransfer.find({ userId, $or: [{ fromAccountId: { $in: accountIds } }, { toAccountId: { $in: accountIds } }] }).lean(),
	]);
	return accounts.map((account) => {
		const id = account._id.toString();
		const income = transactionTotals.find((item) => item._id.accountId.toString() === id && item._id.type === 'income')?.total || 0;
		const expenses = transactionTotals.find((item) => item._id.accountId.toString() === id && item._id.type === 'expense')?.total || 0;
		const incoming = transfers.filter((transfer) => transfer.toAccountId.toString() === id).reduce((sum, transfer) => sum + transfer.amount, 0);
		const outgoing = transfers.filter((transfer) => transfer.fromAccountId.toString() === id).reduce((sum, transfer) => sum + transfer.amount, 0);
		return { ...account.toObject(), balance: account.openingBalance + income - expenses + incoming - outgoing };
	});
}

export const getAccounts = async (req, res) => {
	try {
		const primary = await ensureDefaultAccount(req.user);
		await Transaction.updateMany(
			{ userId: req.user._id, $or: [{ accountId: null }, { accountId: { $exists: false } }] },
			{ $set: { accountId: primary._id } },
		);
		const accounts = await getAccountBalances(req.user._id);
		res.status(200).json({ success: true, data: accounts });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const createAccount = async (req, res) => {
	try {
		const name = String(req.body.name || '').trim();
		const type = String(req.body.type || 'bank');
		const openingBalance = Number(req.body.openingBalance || 0);
		if (!name || name.length > 60 || !['cash', 'bank', 'savings', 'credit-card'].includes(type) || !Number.isFinite(openingBalance)) {
			return res.status(400).json({ success: false, message: 'Provide a name, valid account type, and opening balance.' });
		}
		const count = await Account.countDocuments({ userId: req.user._id });
		if (count >= 20) return res.status(400).json({ success: false, message: 'You can add up to 20 accounts.' });
		if (await Account.exists({ userId: req.user._id, name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } })) {
			return res.status(409).json({ success: false, message: 'An account with this name already exists.' });
		}
		const account = await Account.create({
			userId: req.user._id,
			name,
			type,
			currency: req.user.currency || 'INR',
			openingBalance,
		});
		res.status(201).json({ success: true, data: { ...account.toObject(), balance: openingBalance } });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const updateAccount = async (req, res) => {
	try {
		const account = await Account.findOne({ _id: req.params.id, userId: req.user._id });
		if (!account) return res.status(404).json({ success: false, message: 'Account not found.' });
		if (req.body.name !== undefined) {
			const name = String(req.body.name).trim();
			if (!name || name.length > 60) return res.status(400).json({ success: false, message: 'Account name must be between 1 and 60 characters.' });
			const duplicate = await Account.exists({ userId: req.user._id, _id: { $ne: account._id }, name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } });
			if (duplicate) return res.status(409).json({ success: false, message: 'An account with this name already exists.' });
			account.name = name;
		}
		if (req.body.openingBalance !== undefined) {
			const openingBalance = Number(req.body.openingBalance);
			if (!Number.isFinite(openingBalance)) return res.status(400).json({ success: false, message: 'Opening balance must be a valid number.' });
			account.openingBalance = openingBalance;
		}
		await account.save();
		const updated = (await getAccountBalances(req.user._id)).find((item) => item._id.toString() === account._id.toString());
		res.status(200).json({ success: true, data: updated });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const deleteAccount = async (req, res) => {
	try {
		const account = await Account.findOne({ _id: req.params.id, userId: req.user._id });
		if (!account) return res.status(404).json({ success: false, message: 'Account not found.' });
		if (account.isDefault) return res.status(400).json({ success: false, message: 'The Primary wallet cannot be deleted.' });
		const [transactions, transfers] = await Promise.all([
			Transaction.exists({ userId: req.user._id, accountId: account._id }),
			AccountTransfer.exists({ userId: req.user._id, $or: [{ fromAccountId: account._id }, { toAccountId: account._id }] }),
		]);
		if (transactions || transfers) return res.status(409).json({ success: false, message: 'This account has activity. Move or remove its transactions and transfers first.' });
		await account.deleteOne();
		res.status(200).json({ success: true, message: 'Account deleted.' });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const createAccountTransfer = async (req, res) => {
	try {
		const { fromAccountId, toAccountId } = req.body;
		const amount = Number(req.body.amount);
		const amountCents = Math.round(amount * 100);
		const date = req.body.date ? new Date(req.body.date) : new Date();
		const note = String(req.body.note || '').trim();
		if (!fromAccountId || !toAccountId || fromAccountId === toAccountId) {
			return res.status(400).json({ success: false, message: 'Choose two different accounts.' });
		}
		if (!Number.isFinite(amount) || amountCents <= 0 || Number.isNaN(date.getTime()) || note.length > 120) {
			return res.status(400).json({ success: false, message: 'Provide a valid amount, date, and note.' });
		}
		const accounts = await Account.find({ userId: req.user._id, _id: { $in: [fromAccountId, toAccountId] } });
		const source = accounts.find((account) => account._id.toString() === fromAccountId);
		const destination = accounts.find((account) => account._id.toString() === toAccountId);
		if (!source || !destination) return res.status(404).json({ success: false, message: 'One or both accounts were not found.' });
		if (source.currency !== destination.currency) return res.status(400).json({ success: false, message: 'Transfers between different currencies are not supported.' });
		if (source.type === 'credit-card') return res.status(400).json({ success: false, message: 'Credit-card accounts cannot be used as a transfer source.' });
		const balances = await getAccountBalances(req.user._id);
		const sourceBalance = balances.find((account) => account._id.toString() === source._id.toString())?.balance || 0;
		if (amountCents > Math.round(sourceBalance * 100)) return res.status(400).json({ success: false, message: 'Transfer amount exceeds the available source balance.' });
		const transfer = await AccountTransfer.create({ userId: req.user._id, fromAccountId: source._id, toAccountId: destination._id, amount: amountCents / 100, date, note });
		await transfer.populate('fromAccountId', 'name type');
		await transfer.populate('toAccountId', 'name type');
		res.status(201).json({ success: true, data: transfer });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const getAccountTransfers = async (req, res) => {
	try {
		const transfers = await AccountTransfer.find({ userId: req.user._id })
			.populate('fromAccountId', 'name')
			.populate('toAccountId', 'name')
			.sort({ date: -1, createdAt: -1 })
			.limit(50);
		res.status(200).json({ success: true, data: transfers });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};
