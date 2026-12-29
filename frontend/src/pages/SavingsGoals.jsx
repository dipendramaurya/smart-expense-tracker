import { useEffect, useMemo, useState } from 'react';
import { Check, CirclePlus, Goal, PiggyBank, Plus, Trash2 } from 'lucide-react';
import api from '../api/axiosInstance';
import Button from '../components/common/Button';
import Loader from '../components/common/Loader';
import './SavingsGoals.css';

const initialForm = () => ({ name: '', targetAmount: '', targetDate: '' });
const money = (amount, currency) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0);

export default function SavingsGoals() {
	const [goals, setGoals] = useState([]);
	const [currency, setCurrency] = useState('INR');
	const [form, setForm] = useState(initialForm);
	const [contributions, setContributions] = useState({});
	const [showForm, setShowForm] = useState(false);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState('');

	useEffect(() => {
		Promise.all([api.get('/savings-goals'), api.get('/auth/profile')])
			.then(([goalResponse, profile]) => {
				setGoals(goalResponse.data.data);
				setCurrency(profile.data.data.currency || 'INR');
			})
			.catch(() => setError('Could not load savings goals.'))
			.finally(() => setLoading(false));
	}, []);

	const totals = useMemo(() => goals.reduce((summary, goal) => ({
		saved: summary.saved + goal.currentAmount,
		target: summary.target + goal.targetAmount,
		completed: summary.completed + (goal.currentAmount >= goal.targetAmount ? 1 : 0),
	}), { saved: 0, target: 0, completed: 0 }), [goals]);

	const createGoal = async (event) => {
		event.preventDefault();
		setSaving(true);
		setError('');
		try {
			const { data } = await api.post('/savings-goals', { ...form, targetAmount: Number(form.targetAmount) });
			setGoals((current) => [data.data, ...current]);
			setForm(initialForm());
			setShowForm(false);
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not create this savings goal.');
		} finally {
			setSaving(false);
		}
	};

	const contribute = async (event, goal) => {
		event.preventDefault();
		const amount = Number(contributions[goal._id]);
		if (!Number.isFinite(amount) || amount <= 0) return;
		setError('');
		try {
			const { data } = await api.post(`/savings-goals/${goal._id}/contribute`, { amount });
			setGoals((current) => current.map((item) => item._id === goal._id ? data.data : item));
			setContributions((current) => ({ ...current, [goal._id]: '' }));
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not add this contribution.');
		}
	};

	const removeGoal = async (goal) => {
		if (!window.confirm(`Delete the savings goal "${goal.name}"?`)) return;
		try {
			await api.delete(`/savings-goals/${goal._id}`);
			setGoals((current) => current.filter((item) => item._id !== goal._id));
		} catch {
			setError('Could not delete this savings goal.');
		}
	};

	if (loading) return <Loader fullScreen />;

	return <div className="goals-page">
		<section className="page-heading goals-heading">
			<div><p className="eyebrow">A LITTLE CLOSER, EVERY DAY</p><h2>Savings goals</h2><p className="muted">Give your next milestone a name, a number, and a plan.</p></div>
			<Button icon={Plus} onClick={() => { setShowForm((current) => !current); setError(''); }}>{showForm ? 'Close form' : 'New goal'}</Button>
		</section>
		{error && <div className="error-banner" role="alert">{error}</div>}
		<section className="goals-summary">
			<div><span className="goals-summary-icon"><PiggyBank size={18} /></span><div><small>Saved so far</small><strong>{money(totals.saved, currency)}</strong></div></div>
			<div><span className="goals-summary-icon target"><Goal size={18} /></span><div><small>Across all targets</small><strong>{money(totals.target, currency)}</strong></div></div>
			<div className="goals-completed"><strong>{totals.completed}</strong><span>goals completed</span></div>
		</section>
		{showForm && <form className="panel goal-form" onSubmit={createGoal}>
			<div className="goal-form-heading"><div><p className="eyebrow">NEW MILESTONE</p><h3>What are you saving for?</h3></div></div>
			<div className="goal-form-grid">
				<label>Goal name<input required maxLength="80" placeholder="e.g. Emergency fund" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
				<label>Target amount<div className="amount-field"><span>{currency}</span><input required min="1" step="1" type="number" placeholder="0" value={form.targetAmount} onChange={(event) => setForm({ ...form, targetAmount: event.target.value })} /></div></label>
				<label>Target date (optional)<input type="date" value={form.targetDate} onChange={(event) => setForm({ ...form, targetDate: event.target.value })} /></label>
			</div>
			<div className="goal-form-actions"><Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button><Button type="submit" icon={CirclePlus} disabled={saving}>{saving ? 'Saving…' : 'Create goal'}</Button></div>
		</form>}
		<section className="goals-list-section">
			<div className="goals-list-heading"><div><p className="eyebrow">YOUR PLAN</p><h3>In progress</h3></div><span>{goals.length} total</span></div>
			{goals.length ? <div className="goals-grid">{goals.map((goal) => {
				const percentage = Math.min(100, Math.round(goal.currentAmount / goal.targetAmount * 100));
				const complete = percentage >= 100;
				return <article className={`goal-card${complete ? ' is-complete' : ''}`} key={goal._id}>
					<div className="goal-card-top"><span className="goal-icon">{complete ? <Check size={19} /> : <Goal size={19} />}</span><button type="button" className="goal-delete" title="Delete goal" aria-label={`Delete ${goal.name}`} onClick={() => removeGoal(goal)}><Trash2 size={16} /></button></div>
					<h4>{goal.name}</h4>
					<div className="goal-amounts"><strong>{money(goal.currentAmount, currency)}</strong><span>of {money(goal.targetAmount, currency)}</span></div>
					<div className="goal-progress" role="progressbar" aria-label={`${goal.name} progress`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={percentage}><i style={{ width: `${percentage}%` }} /></div>
					<div className="goal-card-meta"><span>{complete ? 'Goal reached' : `${percentage}% there`}</span><span>{goal.targetDate ? `Target ${new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(goal.targetDate))}` : 'No target date'}</span></div>
					{!complete && <form className="goal-contribute" onSubmit={(event) => contribute(event, goal)}><label className="sr-only" htmlFor={`contribution-${goal._id}`}>Contribution to {goal.name}</label><div className="amount-field"><span>{currency}</span><input id={`contribution-${goal._id}`} type="number" min="1" step="1" placeholder="Add amount" value={contributions[goal._id] || ''} onChange={(event) => setContributions((current) => ({ ...current, [goal._id]: event.target.value }))} /></div><Button type="submit" disabled={!contributions[goal._id]}>Add</Button></form>}
				</article>;
			})}</div> : <div className="goals-empty"><PiggyBank size={27} /><strong>No goals yet</strong><span>Create a savings target to start tracking progress.</span></div>}
		</section>
	</div>;
}
