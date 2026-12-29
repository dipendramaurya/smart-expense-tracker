import { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Download, Printer, Wallet } from 'lucide-react';
import api from '../api/axiosInstance';
import Button from '../components/common/Button';
import Loader from '../components/common/Loader';
import './Reports.css';

const currentMonth = () => {
	const now = new Date();
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};
const money = (amount, currency) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0);
const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;

function monthBounds(month) {
	const [year, monthNumber] = month.split('-').map(Number);
	const endDay = new Date(year, monthNumber, 0).getDate();
	const previous = new Date(year, monthNumber - 2, 1);
	return {
		startDate: `${month}-01`,
		endDate: `${month}-${String(endDay).padStart(2, '0')}`,
		previousMonth: `${previous.getFullYear()}-${String(previous.getMonth() + 1).padStart(2, '0')}`,
	};
}

export default function Reports() {
	const [month, setMonth] = useState(currentMonth);
	const [currency, setCurrency] = useState('INR');
	const [report, setReport] = useState(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');

	useEffect(() => {
		let active = true;
		setLoading(true);
		setError('');
		setReport(null);
		const bounds = monthBounds(month);
		const [year, monthNumber] = month.split('-').map(Number);
		const reportEndDay = month === currentMonth() ? new Date().getDate() : new Date(year, monthNumber, 0).getDate();
		const reportEnd = `${month}-${String(reportEndDay).padStart(2, '0')}`;
		const previousEndDay = Math.min(reportEndDay, new Date(year, monthNumber - 1, 0).getDate());
		const previousEnd = `${bounds.previousMonth}-${String(previousEndDay).padStart(2, '0')}`;
		Promise.all([
			api.get('/transactions', { params: { startDate: bounds.startDate, endDate: reportEnd } }),
			api.get('/transactions', { params: { startDate: `${bounds.previousMonth}-01`, endDate: previousEnd } }),
			api.get('/auth/profile'),
		]).then(([current, previous, profile]) => {
			if (!active) return;
			setReport({ current: current.data, previous: previous.data, month });
			setCurrency(profile.data.data.currency || 'INR');
		}).catch(() => {
			if (active) setError('Could not load this monthly report. Please try again.');
		}).finally(() => {
			if (active) setLoading(false);
		});
		return () => { active = false; };
	}, [month]);

	const categoryTotals = useMemo(() => {
		if (!report) return [];
		const groups = report.current.data.filter((item) => item.type === 'expense').reduce((all, item) => {
			all[item.category] = (all[item.category] || 0) + item.amount;
			return all;
		}, {});
		return Object.entries(groups).sort((a, b) => b[1] - a[1]);
	}, [report]);

	if (loading && !report) return <Loader fullScreen />;
	const monthLabel = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(new Date(`${month}-01T00:00:00`));
	const income = report?.current.totalIncome || 0;
	const expenses = report?.current.totalExpense || 0;
	const net = income - expenses;
	const savingsRate = income ? (net / income) * 100 : null;
	const priorExpenses = report?.previous.totalExpense || 0;
	const expenseChange = priorExpenses ? ((expenses - priorExpenses) / priorExpenses) * 100 : null;

	const exportReport = () => {
		const transactions = report?.current.data || [];
		const rows = [
			['FinPulse monthly report', monthLabel], [],
			['Summary'], ['Income', income], ['Expenses', expenses], ['Net cash flow', net], ['Savings rate', savingsRate === null ? 'N/A' : `${Math.round(savingsRate)}%`],
			[], ['Category', 'Expenses', `Share of ${money(expenses, currency)}`],
			...categoryTotals.map(([category, amount]) => [category, amount, expenses ? `${Math.round(amount / expenses * 100)}%` : '0%']),
			[], ['Date', 'Description', 'Type', 'Category', 'Amount', 'Payment method'],
			...transactions.map((item) => [new Date(item.date).toISOString().slice(0, 10), item.title, item.type, item.category, item.amount, item.paymentMethod]),
		];
		const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
		const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = `finpulse-report-${month}.csv`;
		link.click();
		URL.revokeObjectURL(url);
	};

	return <div className="report-page">
		<section className="page-heading report-heading">
			<div><p className="eyebrow">YOUR MONEY, IN REVIEW</p><h2>Monthly report</h2><p className="muted">A clear close-up of your income, spending, and saving pace.</p></div>
			<div className="report-actions"><label className="report-month">Month<input type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></label><Button type="button" variant="ghost" icon={Printer} onClick={() => window.print()}>Print / PDF</Button><Button type="button" icon={Download} onClick={exportReport} disabled={!report}>Download CSV</Button></div>
		</section>
		{error && <div className="error-banner" role="alert">{error}</div>}
		{loading && report && <p className="report-refreshing">Updating report…</p>}
		{report && <>
			<section className="report-summary">
				<article><span className="report-metric income"><ArrowUpRight size={18} /></span><small>Income</small><strong>{money(income, currency)}</strong></article>
				<article><span className="report-metric expense"><ArrowDownLeft size={18} /></span><small>Expenses</small><strong>{money(expenses, currency)}</strong><span className={`report-comparison${expenseChange > 0 ? ' increase' : ''}`}>{expenseChange === null ? 'No prior-month baseline' : `${expenseChange > 0 ? '+' : ''}${Math.round(expenseChange)}% vs previous month`}</span></article>
				<article><span className="report-metric net"><Wallet size={18} /></span><small>Net cash flow</small><strong className={net < 0 ? 'negative' : ''}>{money(net, currency)}</strong><span className="report-comparison">{report.current.count} transactions</span></article>
				<article><span className="report-metric rate">%</span><small>Savings rate</small><strong>{savingsRate === null ? '—' : `${Math.round(savingsRate)}%`}</strong><span className="report-comparison">Net cash flow ÷ income</span></article>
			</section>
			<div className="report-content-grid">
				<section className="panel report-categories"><div className="report-section-heading"><div><p className="eyebrow">SPENDING BREAKDOWN</p><h3>Where {monthLabel} went</h3></div><strong>{money(expenses, currency)}</strong></div>
					{categoryTotals.length ? <div className="report-category-list">{categoryTotals.map(([category, amount]) => <div className="report-category" key={category}><div><span>{category}</span><strong>{money(amount, currency)}</strong></div><div className="report-category-track"><i style={{ width: `${expenses ? amount / expenses * 100 : 0}%` }} /></div><small>{expenses ? Math.round(amount / expenses * 100) : 0}% of expenses</small></div>)}</div> : <p className="report-empty">No expenses recorded for this month.</p>}
				</section>
				<section className="panel report-comparison"><p className="eyebrow">MONTH OVER MONTH</p><h3>Expense comparison</h3><div className="comparison-month"><span>{monthLabel}</span><strong>{money(expenses, currency)}</strong></div><div className="comparison-month previous"><span>{new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(new Date(`${monthBounds(month).previousMonth}-01T00:00:00`))}</span><strong>{money(priorExpenses, currency)}</strong></div><p>{expenseChange === null ? 'A previous month with spending is needed for comparison.' : expenseChange > 0 ? `Spending is up ${Math.round(expenseChange)}% from the previous month.` : `Spending is down ${Math.abs(Math.round(expenseChange))}% from the previous month.`}</p></section>
			</div>
			<section className="report-activity"><div className="report-section-heading"><div><p className="eyebrow">MONTHLY LEDGER</p><h3>Transactions in {monthLabel}</h3></div><span>{report.current.count} records</span></div>{report.current.data.length ? <div className="report-transaction-list">{report.current.data.slice(0, 12).map((item) => <div className="report-transaction" key={item._id}><span>{new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(new Date(item.date))}</span><strong>{item.title}</strong><small>{item.category}</small><b className={item.type}>{item.type === 'income' ? '+' : '-'}{money(item.amount, currency)}</b></div>)}</div> : <p className="report-empty">No transactions recorded for this month.</p>}</section>
		</>}
	</div>;
}
