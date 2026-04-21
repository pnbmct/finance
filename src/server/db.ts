import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.resolve(__dirname, '../../finance.db');
const db = new Database(dbPath);

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS months (
    month_key TEXT PRIMARY KEY,
    carryover REAL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS incomes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    month_key TEXT NOT NULL,
    title TEXT NOT NULL,
    amount_per_unit REAL NOT NULL,
    units INTEGER DEFAULT 1,
    is_fixed INTEGER DEFAULT 0,
    installments_total INTEGER,
    installments_current INTEGER,
    FOREIGN KEY(month_key) REFERENCES months(month_key)
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    month_key TEXT NOT NULL,
    title TEXT NOT NULL,
    amount REAL NOT NULL,
    extra_debt REAL DEFAULT 0,
    due_date TEXT,
    is_paid INTEGER DEFAULT 0,
    installments_total INTEGER,
    installments_current INTEGER,
    FOREIGN KEY(month_key) REFERENCES months(month_key)
  );
`);

// Migration for existing tables
try {
  db.exec("ALTER TABLE expenses ADD COLUMN extra_debt REAL DEFAULT 0");
} catch (e) {}

try {
  db.exec("ALTER TABLE expenses ADD COLUMN due_date TEXT");
} catch (e) {}

try {
  db.exec("ALTER TABLE incomes ADD COLUMN installments_total INTEGER");
} catch (e) {}

try {
  db.exec("ALTER TABLE incomes ADD COLUMN installments_current INTEGER");
} catch (e) {}

try {
  db.exec("ALTER TABLE months ADD COLUMN summary_income REAL");
} catch (e) {}
try {
  db.exec("ALTER TABLE months ADD COLUMN summary_paid_expense REAL");
} catch (e) {}
try {
  db.exec("ALTER TABLE months ADD COLUMN summary_planned_expense REAL");
} catch (e) {}
try {
  db.exec("ALTER TABLE months ADD COLUMN is_archived INTEGER DEFAULT 0");
} catch (e) {}

export default db;
