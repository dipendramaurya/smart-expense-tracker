import { useState } from 'react';
import { Download, PieChart } from 'lucide-react';
import SmartSpendingAlerts from './SmartSpendingAlerts';

const money = (value, currency) => new Intl.NumberFormat('en-IN', {
	style: 'currency',
	currency,
	maximumFractionDigits: 0,
}).format(value || 0);

const dateKey = (date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

export default function ChartsSection({ transactions = [], currency = 'INR' }) {
	const [period, setPeriod] = useState(7);
	const expenses = transactions.filter((transaction) => transaction.type === 'expense');
	const groups = expenses.reduce((all, transaction) => {
		all[transaction.category] = (all[transaction.category] || 0) + transaction.amount;
		return all;
	}, {});
	const sorted = Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 5);
	const total = expenses.reduce((sum, transaction) => sum + transaction.amount, 0);
	const colors = ['#dc7058', '#438b79', '#e5ae4e', '#557ba2', '#93816f'];
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	const todayKey = dateKey(today);
	const bucketCount = period === 7 ? 7 : 5;
	const bucketSize = Math.ceil(period / bucketCount);
	const buckets = Array.from({ length: bucketCount }, (_, index) => {
		const oldestAge = period - 1 - index * bucketSize;
		const newestAge = Math.max(0, oldestAge - bucketSize + 1);
		const start = new Date(today);
		const end = new Date(today);
		start.setDate(start.getDate() - oldestAge);
		end.setDate(end.getDate() - newestAge);
		const label = period === 7
			? start.toLocaleDateString('en-IN', { weekday: 'short' })
			: `${start.getDate()}–${end.getDate()} ${end.toLocaleDateString('en-IN', { month: 'short' })}`;
		return { label, amount: 0 };
	});

	for (const transaction of expenses) {
		const date = new Date(transaction.date);
		if (Number.isNaN(date.getTime())) continue;
		const daysAgo = Math.floor((todayKey - dateKey(date)) / 86400000);
		if (daysAgo < 0 || daysAgo >= period) continue;
		const index = period === 7
			? period - 1 - daysAgo
			: Math.min(bucketCount - 1, Math.floor((period - 1 - daysAgo) / bucketSize));
		buckets[index].amount += Number(transaction.amount) || 0;
	}

	const maxAmount = Math.max(...buckets.map((bucket) => bucket.amount), 0);
	const periodTotal = buckets.reduce((sum, bucket) => sum + bucket.amount, 0);
	const exportCsv = () => {
		const rows = [['Period', 'Expenses', currency], ...buckets.map((bucket) => [bucket.label, bucket.amount, currency])];
		const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n');
		const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = `spending-last-${period}-days.csv`;
		link.click();
		URL.revokeObjectURL(url);
	};

	return <>
	<div className="chart-grid">
		<section className="panel category-panel">
			<div className="panel-heading">
				<div><p className="eyebrow">SPENDING MIX</p><h3>Where it goes</h3></div>
				<PieChart size={19} className="panel-icon" />
			</div>
			{sorted.length ? <div className="category-list">{sorted.map(([name, amount], index) => <div className="category-row" key={name}>
				<span className="dot" style={{ background: colors[index] }} />
				<span>{name}</span><strong>{money(amount, currency)}</strong>
				<small>{total ? Math.round(amount / total * 100) : 0}%</small>
			</div>)}</div> : <div className="empty-state">Add a few expenses to see your spending mix.</div>}
		</section>
		<section className="panel rhythm-panel">
			<div className="panel-heading">
				<div><p className="eyebrow">MOMENTUM</p><h3>Spending rhythm</h3></div>
				<div className="chart-controls" role="group" aria-label="Spending chart period">
					{[7, 30].map((days) => <button
						className={`chart-period${period === days ? ' is-active' : ''}`}
						key={days}
						onClick={() => setPeriod(days)}
						aria-pressed={period === days}
					>{days}D</button>)}
				</div>
				<button className="chart-export" onClick={exportCsv} title="Export spending data as CSV" aria-label="Export spending data as CSV"><Download size={16} /></button>
			</div>
			<div className="rhythm-summary"><strong>{money(periodTotal, currency)}</strong><span>spent in the last {period} days</span></div>
			<div className="bar-chart" aria-label={`Daily expenses for the last ${period} days`}>
				{buckets.map((bucket, index) => <div className="bar-col" key={`${period}-${index}`} title={`${bucket.label}: ${money(bucket.amount, currency)}`}>
					<i style={{ height: `${maxAmount ? Math.max(8, bucket.amount / maxAmount * 100) : 4}%` }} />
					<small>{bucket.label}</small>
				</div>)}
			</div>
		</section>
	</div>
	<SmartSpendingAlerts transactions={transactions} currency={currency} />
	</>;
}
