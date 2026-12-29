# FinPulse - Smart Expense Tracker

FinPulse is a full-stack personal finance application for tracking income and expenses, managing budgets, reviewing spending reports, and organizing shared household finances.

## Features

- User registration, login, JWT authentication, and profile avatar management
- Income and expense transaction management
- Category budgets and budget status warnings
- Dashboard charts and spending summaries
- Monthly and category-based analytics
- Calendar view for financial activity
- Recurring transaction tracking
- Savings goals and contributions
- Multiple accounts and account transfers
- Household creation, shared expenses, and settlement tracking
- Bank CSV import from the frontend
- Automated spending insights based on transaction categories
- Responsive React interface

## Tech Stack

### Frontend

- React
- Vite
- Axios
- Papa Parse
- Lucide React
- CSS

### Backend

- Node.js
- Express.js
- MongoDB
- Mongoose
- JSON Web Tokens
- bcryptjs

## Project Structure

```text
smart-expense-tracker/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   └── server.js
│   ├── .env
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── public/
│   └── package.json
└── README.md
```

## Prerequisites

- Node.js 18 or newer
- npm
- A MongoDB database (local or MongoDB Atlas)

## Installation

1. Clone the repository and enter the project folder:

```bash
git clone <repository-url>
cd smart-expense-tracker
```

2. Install backend dependencies:

```bash
cd backend
npm install
```

3. Create `backend/.env` and configure the backend:

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=replace_with_a_long_random_secret
PORT=5000
NODE_ENV=development
```

4. Install frontend dependencies:

```bash
cd ../frontend
npm install
```

5. Optional: create `frontend/.env` to use a different backend:

```env
VITE_API_URL=http://localhost:5000/api
```

The deployed backend is available at:

- API: `https://smart-expense-tracker-2-6j6h.onrender.com`
- API base URL: `https://smart-expense-tracker-2-6j6h.onrender.com/api`

> Never commit real database credentials or JWT secrets to source control.

## Running the Project

Start the backend from the `backend` directory:

```bash
npm run dev
```

The API will normally run at `http://localhost:5000`.

Start the frontend in a second terminal from the `frontend` directory:

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

## API Overview

The backend exposes protected and public REST endpoints under the `/api` path:

| Area | Base route |
|---|---|
| Authentication | `/api/auth` |
| Transactions | `/api/transactions` |
| Budgets | `/api/budget` |
| AI spending insights | `/api/ai` |
| Recurring transactions | `/api/recurring` |
| Savings goals | `/api/savings-goals` |
| Households | `/api/households` |
| Accounts | `/api/accounts` |

The API health route is available at `GET /`.

## Production Build

Build the frontend:

```bash
cd frontend
npm run build
```

The optimized build is written to `frontend/dist`.

For production deployment:

- Set `MONGO_URI` and `JWT_SECRET` as backend environment variables.
- Set `VITE_API_URL` to the deployed backend API URL before building the frontend.
- Restrict CORS and configure the frontend host for the production environment.
- Use HTTPS and rotate any credentials that may have been committed previously.

## Scripts

### Backend

```bash
npm run dev    # Start with nodemon
npm start      # Start with Node.js
```

### Frontend

```bash
npm run dev
npm run build
npm run preview
```
