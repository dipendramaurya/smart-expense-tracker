import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';
import Transactions from './pages/Transactions';
import Recurring from './pages/Recurring';
import SavingsGoals from './pages/SavingsGoals';
import Reports from './pages/Reports';
import Households from './pages/Households';
import Calendar from './pages/Calendar';
import Accounts from './pages/Accounts';
import Navbar from './components/layout/Navbar';
import Sidebar from './components/layout/Sidebar';
import Loader from './components/common/Loader';

function Workspace() {
	const { user, loading } = useAuth();
	const [authView, setAuthView] = useState('login');
	const [view, setView] = useState('dashboard');
	const [sidebarOpen, setSidebarOpen] = useState(false);
	if (loading) return <Loader fullScreen />;
	if (!user) return authView === 'login' ? <Login onRegister={() => setAuthView('register')} /> : <Register onLogin={() => setAuthView('login')} />;
	const pages = { dashboard: <Dashboard onNavigate={setView} />, transactions: <Transactions />, recurring: <Recurring />, calendar: <Calendar />, accounts: <Accounts />, savings: <SavingsGoals />, households: <Households />, reports: <Reports />, analytics: <Analytics />, settings: <Settings /> };
	return <div className="app-shell"><Sidebar activeView={view} onNavigate={(next) => { setView(next); setSidebarOpen(false); }} open={sidebarOpen} /><main className="main-area"><Navbar onMenu={() => setSidebarOpen(true)} onNavigate={setView} /><div className="page-wrap">{pages[view] || pages.dashboard}</div></main></div>;
}

export default function App() { return <AuthProvider><Workspace /></AuthProvider>; }
