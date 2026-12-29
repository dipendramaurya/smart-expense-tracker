import { Bell, Menu, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import Button from '../common/Button';
import './Navbar.css';

export default function Navbar({ onMenu, onNavigate }) {
	const { user } = useAuth();
	const [now, setNow] = useState(() => new Date());
	useEffect(() => {
		const interval = setInterval(() => setNow(new Date()), 30_000);
		return () => clearInterval(interval);
	}, []);
	const date = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(now);
	const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(now);
	const hour = now.getHours();
	const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
	return <header className="topbar"><button className="mobile-menu icon-btn" onClick={onMenu}><Menu size={21} /></button><div><p className="breadcrumb">Workspace / <span>Personal finance</span></p><h1>{greeting}, {user?.name?.split(' ')[0] || 'there'} <span className="wave">✦</span></h1></div><div className="header-clock" aria-label={`Current date ${date}, time ${time}`}><strong>{time}</strong><span>{date}</span></div><div className="top-actions"><button className="icon-btn notification"><Bell size={19} /><i /></button><Button icon={Plus} onClick={() => onNavigate('dashboard')}>Add transaction</Button></div></header>;
}
