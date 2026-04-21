import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { format, addMonths, subMonths, startOfMonth, parseISO, differenceInDays } from 'date-fns';
import { tr, enUS } from 'date-fns/locale';
import { 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Circle, 
  ChevronLeft, 
  ChevronRight, 
  Languages, 
  Wallet, 
  TrendingUp, 
  TrendingDown,
  Lock,
  Unlock,
  AlertCircle,
  BarChart3,
  Copy,
  Edit2,
  X,
  FileText,
  Calendar,
  Eraser,
  CheckSquare,
  Square,
  Bell,
  AlertTriangle,
  Settings,
  ShieldCheck,
  Archive
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import './i18n';

interface Income {
  id: number;
  month_key: string;
  title: string;
  amount_per_unit: number;
  units: number;
  is_fixed: boolean;
  installments_total: number | null;
  installments_current: number | null;
}

interface Expense {
  id: number;
  month_key: string;
  title: string;
  amount: number;
  extra_debt: number;
  due_date: string | null;
  is_paid: boolean;
  installments_total: number | null;
  installments_current: number | null;
}

interface MonthData {
  month_key: string;
  carryover: number;
  is_archived?: boolean;
}

interface ReportData {
  month_key: string;
  carryover: number;
  totalIncome: number;
  totalPaidExpense: number;
  totalPlannedExpense: number;
  balance: number;
  is_archived?: boolean;
}

export default function App() {
  const { t, i18n } = useTranslation();
  const [currentDate, setCurrentDate] = useState(new Date());
  const dateLocale = i18n.language === 'tr' ? tr : enUS;
  const monthKey = format(currentDate, 'yyyy-MM');
  
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [monthData, setMonthData] = useState<MonthData>({ month_key: monthKey, carryover: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [reports, setReports] = useState<ReportData[]>([]);
  const [showReports, setShowReports] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  // Selection states
  const [selectedIncomes, setSelectedIncomes] = useState<Set<number>>(new Set());
  const [selectedExpenses, setSelectedExpenses] = useState<Set<number>>(new Set());

  // Form states
  const [showIncomeForm, setShowIncomeForm] = useState(false);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [editingIncomeId, setEditingIncomeId] = useState<number | null>(null);
  const [editingExpenseId, setEditingExpenseId] = useState<number | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    show: boolean;
    message: string;
    confirmText?: string;
    onSafeConfirm: () => void;
  }>({ show: false, message: '', onSafeConfirm: () => {} });
  
  const [newIncome, setNewIncome] = useState({ 
    title: '', 
    amount: 0, 
    units: 1,
    total_installments: '',
    current_installment: ''
  });
  const [newExpense, setNewExpense] = useState({ 
    title: '', 
    amount: 0, 
    extra_debt: 0,
    due_date: '',
    total_installments: '', 
    current_installment: '' 
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/data/${monthKey}`);
      const data = await res.json();
      setIncomes(data.incomes);
      setExpenses(data.expenses);
      setMonthData(data.month);
      setSelectedIncomes(new Set());
      setSelectedExpenses(new Set());
    } catch (error) {
      console.error("Failed to fetch data", error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchReports = async () => {
    try {
      const res = await fetch('/api/reports');
      const data = await res.json();
      setReports(data);
    } catch (error) {
      console.error("Failed to fetch reports", error);
    }
  };

  useEffect(() => {
    fetchData();
  }, [monthKey]);

  const toggleLanguage = () => {
    i18n.changeLanguage(i18n.language === 'tr' ? 'en' : 'tr');
  };

  const handlePrevMonth = () => setCurrentDate(subMonths(currentDate, 1));
  const handleNextMonth = () => {
    const nextMonth = addMonths(currentDate, 1);
    const limitDate = addMonths(new Date(), 1);
    if (nextMonth > limitDate) return;
    setCurrentDate(nextMonth);
  };

  const askConfirm = (message: string, onSafeConfirm: () => void, confirmText?: string) => {
    setConfirmDialog({ show: true, message, onSafeConfirm, confirmText });
  };

  // --- Income Handlers ---
  const saveIncome = async () => {
    if (!newIncome.title || newIncome.amount <= 0) return;
    
    const payload = {
      month_key: monthKey,
      title: newIncome.title,
      amount_per_unit: newIncome.amount,
      units: newIncome.units,
      is_fixed: false,
      installments_total: parseInt(newIncome.total_installments) || null,
      installments_current: parseInt(newIncome.current_installment) || null
    };

    if (editingIncomeId) {
      await fetch(`/api/incomes/${editingIncomeId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } else {
      await fetch('/api/incomes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }
    
    setNewIncome({ title: '', amount: 0, units: 1, total_installments: '', current_installment: '' });
    setEditingIncomeId(null);
    setShowIncomeForm(false);
    fetchData();
  };

  const startEditIncome = (inc: Income) => {
    setNewIncome({ 
      title: inc.title, 
      amount: inc.amount_per_unit, 
      units: inc.units,
      total_installments: inc.installments_total?.toString() || '',
      current_installment: inc.installments_current?.toString() || ''
    });
    setEditingIncomeId(inc.id);
    setShowIncomeForm(true);
  };

  const deleteIncome = async (id: number) => {
    askConfirm(t('confirm_delete'), async () => {
      await fetch(`/api/incomes/${id}`, { method: 'DELETE' });
      fetchData();
      setConfirmDialog(p => ({ ...p, show: false }));
    }, t('delete'));
  };

  const deleteSelectedIncomes = async () => {
    if (selectedIncomes.size === 0) return;
    askConfirm(t('confirm_delete_selected'), async () => {
      const ids = Array.from(selectedIncomes);
      await fetch('/api/incomes/selected', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids })
      });
      fetchData();
      setConfirmDialog(p => ({ ...p, show: false }));
    }, t('delete'));
  };

  const toggleIncomeFixed = async (id: number, current: boolean) => {
    await fetch(`/api/incomes/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_fixed: !current })
    });
    fetchData();
  };

  const toggleSelectIncome = (id: number, isFixed: boolean) => {
    if (isFixed) return;
    const next = new Set(selectedIncomes);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIncomes(next);
  };

  const selectAllIncomes = () => {
    const selectable = incomes.filter(inc => !inc.is_fixed);
    if (selectedIncomes.size === selectable.length) {
      setSelectedIncomes(new Set());
    } else {
      setSelectedIncomes(new Set(selectable.map(inc => inc.id)));
    }
  };

  // --- Expense Handlers ---
  const saveExpense = async () => {
    if (!newExpense.title || newExpense.amount <= 0) return;
    
    const payload = {
      month_key: monthKey,
      title: newExpense.title,
      amount: newExpense.amount,
      extra_debt: newExpense.extra_debt,
      due_date: newExpense.due_date || null,
      is_paid: false,
      installments_total: parseInt(newExpense.total_installments) || null,
      installments_current: parseInt(newExpense.current_installment) || null
    };

    if (editingExpenseId) {
      await fetch(`/api/expenses/${editingExpenseId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } else {
      await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }
    
    setNewExpense({ title: '', amount: 0, extra_debt: 0, due_date: '', total_installments: '', current_installment: '' });
    setEditingExpenseId(null);
    setShowExpenseForm(false);
    fetchData();
  };

  const startEditExpense = (exp: Expense) => {
    setNewExpense({ 
      title: exp.title, 
      amount: exp.amount, 
      extra_debt: exp.extra_debt || 0,
      due_date: exp.due_date || '',
      total_installments: exp.installments_total?.toString() || '', 
      current_installment: exp.installments_current?.toString() || '' 
    });
    setEditingExpenseId(exp.id);
    setShowExpenseForm(true);
  };

  const deleteExpense = async (id: number) => {
    askConfirm(t('confirm_delete'), async () => {
      await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
      fetchData();
      setConfirmDialog(p => ({ ...p, show: false }));
    }, t('delete'));
  };

  const deleteSelectedExpenses = async () => {
    if (selectedExpenses.size === 0) return;
    askConfirm(t('confirm_delete_selected'), async () => {
      const ids = Array.from(selectedExpenses);
      await fetch('/api/expenses/selected', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids })
      });
      fetchData();
      setConfirmDialog(p => ({ ...p, show: false }));
    }, t('delete'));
  };

  const markSelectedExpensesAsPaid = async (isPaid: boolean) => {
    if (selectedExpenses.size === 0) return;
    askConfirm(t(isPaid ? 'confirm_mark_paid' : 'confirm_mark_unpaid'), async () => {
      const ids = Array.from(selectedExpenses);
      await fetch('/api/expenses/selected-paid', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, is_paid: isPaid })
      });
      fetchData();
      setConfirmDialog(p => ({ ...p, show: false }));
    }, t('save'));
  };

  const archiveMonth = async (mKey: string) => {
    askConfirm(t('archive_confirm'), async () => {
      await fetch(`/api/admin/archive/${mKey}`, { method: 'POST' });
      fetchReports();
      if (mKey === monthKey) fetchData();
      setConfirmDialog(p => ({ ...p, show: false }));
    }, t('archive_data'));
  };

  const toggleExpensePaid = async (id: number, current: boolean) => {
    await fetch(`/api/expenses/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_paid: !current })
    });
    fetchData();
  };

  const toggleSelectExpense = (id: number) => {
    const next = new Set(selectedExpenses);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedExpenses(next);
  };

  const selectAllExpenses = () => {
    if (selectedExpenses.size === expenses.length) {
      setSelectedExpenses(new Set());
    } else {
      setSelectedExpenses(new Set(expenses.map(exp => exp.id)));
    }
  };

  // --- Common Handlers ---
  const updateCarryover = async (val: number) => {
    await fetch('/api/month/carryover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ monthKey, carryover: val })
    });
    setMonthData(prev => ({ ...prev, carryover: val }));
  };

  const syncCarryover = async () => {
    const prevMonthKey = format(subMonths(currentDate, 1), 'yyyy-MM');
    try {
      const res = await fetch(`/api/data/${prevMonthKey}`);
      const data = await res.json();
      const prevTotalIncome = data.incomes.reduce((acc: number, inc: any) => acc + (inc.amount_per_unit * inc.units), 0);
      const prevTotalPaidExpenses = data.expenses.reduce((acc: number, exp: any) => exp.is_paid ? acc + (exp.amount + (exp.extra_debt || 0)) : acc, 0);
      const prevBalance = data.month.carryover + prevTotalIncome - prevTotalPaidExpenses;
      await updateCarryover(prevBalance);
    } catch (error) {
      console.error("Failed to sync carryover", error);
    }
  };

  const cloneToNextMonth = async () => {
    askConfirm(t('clone_next') + "?", async () => {
      const nextMonthKey = format(addMonths(currentDate, 1), 'yyyy-MM');
      try {
        await fetch('/api/clone', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fromMonthKey: monthKey, toMonthKey: nextMonthKey })
        });
        alert(t('clone_success'));
      } catch (error) {
        console.error("Failed to clone", error);
      }
      setConfirmDialog(p => ({ ...p, show: false }));
    }, t('save'));
  };

  const totalIncome = useMemo(() => {
    return incomes.reduce((acc, inc) => acc + (inc.amount_per_unit * inc.units), 0);
  }, [incomes]);

  const totalPaidExpenses = useMemo(() => {
    return expenses.reduce((acc, exp) => exp.is_paid ? acc + (exp.amount + (exp.extra_debt || 0)) : acc, 0);
  }, [expenses]);

  const totalPlannedExpenses = useMemo(() => {
    return expenses.reduce((acc, exp) => acc + (exp.amount + (exp.extra_debt || 0)), 0);
  }, [expenses]);

  const currentBalance = useMemo(() => {
    return monthData.carryover + totalIncome - totalPaidExpenses;
  }, [monthData.carryover, totalIncome, totalPaidExpenses]);

  const potentialBalance = useMemo(() => {
    return monthData.carryover + totalIncome - totalPlannedExpenses;
  }, [monthData.carryover, totalIncome, totalPlannedExpenses]);

  const getDueDateStatus = (dateStr: string | null) => {
    if (!dateStr) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Normalize today
    const dueDate = parseISO(dateStr);
    const diff = differenceInDays(dueDate, today);
    
    if (diff <= 3 && diff >= 0) return 'warning';
    if (diff < 0) return 'overdue';
    return 'normal';
  };

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 font-sans p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex items-center justify-between w-full md:w-auto">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-neutral-950 flex items-center gap-2">
                <Wallet className="text-blue-600" />
                {t('app_name')}
              </h1>
              <p className="text-neutral-500 text-sm mt-1">
                {t('current_month_info')}
                {!!monthData.is_archived && <span className="ml-2 px-2 py-0.5 bg-neutral-200 text-neutral-600 text-[10px] rounded-full uppercase font-bold">{t('archived')}</span>}
              </p>
            </div>
            <div className="md:hidden flex gap-2">
               <button onClick={() => { fetchReports(); setShowAdmin(true); }} className="p-2 bg-neutral-100 rounded-xl"><ShieldCheck size={20} /></button>
               <button onClick={() => { fetchReports(); setShowReports(true); }} className="p-2 bg-neutral-100 rounded-xl"><BarChart3 size={20} /></button>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-2xl shadow-sm border border-neutral-100">
            <div className="flex items-center gap-2 pr-2 border-r border-neutral-100">
              <button 
                onClick={handlePrevMonth}
                className="p-2 hover:bg-neutral-50 rounded-xl transition-colors"
              >
                <ChevronLeft size={20} />
              </button>
              <div className="px-2 font-semibold min-w-32 text-center text-sm md:text-base">
                {format(currentDate, 'MMMM yyyy', { locale: dateLocale })} 
              </div>
              <button 
                onClick={handleNextMonth}
                className="p-2 hover:bg-neutral-50 rounded-xl transition-colors disabled:opacity-20"
                disabled={format(currentDate, 'yyyy-MM') === format(addMonths(new Date(), 1), 'yyyy-MM')}
              >
                <ChevronRight size={20} />
              </button>
            </div>
            
            <button 
              onClick={cloneToNextMonth}
              className="p-2 text-neutral-500 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors disabled:opacity-20 disabled:cursor-not-allowed"
              title={t('clone_next')}
              disabled={format(currentDate, 'yyyy-MM') !== format(new Date(), 'yyyy-MM')}
            >
              <Copy size={20} />
            </button>

            <button 
              onClick={() => { fetchReports(); setShowReports(true); }}
              className="p-2 text-neutral-500 hover:text-purple-600 hover:bg-purple-50 rounded-xl transition-colors hidden md:block"
              title={t('reports')}
            >
              <BarChart3 size={20} />
            </button>

            <button 
              onClick={() => { fetchReports(); setShowAdmin(true); }}
              className="p-2 text-neutral-500 hover:text-orange-600 hover:bg-orange-50 rounded-xl transition-colors"
              title={t('management')}
            >
              <ShieldCheck size={20} />
            </button>

            <div className="w-px h-6 bg-neutral-200 mx-1" />
            
            <button 
              onClick={toggleLanguage}
              className="px-3 py-1 bg-neutral-100 hover:bg-neutral-200 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-2 transition-colors"
            >
              <Languages size={14} />
              {i18n.language === 'tr' ? 'EN' : 'TR'}
            </button>
          </div>
        </header>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <motion.div 
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white p-6 rounded-3xl shadow-sm border border-neutral-100 flex flex-col justify-between"
          >
            <span className="text-neutral-500 text-xs font-semibold uppercase tracking-wider mb-2 flex items-center gap-2">
              <TrendingUp size={14} className="text-blue-500" />
              {t('carryover')}
            </span>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center flex-1">
                <input 
                  type="number"
                  value={monthData.carryover}
                  onChange={(e) => updateCarryover(parseFloat(e.target.value) || 0)}
                  className="text-2xl font-bold bg-transparent border-b border-dashed border-neutral-200 focus:border-blue-500 focus:outline-none w-full"
                />
                <span className="ml-2 font-semibold">₺</span>
              </div>
              <button 
                onClick={syncCarryover}
                title="Sync from previous month"
                className="p-1.5 text-neutral-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
              >
                <motion.div whileHover={{ rotate: 180 }} transition={{ duration: 0.5 }}>
                  <TrendingUp size={18} />
                </motion.div>
              </button>
            </div>
          </motion.div>

          <motion.div 
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white p-6 rounded-3xl shadow-sm border border-neutral-100 flex flex-col justify-between"
          >
            <span className="text-neutral-500 text-xs font-semibold uppercase tracking-wider mb-2 flex items-center gap-2">
              <Plus size={14} className="text-green-500" />
              {t('total_income')}
            </span>
            <div className="flex items-end gap-1">
              <span className="text-3xl font-bold text-neutral-900">{totalIncome.toLocaleString()}</span>
              <span className="mb-1.5 font-semibold text-neutral-500">₺</span>
            </div>
          </motion.div>

          <motion.div 
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-blue-600 p-6 rounded-3xl shadow-lg shadow-blue-200 flex flex-col justify-between text-white"
          >
            <span className="text-blue-100 text-xs font-semibold uppercase tracking-wider mb-2 flex items-center gap-2">
              <Wallet size={14} />
              {t('balance')}
            </span>
            <div className="flex items-end gap-1">
              <span className="text-3xl font-bold">{currentBalance.toLocaleString()}</span>
              <span className="mb-1.5 font-semibold text-blue-200">₺</span>
            </div>
          </motion.div>
        </div>

        {/* Main Content Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          
          {/* Income Section */}
          <section>
            <div className="flex items-center justify-between mb-4 px-2">
              <div className="flex items-center gap-3">
                <button 
                  onClick={selectAllIncomes}
                  className="p-1 text-neutral-400 hover:text-blue-600 transition-colors"
                  title="Select All"
                >
                  {selectedIncomes.size === incomes.filter(i => !i.is_fixed).length && incomes.filter(i => !i.is_fixed).length > 0 ? <CheckSquare size={20} /> : <Square size={20} />}
                </button>
                <h2 className="text-xl font-bold flex items-center gap-2 text-neutral-800">
                  {t('incomes')}
                  <span className="text-xs font-normal text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-full">{incomes.length}</span>
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {selectedIncomes.size > 0 && (
                  <button 
                    onClick={deleteSelectedIncomes}
                    className="flex items-center gap-2 px-3 py-1.5 bg-red-50 text-red-600 rounded-xl text-xs font-bold hover:bg-red-100 transition-colors"
                  >
                    <Trash2 size={14} />
                    {t('delete_selected')} ({selectedIncomes.size})
                  </button>
                )}
                <button 
                  onClick={() => { setEditingIncomeId(null); setNewIncome({title:'', amount:0, units:1, total_installments:'', current_installment:''}); setShowIncomeForm(!showIncomeForm); }}
                  className="p-2 bg-green-50 text-green-600 hover:bg-green-100 rounded-xl transition-all active:scale-95 disabled:opacity-30 disabled:grayscale"
                  disabled={monthData.is_archived}
                >
                  <Plus size={20} />
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <AnimatePresence>
                {showIncomeForm && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden mb-4"
                  >
                    <div className="bg-white p-4 rounded-2xl border-2 border-green-100 flex flex-col gap-3 shadow-md">
                      <h4 className="text-xs font-bold uppercase text-green-600">{editingIncomeId ? t('edit') : t('add_income')}</h4>
                      <input 
                        placeholder={t('title')}
                        value={newIncome.title}
                        onChange={e => setNewIncome({...newIncome, title: e.target.value})}
                        className="w-full p-2 bg-neutral-50 rounded-lg outline-none focus:ring-1 ring-green-200"
                      />
                      <div className="flex gap-2">
                        <div className="w-1/2">
                          <label className="text-[10px] font-bold text-neutral-400 ml-1 uppercase">{t('unit_price')}</label>
                          <input 
                            type="number"
                            value={newIncome.amount || ''}
                            onChange={e => setNewIncome({...newIncome, amount: parseFloat(e.target.value) || 0})}
                            className="w-full p-2 bg-neutral-50 rounded-lg outline-none"
                          />
                        </div>
                        <div className="w-1/2">
                          <label className="text-[10px] font-bold text-neutral-400 ml-1 uppercase">{t('units')}</label>
                          <input 
                            type="number"
                            value={newIncome.units || ''}
                            onChange={e => setNewIncome({...newIncome, units: parseInt(e.target.value) || 1})}
                            className="w-full p-2 bg-neutral-50 rounded-lg outline-none"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <div className="w-1/2">
                          <label className="text-[10px] font-bold text-neutral-400 ml-1 uppercase">{t('total')} {t('installments')}</label>
                          <input 
                            type="number"
                            value={newIncome.total_installments}
                            onChange={e => setNewIncome({...newIncome, total_installments: e.target.value})}
                            className="w-full p-2 bg-neutral-50 rounded-lg outline-none"
                          />
                        </div>
                        <div className="w-1/2">
                          <label className="text-[10px] font-bold text-neutral-400 ml-1 uppercase">{t('current')} {t('installments')}</label>
                          <input 
                            type="number"
                            value={newIncome.current_installment}
                            onChange={e => setNewIncome({...newIncome, current_installment: e.target.value})}
                            className="w-full p-2 bg-neutral-50 rounded-lg outline-none"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2 justify-end mt-2">
                        <button onClick={() => { setShowIncomeForm(false); setEditingIncomeId(null); }} className="px-4 py-2 text-sm text-neutral-500 hover:text-neutral-700">{t('cancel')}</button>
                        <button onClick={saveIncome} className="px-6 py-2 bg-green-600 text-white rounded-xl text-sm font-bold shadow-lg shadow-green-100">{t('save')}</button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {incomes.map((inc) => (
                <motion.div 
                  key={inc.id}
                  layout
                  className={cn(
                    "bg-white p-4 rounded-2xl border border-neutral-100 flex items-center justify-between shadow-sm group",
                    inc.is_fixed && "border-l-4 border-l-blue-500"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => toggleSelectIncome(inc.id, inc.is_fixed)}
                      className={cn(
                        "p-1 rounded transition-colors",
                        inc.is_fixed ? "opacity-20 cursor-not-allowed" : (selectedIncomes.has(inc.id) ? "text-blue-600" : "text-neutral-300 hover:text-neutral-400")
                      )}
                      disabled={inc.is_fixed}
                    >
                      {selectedIncomes.has(inc.id) ? <CheckSquare size={18} /> : <Square size={18} />}
                    </button>
                    <div className="flex items-center gap-4">
                      <button 
                        onClick={() => toggleIncomeFixed(inc.id, inc.is_fixed)}
                        className={cn(
                          "p-2 rounded-xl transition-colors",
                          inc.is_fixed ? "bg-blue-50 text-blue-600" : "bg-neutral-50 text-neutral-300 hover:text-neutral-400"
                        )}
                        title={t('is_fixed')}
                      >
                        {inc.is_fixed ? <Lock size={18} /> : <Unlock size={18} />}
                      </button>
                      <div>
                        <h3 className="font-semibold text-neutral-900">{inc.title}</h3>
                        <div className="flex items-center gap-2">
                           <p className="text-xs text-neutral-400">
                            {inc.units} {t('units')} × {inc.amount_per_unit}₺
                          </p>
                          {inc.installments_total && (
                            <span className="text-[10px] px-1.5 py-0.5 bg-neutral-100 rounded text-neutral-500 font-bold">
                              {inc.installments_current}/{inc.installments_total}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-neutral-900">{(inc.amount_per_unit * inc.units).toLocaleString()}₺</span>
                    <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => startEditIncome(inc)}
                        className="p-1.5 text-neutral-400 hover:text-blue-500 transition-colors"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => deleteIncome(inc.id)}
                        className="p-1.5 text-neutral-400 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
              
              {incomes.length === 0 && (
                <div className="border-2 border-dashed border-neutral-200 rounded-3xl p-10 text-center text-neutral-400">
                  <p className="text-sm">{t('planned')}</p>
                </div>
              )}
            </div>
          </section>

          {/* Expense Section */}
          <section>
             <div className="flex items-center justify-between mb-4 px-2">
              <div className="flex items-center gap-3">
                <button 
                  onClick={selectAllExpenses}
                  className="p-1 text-neutral-400 hover:text-blue-600 transition-colors"
                  title="Select All"
                >
                  {selectedExpenses.size === expenses.length && expenses.length > 0 ? <CheckSquare size={20} /> : <Square size={20} />}
                </button>
                <h2 className="text-xl font-bold flex items-center gap-2 text-neutral-800">
                  {t('expenses')}
                  <span className="text-xs font-normal text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-full">{expenses.length}</span>
                </h2>
              </div>
              <div className="flex items-center gap-2">
                 {selectedExpenses.size > 0 && (
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={() => markSelectedExpensesAsPaid(true)}
                      className="flex items-center gap-2 px-3 py-1.5 bg-green-50 text-green-600 rounded-xl text-xs font-bold hover:bg-green-100 transition-colors"
                    >
                      <CheckCircle2 size={14} />
                      {t('mark_paid')}
                    </button>
                    <button 
                      onClick={() => markSelectedExpensesAsPaid(false)}
                      className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-xl text-xs font-bold hover:bg-blue-100 transition-colors"
                    >
                      <Circle size={14} />
                      {t('mark_unpaid')}
                    </button>
                    <button 
                      onClick={deleteSelectedExpenses}
                      className="flex items-center gap-2 px-3 py-1.5 bg-red-50 text-red-600 rounded-xl text-xs font-bold hover:bg-red-100 transition-colors"
                    >
                      <Trash2 size={14} />
                      {t('delete_selected')} ({selectedExpenses.size})
                    </button>
                  </div>
                )}
                <button 
                  onClick={() => { setEditingExpenseId(null); setNewExpense({title:'', amount:0, extra_debt: 0, due_date: '', total_installments:'', current_installment:''}); setShowExpenseForm(!showExpenseForm); }}
                  className="p-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-xl transition-all active:scale-95 disabled:opacity-30 disabled:grayscale"
                  disabled={monthData.is_archived}
                >
                  <Plus size={20} />
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <AnimatePresence>
                {showExpenseForm && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden mb-4"
                  >
                    <div className="bg-white p-4 rounded-2xl border-2 border-red-100 flex flex-col gap-3 shadow-md">
                      <h4 className="text-xs font-bold uppercase text-red-600">{editingExpenseId ? t('edit') : t('add_expense')}</h4>
                      <input 
                        placeholder={t('title')}
                        value={newExpense.title}
                        onChange={e => setNewExpense({...newExpense, title: e.target.value})}
                        className="w-full p-2 bg-neutral-50 rounded-lg outline-none focus:ring-1 ring-red-200"
                      />
                      <div className="flex gap-2">
                        <div className="w-1/2">
                          <label className="text-[10px] font-bold text-neutral-400 ml-1 uppercase">{t('amount')}</label>
                          <input 
                            type="number"
                            value={newExpense.amount || ''}
                            onChange={e => setNewExpense({...newExpense, amount: parseFloat(e.target.value) || 0})}
                            className="w-full p-2 bg-neutral-50 rounded-lg outline-none"
                          />
                        </div>
                        <div className="w-1/2">
                          <label className="text-[10px] font-bold text-neutral-400 ml-1 uppercase text-red-400">{t('extra_debt')}</label>
                          <input 
                            type="number"
                            value={newExpense.extra_debt || ''}
                            onChange={e => setNewExpense({...newExpense, extra_debt: parseFloat(e.target.value) || 0})}
                            className="w-full p-2 bg-red-50/50 rounded-lg outline-none"
                          />
                        </div>
                      </div>
                      <div className="flex flex-col">
                        <label className="text-[10px] font-bold text-neutral-400 ml-1 uppercase">{t('due_date')}</label>
                        <input 
                          type="date"
                          value={newExpense.due_date}
                          onChange={e => setNewExpense({...newExpense, due_date: e.target.value})}
                          className="w-full p-2 bg-neutral-50 rounded-lg outline-none"
                        />
                      </div>
                      <div className="flex gap-2">
                        <div className="w-1/2">
                          <label className="text-[10px] font-bold text-neutral-400 ml-1 uppercase">{t('total')} {t('installments')}</label>
                          <input 
                            type="number"
                            value={newExpense.total_installments}
                            onChange={e => setNewExpense({...newExpense, total_installments: e.target.value})}
                            className="w-full p-2 bg-neutral-50 rounded-lg outline-none"
                          />
                        </div>
                        <div className="w-1/2">
                          <label className="text-[10px] font-bold text-neutral-400 ml-1 uppercase">{t('current')} {t('installments')}</label>
                          <input 
                            type="number"
                            value={newExpense.current_installment}
                            onChange={e => setNewExpense({...newExpense, current_installment: e.target.value})}
                            className="w-full p-2 bg-neutral-50 rounded-lg outline-none"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2 justify-end mt-2">
                        <button onClick={() => { setShowExpenseForm(false); setEditingExpenseId(null); }} className="px-4 py-2 text-sm text-neutral-500 hover:text-neutral-700">{t('cancel')}</button>
                        <button onClick={saveExpense} className="px-6 py-2 bg-red-600 text-white rounded-xl text-sm font-bold shadow-lg shadow-red-100">{t('save')}</button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {expenses.map((exp) => {
                const status = getDueDateStatus(exp.due_date);
                return (
                  <motion.div 
                    key={exp.id}
                    layout
                    className={cn(
                      "bg-white p-4 rounded-2xl border border-neutral-100 flex items-center justify-between shadow-sm group transition-all relative overflow-hidden",
                      exp.is_paid && "bg-neutral-50 border-transparent shadow-none",
                      !exp.is_paid && status === 'warning' && "border-amber-400 bg-amber-50/20",
                      !exp.is_paid && status === 'overdue' && "border-red-400 bg-red-50/20"
                    )}
                  >
                    <div className="flex items-center gap-3">
                       <button 
                        onClick={() => toggleSelectExpense(exp.id)}
                        className={cn(
                          "p-1 rounded transition-colors",
                          selectedExpenses.has(exp.id) ? "text-blue-600" : "text-neutral-300 hover:text-neutral-400"
                        )}
                      >
                        {selectedExpenses.has(exp.id) ? <CheckSquare size={18} /> : <Square size={18} />}
                      </button>
                      <div className="flex items-center gap-4">
                        <button 
                          onClick={() => toggleExpensePaid(exp.id, exp.is_paid)}
                          className={cn(
                            "p-1 rounded-full transition-colors",
                            exp.is_paid ? "text-green-500" : "text-neutral-300 hover:text-neutral-400"
                          )}
                        >
                          {exp.is_paid ? <CheckCircle2 size={24} /> : <Circle size={24} />}
                        </button>
                        <div>
                          <h3 className={cn("font-semibold", exp.is_paid ? "text-neutral-400 line-through" : "text-neutral-900")}>
                            {exp.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-2">
                            {exp.installments_total && (
                              <span className="text-[10px] px-1.5 py-0.5 bg-neutral-100 rounded text-neutral-500 font-bold">
                                {exp.installments_current}/{exp.installments_total}
                              </span>
                            )}
                            {exp.extra_debt > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 bg-red-50 text-red-500 font-bold">
                                +{exp.extra_debt}₺
                              </span>
                            )}
                            {exp.due_date && (
                               <div className="flex items-center gap-2">
                                 <span className={cn(
                                   "text-[10px] flex items-center gap-1 font-bold",
                                   exp.is_paid ? "text-neutral-300" : (status === 'warning' ? 'text-amber-600' : (status === 'overdue' ? 'text-red-600' : 'text-neutral-400'))
                                 )}>
                                   <Calendar size={10} />
                                   {format(parseISO(exp.due_date), 'dd.MM')}
                                 </span>
                                 {!exp.is_paid && (status === 'warning' || status === 'overdue') && (
                                   <motion.div
                                     animate={status === 'overdue' ? {
                                       scale: [1, 1.4, 1],
                                       rotate: [-10, 10, -10, 10, 0],
                                       opacity: [1, 0.4, 1]
                                     } : { 
                                       scale: [1, 1.2, 1],
                                       opacity: [1, 0.5, 1] 
                                     }}
                                     transition={{ 
                                       duration: status === 'overdue' ? 0.8 : 1.5, 
                                       repeat: Infinity,
                                       ease: "easeInOut"
                                     }}
                                     className={cn(
                                       "p-1 rounded-full",
                                       status === 'warning' ? "text-amber-500" : "text-red-500"
                                     )}
                                   >
                                     {status === 'overdue' ? (
                                       <AlertTriangle size={14} fill="currentColor" />
                                     ) : (
                                       <Bell size={12} fill="currentColor" />
                                     )}
                                   </motion.div>
                                 )}
                               </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={cn("font-bold", exp.is_paid ? "text-neutral-400" : "text-neutral-900")}>
                        {(exp.amount + (exp.extra_debt || 0)).toLocaleString()}₺
                      </span>
                      <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => startEditExpense(exp)}
                          className="p-1.5 text-neutral-400 hover:text-blue-500 transition-colors"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button 
                          onClick={() => deleteExpense(exp.id)}
                          className="p-1.5 text-neutral-400 hover:text-red-500 transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}

              {expenses.length === 0 && (
                <div className="border-2 border-dashed border-neutral-200 rounded-3xl p-10 text-center text-neutral-400">
                  <p className="text-sm">{t('planned')}</p>
                </div>
              )}
            </div>
          </section>
        </div>
        
        {/* Carryover Tip */}
        <div className="mt-12 p-6 bg-white rounded-3xl border border-neutral-100 flex items-start gap-4 shadow-sm">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
            <AlertCircle size={24} />
          </div>
          <div className="flex-1">
            <h4 className="font-bold text-neutral-900 mb-2">{t('next_month_info')}</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-neutral-50/50 p-3 rounded-2xl">
                <p className="text-[10px] font-bold text-neutral-400 uppercase mb-1">{t('total_income')}</p>
                <p className="font-bold text-neutral-900 font-mono">{(monthData.carryover + totalIncome).toLocaleString()}₺</p>
              </div>
              <div className="bg-neutral-50/50 p-3 rounded-2xl">
                <p className="text-[10px] font-bold text-neutral-400 uppercase mb-1">{t('total_planned')}</p>
                <p className="font-bold text-neutral-900 font-mono">{(totalPlannedExpenses).toLocaleString()}₺</p>
              </div>
              <div className="bg-blue-50/50 p-3 rounded-2xl border border-blue-100">
                <p className="text-[10px] font-bold text-blue-400 uppercase mb-1">{t('balance')} ({t('planned')})</p>
                <p className="font-bold text-blue-700 font-mono">{(potentialBalance).toLocaleString()}₺</p>
              </div>
            </div>
            <p className="text-[10px] text-neutral-400 mt-3 italic">
              * Bu ayki tüm ödemeler yapılsa bile elde kalması beklenen tahmini tutarı gösterir.
            </p>
          </div>
        </div>
      </div>

      {/* Reports Modal */}
      <AnimatePresence>
        {showReports && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-10">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setShowReports(false)}
              className="absolute inset-0 bg-neutral-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-4xl max-h-[85vh] rounded-[32px] shadow-2xl relative overflow-hidden flex flex-col"
            >
              <div className="p-6 md:p-8 border-b border-neutral-100 flex items-center justify-between">
                <div className="flex items-center gap-3 text-neutral-900">
                  <BarChart3 className="text-purple-600" />
                  <h2 className="text-2xl font-bold">{t('reports')}</h2>
                </div>
                <button 
                  onClick={() => setShowReports(false)}
                  className="p-2 hover:bg-neutral-100 rounded-xl transition-colors"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 md:p-8">
                <div className="grid grid-cols-1 gap-4">
                  {reports.map((rep, idx) => (
                    <div 
                      key={rep.month_key} 
                      className={cn(
                        "p-5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:border-purple-200",
                        idx === 0 ? "border-purple-600 bg-purple-50/30" : "border-neutral-100 bg-white"
                      )}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-white border border-neutral-100 flex items-center justify-center font-bold text-neutral-900 shadow-sm">
                          {rep.month_key.split('-')[1]}
                        </div>
                        <div>
                          <h4 className="font-bold text-neutral-900">{format(parseISO(rep.month_key + '-01'), 'MMMM yyyy', { locale: dateLocale })}</h4>
                          <span className="text-[10px] font-bold uppercase text-neutral-400 tracking-wider">Carryover: <span className="text-neutral-900">{rep.carryover}₺</span></span>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-10">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold uppercase text-neutral-400 mb-1">{t('incomes')}</span>
                          <span className="font-bold text-green-600">{rep.totalIncome.toLocaleString()}₺</span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold uppercase text-neutral-400 mb-1">{t('total_paid')}</span>
                          <span className="font-bold text-red-600">{rep.totalPaidExpense.toLocaleString()}₺</span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold uppercase text-neutral-400 mb-1">{t('total_planned')}</span>
                          <span className="font-bold text-neutral-900">{rep.totalPlannedExpense.toLocaleString()}₺</span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold uppercase text-neutral-400 mb-1">{t('balance')}</span>
                          <span className="font-bold text-blue-600 font-mono">{rep.balance.toLocaleString()}₺</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Modal */}
      <AnimatePresence>
        {showAdmin && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-10">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setShowAdmin(false)}
              className="absolute inset-0 bg-neutral-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-4xl max-h-[85vh] rounded-[32px] shadow-2xl relative overflow-hidden flex flex-col"
            >
              <div className="p-6 md:p-8 border-b border-neutral-100 flex items-center justify-between">
                <div className="flex items-center gap-3 text-neutral-900">
                  <ShieldCheck className="text-orange-600" />
                  <h2 className="text-2xl font-bold">{t('management')}</h2>
                </div>
                <button 
                  onClick={() => setShowAdmin(false)}
                  className="p-2 hover:bg-neutral-100 rounded-xl transition-colors"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 md:p-8">
                <div className="bg-orange-50 p-6 rounded-2xl mb-8 flex gap-4">
                  <AlertCircle className="text-orange-600 shrink-0" size={24} />
                  <div>
                    <h4 className="font-bold text-orange-950 mb-1">{t('archive_warning')}</h4>
                    <p className="text-sm text-orange-900/70">{t('data_retention_info')}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {reports.map((rep) => {
                    const monthDate = parseISO(rep.month_key + '-01');
                    const prevMonth = subMonths(new Date(), 1);
                    const isArchivable = monthDate < startOfMonth(prevMonth) && !rep.is_archived;

                    return (
                      <div 
                        key={rep.month_key} 
                        className={cn(
                          "p-5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all",
                          rep.is_archived ? "border-neutral-100 bg-neutral-50 opacity-60" : "border-neutral-100 bg-white"
                        )}
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-2xl bg-white border border-neutral-100 flex items-center justify-center font-bold text-neutral-900 shadow-sm text-sm">
                            {rep.month_key}
                          </div>
                          <div>
                            <h4 className="font-bold text-neutral-900">{format(monthDate, 'MMMM yyyy', { locale: dateLocale })}</h4>
                            <div className="flex items-center gap-2 mt-0.5">
                              {rep.is_archived ? (
                                <span className="text-[10px] bg-neutral-200 text-neutral-600 px-2 py-0.5 rounded-full font-bold uppercase">{t('archived')}</span>
                              ) : (
                                <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-bold uppercase">Detail Data Kept</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                           <div className="text-right hidden md:block">
                              <p className="text-xs text-neutral-400 uppercase font-bold">{t('total_amount')}</p>
                              <p className="font-bold text-neutral-900">{(rep.totalIncome - rep.totalPaidExpense).toLocaleString()}₺</p>
                           </div>
                           {isArchivable && (
                             <button 
                               onClick={() => archiveMonth(rep.month_key)}
                               className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-xl text-sm font-bold shadow-lg shadow-orange-100 hover:bg-orange-700 transition-colors"
                             >
                               <Archive size={16} />
                               {t('archive_data')}
                             </button>
                           )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirmation Modal */}
      <AnimatePresence>
        {confirmDialog.show && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setConfirmDialog(p => ({ ...p, show: false }))}
              className="absolute inset-0 bg-neutral-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 10 }}
              className="bg-white w-full max-w-sm rounded-[32px] shadow-2xl relative overflow-hidden p-8"
            >
              <div className="flex flex-col items-center text-center gap-4">
                <div className="w-16 h-16 rounded-full bg-orange-50 flex items-center justify-center text-orange-600">
                  <AlertTriangle size={32} />
                </div>
                <h3 className="text-xl font-bold text-neutral-900 leading-tight">
                  {confirmDialog.message}
                </h3>
                <div className="flex gap-3 w-full mt-2">
                  <button 
                    onClick={() => setConfirmDialog(p => ({ ...p, show: false }))}
                    className="flex-1 px-4 py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-600 font-bold rounded-2xl transition-colors"
                  >
                    {t('cancel')}
                  </button>
                  <button 
                    onClick={() => confirmDialog.onSafeConfirm()}
                    className={cn(
                      "flex-1 px-4 py-3 text-white font-bold rounded-2xl shadow-lg transition-colors",
                      confirmDialog.confirmText === t('delete') ? "bg-red-600 hover:bg-red-700 shadow-red-100" : "bg-blue-600 hover:bg-blue-700 shadow-blue-100"
                    )}
                  >
                    {confirmDialog.confirmText || 'OK'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
