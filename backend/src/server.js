import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';

// Corrected relative paths for files inside the src folder
import connectDB from './config/db.js';
import { errorHandler } from './middleware/errorMiddleware.js';
import { apiLimiter } from './middleware/rateLimiter.js';

// Route Imports
import authRoutes from './routes/authRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import budgetRoutes from './routes/budgetRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import recurringRoutes from './routes/recurringRoutes.js';
import savingsGoalRoutes from './routes/savingsGoalRoutes.js';
import householdRoutes from './routes/householdRoutes.js';
import accountRoutes from './routes/accountRoutes.js';

// Load Environment Variables from .env file
dotenv.config();

// Connect to MongoDB database
connectDB();

const app = express();

// Core Middlewares
app.use(express.json({ limit: '1mb' })); // Supports compressed profile photos.
app.use(cors({ origin: '*', credentials: true })); // Enable CORS for frontend communication

// Apply Rate Limiter Security Middleware to all API requests
app.use('/api/', apiLimiter);

// API Endpoints / Routes Mounting
app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/budget', budgetRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/recurring', recurringRoutes);
app.use('/api/savings-goals', savingsGoalRoutes);
app.use('/api/households', householdRoutes);
app.use('/api/accounts', accountRoutes);

// Health Check Root Route
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'FinPulse Expense Tracker API is running live 🚀',
  });
});

// Global Error Handler Middleware (Must be defined AFTER all routes)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running in development mode on port ${PORT}`);
});