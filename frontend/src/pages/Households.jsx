import { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowRightLeft, Copy, Home, Plus, RotateCcw, Users } from 'lucide-react';
import api from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import Button from '../components/common/Button';
import Loader from '../components/common/Loader';
import './Households.css';

const categories = ['Food & dining', 'Transport', 'Shopping', 'Bills & utilities', 'Entertainment', 'Health', 'Rent', 'Other'];
const initialExpense = () => ({ title: '', amount: '', category: categories[0], date: new Date().toISOString().slice(0, 10) });
const money = (amount, currency) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0);

export default function Households() {
	const { user } = useAuth();
	const [households, setHouseholds] = useState([]);
	const [selectedId, setSelectedId] = useState('');
	const [ledger, setLedger] = useState(null);
	const [inviteCode, setInviteCode] = useState('');
	const [householdName, setHouseholdName] = useState('');
	const [expense, setExpense] = useState(initialExpense);
	const [splitBetween, setSplitBetween] = useState([]);
	const [settlementTo, setSettlementTo] = useState('');
	const [settlementAmount, setSettlementAmount] = useState('');
	const [settlementNote, setSettlementNote] = useState('');
	const [loading, setLoading] = useState(true);
	const [ledgerLoading, setLedgerLoading] = useState(false);
	const [saving, setSaving] = useState(false);
	const [settlementSaving, setSettlementSaving] = useState(false);
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');

	useEffect(() => {
		api.get('/households').then(({ data }) => {
			setHouseholds(data.data);
			if (data.data[0]) setSelectedId(data.data[0]._id);
		}).catch(() => setError('Could not load shared households.')).finally(() => setLoading(false));
	}, []);

	useEffect(() => {
		if (!selectedId) { setLedger(null); return; }
		let active = true;
		setLedgerLoading(true);
		api.get(`/households/${selectedId}`).then(({ data }) => {
			if (active) {
				setLedger(data.data);
				setSplitBetween(data.data.household.members.map((member) => member._id));
			}
		}).catch(() => {
			if (active) setError('Could not load this shared ledger.');
		}).finally(() => {
			if (active) setLedgerLoading(false);
		});
		return () => { active = false; };
	}, [selectedId]);

	const createHousehold = async (event) => {
		event.preventDefault();
		setSaving(true);
		setError('');
		try {
			const { data } = await api.post('/households', { name: householdName });
			setHouseholds((current) => [data.data, ...current]);
			setSelectedId(data.data._id);
			setHouseholdName('');
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not create household.');
		} finally {
			setSaving(false);
		}
	};

	const joinHousehold = async (event) => {
		event.preventDefault();
		setSaving(true);
		setError('');
		try {
			const { data } = await api.post('/households/join', { inviteCode });
			setHouseholds((current) => [data.data, ...current.filter((household) => household._id !== data.data._id)]);
			setSelectedId(data.data._id);
			setInviteCode('');
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not join with that invite code.');
		} finally {
			setSaving(false);
		}
	};

	const submitExpense = async (event) => {
		event.preventDefault();
		if (!ledger || !splitBetween.length) {
			setError('Choose at least one member to split this expense with.');
			return;
		}
		setSaving(true);
		setError('');
		try {
			await api.post(`/households/${selectedId}/expenses`, { ...expense, amount: Number(expense.amount), splitBetween });
			const { data } = await api.get(`/households/${selectedId}`);
			setLedger(data.data);
			setExpense(initialExpense());
			setSplitBetween(data.data.household.members.map((member) => member._id));
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not add shared expense.');
		} finally {
			setSaving(false);
		}
	};

	const submitSettlement = async (event) => {
		event.preventDefault();
		if (!selectedId) return;
		setSettlementSaving(true);
		setError('');
		try {
			await api.post(`/households/${selectedId}/settlements`, {
				paidTo: settlementTo,
				amount: Number(settlementAmount),
				note: settlementNote,
			});
			const { data } = await api.get(`/households/${selectedId}`);
			setLedger(data.data);
			setSettlementAmount('');
			setSettlementNote('');
			setNotice('Settlement recorded. Balances updated.');
			setTimeout(() => setNotice(''), 3000);
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not record settlement.');
		} finally {
			setSettlementSaving(false);
		}
	};

	const undoSettlement = async (settlement) => {
		if (!window.confirm(`Undo your ${money(settlement.amount, ledger.household.currency)} payment to ${settlement.paidTo.name}?`)) return;
		setError('');
		try {
			await api.delete(`/households/${selectedId}/settlements/${settlement._id}`);
			const { data } = await api.get(`/households/${selectedId}`);
			setLedger(data.data);
			setNotice('Settlement undone. Balances restored.');
			setTimeout(() => setNotice(''), 3000);
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not undo settlement.');
		}
	};

	const toggleSplitMember = (memberId) => setSplitBetween((current) => current.includes(memberId)
		? current.filter((id) => id !== memberId)
		: [...current, memberId]);

	const totalShared = useMemo(() => ledger?.expenses.reduce((sum, item) => sum + item.amount, 0) || 0, [ledger]);
	const copyInvite = async () => {
		try {
			await navigator.clipboard.writeText(ledger.household.inviteCode);
			setNotice('Invite code copied.');
			setTimeout(() => setNotice(''), 2500);
		} catch {
			setError('Could not copy invite code.');
		}
	};

	if (loading) return <Loader fullScreen />;
	const household = ledger?.household;
	const currentMemberId = String(user?._id || user?.id || '');
	const currency = household?.currency || user?.currency || 'INR';
	const dateLabel = (date) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(date));
	const currentBalance = ledger?.balances.find((member) => member.userId === currentMemberId)?.net || 0;
	const creditors = ledger?.balances.filter((member) => member.userId !== currentMemberId && member.net > 0) || [];
	const settlementRecipient = creditors.find((member) => member.userId === settlementTo) || creditors[0];
	const settlementMax = settlementRecipient ? Math.min(Math.abs(currentBalance), settlementRecipient.net) : 0;

	return <div className="households-page">
		<section className="page-heading household-heading"><div><p className="eyebrow">BETTER TOGETHER</p><h2>Shared expenses</h2><p className="muted">Split household costs and keep the balance clear.</p></div></section>
		{error && <div className="error-banner" role="alert">{error}</div>}
		{notice && <div className="household-notice" role="status">{notice}</div>}
		{households.length > 0 && <section className="household-switcher"><label>Household<select value={selectedId} onChange={(event) => { setSelectedId(event.target.value); setSplitBetween([]); }}><option value="" disabled>Select household</option>{households.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label><span><Users size={15} />{household?.members.length || 0} members</span></section>}
		{!households.length && <section className="household-entry-grid">
			<form className="panel household-entry-card" onSubmit={createHousehold}><span className="household-entry-icon"><Home size={20} /></span><h3>Create a household</h3><p>Start a shared space and invite others with a private code.</p><label>Household name<input required maxLength="80" placeholder="e.g. Maple Street Home" value={householdName} onChange={(event) => setHouseholdName(event.target.value)} /></label><Button type="submit" icon={Plus} disabled={saving}>{saving ? 'Creating…' : 'Create household'}</Button></form>
			<form className="panel household-entry-card" onSubmit={joinHousehold}><span className="household-entry-icon join"><Users size={20} /></span><h3>Join a household</h3><p>Enter an invite code shared by a household member.</p><label>Invite code<input required maxLength="12" autoCapitalize="characters" placeholder="12-character code" value={inviteCode} onChange={(event) => setInviteCode(event.target.value.toUpperCase())} /></label><Button type="submit" variant="ghost" disabled={saving}>{saving ? 'Joining…' : 'Join household'}</Button></form>
		</section>}
		{household && <>
			<section className="household-overview"><div className="household-name-block"><span className="household-entry-icon"><Home size={19} /></span><div><p className="eyebrow">SHARED SPACE</p><h3>{household.name}</h3><small>{household.members.length} members · {currency}</small></div></div><div className="household-invite"><span>Invite code</span><strong>{household.inviteCode}</strong><button type="button" className="household-copy" onClick={copyInvite} title="Copy invite code" aria-label="Copy invite code"><Copy size={16} /></button></div></section>
			<section className="household-balance-grid"><article><small>Total shared expenses</small><strong>{money(totalShared, currency)}</strong></article>{ledger?.balances.map((balance) => <article key={balance.userId} className={balance.net >= 0 ? 'is-owed' : 'owes'}><small>{balance.userId === currentMemberId ? 'Your balance' : balance.name}</small><strong>{balance.net > 0 ? `Gets back ${money(balance.net, currency)}` : balance.net < 0 ? `Owes ${money(Math.abs(balance.net), currency)}` : 'Settled up'}</strong></article>)}</section>
			{currentBalance < 0 && settlementRecipient && <section className="panel household-settlement-form"><div className="household-section-heading"><div><p className="eyebrow">SETTLE UP</p><h3>Record a payment</h3></div><ArrowRightLeft size={18} /></div><p className="settlement-intro">You owe {money(Math.abs(currentBalance), currency)} across this household.</p><form onSubmit={submitSettlement}><label>Pay to<select required value={settlementRecipient.userId} onChange={(event) => setSettlementTo(event.target.value)}>{creditors.map((member) => <option key={member.userId} value={member.userId}>{member.name} · owed {money(member.net, currency)}</option>)}</select></label><label>Amount ({currency})<input required type="number" min="0.01" max={settlementMax.toFixed(2)} step="0.01" value={settlementAmount} onChange={(event) => setSettlementAmount(event.target.value)} placeholder="0.00" /></label><label>Note <span>optional</span><input maxLength="120" value={settlementNote} onChange={(event) => setSettlementNote(event.target.value)} placeholder="e.g. UPI transfer" /></label><Button type="submit" icon={ArrowRightLeft} disabled={settlementSaving || !settlementAmount || Number(settlementAmount) > settlementMax}>{settlementSaving ? 'Recording…' : `Record ${money(settlementAmount, currency)}`}</Button></form><small className="settlement-limit">Up to {money(settlementMax, currency)} can be settled with {settlementRecipient.name}.</small></section>}
			<section className="panel household-expense-form"><div className="household-section-heading"><div><p className="eyebrow">NEW SHARED COST</p><h3>Add an expense</h3></div></div><form onSubmit={submitExpense}><div className="household-expense-fields"><label>Description<input required maxLength="120" value={expense.title} placeholder="e.g. Grocery run" onChange={(event) => setExpense({ ...expense, title: event.target.value })} /></label><label>Amount ({currency})<input required type="number" min="0.01" step="0.01" value={expense.amount} placeholder="0.00" onChange={(event) => setExpense({ ...expense, amount: event.target.value })} /></label><label>Category<select value={expense.category} onChange={(event) => setExpense({ ...expense, category: event.target.value })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label>Date<input type="date" value={expense.date} onChange={(event) => setExpense({ ...expense, date: event.target.value })} /></label></div><fieldset className="household-split-members"><legend>Split equally between</legend>{household.members.map((member) => <label key={member._id}><input type="checkbox" checked={splitBetween.includes(member._id)} onChange={() => toggleSplitMember(member._id)} /><span>{member._id === currentMemberId ? `${member.name} (you)` : member.name}</span></label>)}</fieldset><Button type="submit" icon={Plus} disabled={saving || ledgerLoading}>{saving ? 'Saving…' : 'Add shared expense'}</Button></form></section>
			<section className="household-ledger"><div className="household-section-heading"><div><p className="eyebrow">HOUSEHOLD LEDGER</p><h3>Recent shared expenses</h3></div><span>{ledger?.expenses.length || 0} total</span></div>{ledgerLoading ? <Loader /> : ledger?.expenses.length ? <div className="household-expense-list">{ledger.expenses.map((item) => <article className="household-expense-row" key={item._id}><span className="household-expense-icon"><ArrowDownLeft size={17} /></span><div className="household-expense-main"><strong>{item.title}</strong><small>{item.category} <i /> Paid by {item.paidBy.name}</small></div><div className="household-expense-meta"><strong>{money(item.amount, currency)}</strong><small>{dateLabel(item.date)} · split {item.shares.length} ways</small></div></article>)}</div> : <div className="household-empty"><Home size={25} /><strong>No shared expenses yet</strong><span>Add a household cost to start the ledger.</span></div>}</section>
			<section className="household-ledger settlement-history"><div className="household-section-heading"><div><p className="eyebrow">PAYMENT HISTORY</p><h3>Settlements</h3></div><span>{ledger?.settlements.length || 0} recorded</span></div>{ledger?.settlements.length ? <div className="settlement-list">{ledger.settlements.map((settlement) => <article className="settlement-row" key={settlement._id}><span className="settlement-icon"><ArrowRightLeft size={16} /></span><div className="settlement-main"><strong>{settlement.paidBy.name} paid {settlement.paidTo.name}</strong><small>{dateLabel(settlement.date)}{settlement.note ? ` · ${settlement.note}` : ''}</small></div><strong className="settlement-amount">{money(settlement.amount, currency)}</strong>{settlement.paidBy._id === currentMemberId && <button type="button" className="settlement-undo" title="Undo settlement" aria-label="Undo settlement" onClick={() => undoSettlement(settlement)}><RotateCcw size={15} /></button>}</article>)}</div> : <div className="household-empty"><ArrowRightLeft size={22} /><strong>No settlements yet</strong><span>Payments you record will appear here.</span></div>}</section>
		</>}
	</div>;
}
