import { useState } from 'react';
import Papa from 'papaparse';
import { FileUp, Upload } from 'lucide-react';
import api from '../../api/axiosInstance';
import Button from '../common/Button';
import './BankCsvImport.css';

const maxRows = 100;
const aliases = {
	date: ['date', 'transaction date', 'posting date', 'posted date', 'value date'],
	title: ['title', 'description', 'merchant', 'narration', 'details', 'transaction details', 'particulars', 'reference'],
	amount: ['amount', 'transaction amount', 'amount (inr)', 'amount (usd)'],
	debit: ['debit', 'debit amount', 'withdrawal', 'withdrawals', 'withdrawal amount', 'money out', 'paid out'],
	credit: ['credit', 'credit amount', 'deposit', 'deposits', 'deposit amount', 'money in', 'paid in'],
	type: ['type', 'transaction type', 'direction'],
	category: ['category', 'expense category'],
	paymentMethod: ['payment method', 'payment mode', 'mode'],
	notes: ['notes', 'memo', 'remarks'],
};
const normalize = (value) => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const fingerprint = (transaction) => [
	String(transaction.date || '').slice(0, 10),
	normalize(transaction.title),
	transaction.type,
	Math.round(Number(transaction.amount) * 100),
].join('|');

function findColumn(fields, fieldAliases) {
	for (const alias of fieldAliases) {
		const match = fields.find((field) => normalize(field) === alias);
		if (match) return match;
	}
	for (const alias of fieldAliases) {
		const match = fields.find((field) => normalize(field).includes(alias));
		if (match) return match;
	}
	return '';
}

function parseAmount(value) {
	const raw = String(value ?? '').trim();
	if (!raw) return 0;
	const isNegative = raw.startsWith('-') || (raw.startsWith('(') && raw.endsWith(')'));
	const numeric = Number(raw.replace(/[^0-9.]/g, ''));
	return Number.isFinite(numeric) ? (isNegative ? -numeric : numeric) : NaN;
}

function parseDate(value) {
	const raw = String(value || '').trim();
	const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
	const dayFirst = raw.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
	let year;
	let month;
	let day;
	if (iso) [, year, month, day] = iso;
	else if (dayFirst) [, day, month, year] = dayFirst;
	else return '';
	const parsed = new Date(Number(year), Number(month) - 1, Number(day));
	if (parsed.getFullYear() !== Number(year) || parsed.getMonth() !== Number(month) - 1 || parsed.getDate() !== Number(day)) return '';
	return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function mapRow(row, columns) {
	const date = parseDate(row[columns.date]);
	const title = String(row[columns.title] || '').trim();
	let amount;
	let inferredType = '';
	if (columns.debit || columns.credit) {
		const debit = columns.debit ? Math.abs(parseAmount(row[columns.debit])) : 0;
		const credit = columns.credit ? Math.abs(parseAmount(row[columns.credit])) : 0;
		if (credit > 0) { amount = credit; inferredType = 'income'; }
		else if (debit > 0) { amount = debit; inferredType = 'expense'; }
	}
	if (!amount && columns.amount) {
		const signedAmount = parseAmount(row[columns.amount]);
		amount = Math.abs(signedAmount);
		inferredType = signedAmount < 0 ? 'expense' : 'income';
	}
	const explicitType = String(row[columns.type] || '').trim().toLowerCase();
	const type = ['expense', 'debit', 'withdrawal', 'dr'].includes(explicitType)
		? 'expense'
		: ['income', 'credit', 'deposit', 'cr'].includes(explicitType) ? 'income' : inferredType;
	if (!date) return { error: 'invalid or missing date' };
	if (!title) return { error: 'missing description' };
	if (!Number.isFinite(amount) || amount <= 0 || !type) return { error: 'invalid or missing amount/type' };
	const paymentMethod = String(row[columns.paymentMethod] || '').trim();
	const methods = ['Cash', 'Credit Card', 'Debit Card', 'UPI', 'Net Banking'];
	const matchedMethod = methods.find((method) => method.toLowerCase() === paymentMethod.toLowerCase());
	return {
		transaction: {
			date,
			title,
			amount,
			type,
			category: String(row[columns.category] || 'Other').trim() || 'Other',
			paymentMethod: matchedMethod || 'Net Banking',
			notes: String(row[columns.notes] || '').trim(),
		},
	};
}

export default function BankCsvImport({ onImported }) {
	const [fileName, setFileName] = useState('');
	const [validRows, setValidRows] = useState([]);
	const [skippedRows, setSkippedRows] = useState([]);
	const [parseError, setParseError] = useState('');
	const [checkingDuplicates, setCheckingDuplicates] = useState(false);
	const [importing, setImporting] = useState(false);
	const [progress, setProgress] = useState(0);
	const [result, setResult] = useState('');

	const readFile = (event) => {
		const file = event.target.files?.[0];
		if (!file) return;
		setFileName(file.name);
		setValidRows([]);
		setSkippedRows([]);
		setParseError('');
		setResult('');
		setCheckingDuplicates(false);
		Papa.parse(file, {
			header: true,
			skipEmptyLines: 'greedy',
			complete: async ({ data, meta, errors }) => {
				if (!meta.fields?.length) {
					setParseError('This file needs a header row with columns such as Date, Description, and Amount.');
					return;
				}
				if (data.length > maxRows) {
					setParseError(`This import has ${data.length} rows. Import up to ${maxRows} at a time.`);
					return;
				}
				const columns = Object.fromEntries(Object.entries(aliases).map(([name, names]) => [name, findColumn(meta.fields, names)]));
				if (!columns.date || !columns.title || (!columns.amount && !columns.debit && !columns.credit)) {
					setParseError('Required columns not found. Include Date, Description, and Amount, or Debit/Credit columns.');
					return;
				}
				const valid = [];
				const skipped = [];
				data.forEach((row, index) => {
					const mapped = mapRow(row, columns);
					if (mapped.error) skipped.push({ row: index + 2, reason: mapped.error });
					else valid.push({ ...mapped.transaction, sourceRow: index + 2 });
				});
				setSkippedRows(skipped);
				if (errors.length) setParseError('Some CSV formatting issues were detected; review the preview before importing.');
				if (!valid.length) { setValidRows([]); return; }
				setCheckingDuplicates(true);
				try {
					const dates = valid.map((row) => row.date).sort();
					const { data: existing } = await api.get('/transactions', { params: { startDate: dates[0], endDate: dates[dates.length - 1] } });
					const known = new Set(existing.data.map(fingerprint));
					const seenInFile = new Set();
					setValidRows(valid.map((row) => {
						const key = fingerprint(row);
						const isDuplicate = known.has(key) || seenInFile.has(key);
						seenInFile.add(key);
						return { ...row, isDuplicate };
					}));
				} catch {
					setValidRows([]);
					setParseError('Could not check this file against existing transactions. Please try again.');
				} finally {
					setCheckingDuplicates(false);
				}
			},
			error: () => setParseError('Could not read this file. Please select a valid CSV.'),
		});
	};

	const importRows = async () => {
		setImporting(true);
		setProgress(0);
		let imported = 0;
		let failed = 0;
		const rowsToImport = validRows.filter((row) => !row.isDuplicate);
		for (const { sourceRow, isDuplicate, ...transaction } of rowsToImport) {
			try {
				await api.post('/transactions', transaction);
				imported += 1;
			} catch {
				failed += 1;
			}
			setProgress(imported + failed);
		}
		setResult(failed ? `${imported} imported, ${failed} could not be saved.` : `${imported} new transactions imported.`);
		setValidRows([]);
		setImporting(false);
		onImported?.();
	};
	const duplicateCount = validRows.filter((row) => row.isDuplicate).length;
	const rowsToImport = validRows.length - duplicateCount;

	return <div className="bank-import">
		<label className="bank-import-drop"><FileUp size={22} /><strong>{fileName || 'Choose a bank statement CSV'}</strong><span>Up to {maxRows} rows · CSV format</span><input type="file" accept=".csv,text/csv" onChange={readFile} /></label>
		<p className="bank-import-hint">Headers can be Date, Description, Amount, Type, Category, or separate Debit and Credit columns. Matching date, description, type, and amount are skipped as duplicates.</p>
		{parseError && <p className="bank-import-message error" role="alert">{parseError}</p>}
		{checkingDuplicates && <p className="bank-import-message">Checking for existing transactions…</p>}
		{skippedRows.length > 0 && <p className="bank-import-message">{skippedRows.length} rows will be skipped. First issue: row {skippedRows[0].row}, {skippedRows[0].reason}.</p>}
		{validRows.length > 0 && <>
			<div className="bank-import-preview"><div><strong>{rowsToImport} ready</strong><span> · {duplicateCount} duplicates skipped · {fileName}</span></div><div className="bank-import-table"><div className="bank-import-table-head"><span>Date</span><span>Description</span><span>Type</span><span>Amount</span></div>{validRows.slice(0, 5).map((row) => <div className={`bank-import-table-row${row.isDuplicate ? ' is-duplicate' : ''}`} key={row.sourceRow}><span>{row.date}</span><span>{row.title}</span><span>{row.isDuplicate ? 'Duplicate' : row.type}</span><span>{row.amount.toLocaleString('en-IN')}</span></div>)}</div>{validRows.length > 5 && <small>Showing first 5 rows</small>}</div>
			{rowsToImport > 0 ? <Button icon={Upload} onClick={importRows} disabled={importing || checkingDuplicates}>{importing ? `Importing ${progress} of ${rowsToImport}…` : `Import ${rowsToImport} transactions`}</Button> : <p className="bank-import-message success">All valid rows already exist in your ledger.</p>}
		</>}
		{result && <p className="bank-import-message success" role="status">{result}</p>}
	</div>;
}
