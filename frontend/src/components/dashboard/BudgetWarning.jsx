import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import CategoryBudgetProgress from './CategoryBudgetProgress';
export default function BudgetWarning({ budget, currency = 'INR' }) {
	if (!budget) return null;
	const now = new Date();
	const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
	const daysRemaining = daysInMonth - now.getDate() + 1;
	const monthlyBudget = Number(budget.monthlyBudget) || 0;
	const totalSpent = Number(budget.totalSpent) || 0;
	const projectedSpend = totalSpent / now.getDate() * daysInMonth;
	const dailyAllowance = Math.max(0, (monthlyBudget - totalSpent) / daysRemaining);
	const percentageUsed = Number(budget.percentageUsed) || 0;
	const progress = Math.min(percentageUsed, 100);
	const format = (amount) => new Intl.NumberFormat('en-IN', {
		style: 'currency',
		currency,
		maximumFractionDigits: 0,
	}).format(amount || 0);

	return <>
	<section className={`budget-strip ${budget.isExceeded ? 'warning' : ''}`}>
		<div className="budget-icon">{budget.isExceeded ? <AlertTriangle size={20} /> : <CheckCircle2 size={20} />}</div>
		<div className="budget-copy">
			<div><strong>{budget.isExceeded ? 'Budget needs attention' : 'Monthly budget on track'}</strong><span>{format(totalSpent)} of {format(monthlyBudget)} used</span></div>
			<div className="progress"><i style={{ width: `${progress}%` }} /></div>
			<div className="budget-forecast">
				<span><small>Month-end projection</small><strong>{format(projectedSpend)}</strong></span>
				<span><small>Daily allowance</small><strong>{format(dailyAllowance)}</strong></span>
			</div>
		</div>
		<b>{percentageUsed}%</b>
	</section>
	<CategoryBudgetProgress budgets={budget.categoryProgress} currency={currency} />
	</>;
}
