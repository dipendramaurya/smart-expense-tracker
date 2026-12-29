import { AlertTriangle, CheckCircle2, CircleAlert } from 'lucide-react';

const money = (amount, currency) => new Intl.NumberFormat('en-IN', {
	style: 'currency',
	currency,
	maximumFractionDigits: 0,
}).format(amount || 0);

export default function CategoryBudgetProgress({ budgets = [], currency = 'INR' }) {
	if (!budgets.length) return null;

	return <section className="panel category-budget-progress">
		<div className="panel-heading">
			<div><p className="eyebrow">CATEGORY GUARDRAILS</p><h3>Limits this month</h3></div>
			<span>{budgets.length} active</span>
		</div>
		<div className="category-budget-progress-list">{budgets.map((item) => {
			const percentage = Number(item.percentageUsed) || 0;
			const remaining = Math.max(0, item.monthlyBudget - item.totalSpent);
			const status = item.isExceeded ? 'over' : percentage >= 80 ? 'near' : 'on-track';
			const StatusIcon = item.isExceeded ? AlertTriangle : percentage >= 80 ? CircleAlert : CheckCircle2;
			return <div className={`category-budget-progress-row ${status}`} key={item.category}>
				<div className="category-budget-progress-copy">
					<div className="category-budget-progress-title"><span><StatusIcon size={15} />{item.category}</span><strong>{percentage}%</strong></div>
					<div className="category-budget-progress-amount"><strong>{money(item.totalSpent, currency)}</strong><span>spent of {money(item.monthlyBudget, currency)}</span></div>
				</div>
				<div className="category-budget-track" role="progressbar" aria-label={`${item.category} budget used`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.min(percentage, 100)}>
					<i style={{ width: `${Math.min(percentage, 100)}%` }} />
				</div>
				<small className="category-budget-status">{item.isExceeded ? `Over by ${money(item.totalSpent - item.monthlyBudget, currency)}` : percentage >= 80 ? `${money(remaining, currency)} left - near limit` : `${money(remaining, currency)} remaining`}</small>
			</div>;
		})}</div>
	</section>;
}
