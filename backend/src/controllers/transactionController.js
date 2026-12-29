import Transaction from '../models/Transaction.js';
import Account from '../models/Account.js';
import AccountTransfer from '../models/AccountTransfer.js';
import User from '../models/User.js';
import { ensureDefaultAccount } from '../utils/accountUtils.js';

// @desc    Get all transactions (with filtering & pagination)
// @route   GET /api/transactions
// @access  Private
export const getTransactions = async (req, res) => {
  try {
    const { category, type, startDate, endDate, search, accountId } = req.query;
    const paginated = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    let query = { userId: req.user._id, deletedAt: null };

    if (category) query.category = category;
    if (type) query.type = type;
    if (accountId) query.accountId = accountId;

    // Date range filter
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) {
        const inclusiveEndDate = new Date(endDate);
        inclusiveEndDate.setHours(23, 59, 59, 999);
        query.date.$lte = inclusiveEndDate;
      }
    }

    // Search filter on title
    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.title = { $regex: escapedSearch, $options: 'i' };
    }

    const includeAccountBalances = Object.keys(req.query).length === 0;
    if (includeAccountBalances) {
      const primary = await ensureDefaultAccount(req.user);
      await Transaction.updateMany(
        { userId: req.user._id, deletedAt: null, $or: [{ accountId: null }, { accountId: { $exists: false } }] },
        { $set: { accountId: primary._id } },
      );
    }

    const transactionsQuery = Transaction.find(query).populate('accountId', 'name type').sort({ date: -1, _id: -1 });
    if (paginated) transactionsQuery.skip((page - 1) * limit).limit(limit);

    const [transactions, count, totals] = await Promise.all([
      transactionsQuery,
      Transaction.countDocuments(query),
      Transaction.aggregate([
        { $match: query },
        { $group: { _id: '$type', total: { $sum: '$amount' } } },
      ]),
    ]);
    const totalIncome = totals.find((item) => item._id === 'income')?.total || 0;
    const totalExpense = totals.find((item) => item._id === 'expense')?.total || 0;
    let balance = totalIncome - totalExpense;
    if (includeAccountBalances) {
      const accounts = await Account.find({ userId: req.user._id });
      const [accountTotals, transfers] = await Promise.all([
        Transaction.aggregate([
          { $match: { userId: req.user._id, deletedAt: null, accountId: { $in: accounts.map((account) => account._id) } } },
          { $group: { _id: { accountId: '$accountId', type: '$type' }, total: { $sum: '$amount' } } },
        ]),
        AccountTransfer.find({ userId: req.user._id }).lean(),
      ]);
      const totalsByAccount = new Map();
      for (const item of accountTotals) {
        const accountId = item._id.accountId.toString();
        const totals = totalsByAccount.get(accountId) || { income: 0, expense: 0, incoming: 0, outgoing: 0 };
        totals[item._id.type] = item.total;
        totalsByAccount.set(accountId, totals);
      }
      for (const transfer of transfers) {
        const fromId = transfer.fromAccountId.toString();
        const toId = transfer.toAccountId.toString();
        const fromTotals = totalsByAccount.get(fromId) || { income: 0, expense: 0, incoming: 0, outgoing: 0 };
        const toTotals = totalsByAccount.get(toId) || { income: 0, expense: 0, incoming: 0, outgoing: 0 };
        fromTotals.outgoing += transfer.amount;
        toTotals.incoming += transfer.amount;
        totalsByAccount.set(fromId, fromTotals);
        totalsByAccount.set(toId, toTotals);
      }
      balance = accounts.reduce((sum, account) => {
        const accountTotals = totalsByAccount.get(account._id.toString()) || { income: 0, expense: 0, incoming: 0, outgoing: 0 };
        return sum + account.openingBalance + accountTotals.income - accountTotals.expense + accountTotals.incoming - accountTotals.outgoing;
      }, 0);
    }

    res.status(200).json({
      success: true,
      count,
      totalIncome,
      totalExpense,
      balance,
      ...(paginated && { page, limit, totalPages: Math.ceil(count / limit) }),
      data: transactions,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Add a new transaction & check budget limit
// @route   POST /api/transactions
// @access  Private
export const addTransaction = async (req, res) => {
  try {
    const { title, amount, type, category, paymentMethod, notes, date, accountId } = req.body;

    if (!title || !amount || !type || !category) {
      return res.status(400).json({ success: false, message: 'Please fill all required fields' });
    }

    const account = accountId
      ? await Account.findOne({ _id: accountId, userId: req.user._id })
      : await ensureDefaultAccount(req.user);
    if (!account) return res.status(400).json({ success: false, message: 'Choose a valid account.' });

    const transaction = await Transaction.create({
      userId: req.user._id,
      accountId: account._id,
      title,
      amount,
      type,
      category,
      paymentMethod,
      notes,
      date: date || Date.now(),
    });

    // Check budget alert if type is expense
    let budgetExceeded = false;
    let alertMessage = null;

    if (type === 'expense') {
      const user = await User.findById(req.user._id);
      
      // Calculate current month's total expense
      const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
      const monthlyExpenses = await Transaction.find({
        userId: req.user._id,
        deletedAt: null,
        type: 'expense',
        date: { $gte: startOfMonth },
      });

      const totalMonthlyExpense = monthlyExpenses.reduce((acc, curr) => acc + curr.amount, 0);

      if (totalMonthlyExpense > user.monthlyBudget) {
        budgetExceeded = true;
        alertMessage = `Warning! Your monthly expenses (${totalMonthlyExpense}) have exceeded your budget limit (${user.monthlyBudget}).`;
      }
    }

    res.status(201).json({
      success: true,
      data: transaction,
      budgetExceeded,
      alertMessage,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete a transaction
// @route   DELETE /api/transactions/:id
// @access  Private
export const deleteTransaction = async (req, res) => {
  try {
    const transaction = await Transaction.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id, deletedAt: null },
      { deletedAt: new Date() },
      { new: true },
    );
    if (!transaction) return res.status(404).json({ success: false, message: 'Transaction not found.' });
    res.status(200).json({ success: true, message: 'Transaction moved to recently deleted.', data: transaction });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateTransaction = async (req, res) => {
  try {
    const transaction = await Transaction.findOne({ _id: req.params.id, userId: req.user._id, deletedAt: null });
    if (!transaction) return res.status(404).json({ success: false, message: 'Transaction not found.' });
    const { title, amount, type, category, paymentMethod, notes, date, accountId } = req.body;
    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim() || title.trim().length > 120) return res.status(400).json({ success: false, message: 'Enter a title between 1 and 120 characters.' });
      transaction.title = title.trim();
    }
    if (amount !== undefined) {
      const parsedAmount = Number(amount);
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return res.status(400).json({ success: false, message: 'Amount must be greater than zero.' });
      transaction.amount = parsedAmount;
    }
    if (type !== undefined) {
      if (!['income', 'expense'].includes(type)) return res.status(400).json({ success: false, message: 'Choose income or expense.' });
      transaction.type = type;
    }
    if (category !== undefined) {
      if (typeof category !== 'string' || !category.trim() || category.trim().length > 60) return res.status(400).json({ success: false, message: 'Enter a valid category.' });
      transaction.category = category.trim();
    }
    if (paymentMethod !== undefined) {
      if (!['Cash', 'Credit Card', 'Debit Card', 'UPI', 'Net Banking'].includes(paymentMethod)) return res.status(400).json({ success: false, message: 'Choose a valid payment method.' });
      transaction.paymentMethod = paymentMethod;
    }
    if (notes !== undefined) transaction.notes = String(notes).slice(0, 500);
    if (date !== undefined) {
      const parsedDate = new Date(date);
      if (Number.isNaN(parsedDate.getTime())) return res.status(400).json({ success: false, message: 'Enter a valid date.' });
      transaction.date = parsedDate;
    }
    if (accountId !== undefined) {
      const account = await Account.findOne({ _id: accountId, userId: req.user._id });
      if (!account) return res.status(400).json({ success: false, message: 'Choose a valid account.' });
      transaction.accountId = account._id;
    }
    await transaction.save();
    await transaction.populate('accountId', 'name type');
    res.status(200).json({ success: true, data: transaction });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const restoreTransaction = async (req, res) => {
  try {
    const transaction = await Transaction.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id, deletedAt: { $ne: null } },
      { deletedAt: null },
      { new: true },
    ).populate('accountId', 'name type');
    if (!transaction) return res.status(404).json({ success: false, message: 'Deleted transaction not found.' });
    res.status(200).json({ success: true, data: transaction, message: 'Transaction restored.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};