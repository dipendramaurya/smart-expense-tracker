import { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Download, FileUp, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import api from '../api/axiosInstance';
import useTransactions from '../hooks/useTransactions';
import Button from '../components/common/Button';
import Loader from '../components/common/Loader';
import TransactionList from '../components/transactions/TransactionList';
import BankCsvImport from '../components/transactions/BankCsvImport';
import TransactionEditorForm from '../components/transactions/TransactionEditorForm';
import Modal from '../components/common/Modal';
import './Transactions.css';

const categories = ['Food & dining', 'Transport', 'Shopping', 'Bills & utilities', 'Entertainment', 'Health', 'Rent', 'Other'];
const pageSize = 10;
const money = (amount, currency) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0);

function csvCell(value) {
	return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

export default function Transactions() {
	const tx = useTransactions({ autoFetch: false });
	const [filters, setFilters] = useState({ search: '', type: '', category: '', startDate: '', endDate: '' });
	const [page, setPage] = useState(1);
	const [currency, setCurrency] = useState('INR');
	const [exporting, setExporting] = useState(false);
	const [exportError, setExportError] = useState('');
	const [importOpen, setImportOpen] = useState(false);
	const [editingTransaction, setEditingTransaction] = useState(null);
	const [deletedTransaction, setDeletedTransaction] = useState(null);
	const params = useMemo(() => Object.fromEntries(Object.entries(filters).filter(([, value]) => value)), [filters]);

	useEffect(() => {
		api.get('/auth/profile').then(({ data }) => setCurrency(data.data.currency || 'INR')).catch(() => {});
	}, []);

	useEffect(() => {
		const timer = setTimeout(() => tx.fetchTransactions({ ...params, page, limit: pageSize }), 250);
		return () => clearTimeout(timer);
	}, [page, params]);

	const updateFilter = (key) => (event) => {
		setPage(1);
		setFilters((current) => ({ ...current, [key]: event.target.value }));
	};

	const deleteTransaction = async (id) => {
		const transaction = tx.data.find((item) => item._id === id);
		setExportError('');
		try {
			await api.delete(`/transactions/${id}`);
			setDeletedTransaction({ id, title: transaction?.title || 'Transaction' });
			if (tx.data.length === 1 && page > 1) setPage((current) => current - 1);
			else tx.fetchTransactions({ ...params, page, limit: pageSize });
		} catch {
			setExportError('Could not delete this transaction. Please try again.');
		}
	};

	const restoreTransaction = async () => {
		if (!deletedTransaction) return;
		try {
			await api.post(`/transactions/${deletedTransaction.id}/restore`);
			setDeletedTransaction(null);
			tx.fetchTransactions({ ...params, page, limit: pageSize });
		} catch {
			setExportError('Could not restore this transaction.');
		}
	};

	const updateTransaction = async (payload) => {
		await api.patch(`/transactions/${editingTransaction._id}`, payload);
		setEditingTransaction(null);
		tx.fetchTransactions({ ...params, page, limit: pageSize });
	};

	const exportCsv = async () => {
		setExporting(true);
		setExportError('');
		try {
			const { data } = await api.get('/transactions', { params });
			const header = ['Date', 'Title', 'Type', 'Category', 'Payment method', 'Amount', 'Notes'];
			const rows = data.data.map((item) => [
				new Date(item.date).toISOString().slice(0, 10), item.title, item.type, item.category,
				item.paymentMethod, item.amount, item.notes,
			]);
			const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
			const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
			const link = document.createElement('a');
			link.href = url;
			link.download = 'finpulse-transactions.csv';
			link.click();
			URL.revokeObjectURL(url);
		} catch {
			setExportError('CSV export failed. Please try again.');
		} finally {
			setExporting(false);
		}
	};

	const totalPages = Math.max(1, tx.totalPages || 1);
	const firstItem = tx.count ? (page - 1) * pageSize + 1 : 0;
	const lastItem = Math.min(page * pageSize, tx.count || 0);

	if (tx.loading && !tx.data.length) return <Loader fullScreen />;

	return <div className="ledger-page">
		<section className="page-heading ledger-heading">
			<div><p className="eyebrow">MONEY IN MOTION</p><h2>Transactions</h2><p className="muted">Search, sort and export your complete money trail.</p></div>
			<div className="ledger-heading-actions"><Button type="button" variant="ghost" icon={FileUp} onClick={() => setImportOpen(true)}>Import CSV</Button><Button icon={Download} onClick={exportCsv} disabled={exporting}>{exporting ? 'Preparing…' : 'Export CSV'}</Button></div>
		</section>
		{tx.error && <div className="error-banner">{tx.error}</div>}
		{exportError && <div className="error-banner">{exportError}</div>}
		{deletedTransaction && <div className="transaction-undo-banner" role="status"><span><strong>{deletedTransaction.title}</strong> moved to recently deleted.</span><button type="button" onClick={restoreTransaction}><RotateCcw size={14} /> Undo</button></div>}
		<section className="ledger-summary" aria-label="Filtered totals">
			<div><span className="ledger-summary-icon income"><ArrowUpRight size={17} /></span><div><small>Income in view</small><strong>{money(tx.totalIncome, currency)}</strong></div></div>
			<div><span className="ledger-summary-icon expense"><ArrowDownLeft size={17} /></span><div><small>Expenses in view</small><strong>{money(tx.totalExpense, currency)}</strong></div></div>
			<div className="ledger-count"><strong>{tx.count || 0}</strong><span>matching records</span></div>
		</section>
		<section className="ledger-panel">
			<div className="ledger-toolbar">
				<label className="ledger-search"><Search size={17} /><input value={filters.search} onChange={updateFilter('search')} placeholder="Search transactions" aria-label="Search transactions" /></label>
				<div className="ledger-filter-label"><SlidersHorizontal size={16} /> Filters</div>
				<select value={filters.type} onChange={updateFilter('type')} aria-label="Transaction type"><option value="">All types</option><option value="expense">Expenses</option><option value="income">Income</option></select>
				<select value={filters.category} onChange={updateFilter('category')} aria-label="Category"><option value="">All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select>
			</div>
			<div className="ledger-dates"><label>From<input type="date" value={filters.startDate} onChange={updateFilter('startDate')} /></label><label>To<input type="date" value={filters.endDate} onChange={updateFilter('endDate')} /></label></div>
			<div className="ledger-table-heading"><span>TRANSACTION</span><span>AMOUNT</span><span>ACTION</span></div>
			<TransactionList transactions={tx.data} currency={currency} onDelete={deleteTransaction} onEdit={setEditingTransaction} />
			<div className="ledger-pagination"><span>Showing {firstItem}–{lastItem} of {tx.count || 0}</span><div><button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || tx.loading}>Previous</button><span>Page {page} of {totalPages}</span><button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages || tx.loading}>Next</button></div></div>
		</section>
		<Modal open={importOpen} title="Import bank CSV" onClose={() => setImportOpen(false)}>
			<BankCsvImport onImported={() => tx.fetchTransactions({ ...params, page, limit: pageSize })} />
		</Modal>
		<Modal open={Boolean(editingTransaction)} title="Edit transaction" onClose={() => setEditingTransaction(null)}>
			{editingTransaction && <TransactionEditorForm transaction={editingTransaction} onSubmit={updateTransaction} onCancel={() => setEditingTransaction(null)} />}
		</Modal>
	</div>;
}