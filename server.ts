import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from 'url';
import db from './src/server/db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  // --- API Routes ---

  // Get data for a specific month
  app.get("/api/data/:monthKey", (req, res) => {
    const { monthKey } = req.params;
    
    // Ensure month exists
    const month = db.prepare("SELECT * FROM months WHERE month_key = ?").get(monthKey) || { month_key: monthKey, carryover: 0 };
    if (!db.prepare("SELECT 1 FROM months WHERE month_key = ?").get(monthKey)) {
      db.prepare("INSERT INTO months (month_key, carryover) VALUES (?, 0)").run(monthKey);
    }

    const incomes = db.prepare("SELECT * FROM incomes WHERE month_key = ?").all(monthKey);
    const expenses = db.prepare("SELECT * FROM expenses WHERE month_key = ?").all(monthKey);

    res.json({ month, incomes, expenses });
  });

  // Update month carryover
  app.post("/api/month/carryover", (req, res) => {
    const { monthKey, carryover } = req.body;
    db.prepare("UPDATE months SET carryover = ? WHERE month_key = ?").run(carryover, monthKey);
    res.json({ success: true });
  });

  // Income: Add/Update/Delete
  app.post("/api/incomes", (req, res) => {
    const { month_key, title, amount_per_unit, units, is_fixed, installments_total, installments_current } = req.body;
    const result = db.prepare(`
      INSERT INTO incomes (month_key, title, amount_per_unit, units, is_fixed, installments_total, installments_current)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(month_key, title, amount_per_unit, units, is_fixed ? 1 : 0, installments_total || null, installments_current || null);
    res.json({ id: result.lastInsertRowid });
  });

  app.delete("/api/incomes/selected", (req, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) return res.json({ success: true, changes: 0 });
    const placeholders = ids.map(() => '?').join(',');
    const result = db.prepare(`DELETE FROM incomes WHERE id IN (${placeholders})`).run(...ids);
    res.json({ success: true, changes: result.changes });
  });

  app.delete("/api/incomes/bulk/:monthKey", (req, res) => {
    const { monthKey } = req.params;
    console.log(`Bulk deleting incomes for month: ${monthKey}`);
    const result = db.prepare("DELETE FROM incomes WHERE month_key = ?").run(monthKey);
    console.log(`Deleted ${result.changes} incomes.`);
    res.json({ success: true, changes: result.changes });
  });

  app.delete("/api/incomes/:id", (req, res) => {
    db.prepare("DELETE FROM incomes WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.patch("/api/incomes/:id", (req, res) => {
    const { title, amount_per_unit, units, is_fixed, installments_total, installments_current } = req.body;
    
    // Support partial or full update
    if (title !== undefined) {
      db.prepare("UPDATE incomes SET title = ?, amount_per_unit = ?, units = ?, is_fixed = ?, installments_total = ?, installments_current = ? WHERE id = ?")
        .run(title, amount_per_unit, units, is_fixed ? 1 : 0, installments_total || null, installments_current || null, req.params.id);
    } else if (is_fixed !== undefined) {
      db.prepare("UPDATE incomes SET is_fixed = ? WHERE id = ?").run(is_fixed ? 1 : 0, req.params.id);
    }
    
    res.json({ success: true });
  });

  // Expenses: Add/Update/Delete
  app.post("/api/expenses", (req, res) => {
    const { month_key, title, amount, extra_debt, due_date, is_paid, installments_total, installments_current } = req.body;
    const result = db.prepare(`
      INSERT INTO expenses (month_key, title, amount, extra_debt, due_date, is_paid, installments_total, installments_current)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(month_key, title, amount, extra_debt || 0, due_date || null, is_paid ? 1 : 0, installments_total || null, installments_current || null);
    res.json({ id: result.lastInsertRowid });
  });

  app.delete("/api/expenses/bulk/:monthKey", (req, res) => {
    const { monthKey } = req.params;
    console.log(`Bulk deleting expenses for month: ${monthKey}`);
    const result = db.prepare("DELETE FROM expenses WHERE month_key = ?").run(monthKey);
    console.log(`Deleted ${result.changes} expenses.`);
    res.json({ success: true, changes: result.changes });
  });

  app.delete("/api/expenses/selected", (req, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) return res.json({ success: true, changes: 0 });
    const placeholders = ids.map(() => '?').join(',');
    const result = db.prepare(`DELETE FROM expenses WHERE id IN (${placeholders})`).run(...ids);
    res.json({ success: true, changes: result.changes });
  });

  app.patch("/api/expenses/selected-paid", (req, res) => {
    const { ids, is_paid } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) return res.json({ success: true, changes: 0 });
    const placeholders = ids.map(() => '?').join(',');
    const result = db.prepare(`UPDATE expenses SET is_paid = ? WHERE id IN (${placeholders})`).run(is_paid ? 1 : 0, ...ids);
    res.json({ success: true, changes: result.changes });
  });

  app.delete("/api/expenses/:id", (req, res) => {
    db.prepare("DELETE FROM expenses WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.patch("/api/expenses/:id", (req, res) => {
    const { title, amount, extra_debt, due_date, is_paid, installments_total, installments_current } = req.body;
    
    if (title !== undefined) {
      db.prepare(`
        UPDATE expenses SET 
          title = ?, 
          amount = ?, 
          extra_debt = ?, 
          due_date = ?,
          is_paid = ?, 
          installments_total = ?, 
          installments_current = ? 
        WHERE id = ?
      `).run(title, amount, extra_debt || 0, due_date || null, is_paid ? 1 : 0, installments_total || null, installments_current || null, req.params.id);
    } else if (is_paid !== undefined) {
      db.prepare("UPDATE expenses SET is_paid = ? WHERE id = ?").run(is_paid ? 1 : 0, req.params.id);
    }
    
    res.json({ success: true });
  });

  // Clone to next month
  app.post("/api/clone", (req, res) => {
    const { fromMonthKey, toMonthKey } = req.body;
    
    // Only allow cloning from current month
    const now = new Date();
    const currentMonthKey = now.toISOString().slice(0, 7); // yyyy-MM
    if (fromMonthKey !== currentMonthKey) {
      return res.status(403).json({ error: "Only cloning from the current month is allowed" });
    }
    
    // Ensure target month exists
    if (!db.prepare("SELECT 1 FROM months WHERE month_key = ?").get(toMonthKey)) {
      db.prepare("INSERT INTO months (month_key, carryover) VALUES (?, 0)").run(toMonthKey);
    }

    const incomes = db.prepare("SELECT * FROM incomes WHERE month_key = ?").all(fromMonthKey);
    const expenses = db.prepare("SELECT * FROM expenses WHERE month_key = ?").all(fromMonthKey);

    for (const inc of incomes as any[]) {
      // Check if item with same title already exists in target month
      const exists = db.prepare("SELECT 1 FROM incomes WHERE month_key = ? AND title = ?").get(toMonthKey, inc.title);
      if (exists) continue;

      let nextCurrent = inc.installments_current;
      if (inc.installments_current !== null) {
        if (inc.installments_current > 1) {
          nextCurrent = inc.installments_current - 1;
        } else {
          // If 1 or 0, it's the last installment, do not clone
          continue;
        }
      }

      db.prepare(`
        INSERT INTO incomes (month_key, title, amount_per_unit, units, is_fixed, installments_total, installments_current)
        VALUES (?, ?, ?, ?, 0, ?, ?)
      `).run(toMonthKey, inc.title, inc.amount_per_unit, inc.units, inc.installments_total, nextCurrent);
    }

    for (const exp of expenses as any[]) {
      // Check if item with same title already exists in target month
      const exists = db.prepare("SELECT 1 FROM expenses WHERE month_key = ? AND title = ?").get(toMonthKey, exp.title);
      if (exists) continue;

      let nextCurrent = exp.installments_current;
      if (exp.installments_current !== null) {
        if (exp.installments_current > 1) {
          nextCurrent = exp.installments_current - 1;
        } else {
          // If 1 or 0, it's the last installment, do not clone
          continue;
        }
      }

      // Update due date to next month (preserve the day)
      let nextDueDate = exp.due_date;
      if (exp.due_date) {
        try {
          const d = new Date(exp.due_date);
          const nextD = new Date(d.getFullYear(), d.getMonth() + 1, d.getDate());
          // Handle month overflow (e.g., Jan 31 to Feb 31)
          if (nextD.getMonth() !== (d.getMonth() + 1) % 12) {
             nextD.setDate(0); // last day of target month
          }
          nextDueDate = nextD.toISOString().split('T')[0];
        } catch (e) {}
      }

      db.prepare(`
        INSERT INTO expenses (month_key, title, amount, extra_debt, due_date, is_paid, installments_total, installments_current)
        VALUES (?, ?, ?, ?, ?, 0, ?, ?)
      `).run(toMonthKey, exp.title, exp.amount, exp.extra_debt, nextDueDate, exp.installments_total, nextCurrent);
    }

    res.json({ success: true });
  });

  // Reports
  app.get("/api/reports", (req, res) => {
    const months = db.prepare("SELECT * FROM months ORDER BY month_key DESC").all() as any[];
    const reports = months.map((m: any) => {
      if (m.is_archived) {
        return {
          month_key: m.month_key,
          carryover: m.carryover,
          totalIncome: m.summary_income || 0,
          totalPaidExpense: m.summary_paid_expense || 0,
          totalPlannedExpense: m.summary_planned_expense || 0,
          balance: Number(m.carryover) + (m.summary_income || 0) - (m.summary_paid_expense || 0),
          is_archived: true
        };
      }
      const incomes = db.prepare("SELECT amount_per_unit, units FROM incomes WHERE month_key = ?").all(m.month_key) as any[];
      const expenses = db.prepare("SELECT amount, extra_debt, is_paid FROM expenses WHERE month_key = ?").all(m.month_key) as any[];
      
      const totalIncome: number = incomes.reduce((acc: number, inc: any) => acc + (Number(inc.amount_per_unit) * Number(inc.units)), 0);
      const totalPaidExpense: number = expenses.reduce((acc: number, exp: any) => exp.is_paid ? acc + (Number(exp.amount) + Number(exp.extra_debt)) : acc, 0);
      const totalPlannedExpense: number = expenses.reduce((acc: number, exp: any) => acc + (Number(exp.amount) + Number(exp.extra_debt)), 0);
      
      return {
        month_key: m.month_key,
        carryover: m.carryover,
        totalIncome,
        totalPaidExpense,
        totalPlannedExpense,
        balance: Number(m.carryover) + totalIncome - totalPaidExpense,
        is_archived: false
      };
    });
    res.json(reports);
  });

  // Archive a specific month
  app.post("/api/admin/archive/:monthKey", (req, res) => {
    const { monthKey } = req.params;
    
    // 1. Calculate totals
    const incomes = db.prepare("SELECT amount_per_unit, units FROM incomes WHERE month_key = ?").all(monthKey) as any[];
    const expenses = db.prepare("SELECT amount, extra_debt, is_paid FROM expenses WHERE month_key = ?").all(monthKey) as any[];
    
    const totalIncome = incomes.reduce((acc, inc) => acc + (inc.amount_per_unit * inc.units), 0);
    const totalPaidExpense = expenses.reduce((acc, exp) => exp.is_paid ? acc + (exp.amount + (exp.extra_debt || 0)) : acc, 0);
    const totalPlannedExpense = expenses.reduce((acc, exp) => acc + (exp.amount + (exp.extra_debt || 0)), 0);

    // 2. Perform archiving in transaction
    const transaction = db.transaction(() => {
      db.prepare(`
        UPDATE months 
        SET summary_income = ?, summary_paid_expense = ?, summary_planned_expense = ?, is_archived = 1
        WHERE month_key = ?
      `).run(totalIncome, totalPaidExpense, totalPlannedExpense, monthKey);
      db.prepare("DELETE FROM incomes WHERE month_key = ?").run(monthKey);
      db.prepare("DELETE FROM expenses WHERE month_key = ?").run(monthKey);
    });
    
    transaction();
    res.json({ success: true });
  });

  // --- Vite / Frontend Setup ---

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
