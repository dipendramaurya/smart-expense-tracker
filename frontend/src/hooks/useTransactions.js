import { useCallback, useEffect, useState } from 'react';
import api from '../api/axiosInstance';

export default function useTransactions({ autoFetch = true } = {}) {
	const [state, setState] = useState({ data: [], totalIncome: 0, totalExpense: 0, balance: 0, loading: true, error: '' });
	const fetchTransactions = useCallback(async (params = {}) => {
		setState((current) => ({ ...current, loading: true, error: '' }));
		try {
			const { data } = await api.get('/transactions', { params });
			setState({ ...data, loading: false, error: '' });
		} catch (error) {
			setState((current) => ({ ...current, loading: false, error: error.response?.data?.message || 'Could not load transactions.' }));
		}
	}, []);
	useEffect(() => { if (autoFetch) fetchTransactions(); }, [autoFetch, fetchTransactions]);
	const addTransaction = async (payload) => { await api.post('/transactions', payload); await fetchTransactions(); };
	const deleteTransaction = async (id) => { await api.delete(`/transactions/${id}`); await fetchTransactions(); };
	return { ...state, fetchTransactions, addTransaction, deleteTransaction };
}
