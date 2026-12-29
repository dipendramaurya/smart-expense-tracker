import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
const budgetCategories = ['Food & dining', 'Transport', 'Shopping', 'Bills & utilities', 'Entertainment', 'Health', 'Rent', 'Other'];

// @desc    Update user monthly budget limit
// @route   PUT /api/budget
// @access  Private
export const updateBudget = async (req, res) => {
  try {
    const { monthlyBudget } = req.body;

    if (!monthlyBudget || monthlyBudget <= 0) {
      return res.status(400).json({ success: false, message: 'Please provide a valid budget amount' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.monthlyBudget = monthlyBudget;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Monthly budget updated successfully',
      monthlyBudget: user.monthlyBudget,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateCategoryBudgets = async (req, res) => {
  try {
    const { categoryBudgets } = req.body;
    if (!categoryBudgets || typeof categoryBudgets !== 'object' || Array.isArray(categoryBudgets)) {
      return res.status(400).json({ success: false, message: 'Please provide category budget limits.' });
    }

    const entries = Object.entries(categoryBudgets);
    if (entries.some(([category, amount]) => !budgetCategories.includes(category) || !Number.isFinite(Number(amount)) || Number(amount) < 0)) {
      return res.status(400).json({ success: false, message: 'Category limits must use a valid category and a non-negative amount.' });
    }

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    user.categoryBudgets = new Map(entries.filter(([, amount]) => Number(amount) > 0).map(([category, amount]) => [category, Number(amount)]));
    await user.save();

    res.status(200).json({ success: true, categoryBudgets: Object.fromEntries(user.categoryBudgets) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get current budget progress & status
// @route   GET /api/budget/status
// @access  Private
export const getBudgetStatus = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const monthlyExpenses = await Transaction.find({
      userId: req.user._id,
      deletedAt: null,
      type: 'expense',
      date: { $gte: startOfMonth },
    });

    const totalSpent = monthlyExpenses.reduce((acc, curr) => acc + curr.amount, 0);
    const budget = user.monthlyBudget;
    const percentageUsed = Math.round((totalSpent / budget) * 100);
    const configuredBudgets = Object.fromEntries(user.categoryBudgets || []);
    const categoryProgress = Object.entries(configuredBudgets).map(([category, categoryBudget]) => {
      const totalSpent = monthlyExpenses
        .filter((transaction) => transaction.category === category)
        .reduce((sum, transaction) => sum + transaction.amount, 0);
      return {
        category,
        monthlyBudget: categoryBudget,
        totalSpent,
        percentageUsed: categoryBudget ? Math.round((totalSpent / categoryBudget) * 100) : 0,
        isExceeded: totalSpent > categoryBudget,
      };
    });

    res.status(200).json({
      success: true,
      monthlyBudget: budget,
      totalSpent,
      remainingBudget: budget - totalSpent,
      percentageUsed,
      isExceeded: totalSpent > budget,
      categoryProgress,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};