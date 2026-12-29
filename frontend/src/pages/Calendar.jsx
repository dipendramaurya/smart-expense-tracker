import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import api from '../api/axiosInstance';
import useTransactions from '../hooks/useTransactions';
import Button from '../components/common/Button';
import Loader from '../components/common/Loader';
import './Calendar.css';

const currentMonthKey = () => {
	const today = new Date();
	return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
};
const monthLabel = (key) => new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(new Date(`${key}-01T00:00:00`));
const formatMonthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
const localDateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const money = (amount, currency) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0);

function advanceOccurrence(date, frequency, anchorDay, anchorMonth) {
	const next = new Date(date);
	if (frequency === 'daily') next.setDate(next.getDate() + 1);
	else if (frequency === 'weekly') next.setDate(next.getDate() + 7);
	else if (frequency === 'monthly') {
		const year = next.getMonth() === 11 ? next.getFullYear() + 1 : next.getFullYear();
		const month = (next.getMonth() + 1) % 12;
		next.setFullYear(year, month, 1);
		next.setDate(Math.min(anchorDay, new Date(year, month + 1, 0).getDate()));
	} else {
		const year = next.getFullYear() + 1;
		next.setFullYear(year, anchorMonth, 1);
		next.setDate(Math.min(anchorDay, new Date(year, anchorMonth + 1, 0).getDate()));
	}
	return next;
}

function scheduleOccurrences(schedule, rangeStart, rangeEnd) {
	const date = new Date(schedule.nextRunDate);
	if (Number.isNaN(date.getTime()) || date > rangeEnd) return [];
	const anchorDay = date.getDate();
	const anchorMonth = date.getMonth();
	let guard = 0;
	while (date < rangeStart && guard < 5000) {
		date.setTime(advanceOccurrence(date, schedule.frequency, anchorDay, anchorMonth).getTime());
		guard += 1;
	}
	const occurrences = [];
	while (date <= rangeEnd && occurrences.length < 2000) {
		occurrences.push(new Date(date));
		date.setTime(advanceOccurrence(date, schedule.frequency, anchorDay, anchorMonth).getTime());
	}
	return occurrences;
}

function transactionKey(item) {
	const date = new Date(item.date);
	return [localDateKey(date), String(item.title || '').trim().toLowerCase(), item.type, Math.round(Number(item.amount) * 100)].join('|');
}

export default function Calendar() {
	const transactions = useTransactions();
	const [month, setMonth] = useState(currentMonthKey);
	const [selectedDay, setSelectedDay] = useState(() => localDateKey(new Date()));
	const [schedules, setSchedules] = useState([]);
	const [currency, setCurrency] = useState('INR');
	const [loadingSchedules, setLoadingSchedules] = useState(true);
	const [error, setError] = useState('');

	useEffect(() => {
		Promise.all([api.get('/recurring'), api.get('/auth/profile')])
			.then(([recurring, profile]) => {
				setSchedules(recurring.data.data.filter((item) => item.isActive));
				setCurrency(profile.data.data.currency || 'INR');
			})
			.catch(() => setError('Could not load scheduled payments.'))
			.finally(() => setLoadingSchedules(false));
	}, []);

	const [year, monthNumber] = month.split('-').map(Number);
	const firstDay = new Date(year, monthNumber - 1, 1);
	const lastDay = new Date(year, monthNumber, 0);
	const today = startOfDay(new Date());
	const actualEvents = useMemo(() => transactions.data
		.filter((item) => localDateKey(new Date(item.date)).startsWith(`${month}-`))
		.map((item) => ({
			id: item._id,
			date: new Date(item.date),
			dateKey: localDateKey(new Date(item.date)),
			title: item.title,
			amount: Number(item.amount) || 0,
			type: item.type,
			category: item.category,
			kind: 'actual',
		})), [month, transactions.data]);

	const scheduleEvents = useMemo(() => schedules.flatMap((schedule) => scheduleOccurrences(schedule, firstDay, lastDay).map((date, index) => ({
		id: `${schedule._id}-${localDateKey(date)}-${index}`,
		date,
		dateKey: localDateKey(date),
		title: schedule.title,
		amount: Number(schedule.amount) || 0,
		type: schedule.type,
		category: schedule.category,
		frequency: schedule.frequency,
		kind: 'scheduled',
	}))), [firstDay.getTime(), lastDay.getTime(), schedules]);

	const actualKeys = useMemo(() => new Set(transactions.data.map(transactionKey)), [transactions.data]);
	const visibleSchedules = scheduleEvents.filter((event) => !actualKeys.has(transactionKey(event)));
	const eventMap = new Map();
	for (const event of [...actualEvents, ...visibleSchedules]) {
		const events = eventMap.get(event.dateKey) || [];
		events.push(event);
		eventMap.set(event.dateKey, events);
	}

	const actualMonth = actualEvents.reduce((totals, event) => {
		totals[event.type] += event.amount;
		return totals;
	}, { income: 0, expense: 0 });
	const plannedMonth = visibleSchedules.reduce((totals, event) => {
		totals[event.type] += event.amount;
		return totals;
	}, { income: 0, expense: 0 });
	const actualBalanceToday = transactions.data.reduce((balance, item) => {
		const date = startOfDay(new Date(item.date));
		if (date > today) return balance;
		return balance + (item.type === 'income' ? item.amount : -item.amount);
	}, 0);
	const forecastEnd = lastDay >= today ? lastDay : null;
	const futureSchedules = forecastEnd ? schedules.flatMap((schedule) => scheduleOccurrences(schedule, today, forecastEnd).map((date) => ({
		date,
		title: schedule.title,
		amount: Number(schedule.amount) || 0,
		type: schedule.type,
	}))).filter((event) => !actualKeys.has(transactionKey(event))) : [];
	const projectedBalance = forecastEnd ? futureSchedules.reduce((balance, event) => balance + (event.type === 'income' ? event.amount : -event.amount), actualBalanceToday) : null;
	const selectedEvents = eventMap.get(selectedDay) || [];
	const weekdayOffset = firstDay.getDay();
	const totalCells = Math.ceil((weekdayOffset + lastDay.getDate()) / 7) * 7;
	const calendarDays = Array.from({ length: totalCells }, (_, index) => {
		const dayNumber = index - weekdayOffset + 1;
		if (dayNumber < 1 || dayNumber > lastDay.getDate()) return null;
		const date = new Date(year, monthNumber - 1, dayNumber);
		return { dayNumber, key: localDateKey(date), events: eventMap.get(localDateKey(date)) || [] };
	});
	const maxMonth = formatMonthKey(new Date(new Date().getFullYear() + 5, 11, 1));
	const previousMonth = formatMonthKey(new Date(year, monthNumber - 2, 1));
	const nextMonth = formatMonthKey(new Date(year, monthNumber, 1));

	const changeMonth = (direction) => {
		const next = direction < 0 ? previousMonth : nextMonth;
		if (next > maxMonth) return;
		setMonth(next);
		setSelectedDay(`${next}-01`);
	};
	const loading = transactions.loading || loadingSchedules;
	if (loading) return <Loader fullScreen />;

	return <div className="financial-calendar">
		<section className="page-heading calendar-heading"><div><p className="eyebrow">PLAN YOUR CASH FLOW</p><h2>Financial calendar</h2><p className="muted">Posted activity and upcoming scheduled money, in one view.</p></div><div className="calendar-month-control"><button type="button" className="icon-btn" onClick={() => changeMonth(-1)} title="Previous month" aria-label="Previous month"><ChevronLeft size={18} /></button><label><CalendarDays size={16} /><input type="month" value={month} max={maxMonth} onChange={(event) => { setMonth(event.target.value); setSelectedDay(`${event.target.value}-01`); }} aria-label="Choose calendar month" /></label><button type="button" className="icon-btn" onClick={() => changeMonth(1)} disabled={month >= maxMonth} title="Next month" aria-label="Next month"><ChevronRight size={18} /></button></div></section>
		{(error || transactions.error) && <div className="error-banner" role="alert">{error || transactions.error}</div>}
		<section className="calendar-summary">
			<article><span className="calendar-summary-icon income"><TrendingUp size={17} /></span><div><small>Posted income</small><strong>{money(actualMonth.income, currency)}</strong></div></article>
			<article><span className="calendar-summary-icon expense"><TrendingDown size={17} /></span><div><small>Posted expenses</small><strong>{money(actualMonth.expense, currency)}</strong></div></article>
			<article><span className="calendar-summary-icon scheduled"><Clock3 size={17} /></span><div><small>Planned net flow</small><strong className={plannedMonth.income - plannedMonth.expense < 0 ? 'negative' : ''}>{money(plannedMonth.income - plannedMonth.expense, currency)}</strong></div></article>
			<article><span className="calendar-summary-icon balance"><Wallet size={17} /></span><div><small>{forecastEnd ? 'Projected balance' : 'Past month'}</small><strong>{forecastEnd ? money(projectedBalance, currency) : money(actualMonth.income - actualMonth.expense, currency)}</strong></div></article>
		</section>
		<div className="calendar-layout">
			<section className="calendar-board">
				<div className="calendar-board-heading"><div><p className="eyebrow">MONTH AT A GLANCE</p><h3>{monthLabel(month)}</h3></div><div className="calendar-legend"><span><i className="actual" />Posted</span><span><i className="planned" />Scheduled</span></div></div>
				<div className="calendar-weekdays">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <span key={day}>{day}</span>)}</div>
				<div className="calendar-grid">{calendarDays.map((day, index) => day ? <button type="button" key={day.key} className={`calendar-day${day.key === selectedDay ? ' selected' : ''}${day.key === localDateKey(today) ? ' is-today' : ''}`} onClick={() => setSelectedDay(day.key)} aria-label={`${monthLabel(month)} ${day.dayNumber}, ${day.events.length} events`}>
					<span className="calendar-day-number">{day.dayNumber}</span><span className="calendar-day-events">{day.events.slice(0, 2).map((event) => <span className={`calendar-event ${event.kind} ${event.type}`} key={event.id}><i />{event.title}</span>)}{day.events.length > 2 && <small>+{day.events.length - 2} more</small>}</span>
				</button> : <span className="calendar-day is-empty" key={`empty-${index}`} />)}</div>
			</section>
			<aside className="calendar-day-panel"><div className="calendar-day-panel-heading"><p className="eyebrow">DAY DETAILS</p><h3>{new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${selectedDay}T00:00:00`))}</h3><p>{selectedEvents.length} {selectedEvents.length === 1 ? 'event' : 'events'}</p></div>{selectedEvents.length ? <div className="calendar-event-list">{selectedEvents.map((event) => <article className={`calendar-event-detail ${event.kind} ${event.type}`} key={event.id}><span className="calendar-event-marker" /><div><strong>{event.title}</strong><small>{event.kind === 'scheduled' ? `${event.frequency} · ${event.category}` : `${event.category} · posted`}</small></div><b>{event.type === 'income' ? '+' : '-'}{money(event.amount, currency)}</b></article>)}</div> : <div className="calendar-no-events"><CalendarDays size={22} /><span>No scheduled payments or transactions.</span></div>}
				<div className="calendar-forecast-note"><strong>{forecastEnd ? 'Balance projection' : 'Month summary'}</strong><span>{forecastEnd ? 'Starts with posted balance through today, then adds scheduled income and bills through month-end.' : 'Past month totals do not include a balance projection.'}</span></div>
			</aside>
		</div>
	</div>;
}
