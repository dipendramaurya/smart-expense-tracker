import { useEffect, useState } from 'react';
import { Bus, Check, Clapperboard, HeartPulse, House, ImagePlus, MoreHorizontal, PieChart, ReceiptText, ShoppingBag, Utensils, UserRound } from 'lucide-react';
import api from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import Button from '../components/common/Button';
import ProfilePhotoModal from '../components/layout/ProfilePhotoModal';
import './Settings.css';

const categories = ['Food & dining', 'Transport', 'Shopping', 'Bills & utilities', 'Entertainment', 'Health', 'Rent', 'Other'];
const categoryIcons = [Utensils, Bus, ShoppingBag, ReceiptText, Clapperboard, HeartPulse, House, MoreHorizontal];
const categoryColors = ['#397f68', '#52799c', '#bd7745', '#8a6fa1', '#b45d4f', '#438b79', '#c0923c', '#73847c'];

export default function Settings() {
	const { user, setUser, updateUser } = useAuth();
	const [budget, setBudget] = useState(user?.monthlyBudget || 10000);
	const [categoryBudgets, setCategoryBudgets] = useState({});
	const [saved, setSaved] = useState(false);
	const [categorySaved, setCategorySaved] = useState(false);
	const [categoryError, setCategoryError] = useState('');
	const [savingCategories, setSavingCategories] = useState(false);
	const [photoOpen, setPhotoOpen] = useState(false);
	const currencySymbol = new Intl.NumberFormat('en-IN', { style: 'currency', currency: user?.currency || 'INR', maximumFractionDigits: 0 }).formatToParts(0).find((part) => part.type === 'currency')?.value || '₹';
	const activeCategoryCount = Object.values(categoryBudgets).filter((amount) => Number(amount) > 0).length;
	useEffect(() => {
		api.get('/auth/profile').then(({ data }) => setCategoryBudgets(data.data.categoryBudgets || {})).catch(() => {});
	}, []);

	const save = async (event) => {
		event.preventDefault();
		const { data } = await api.put('/budget', { monthlyBudget: Number(budget) });
		setUser({ ...user, monthlyBudget: data.monthlyBudget });
		setSaved(true);
		setTimeout(() => setSaved(false), 2500);
	};

	const saveCategoryBudgets = async (event) => {
		event.preventDefault();
		setSavingCategories(true);
		setCategoryError('');
		try {
			const limits = Object.fromEntries(Object.entries(categoryBudgets).filter(([, amount]) => Number(amount) > 0).map(([category, amount]) => [category, Number(amount)]));
			const { data } = await api.put('/budget/categories', { categoryBudgets: limits });
			setCategoryBudgets(data.categoryBudgets);
			setCategorySaved(true);
			setTimeout(() => setCategorySaved(false), 2500);
		} catch (error) {
			setCategoryError(error.response?.data?.message || 'Could not save category limits.');
		} finally {
			setSavingCategories(false);
		}
	};

	return <>
		<section className="page-heading"><div><p className="eyebrow">PREFERENCES</p><h2>Make it yours</h2><p className="muted">Keep your profile and guardrails current.</p></div></section>
		<section className="settings-grid">
			<div className="panel settings-card">
				<div className="settings-title"><span className="stat-icon mint"><UserRound size={19} /></span><div><h3>Profile</h3><p>Your account details</p></div></div>
				<div className="profile-large"><div className="avatar large settings-avatar">{user?.avatar ? <img src={user.avatar} alt="Profile" /> : user?.name?.slice(0, 1).toUpperCase()}</div><div><strong>{user?.name}</strong><span>{user?.email}</span><Button type="button" variant="ghost" icon={ImagePlus} onClick={() => setPhotoOpen(true)}>{user?.avatar ? 'Change photo' : 'Add profile photo'}</Button></div></div>
				<label>Display name<input value={user?.name || ''} readOnly /></label>
				<label>Email address<input value={user?.email || ''} readOnly /></label>
			</div>
			<form className="panel settings-card" onSubmit={save}>
				<div className="settings-title"><span className="stat-icon coral">₹</span><div><h3>Money settings</h3><p>Set the boundary that keeps you honest</p></div></div>
				<label>Monthly spending budget<div className="amount-field"><span>₹</span><input type="number" min="1" value={budget} onChange={(event) => setBudget(event.target.value)} /></div></label>
				<p className="setting-help">We'll use this to track your monthly pace and raise a flag when you cross it.</p>
				<Button type="submit">{saved ? <><Check size={17} /> Saved</> : 'Save changes'}</Button>
			</form>
		</section>
		<form className="panel settings-card category-budget-card" onSubmit={saveCategoryBudgets}>
			<div className="category-budget-heading"><div className="settings-title"><span className="stat-icon mint"><PieChart size={19} /></span><div><h3>Category budgets</h3><p>Choose a monthly cap for the spending you want to watch.</p></div></div><span className="category-budget-count">{activeCategoryCount} active</span></div>
			<div className="category-budget-grid">{categories.map((category, index) => {
				const Icon = categoryIcons[index];
				return <label className="category-budget-item" key={category}>
					<span className="category-budget-item-title"><span className="category-budget-item-icon" style={{ '--category-accent': categoryColors[index] }}><Icon size={16} /></span><span><strong>{category}</strong><small>Monthly cap</small></span></span>
					<span className="amount-field"><span>{currencySymbol}</span><input aria-label={`${category} monthly limit`} type="number" min="0" step="1" placeholder="No limit" value={categoryBudgets[category] || ''} onChange={(event) => setCategoryBudgets((current) => ({ ...current, [category]: event.target.value }))} /></span>
				</label>;
			})}</div>
			{categoryError && <p className="error-banner" role="alert">{categoryError}</p>}
			<p className="setting-help">Leave a limit empty to remove it. Alerts appear when this month's spending reaches or exceeds a limit.</p>
			<Button type="submit" disabled={savingCategories}>{categorySaved ? <><Check size={17} /> Saved</> : savingCategories ? 'Saving…' : 'Save category limits'}</Button>
		</form>
		<ProfilePhotoModal open={photoOpen} user={user} onClose={() => setPhotoOpen(false)} onSaved={updateUser} />
	</>;
}
