import { ArrowDownLeft, ArrowUpRight, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';

export default function TransactionList({ transactions = [], currency = 'INR', onDelete, onEdit }) {
	const money = (amount) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
	if (!transactions.length) return <div className="empty-state">No transactions yet. Your activity will appear here.</div>;
	return <div className="transaction-list">{transactions.map((transaction) => <div className="transaction-row" key={transaction._id}>
		<span className={`tx-icon ${transaction.type}`}>{transaction.type === 'income' ? <ArrowUpRight size={17} /> : <ArrowDownLeft size={17} />}</span>
		<div className="tx-info"><strong>{transaction.title}</strong><small>{transaction.category} <span>·</span> {transaction.accountId?.name || 'Primary wallet'} <span>·</span> {new Date(transaction.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small></div>
		<b className={transaction.type}>{transaction.type === 'income' ? '+' : '-'}{money(transaction.amount)}</b>
		<div className="transaction-row-actions">{onEdit && <button className="row-action" onClick={() => onEdit(transaction)} title="Edit transaction" aria-label={`Edit ${transaction.title}`}><Pencil size={14} /></button>}<button className="row-action" onClick={() => onDelete?.(transaction._id)} title="Delete transaction" aria-label={`Delete ${transaction.title}`}><Trash2 size={15} /></button></div>
		<MoreHorizontal size={18} className="more" />
	</div>)}</div>;
}
