import { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, Banknote, CreditCard, Landmark, Pencil, PiggyBank, Plus, Save, Trash2, Wallet } from 'lucide-react';
import api from '../api/axiosInstance';
import Button from '../components/common/Button';
import Loader from '../components/common/Loader';
import './Accounts.css';

const accountTypes = [
	{ id: 'bank', label: 'Bank account', icon: Landmark },
	{ id: 'cash', label: 'Cash wallet', icon: Banknote },
	{ id: 'savings', label: 'Savings account', icon: PiggyBank },
	{ id: 'credit-card', label: 'Credit card', icon: CreditCard },
];
const money = (amount, currency) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0);
const initialAccount = () => ({ name: '', type: 'bank', openingBalance: '0' });
const initialTransfer = () => ({ fromAccountId: '', toAccountId: '', amount: '', date: new Date().toISOString().slice(0, 10), note: '' });

export default function Accounts() {
	const [accounts, setAccounts] = useState([]);
	const [transfers, setTransfers] = useState([]);
	const [form, setForm] = useState(initialAccount);
	const [transfer, setTransfer] = useState(initialTransfer);
	const [editingId, setEditingId] = useState('');
	const [editForm, setEditForm] = useState({ name: '', openingBalance: '' });
	const [showForm, setShowForm] = useState(false);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');

	const refresh = async () => {
		const [accountResponse, transferResponse] = await Promise.all([api.get('/accounts'), api.get('/accounts/transfers')]);
		setAccounts(accountResponse.data.data);
		setTransfers(transferResponse.data.data);
		setTransfer((current) => ({ ...current, fromAccountId: current.fromAccountId || accountResponse.data.data.find((account) => account.type !== 'credit-card')?._id || '', toAccountId: current.toAccountId || accountResponse.data.data[1]?._id || '' }));
	};

	useEffect(() => {
		refresh().catch(() => setError('Could not load accounts.')).finally(() => setLoading(false));
	}, []);

	const totalBalance = useMemo(() => accounts.reduce((sum, account) => sum + account.balance, 0), [accounts]);
	const currency = accounts[0]?.currency || 'INR';
	const transferSources = accounts.filter((account) => account.type !== 'credit-card');
	const transferDestinations = accounts.filter((account) => account._id !== transfer.fromAccountId);

	const createAccount = async (event) => {
		event.preventDefault();
		setSaving(true);
		setError('');
		try {
			await api.post('/accounts', { ...form, openingBalance: Number(form.openingBalance) });
			await refresh();
			setForm(initialAccount());
			setShowForm(false);
			setNotice('Account added.');
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not add account.');
		} finally {
			setSaving(false);
		}
	};

	const submitTransfer = async (event) => {
		event.preventDefault();
		setSaving(true);
		setError('');
		try {
			await api.post('/accounts/transfers', { ...transfer, amount: Number(transfer.amount) });
			await refresh();
			setTransfer((current) => ({ ...initialTransfer(), fromAccountId: current.fromAccountId, toAccountId: current.toAccountId }));
			setNotice('Transfer recorded. Account balances updated.');
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not record transfer.');
		} finally {
			setSaving(false);
		}
	};

	const beginEdit = (account) => {
		setEditingId(account._id);
		setEditForm({ name: account.name, openingBalance: String(account.openingBalance) });
	};

	const saveEdit = async (event, account) => {
		event.preventDefault();
		setSaving(true);
		setError('');
		try {
			await api.patch(`/accounts/${account._id}`, { name: editForm.name, openingBalance: Number(editForm.openingBalance) });
			await refresh();
			setEditingId('');
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not update account.');
		} finally {
			setSaving(false);
		}
	};

	const deleteAccount = async (account) => {
		if (!window.confirm(`Delete account "${account.name}"?`)) return;
		setError('');
		try {
			await api.delete(`/accounts/${account._id}`);
			await refresh();
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not delete account.');
		}
	};

	if (loading) return <Loader fullScreen />;

	return <div className="accounts-page">
		<section className="page-heading accounts-heading"><div><p className="eyebrow">YOUR MONEY, BY ACCOUNT</p><h2>Accounts & wallets</h2><p className="muted">Keep balances separate. Move money without counting it as income or expense.</p></div><Button icon={Plus} onClick={() => setShowForm((current) => !current)}>{showForm ? 'Close form' : 'Add account'}</Button></section>
		{error && <div className="error-banner" role="alert">{error}</div>}
		{notice && <div className="account-notice" role="status">{notice}</div>}
		<section className="account-total"><span className="account-total-icon"><Wallet size={20} /></span><div><small>Net across your accounts</small><strong>{money(totalBalance, currency)}</strong></div><span className="account-total-count">{accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}</span></section>
		{showForm && <form className="panel account-form" onSubmit={createAccount}><div className="account-section-heading"><div><p className="eyebrow">NEW ACCOUNT</p><h3>Add a wallet</h3></div></div><div className="account-form-grid"><label>Account name<input required maxLength="60" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Everyday checking" /></label><label>Account type<select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>{accountTypes.map((type) => <option value={type.id} key={type.id}>{type.label}</option>)}</select></label><label>{form.type === 'credit-card' ? 'Current amount owed' : 'Opening balance'}<input required type="number" step="0.01" value={form.openingBalance} onChange={(event) => setForm({ ...form, openingBalance: event.target.value })} placeholder="0.00" /></label></div>{form.type === 'credit-card' && <p className="account-help">Enter the amount owed as a negative number, for example -12000.</p>}<Button type="submit" icon={Plus} disabled={saving}>{saving ? 'Saving…' : 'Create account'}</Button></form>}
		<section className="account-grid">{accounts.map((account) => {
			const type = accountTypes.find((item) => item.id === account.type) || accountTypes[0];
			const Icon = type.icon;
			return <article className={`account-card account-${account.type}`} key={account._id}>
				{editingId === account._id ? <form className="account-edit-form" onSubmit={(event) => saveEdit(event, account)}><label>Name<input required maxLength="60" value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} /></label><label>Opening balance<input required type="number" step="0.01" value={editForm.openingBalance} onChange={(event) => setEditForm({ ...editForm, openingBalance: event.target.value })} /></label><div><Button type="submit" icon={Save} disabled={saving}>Save</Button><button type="button" className="account-icon-button" onClick={() => setEditingId('')}>Cancel</button></div></form> : <>
					<div className="account-card-top"><span className="account-type-icon"><Icon size={18} /></span><div>{account.isDefault && <span className="account-default-tag">Primary</span>}<span className="account-type-label">{type.label}</span></div><div className="account-card-actions"><button type="button" className="account-icon-button" title="Edit account" aria-label={`Edit ${account.name}`} onClick={() => beginEdit(account)}><Pencil size={15} /></button>{!account.isDefault && <button type="button" className="account-icon-button delete" title="Delete account" aria-label={`Delete ${account.name}`} onClick={() => deleteAccount(account)}><Trash2 size={15} /></button>}</div></div>
					<h3>{account.name}</h3><small className="account-currency">{account.currency}{account.type === 'credit-card' ? ' · negative balance means owed' : ''}</small><strong className={`account-balance${account.balance < 0 ? ' negative' : ''}`}>{money(account.balance, account.currency)}</strong>
				</>}
			</article>;
		})}</section>
		<section className="panel transfer-panel"><div className="account-section-heading"><div><p className="eyebrow">MOVE MONEY</p><h3>Transfer between accounts</h3></div><ArrowLeftRight size={18} /></div>{accounts.length < 2 ? <p className="account-help">Add another account to start recording transfers.</p> : <form className="transfer-form" onSubmit={submitTransfer}><label>From<select required value={transfer.fromAccountId} onChange={(event) => setTransfer({ ...transfer, fromAccountId: event.target.value, toAccountId: accounts.find((account) => account._id !== event.target.value)?._id || '' })}>{transferSources.map((account) => <option value={account._id} key={account._id}>{account.name} · {money(account.balance, account.currency)}</option>)}</select></label><label>To<select required value={transfer.toAccountId} onChange={(event) => setTransfer({ ...transfer, toAccountId: event.target.value })}>{transferDestinations.map((account) => <option value={account._id} key={account._id}>{account.name}</option>)}</select></label><label>Amount<input required type="number" min="0.01" step="0.01" max={Math.max(0, accounts.find((account) => account._id === transfer.fromAccountId)?.balance || 0)} value={transfer.amount} onChange={(event) => setTransfer({ ...transfer, amount: event.target.value })} placeholder="0.00" /></label><label>Date<input required type="date" value={transfer.date} onChange={(event) => setTransfer({ ...transfer, date: event.target.value })} /></label><label>Note <span>optional</span><input maxLength="120" value={transfer.note} onChange={(event) => setTransfer({ ...transfer, note: event.target.value })} placeholder="e.g. Monthly savings" /></label><Button type="submit" icon={ArrowLeftRight} disabled={saving || !transferSources.length || !transferDestinations.length}>{saving ? 'Saving…' : 'Record transfer'}</Button></form>}</section>
		<section className="account-transfer-history"><div className="account-section-heading"><div><p className="eyebrow">ACCOUNT ACTIVITY</p><h3>Recent transfers</h3></div><span>{transfers.length} shown</span></div>{transfers.length ? <div className="transfer-list">{transfers.map((item) => <article className="transfer-row" key={item._id}><span className="transfer-row-icon"><ArrowDownLeft size={16} /></span><div><strong>{item.fromAccountId.name} <span>to</span> {item.toAccountId.name}</strong><small>{new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(item.date))}{item.note ? ` · ${item.note}` : ''}</small></div><b>{money(item.amount, accounts[0]?.currency || 'INR')}</b></article>)}</div> : <div className="account-empty"><ArrowLeftRight size={22} /><span>No transfers recorded yet.</span></div>}</section>
	</div>;
}
