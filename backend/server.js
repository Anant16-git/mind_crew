const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// IMPORTANT: Replace with your own MongoDB connection string
const dbURI = process.env.MONGO;
mongoose.connect(dbURI, { useNewUrlParser: true, useUnifiedTopology: true })
    .then(() => console.log('MongoDB connected successfully.'))
    .catch(err => console.log('MongoDB connection error:', err));

const budgetSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    budget: {
        type: Number,
        required: true
    },
    expenses: [{
        name: { type: String, required: true },
        amount: { type: Number, required: true },
        date: { type: Date, default: Date.now }
    }]
});

const Budget = mongoose.model('Budget', budgetSchema);

app.get('/api/budgets', async (req, res) => {
    try {
        const budgets = await Budget.find();
        res.json(budgets);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/budgets', async (req, res) => {
    const budget = new Budget({
        name: req.body.name,
        budget: req.body.budget
    });
    try {
        const newBudget = await budget.save();
        res.status(201).json(newBudget);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.post('/api/budgets/:id/expenses', async (req, res) => {
    try {
        const budget = await Budget.findById(req.params.id);
        if (!budget) {
            return res.status(404).json({ message: 'Budget not found' });
        }
        const newExpense = {
            name: req.body.name,
            amount: req.body.amount
        };
        budget.expenses.push(newExpense);
        const updatedBudget = await budget.save();
        res.status(201).json(updatedBudget);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.get('/api/budgets/:id/prediction', async (req, res) => {
    try {
        const budget = await Budget.findById(req.params.id);
        if (!budget) {
            return res.status(404).json({ message: 'Budget not found' });
        }

        const totalSpent = budget.expenses.reduce((sum, expense) => sum + expense.amount, 0);

        if (totalSpent === 0) {
            return res.json({ message: "No expenses yet. No prediction available." });
        }

        const today = new Date();
        const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
        const currentDayOfMonth = today.getDate();

        const averageDailySpending = totalSpent / currentDayOfMonth;
        const projectedSpending = averageDailySpending * daysInMonth;

        if (projectedSpending <= budget.budget) {
            return res.json({ message: "You are on track to stay within your budget." });
        } else {
            const dayOfOverspend = Math.floor(budget.budget / averageDailySpending);
            // Ensure the predicted day is within the current month and after today
            const overspendDay = Math.max(currentDayOfMonth, Math.min(daysInMonth, dayOfOverspend));
            return res.json({ message: `At this rate, you will overspend your budget by the ${overspendDay + 1}th of the month.` });
        }
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
