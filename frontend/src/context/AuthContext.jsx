import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/axiosInstance';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
	const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('finpulse_user') || 'null'));
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const token = localStorage.getItem('finpulse_token');
		if (!token) { setLoading(false); return; }
		api.get('/auth/profile')
			.then(({ data }) => setUser(data.data))
			.catch(() => { localStorage.removeItem('finpulse_token'); localStorage.removeItem('finpulse_user'); setUser(null); })
			.finally(() => setLoading(false));
	}, []);

	const saveSession = (payload) => {
		localStorage.setItem('finpulse_token', payload.token);
		localStorage.setItem('finpulse_user', JSON.stringify(payload));
		setUser(payload);
	};

	const updateUser = (profile) => setUser((current) => {
		const updated = { ...current, ...profile };
		localStorage.setItem('finpulse_user', JSON.stringify(updated));
		return updated;
	});

	const login = async (credentials) => { const { data } = await api.post('/auth/login', credentials); saveSession(data); return data; };
	const register = async (details) => { const { data } = await api.post('/auth/register', details); saveSession(data); return data; };
	const logout = () => { localStorage.removeItem('finpulse_token'); localStorage.removeItem('finpulse_user'); setUser(null); };

	return <AuthContext.Provider value={{ user, loading, login, register, logout, setUser, updateUser }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
