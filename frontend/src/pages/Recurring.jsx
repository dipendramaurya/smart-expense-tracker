import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, BellRing, CalendarClock, Pause, Play, Plus, Trash2 } from 'lucide-react';
import api from '../api/axiosInstance';
import Button from '../components/common/Button';
import Loader from '../components/common/Loader';
import './Recurring.css';

const categories = ['Food & dining', 'Transport', 'Shopping', 'Bills & utilities', 'Entertainment', 'Health', 'Rent', 'Other'];
const initialForm = () => ({ title: '', amount: '', type: 'expense', category: categories[3], frequency: 'monthly', nextRunDate: new Date().toISOString().slice(0, 10) });
const money = (amount, currency) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0);
const dateLabel = (date) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(date));

function monthlyAmount(schedule) {
	const multiplier = { daily: 30, weekly: 52 / 12, monthly: 1, yearly: 1 / 12 }[schedule.frequency];
	return schedule.amount * multiplier;
}

function dueLabel(date) {
	const days = Math.ceil((new Date(date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
	if (days < 0) return `Overdue ${Math.abs(days)}d`;
	if (days === 0) return 'Due today';
	if (days === 1) return 'Due tomorrow';
	return `In ${days} days`;
}

export default function Recurring() {
	const [schedules, setSchedules] = useState([]);
	const [currency, setCurrency] = useState('INR');
	const [form, setForm] = useState(initialForm);
	const [showForm, setShowForm] = useState(false);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState('');
	const [remindersEnabled, setRemindersEnabled] = useState(() => typeof Notification !== 'undefined' && Notification.permission === 'granted' && localStorage.getItem('finpulse_bill_reminders') === 'true');

	const refresh = async () => {
		const { data } = await api.get('/recurring');
		setSchedules(data.data);
	};

	useEffect(() => {
		Promise.all([api.get('/recurring'), api.get('/auth/profile')])
			.then(([recurring, profile]) => {
				setSchedules(recurring.data.data);
				setCurrency(profile.data.data.currency || 'INR');
			})
			.catch(() => setError('Could not load recurring schedules.'))
			.finally(() => setLoading(false));
	}, []);

	useEffect(() => {
		if (!remindersEnabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
		const today = new Date();
		today.setHours(0, 0, 0, 0);
		for (const schedule of schedules) {
			if (!schedule.isActive || schedule.type !== 'expense') continue;
			const dueDate = new Date(schedule.nextRunDate);
			dueDate.setHours(0, 0, 0, 0);
			const daysUntil = Math.round((dueDate - today) / 86400000);
			if (daysUntil < 0 || daysUntil > 1) continue;
			const reminderKey = `finpulse_bill_${schedule._id}_${dueDate.toISOString().slice(0, 10)}`;
			if (localStorage.getItem(reminderKey)) continue;
			new Notification(`${schedule.title} is due ${daysUntil === 0 ? 'today' : 'tomorrow'}`, {
				body: `${money(schedule.amount, currency)} · ${schedule.category}`,
			});
			localStorage.setItem(reminderKey, 'sent');
		}
	}, [currency, remindersEnabled, schedules]);

	const toggleReminders = async () => {
		if (remindersEnabled) {
			localStorage.removeItem('finpulse_bill_reminders');
			setRemindersEnabled(false);
			return;
		}
		if (typeof Notification === 'undefined') {
			setError('Browser notifications are not supported here.');
			return;
		}
		const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
		if (permission !== 'granted') {
			setError('Allow browser notifications to receive bill reminders.');
			return;
		}
		localStorage.setItem('finpulse_bill_reminders', 'true');
		setRemindersEnabled(true);
		setError('');
	};

	const submit = async (event) => {
		event.preventDefault();
		setSaving(true);
		setError('');
		try {
			await api.post('/recurring', { ...form, amount: Number(form.amount) });
			await refresh();
			setForm(initialForm());
			setShowForm(false);
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not save this schedule.');
		} finally {
			setSaving(false);
		}
	};

	const toggleActive = async (schedule) => {
		try {
			const { data } = await api.patch(`/recurring/${schedule._id}`, { isActive: !schedule.isActive });
			setSchedules((current) => current.map((item) => item._id === schedule._id ? data.data : item));
		} catch {
			setError('Could not update this schedule.');
		}
	};

	const removeSchedule = async (schedule) => {
		if (!window.confirm(`Remove ${schedule.title} from recurring schedules?`)) return;
		try {
			await api.delete(`/recurring/${schedule._id}`);
			setSchedules((current) => current.filter((item) => item._id !== schedule._id));
		} catch {
			setError('Could not remove this schedule.');
		}
	};

	const activeSchedules = schedules.filter((item) => item.isActive);
	const monthlyExpenses = activeSchedules.filter((item) => item.type === 'expense').reduce((sum, item) => sum + monthlyAmount(item), 0);
	const monthlyIncome = activeSchedules.filter((item) => item.type === 'income').reduce((sum, item) => sum + monthlyAmount(item), 0);
	const nextDue = activeSchedules[0];

	if (loading) return <Loader fullScreen />;

	return <div className="recurring-page">
		<section className="page-heading recurring-heading">
			<div><p className="eyebrow">AUTOPILOT, WITH YOU IN CONTROL</p><h2>Recurring</h2><p className="muted">Keep subscriptions, bills and regular income in one clear view.</p></div>
			<div className="recurring-heading-actions"><Button type="button" variant="ghost" icon={BellRing} onClick={toggleReminders}>{remindersEnabled ? 'Reminders on' : 'Enable reminders'}</Button><Button icon={Plus} onClick={() => { setShowForm((value) => !value); setError(''); }}>{showForm ? 'Close form' : 'Add schedule'}</Button></div>
		</section>
		{error && <div className="error-banner">{error}</div>}
		<section className="recurring-summary">
			<div><span className="recurring-summary-icon expense"><ArrowDownLeft size={18} /></span><div><small>Monthly commitments</small><strong>{money(monthlyExpenses, currency)}</strong></div></div>
			<div><span className="recurring-summary-icon income"><ArrowUpRight size={18} /></span><div><small>Expected monthly income</small><strong>{money(monthlyIncome, currency)}</strong></div></div>
			<div className="recurring-next"><CalendarClock size={19} /><div><small>Next scheduled</small><strong>{nextDue ? `${nextDue.title} · ${dateLabel(nextDue.nextRunDate)}` : 'Nothing upcoming'}</strong></div></div>
		</section>
		{showForm && <form className="recurring-form" onSubmit={submit}>
			<div className="recurring-form-heading"><div><p className="eyebrow">NEW SCHEDULE</p><h3>Make it recurring</h3></div></div>
			<div className="recurring-form-grid">
				<label>Name<input required maxLength="80" placeholder="e.g. Apartment rent" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
				<label>Amount<input required min="0.01" step="0.01" type="number" placeholder="0.00" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></label>
				<label>Type<select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}><option value="expense">Expense</option><option value="income">Income</option></select></label>
				<label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
				<label>Repeats<select value={form.frequency} onChange={(event) => setForm({ ...form, frequency: event.target.value })}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option><option value="daily">Daily</option></select></label>
				<label>Next date<input required type="date" value={form.nextRunDate} onChange={(event) => setForm({ ...form, nextRunDate: event.target.value })} /></label>
			</div>
			<div className="recurring-form-actions"><Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button><Button type="submit" icon={Plus} disabled={saving}>{saving ? 'Saving…' : 'Save schedule'}</Button></div>
		</form>}
		<section className="recurring-list-section">
			<div className="recurring-list-heading"><div><p className="eyebrow">YOUR SCHEDULES</p><h3>Upcoming and regular</h3></div><span>{schedules.length} total</span></div>
			{schedules.length ? <div className="recurring-list">{schedules.map((schedule) => <article className={`recurring-item ${schedule.isActive ? '' : 'is-paused'}`} key={schedule._id}>
					<div className={`recurring-item-icon ${schedule.type}`}>{schedule.type === 'income' ? <ArrowUpRight size={18} /> : <ArrowDownLeft size={18} />}</div>
					<div className="recurring-item-main"><strong>{schedule.title}</strong><span>{schedule.category} <i /> {schedule.frequency}</span></div>
					<div className="recurring-item-amount"><strong className={schedule.type}>{schedule.type === 'income' ? '+' : '-'}{money(schedule.amount, currency)}</strong><span>{schedule.isActive ? dueLabel(schedule.nextRunDate) : 'Paused'} · {dateLabel(schedule.nextRunDate)}</span></div>
					<div className="recurring-item-actions"><button type="button" onClick={() => toggleActive(schedule)} title={schedule.isActive ? 'Pause schedule' : 'Resume schedule'} aria-label={schedule.isActive ? `Pause ${schedule.title}` : `Resume ${schedule.title}`}>{schedule.isActive ? <Pause size={16} /> : <Play size={16} />}</button><button type="button" onClick={() => removeSchedule(schedule)} title="Delete schedule" aria-label={`Delete ${schedule.title}`}><Trash2 size={16} /></button></div>
				</article>)}</div> : <div className="recurring-empty"><CalendarClock size={25} /><strong>No recurring schedules yet</strong><span>Add a bill, subscription or regular income to see it here.</span></div>}
		</section>
	</div>;
}