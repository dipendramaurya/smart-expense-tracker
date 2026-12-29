import Account from '../models/Account.js';

export async function ensureDefaultAccount(user) {
	let account = await Account.findOne({ userId: user._id, isDefault: true });
	if (account) return account;
	try {
		return await Account.create({
			userId: user._id,
			name: 'Primary wallet',
			type: 'bank',
			currency: user.currency || 'INR',
			openingBalance: 0,
			isDefault: true,
		});
	} catch (error) {
		if (error.code !== 11000) throw error;
		account = await Account.findOne({ userId: user._id, isDefault: true });
		if (!account) throw error;
		return account;
	}
}
