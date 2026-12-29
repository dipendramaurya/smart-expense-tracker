import { randomBytes } from 'node:crypto';
import Household from '../models/Household.js';
import Settlement from '../models/Settlement.js';
import SharedExpense from '../models/SharedExpense.js';

const findMemberHousehold = (householdId, userId) => Household.findOne({ _id: householdId, members: userId });
const idOf = (user) => (user?._id || user).toString();

function calculateBalances(members, expenses, settlements) {
	const balances = new Map(members.map((member) => {
		const userId = idOf(member);
		return [userId, { userId, name: member.name, netCents: 0 }];
	}));
	for (const expense of expenses) {
		const payer = balances.get(idOf(expense.paidBy));
		if (payer) payer.netCents += Math.round(expense.amount * 100);
		for (const share of expense.shares) {
			const member = balances.get(idOf(share.userId));
			if (member) member.netCents -= Math.round(share.amount * 100);
		}
	}
	for (const settlement of settlements) {
		const payer = balances.get(idOf(settlement.paidBy));
		const recipient = balances.get(idOf(settlement.paidTo));
		const amountCents = Math.round(settlement.amount * 100);
		if (payer) payer.netCents += amountCents;
		if (recipient) recipient.netCents -= amountCents;
	}
	return [...balances.values()].map(({ netCents, ...member }) => ({ ...member, net: netCents / 100 }));
}

export const getHouseholds = async (req, res) => {
	try {
		const households = await Household.find({ members: req.user._id })
			.populate('members', 'name email avatar')
			.sort({ createdAt: -1 });
		res.status(200).json({ success: true, data: households });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const createHousehold = async (req, res) => {
	try {
		const name = String(req.body.name || '').trim();
		if (!name || name.length > 80) return res.status(400).json({ success: false, message: 'Household name must be between 1 and 80 characters.' });
		let inviteCode;
		do {
			inviteCode = randomBytes(6).toString('hex').toUpperCase();
		} while (await Household.exists({ inviteCode }));
		const household = await Household.create({
			name,
			inviteCode,
			currency: req.user.currency || 'INR',
			ownerId: req.user._id,
			members: [req.user._id],
		});
		await household.populate('members', 'name email avatar');
		res.status(201).json({ success: true, data: household });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const joinHousehold = async (req, res) => {
	try {
		const inviteCode = String(req.body.inviteCode || '').trim().toUpperCase();
		if (!/^[A-F0-9]{12}$/.test(inviteCode)) return res.status(400).json({ success: false, message: 'Enter a valid 12-character invite code.' });
		const household = await Household.findOneAndUpdate(
			{ inviteCode },
			{ $addToSet: { members: req.user._id } },
			{ new: true },
		).populate('members', 'name email avatar');
		if (!household) return res.status(404).json({ success: false, message: 'Invite code not found.' });
		res.status(200).json({ success: true, data: household });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const getHouseholdLedger = async (req, res) => {
	try {
		const household = await findMemberHousehold(req.params.id, req.user._id).populate('members', 'name email avatar');
		if (!household) return res.status(404).json({ success: false, message: 'Household not found.' });
		const expenses = await SharedExpense.find({ householdId: household._id })
			.populate('paidBy', 'name')
			.populate('shares.userId', 'name')
			.sort({ date: -1, createdAt: -1 });
		const settlements = await Settlement.find({ householdId: household._id })
			.populate('paidBy', 'name')
			.populate('paidTo', 'name')
			.sort({ date: -1, createdAt: -1 });
		const balances = calculateBalances(household.members, expenses, settlements);
		res.status(200).json({ success: true, data: { household, expenses, settlements, balances } });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const createSettlement = async (req, res) => {
	try {
		const household = await findMemberHousehold(req.params.id, req.user._id);
		if (!household) return res.status(404).json({ success: false, message: 'Household not found.' });
		const paidTo = String(req.body.paidTo || '');
		const memberIds = household.members.map(idOf);
		const amount = Number(req.body.amount);
		const amountCents = Math.round(amount * 100);
		const date = req.body.date ? new Date(req.body.date) : new Date();
		const note = String(req.body.note || '').trim();
		if (!memberIds.includes(paidTo) || paidTo === req.user._id.toString()) {
			return res.status(400).json({ success: false, message: 'Choose another member of this household to pay.' });
		}
		if (!Number.isFinite(amount) || amountCents <= 0 || Number.isNaN(date.getTime()) || note.length > 120) {
			return res.status(400).json({ success: false, message: 'Provide a valid amount, date, and note.' });
		}

		const [expenses, settlements] = await Promise.all([
			SharedExpense.find({ householdId: household._id }),
			Settlement.find({ householdId: household._id }),
		]);
		const balances = calculateBalances(household.members, expenses, settlements);
		const payerBalance = balances.find((member) => member.userId === req.user._id.toString())?.net || 0;
		const recipientBalance = balances.find((member) => member.userId === paidTo)?.net || 0;
		const maxAmountCents = Math.min(Math.round(Math.max(0, -payerBalance) * 100), Math.round(Math.max(0, recipientBalance) * 100));
		if (amountCents > maxAmountCents) {
			return res.status(400).json({ success: false, message: `Settlement exceeds the outstanding amount of ${ (maxAmountCents / 100).toFixed(2) }.` });
		}

		const settlement = await Settlement.create({
			householdId: household._id,
			paidBy: req.user._id,
			paidTo,
			amount: amountCents / 100,
			date,
			note,
		});
		await settlement.populate('paidBy', 'name');
		await settlement.populate('paidTo', 'name');
		res.status(201).json({ success: true, data: settlement });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const deleteSettlement = async (req, res) => {
	try {
		const household = await findMemberHousehold(req.params.id, req.user._id);
		if (!household) return res.status(404).json({ success: false, message: 'Household not found.' });
		const settlement = await Settlement.findOneAndDelete({
			_id: req.params.settlementId,
			householdId: household._id,
			paidBy: req.user._id,
		});
		if (!settlement) return res.status(404).json({ success: false, message: 'Settlement not found or you did not record it.' });
		res.status(200).json({ success: true, message: 'Settlement undone.' });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const createSharedExpense = async (req, res) => {
	try {
		const household = await findMemberHousehold(req.params.id, req.user._id);
		if (!household) return res.status(404).json({ success: false, message: 'Household not found.' });
		const title = String(req.body.title || '').trim();
		const category = String(req.body.category || 'Other').trim();
		const amount = Number(req.body.amount);
		const date = req.body.date ? new Date(req.body.date) : new Date();
		if (!title || title.length > 120 || !category || category.length > 60 || !Number.isFinite(amount) || amount <= 0 || Number.isNaN(date.getTime())) {
			return res.status(400).json({ success: false, message: 'Provide a description, category, valid date, and amount greater than zero.' });
		}
		const amountCents = Math.round(amount * 100);
		if (!amountCents) return res.status(400).json({ success: false, message: 'Amount must be at least one minor currency unit.' });
		const memberIds = household.members.map((memberId) => memberId.toString());
		const requestedMembers = req.body.splitBetween === undefined
			? memberIds
			: [...new Set(req.body.splitBetween.map((memberId) => String(memberId)))];
		if (!requestedMembers.length || requestedMembers.some((memberId) => !memberIds.includes(memberId))) {
			return res.status(400).json({ success: false, message: 'Split members must belong to this household.' });
		}
		const baseShare = Math.floor(amountCents / requestedMembers.length);
		let remainder = amountCents % requestedMembers.length;
		const shares = requestedMembers.map((userId) => {
			const shareCents = baseShare + (remainder > 0 ? 1 : 0);
			if (remainder > 0) remainder -= 1;
			return { userId, amount: shareCents / 100 };
		});
		const expense = await SharedExpense.create({
			householdId: household._id,
			paidBy: req.user._id,
			title,
			amount: amountCents / 100,
			category,
			date,
			shares,
		});
		await expense.populate('paidBy', 'name');
		await expense.populate('shares.userId', 'name');
		res.status(201).json({ success: true, data: expense });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};

export const deleteSharedExpense = async (req, res) => {
	try {
		const household = await findMemberHousehold(req.params.id, req.user._id);
		if (!household) return res.status(404).json({ success: false, message: 'Household not found.' });
		const expense = await SharedExpense.findOneAndDelete({
			_id: req.params.expenseId,
			householdId: household._id,
			paidBy: req.user._id,
		});
		if (!expense) return res.status(404).json({ success: false, message: 'Expense not found or you did not record it.' });
		res.status(200).json({ success: true, message: 'Shared expense deleted.' });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
};
