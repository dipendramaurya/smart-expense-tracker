import Transaction from '../models/Transaction.js';

// @desc    Get automated AI spending insights & recommendations
// @route   GET /api/ai/insights
// @access  Private
export const getAIInsights = async (req, res) => {
  try {
    const transactions = await Transaction.find({ userId: req.user._id, deletedAt: null, type: 'expense' });

    if (transactions.length === 0) {
      return res.status(200).json({
        success: true,
        insights: ['Start adding your expenses to receive smart AI-driven financial insights!'],
      });
    }

    // Group expenses by category
    const categoryTotals = {};
    let totalExpense = 0;

    transactions.forEach((tx) => {
      totalExpense += tx.amount;
      categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amount;
    });

    // Find highest spending category
    let highestCategory = '';
    let maxAmount = 0;
    for (let cat in categoryTotals) {
      if (categoryTotals[cat] > maxAmount) {
        maxAmount = categoryTotals[cat];
        highestCategory = cat;
      }
    }

    const percentage = Math.round((maxAmount / totalExpense) * 100);

    // Generate dynamic smart tips
    const insights = [];
    insights.push(`You are spending the most on '${highestCategory}' which makes up ${percentage}% of your total expenses.`);
    
    if (percentage > 40) {
      insights.push(`💡 High Alert: Your '${highestCategory}' spending is quite high. Consider cutting down in this area to save more.`);
    } else {
      insights.push(`✅ Great job! Your spending is well-distributed across multiple categories.`);
    }

    insights.push(`📊 Tip: Try to allocate at least 20% of your income towards savings or investments every month.`);

    res.status(200).json({
      success: true,
      insights,
      categoryBreakdown: categoryTotals,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};