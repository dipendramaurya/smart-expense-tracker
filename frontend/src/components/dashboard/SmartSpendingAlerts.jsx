import { ArrowUpRight, Lightbulb } from 'lucide-react';

const money = (amount, currency) => new Intl.NumberFormat('en-IN', {
	style: 'currency',
	currency,
	maximumFractionDigits: 0,
}).format(amount || 0);

export default function SmartSpendingAlerts({ transactions = [], currency = 'INR' }) {
	const now = new Date();
	const currentYear = now.getFullYear();
	const currentMonth = now.getMonth();
	const previousMonthDate = new Date(currentYear, currentMonth - 1, 1);
	const previousYear = previousMonthDate.getFullYear();
	const previousMonth = previousMonthDate.getMonth();
	const comparisonDays = Math.min(now.getDate(), new Date(previousYear, previousMonth + 1, 0).getDate());
	const totals = new Map();
	let previousTotal = 0;

	for (const transaction of transactions) {
		if (transaction.type !== 'expense') continue;
		const date = new Date(transaction.date);
		if (Number.isNaN(date.getTime())) continue;
		const amount = Number(transaction.amount) || 0;
		if (date.getFullYear() === previousYear && date.getMonth() === previousMonth && date.getDate() <= comparisonDays) {
			const entry = totals.get(transaction.category) || { current: 0, previous: 0 };
			entry.previous += amount;
			totals.set(transaction.category, entry);
			previousTotal += amount;
		} else if (date.getFullYear() === currentYear && date.getMonth() === currentMonth && date.getDate() <= now.getDate()) {
			const entry = totals.get(transaction.category) || { current: 0, previous: 0 };
			entry.current += amount;
			totals.set(transaction.category, entry);
		}
	}

	const alerts = [...totals.entries()]
		.filter(([, amounts]) => amounts.previous > 0 && amounts.current > amounts.previous * 1.3)
		.map(([category, amounts]) => ({
			category,
			increase: Math.round((amounts.current / amounts.previous - 1) * 100),
			difference: amounts.current - amounts.previous,
		}))
		.sort((a, b) => b.difference - a.difference)
		.slice(0, 3);

	return <section className="panel smart-alert-panel">
		<div className="panel-heading">
			<div><p className="eyebrow">SMART SIGNALS</p><h3>Spending watch</h3></div>
			<Lightbulb size={19} className="panel-icon" />
		</div>
		{previousTotal === 0
			? <p className="smart-alert-empty">More spending history is needed for month-over-month alerts.</p>
			: alerts.length
				? <div className="smart-alert-list">{alerts.map((alert) => <div className="smart-alert-row" key={alert.category}>
					<span className="smart-alert-icon"><ArrowUpRight size={16} /></span>
					<div><strong>{alert.category} is up {alert.increase}%</strong><small>{money(alert.difference, currency)} more than the same days last month</small></div>
				</div>)}</div>
				: <p className="smart-alert-empty">No category spending spikes detected against the same days last month.</p>}
	</section>;
}
