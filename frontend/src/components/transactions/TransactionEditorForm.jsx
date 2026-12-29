import { useEffect, useState } from 'react';
import { CalendarDays, IndianRupee } from 'lucide-react';
import api from '../../api/axiosInstance';
import Button from '../common/Button';

const categories = ['Food & dining', 'Transport', 'Shopping', 'Bills & utilities', 'Entertainment', 'Health', 'Rent', 'Other'];
const methods = ['UPI', 'Cash', 'Credit Card', 'Debit Card', 'Net Banking'];
const localDate = (value) => {
	const date = new Date(value);
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export default function TransactionEditorForm({ transaction, onSubmit, onCancel }) {
	const [accounts, setAccounts] = useState([]);
	const [form, setForm] = useState(() => ({
		title: transaction.title,
		amount: String(transaction.amount),
		type: transaction.type,
		category: transaction.category,
		paymentMethod: transaction.paymentMethod || 'UPI',
		date: localDate(transaction.date),
		notes: transaction.notes || '',
		accountId: transaction.accountId?._id || transaction.accountId || '',
	}));
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState('');

	useEffect(() => {
		api.get('/accounts').then(({ data }) => {
			setAccounts(data.data);
			if (!form.accountId) setForm((current) => ({ ...current, accountId: data.data.find((account) => account.isDefault)?._id || data.data[0]?._id || '' }));
		}).catch(() => setError('Could not load accounts.'));
	}, []);

	const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
	const submit = async (event) => {
		event.preventDefault();
		setSaving(true);
		setError('');
		try {
			await onSubmit({ ...form, amount: Number(form.amount) });
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not update this transaction.');
		} finally {
			setSaving(false);
		}
	};

	return <form className="transaction-form transaction-editor-form" onSubmit={submit}>
		<div className="type-toggle"><button type="button" className={form.type === 'expense' ? 'selected expense' : ''} onClick={() => setForm((current) => ({ ...current, type: 'expense' }))}>Expense</button><button type="button" className={form.type === 'income' ? 'selected income' : ''} onClick={() => setForm((current) => ({ ...current, type: 'income' }))}>Income</button></div>
		<label>What was this for?<input required maxLength="120" value={form.title} onChange={update('title')} /></label>
		<div className="amount-field"><IndianRupee size={19} /><input required type="number" min="0.01" step="0.01" value={form.amount} onChange={update('amount')} /></div>
		<div className="form-grid"><label>Category<select value={form.category} onChange={update('category')}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label>Payment method<select value={form.paymentMethod} onChange={update('paymentMethod')}>{methods.map((method) => <option key={method}>{method}</option>)}</select></label></div>
		<label>Account<select required value={form.accountId} onChange={update('accountId')}>{accounts.map((account) => <option key={account._id} value={account._id}>{account.name} · {account.currency}</option>)}</select></label>
		<label>Date<div className="input-wrap"><CalendarDays size={17} /><input required type="date" value={form.date} onChange={update('date')} /></div></label>
		<label>Notes <span className="optional">optional</span><textarea rows="2" maxLength="500" value={form.notes} onChange={update('notes')} /></label>
		{error && <div className="error-banner" role="alert">{error}</div>}
		<div className="modal-actions"><Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button></div>
	</form>;
}
