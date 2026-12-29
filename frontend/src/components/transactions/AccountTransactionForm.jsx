import { useEffect, useState } from 'react';
import api from '../../api/axiosInstance';
import TransactionForm from './TransactionForm';

export default function AccountTransactionForm({ onSubmit, onCancel }) {
	const [accounts, setAccounts] = useState([]);
	const [accountId, setAccountId] = useState('');
	const [error, setError] = useState('');

	useEffect(() => {
		api.get('/accounts')
			.then(({ data }) => {
				setAccounts(data.data);
				setAccountId(data.data.find((account) => account.isDefault)?._id || data.data[0]?._id || '');
			})
			.catch(() => setError('Could not load accounts. The transaction will use your Primary wallet.'));
	}, []);

	return <div className="account-transaction-form">
		<label className="account-transaction-select">Account<select value={accountId} onChange={(event) => setAccountId(event.target.value)} disabled={!accounts.length}><option value="" disabled>Select account</option>{accounts.map((account) => <option key={account._id} value={account._id}>{account.name} · {account.currency}</option>)}</select></label>
		{error && <p className="account-transaction-error" role="status">{error}</p>}
		<TransactionForm onSubmit={(payload) => onSubmit({ ...payload, accountId: accountId || undefined })} onCancel={onCancel} />
	</div>;
}
