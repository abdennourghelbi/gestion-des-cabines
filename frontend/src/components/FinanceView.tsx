import { toast } from 'react-hot-toast';
import { useState, useEffect, useCallback } from 'react';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  Plus,
  X,
  CheckCircle,
  XCircle,
  BarChart2,
  CreditCard,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Wallet,
  Receipt,
  RefreshCw,
  FileText,
  Printer,
  Users,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { getFinanceStats, createDepense, getFinanceReport } from '../api/appointments';

/* ─────────────── Palette ─────────────── */
const CHART_COLORS = ['#006591', '#0ea5e9', '#10b981', '#f59e0b', '#ba1a1a', '#545f73'];

/* ─────────────── Types ─────────────── */
interface ReportData {
  date_from: string;
  date_to: string;
  total_revenue: number;
  total_expenses: number;
  net_profit: number;
  consultations_count: number;
  payments_count: number;
  total_outstanding_debts: number;
  details: {
    patient_name: string;
    consultation_date: string;
    consultation_motif: string;
    doctor_fee: number;
    amount_paid: number;
    remaining_debt: number;
    payment_status: string;
    payment_date: string;
    secretary_name: string;
  }[];
}

interface FinanceData {
  total_income: number;
  total_expenses: number;
  total_outstanding_debts: number;
  net_profit: number;
  today_revenue: number;
  monthly_revenue: number;
  yearly_revenue: number;
  yearly_expenses: number;
  paid_consultations: number;
  unpaid_consultations: number;
  pending_payments: number;
  pie_chart_data: { name: string; value: number }[];
  recent_transactions: any[];
  debts_list: any[];
  depenses_list: any[];
  monthly_chart_data: { month: string; Revenus: number; Dépenses: number; Bénéfice: number }[];
}

/* ─────────────── Helpers ─────────────── */
const fmt = (n: number) =>
  new Intl.NumberFormat('fr-DZ', { maximumFractionDigits: 0 }).format(n) + ' DA';

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'rgba(15,23,42,0.92)',
      border: '1px solid rgba(99,102,241,0.3)',
      borderRadius: '10px',
      padding: '10px 16px',
      backdropFilter: 'blur(8px)',
    }}>
      <p style={{ color: '#94a3b8', marginBottom: 6, fontSize: 12, fontWeight: 600 }}>{label}</p>
      {payload.map((entry: any, i: number) => (
        <p key={i} style={{ color: entry.color, margin: '3px 0', fontSize: 13, fontWeight: 700 }}>
          {entry.name}: {fmt(entry.value)}
        </p>
      ))}
    </div>
  );
};

/* ─────────────── KPI Card ─────────────── */
interface KpiCardProps {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  color: string;
  bg: string;
  trend?: 'up' | 'down' | 'neutral';
  trendLabel?: string;
}
const KpiCard = ({ label, value, sub, icon, color, bg, trend, trendLabel }: KpiCardProps) => (
  <div style={{
    background: 'white',
    borderRadius: '16px',
    padding: '20px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)',
    border: '1px solid rgba(226,232,240,0.8)',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    transition: 'transform 0.2s, box-shadow 0.2s',
    cursor: 'default',
  }}
    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; (e.currentTarget as HTMLElement).style.boxShadow = '0 8px 30px rgba(0,0,0,0.08)'; }}
    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'none'; (e.currentTarget as HTMLElement).style.boxShadow = '0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)'; }}
  >
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <div>
        <p style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>{label}</p>
        <h3 style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', margin: '6px 0 0', lineHeight: 1 }}>{value}</h3>
        {sub && <p style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{sub}</p>}
      </div>
      <div style={{ width: 44, height: 44, borderRadius: '12px', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color, flexShrink: 0 }}>
        {icon}
      </div>
    </div>
    {trend && trendLabel && (
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {trend === 'up' ? <ArrowUpRight size={14} color="#10b981" /> : trend === 'down' ? <ArrowDownRight size={14} color="#ef4444" /> : null}
        <span style={{ fontSize: 12, fontWeight: 600, color: trend === 'up' ? '#10b981' : trend === 'down' ? '#ef4444' : '#94a3b8' }}>{trendLabel}</span>
      </div>
    )}
  </div>
);

/* ─────────────── Section Header ─────────────── */
const SectionHeader = ({ icon, title, action }: { icon: React.ReactNode; title: string; action?: React.ReactNode }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div style={{ color: 'var(--primary)', display: 'flex', alignItems: 'center' }}>{icon}</div>
      <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</h2>
    </div>
    {action}
  </div>
);

/* ════════════════════════════════════════════════════════
   MAIN COMPONENT
════════════════════════════════════════════════════════ */
export default function FinanceView({ userRole: _userRole, clinicName = 'Cabinet Médical', doctorName = '' }: { userRole: string; clinicName?: string; doctorName?: string }) {
  const [data, setData] = useState<FinanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showDepenseModal, setShowDepenseModal] = useState(false);
  const [targetMonth, setTargetMonth] = useState(new Date().getMonth() + 1);
  const [targetYear, setTargetYear] = useState(new Date().getFullYear());
  const [depenseForm, setDepenseForm] = useState({ titre: '', categorie: 'LOYER', montant: '' });
  const [activeChartTab, setActiveChartTab] = useState<'evolution' | 'comparison' | 'profit' | 'distribution'>('evolution');

  // ── Report state ──
  type ReportPeriod = 'day' | 'week' | 'month' | 'year' | 'custom';
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('month');
  const [reportFrom, setReportFrom] = useState(new Date().toISOString().split('T')[0]);
  const [reportTo,   setReportTo]   = useState(new Date().toISOString().split('T')[0]);
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError]   = useState('');

  const today = new Date();
  const isoToday = today.toISOString().split('T')[0];

  const applyPreset = (period: ReportPeriod) => {
    setReportPeriod(period);
    setReportData(null);
    setReportError('');
    const d = new Date();
    if (period === 'day') {
      setReportFrom(isoToday); setReportTo(isoToday);
    } else if (period === 'week') {
      const mon = new Date(d); mon.setDate(d.getDate() - d.getDay() + 1);
      setReportFrom(mon.toISOString().split('T')[0]); setReportTo(isoToday);
    } else if (period === 'month') {
      setReportFrom(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`); setReportTo(isoToday);
    } else if (period === 'year') {
      setReportFrom(`${d.getFullYear()}-01-01`); setReportTo(isoToday);
    }
    // 'custom' leaves dates as-is
  };

  const handleGenerateReport = async () => {
    setReportLoading(true); setReportError(''); setReportData(null);
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const result = await getFinanceReport(token, reportFrom, reportTo);
      setReportData(result);
    } catch (e: any) {
      setReportError(e?.detail || e?.message || 'Erreur lors de la génération du rapport.');
    } finally {
      setReportLoading(false);
    }
  };

  const handlePrintReport = () => window.print();

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const stats = await getFinanceStats(token, targetMonth, targetYear);
      setData(stats);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [targetMonth, targetYear]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleCreateDepense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      await createDepense({ titre: depenseForm.titre, categorie: depenseForm.categorie, montant: parseFloat(depenseForm.montant) }, token);
      setShowDepenseModal(false);
      setDepenseForm({ titre: '', categorie: 'LOYER', montant: '' });
      fetchData(true);
    } catch {
      toast.error("Erreur lors de l'ajout de la dépense.");
    }
  };

  if (loading || !data) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '400px', flexDirection: 'column', gap: 16 }}>
        <div style={{ width: 40, height: 40, border: '3px solid #e2e8f0', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <p style={{ color: '#94a3b8', fontWeight: 500 }}>Chargement des données financières…</p>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  const monthsAbbr = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
  const chartData = data.monthly_chart_data || [];

  return (
    <div style={{ padding: '24px', background: '#f8fafc', minHeight: '100vh' }}>
      <style>{`
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        .fin-animate { animation: fadeInUp 0.35s ease forwards; }
        .glass-chart { background: white; border-radius: 16px; padding: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04); border: 1px solid rgba(226,232,240,0.8); }
        .tab-btn { border: none; background: transparent; padding: 8px 16px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.15s; color: #64748b; }
        .tab-btn.active { background: var(--primary); color: white; box-shadow: var(--shadow-md); }
        .tab-btn:not(.active):hover { background: #f1f5f9; color: #1e293b; }
        .badge-pill { display: inline-flex; align-items: center; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; letter-spacing: 0.03em; }
        @media print {
          .dashboard-sidebar,
          .main-header,
          .glass-chart:not(#reports-section),
          .finance-summary-grid,
          .fin-animate:not(#reports-section),
          #reports-section > *:not(#printable-report),
          button,
          input,
          select,
          label {
            display: none !important;
          }
          body, html {
            background: white !important;
            color: black !important;
            margin: 0 !important;
            padding: 0 !important;
            height: auto !important;
            overflow: visible !important;
            display: block !important;
          }
          /* Override index.css global hide */
          body * {
            visibility: hidden;
          }
          #root, 
          .dashboard-container, 
          .dashboard-main, 
          .workspace-content {
            display: block !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            padding: 0 !important;
            margin: 0 !important;
            background: none !important;
            border: none !important;
            box-shadow: none !important;
            visibility: visible;
          }
          #reports-section {
            display: block !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            visibility: visible;
          }
          #printable-report, #printable-report * {
            visibility: visible;
          }
          #printable-report {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            display: block !important;
            background: white !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          #printable-report .print-only {
            display: block !important;
          }
          table {
            width: 100% !important;
            border-collapse: collapse !important;
          }
          th, td {
            border-bottom: 1px solid #cbd5e1 !important;
            padding: 8px 10px !important;
          }
        }
      `}</style>

      {/* ─── Header ─── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <BarChart2 size={22} color="var(--primary)" />
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>Finance & Caisse</h1>
          </div>
          <p style={{ margin: 0, color: '#64748b', fontSize: 14 }}>
            Tableau de bord financier complet — {monthsAbbr[targetMonth - 1]} {targetYear}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={() => fetchData(true)}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', border: '1px solid #e2e8f0', borderRadius: '10px', background: 'white', cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#475569', transition: 'all 0.15s' }}
          >
            <RefreshCw size={14} style={{ animation: refreshing ? 'spin 0.8s linear infinite' : 'none' }} />
            Actualiser
          </button>
          <select
            value={targetMonth}
            onChange={e => setTargetMonth(parseInt(e.target.value))}
            style={{ padding: '8px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: 'white', fontSize: 13, fontWeight: 600, color: '#0f172a', cursor: 'pointer', outline: 'none' }}
          >
            {monthsAbbr.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
          </select>
          <select
            value={targetYear}
            onChange={e => setTargetYear(parseInt(e.target.value))}
            style={{ padding: '8px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: 'white', fontSize: 13, fontWeight: 600, color: '#0f172a', cursor: 'pointer', outline: 'none' }}
          >
            {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <button
            onClick={() => setShowDepenseModal(true)}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 18px', borderRadius: '10px', background: 'var(--primary)', border: 'none', color: 'white', fontWeight: 700, fontSize: 13, cursor: 'pointer', boxShadow: 'var(--shadow-md)', transition: 'all 0.15s' }}
          >
            <Plus size={16} /> Ajouter Dépense
          </button>
        </div>
      </div>

      {/* ─── KPI Grid Row 1 ─── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 16 }} className="fin-animate">
        <KpiCard label="Revenus Aujourd'hui" value={fmt(data.today_revenue)} icon={<DollarSign size={20} />} color="var(--success)" bg="rgba(16, 185, 129, 0.1)" trend="up" trendLabel="Ce jour" />
        <KpiCard label="Revenus du Mois" value={fmt(data.monthly_revenue)} icon={<TrendingUp size={20} />} color="var(--primary)" bg="var(--primary-light)" trend="up" trendLabel={monthsAbbr[targetMonth - 1]} />
        <KpiCard label="Revenus Annuels" value={fmt(data.yearly_revenue)} icon={<Activity size={20} />} color="var(--accent)" bg="var(--accent-light)" trend="up" trendLabel={`Année ${targetYear}`} />
        <KpiCard label="Total Dépenses" value={fmt(data.total_expenses)} icon={<TrendingDown size={20} />} color="var(--danger)" bg="rgba(186, 26, 26, 0.1)" trend="down" trendLabel="Ce mois" />
      </div>

      {/* ─── KPI Grid Row 2 ─── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 28 }} className="fin-animate">
        <KpiCard label="Bénéfice Net" value={fmt(data.net_profit)} icon={<Wallet size={20} />} color={data.net_profit >= 0 ? 'var(--success)' : 'var(--danger)'} bg={data.net_profit >= 0 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(186, 26, 26, 0.1)'} trend={data.net_profit >= 0 ? 'up' : 'down'} trendLabel={data.net_profit >= 0 ? 'Positif' : 'Négatif'} />
        <KpiCard label="Dettes Patients" value={fmt(data.total_outstanding_debts)} icon={<AlertCircle size={20} />} color="var(--warning)" bg="rgba(245, 158, 11, 0.1)" trend="neutral" trendLabel="En cours" />
        <KpiCard label="Consultations Payées" value={String(data.paid_consultations)} icon={<CheckCircle size={20} />} color="var(--success)" bg="rgba(16, 185, 129, 0.1)" trend="up" trendLabel={`Ce mois`} />
        <KpiCard label="En Attente Paiement" value={String(data.pending_payments)} icon={<XCircle size={20} />} color="var(--warning)" bg="rgba(245, 158, 11, 0.1)" trend={data.pending_payments > 0 ? 'down' : 'neutral'} trendLabel={`${data.unpaid_consultations} non payées`} />
      </div>

      {/* ─── Charts Section ─── */}
      <div className="glass-chart fin-animate" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BarChart2 size={18} color="var(--primary)" />
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>Analyses Financières</h2>
          </div>
          <div style={{ display: 'flex', gap: 6, background: '#f8fafc', borderRadius: '10px', padding: '4px' }}>
            <button className={`tab-btn ${activeChartTab === 'evolution' ? 'active' : ''}`} onClick={() => setActiveChartTab('evolution')}>Évolution</button>
            <button className={`tab-btn ${activeChartTab === 'comparison' ? 'active' : ''}`} onClick={() => setActiveChartTab('comparison')}>Comparaison</button>
            <button className={`tab-btn ${activeChartTab === 'profit' ? 'active' : ''}`} onClick={() => setActiveChartTab('profit')}>Bénéfice Net</button>
            <button className={`tab-btn ${activeChartTab === 'distribution' ? 'active' : ''}`} onClick={() => setActiveChartTab('distribution')}>Répartition</button>
          </div>
        </div>

        {/* Evolution Chart */}
        {activeChartTab === 'evolution' && (
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gradRev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#006591" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#006591" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradDep" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ba1a1a" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#ba1a1a" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
              <Tooltip content={<CustomTooltip />} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
              <Area type="monotone" dataKey="Revenus" stroke="#006591" strokeWidth={2.5} fill="url(#gradRev)" dot={false} activeDot={{ r: 5 }} />
              <Area type="monotone" dataKey="Dépenses" stroke="#ba1a1a" strokeWidth={2.5} fill="url(#gradDep)" dot={false} activeDot={{ r: 5 }} />
            </AreaChart>
          </ResponsiveContainer>
        )}

        {/* Bar Comparison Chart */}
        {activeChartTab === 'comparison' && (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }} barSize={14}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
              <Tooltip content={<CustomTooltip />} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
              <Bar dataKey="Revenus" fill="var(--primary)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Dépenses" fill="var(--danger)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}

        {/* Net Profit Line Chart */}
        {activeChartTab === 'profit' && (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="profitGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="var(--success)" />
                  <stop offset="100%" stopColor="var(--primary)" />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
              <Tooltip content={<CustomTooltip />} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
              <Line type="monotone" dataKey="Bénéfice" stroke="var(--success)" strokeWidth={2.5} dot={{ fill: 'var(--success)', r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        )}

        {/* Pie Distribution Chart */}
        {activeChartTab === 'distribution' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 30 }}>
            <ResponsiveContainer width="55%" height={280}>
              <PieChart>
                <Pie
                  data={data.pie_chart_data.length > 0 ? data.pie_chart_data : [{ name: 'Aucune consultation', value: 1 }]}
                  cx="50%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={110}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {(data.pie_chart_data.length > 0 ? data.pie_chart_data : [{ name: 'Aucune consultation', value: 1 }]).map((_, index) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: any) => fmt(value)} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{ margin: '0 0 8px', fontSize: 13, fontWeight: 700, color: '#475569' }}>Revenus par Motif</p>
              {data.pie_chart_data.length > 0 ? data.pie_chart_data.map((entry, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: CHART_COLORS[i % CHART_COLORS.length], flexShrink: 0 }} />
                  <span style={{ fontSize: 12, color: '#475569', flex: 1 }}>{entry.name}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>{fmt(entry.value)}</span>
                </div>
              )) : (
                <p style={{ color: '#94a3b8', fontSize: 13 }}>Aucune donnée ce mois-ci.</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ─── Cash Register + Debts ─── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 24 }}>
        {/* Recent Payments */}
        <div className="glass-chart fin-animate">
          <SectionHeader icon={<Receipt size={18} />} title="Historique des Paiements Récents" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 300, overflowY: 'auto' }}>
            {data.recent_transactions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 0', color: '#94a3b8' }}>
                <CreditCard size={32} style={{ opacity: 0.4, marginBottom: 8 }} />
                <p style={{ margin: 0, fontSize: 13 }}>Aucune transaction ce mois-ci.</p>
              </div>
            ) : data.recent_transactions.map((t: any, i: number) => (
              <div key={t.id} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '12px 14px', background: '#f8fafc', borderRadius: '10px',
                border: '1px solid #e2e8f0', animation: `fadeInUp 0.3s ease ${i * 0.04}s both`
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 36, height: 36, borderRadius: '10px', background: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
                    <DollarSign size={16} />
                  </div>
                  <div>
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{t.patient}</p>
                    <p style={{ margin: 0, fontSize: 11, color: '#94a3b8' }}>{t.date} · {t.motif}</p>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 800, color: 'var(--success)' }}>+{fmt(t.montant)}</p>
                  <span style={{
                    fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: '20px',
                    background: t.payment_method === 'ESPECE' ? '#d1fae5' : t.payment_method === 'CARTE' ? '#dbeafe' : '#fef3c7',
                    color: t.payment_method === 'ESPECE' ? '#059669' : t.payment_method === 'CARTE' ? '#2563eb' : '#d97706',
                  }}>{t.payment_method}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Patient Debts */}
        <div className="glass-chart fin-animate">
          <SectionHeader icon={<AlertCircle size={18} />} title="Dettes Patients" />
          <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {data.debts_list.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 0', color: '#94a3b8' }}>
                <CheckCircle size={32} style={{ opacity: 0.4, marginBottom: 8, color: 'var(--success)' }} />
                <p style={{ margin: 0, fontSize: 13, color: 'var(--success)', fontWeight: 600 }}>Aucune dette en cours. Bravo!</p>
              </div>
            ) : data.debts_list.map((d: any, i: number) => (
              <div key={d.id} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '12px 14px', background: '#fff7ed', borderRadius: '10px',
                border: '1px solid #fed7aa', animation: `fadeInUp 0.3s ease ${i * 0.04}s both`
              }}>
                <div>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{d.patient}</p>
                  <p style={{ margin: 0, fontSize: 11, color: '#94a3b8' }}>{d.date} · {d.motif}</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 800, color: 'var(--danger)' }}>-{fmt(d.reste)}</p>
                  <p style={{ margin: 0, fontSize: 11, color: '#94a3b8' }}>Total: {fmt(d.total)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ─── Expenses Table ─── */}
      <div className="glass-chart fin-animate">
        <SectionHeader
          icon={<Receipt size={18} />}
          title={`Dépenses — ${monthsAbbr[targetMonth - 1]} ${targetYear}`}
          action={
            <button onClick={() => setShowDepenseModal(true)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: '8px', background: 'var(--primary)', border: 'none', color: 'white', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}>
              <Plus size={14} /> Ajouter
            </button>
          }
        />
        {data.depenses_list.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#94a3b8' }}>
            <Receipt size={36} style={{ opacity: 0.3, marginBottom: 8 }} />
            <p style={{ margin: 0 }}>Aucune dépense ce mois-ci.</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #f1f5f9' }}>
                  {['Date', 'Catégorie', 'Titre', 'Montant'].map(h => (
                    <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.depenses_list.map((d: any, i: number) => (
                  <tr key={d.id} style={{ borderBottom: '1px solid #f8fafc', animation: `fadeInUp 0.25s ease ${i * 0.03}s both` }}>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#64748b' }}>{d.date}</td>
                    <td style={{ padding: '12px 14px' }}>
                      <span className="badge-pill" style={{
                        background: d.categorie === 'LOYER' ? '#fef3c7' : d.categorie === 'FACTURES_ABONNEMENTS' ? '#e0f2fe' : d.categorie === 'SALAIRES_REMUNERATIONS' ? '#dcfce7' : d.categorie === 'PROTHESISTE' ? '#ede9fe' : d.categorie === 'MATERIEL_CONSOMMABLES' ? '#dbeafe' : d.categorie === 'IMPOTS_TAXES_COMPTABILITE' ? '#fce7f3' : '#f1f5f9',
                        color: d.categorie === 'LOYER' ? '#d97706' : d.categorie === 'FACTURES_ABONNEMENTS' ? '#0284c7' : d.categorie === 'SALAIRES_REMUNERATIONS' ? '#16a34a' : d.categorie === 'PROTHESISTE' ? '#7c3aed' : d.categorie === 'MATERIEL_CONSOMMABLES' ? '#2563eb' : d.categorie === 'IMPOTS_TAXES_COMPTABILITE' ? '#db2777' : '#475569',
                      }}>{d.categorie.replace(/_/g, ' ')}</span>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{d.titre}</td>
                    <td style={{ padding: '12px 14px', fontSize: 14, fontWeight: 800, color: '#ef4444' }}>{fmt(d.montant)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ─── Reports Section ─── */}
      <div className="glass-chart fin-animate" style={{ marginBottom: 24 }} id="reports-section">
        <SectionHeader icon={<FileText size={18} />} title="Rapports Financiers" />

        {/* Period Selector */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
          {(['day','week','month','year','custom'] as const).map(p => {
            const labels: Record<string,string> = { day:'Aujourd\'hui', week:'Cette semaine', month:'Ce mois', year:'Cette année', custom:'Période personnalisée' };
            return (
              <button key={p} onClick={() => applyPreset(p)} style={{
                padding: '8px 16px', borderRadius: '8px', border: 'none', fontWeight: 700, fontSize: 13, cursor: 'pointer',
                background: reportPeriod === p ? 'var(--primary)' : '#f1f5f9',
                color: reportPeriod === p ? 'white' : '#475569',
                boxShadow: reportPeriod === p ? 'var(--shadow-md)' : 'none',
                transition: 'all 0.15s'
              }}>
                {labels[p]}
              </button>
            );
          })}
        </div>

        {/* Date Range Inputs */}
        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 20 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Du</label>
            <input type="date" value={reportFrom} onChange={e => { setReportFrom(e.target.value); setReportPeriod('custom'); setReportData(null); }}
              style={{ padding: '9px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', fontSize: 13, color: '#0f172a', outline: 'none', cursor: 'pointer' }}
              onFocus={e => (e.target.style.borderColor='var(--primary)')} onBlur={e => (e.target.style.borderColor='#e2e8f0')}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Au</label>
            <input type="date" value={reportTo} onChange={e => { setReportTo(e.target.value); setReportPeriod('custom'); setReportData(null); }}
              style={{ padding: '9px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', fontSize: 13, color: '#0f172a', outline: 'none', cursor: 'pointer' }}
              onFocus={e => (e.target.style.borderColor='var(--primary)')} onBlur={e => (e.target.style.borderColor='#e2e8f0')}
            />
          </div>
          <button onClick={handleGenerateReport} disabled={reportLoading} style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '10px 22px', borderRadius: '10px',
            background: reportLoading ? '#94a3b8' : 'var(--primary)',
            border: 'none', color: 'white', fontWeight: 700, fontSize: 14, cursor: reportLoading ? 'not-allowed' : 'pointer',
            boxShadow: reportLoading ? 'none' : 'var(--shadow-md)', transition: 'all 0.15s'
          }}>
            {reportLoading
              ? <><div style={{ width: 14, height: 14, border: '2px solid rgba(255,255,255,0.4)', borderTopColor: 'white', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} /> Génération...</>
              : <><FileText size={16} /> Générer le rapport</>
            }
          </button>
        </div>

        {/* Error */}
        {reportError && (
          <div style={{ padding: '12px 16px', background: '#fee2e2', borderRadius: '10px', color: '#b91c1c', fontSize: 13, fontWeight: 600, marginBottom: 16 }}>
            {reportError}
          </div>
        )}

        {/* Report Preview */}
        {reportData && (
          <div style={{ animation: 'fadeInUp 0.3s ease' }} id="printable-report">
            {/* Print-only header (hidden on screen, shown when printing) */}
            <div className="print-only" style={{ display: 'none' }}>
              <div style={{ textAlign: 'center', borderBottom: '2px solid var(--primary)', paddingBottom: 16, marginBottom: 20 }}>
                <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: '#0f172a' }}>{clinicName}</h1>
                {doctorName && <p style={{ margin: '4px 0 0', fontSize: 15, fontWeight: 600, color: '#475569' }}>{doctorName}</p>}
                <p style={{ margin: '12px 0 0', fontSize: 13, color: '#94a3b8', letterSpacing: '0.04em', textTransform: 'uppercase' }}>Rapport Financier — Clinix</p>
              </div>
            </div>

            {/* Preview Card */}
            <div style={{ background: 'linear-gradient(135deg,#f8fafc,#f1f5f9)', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '24px', position: 'relative', overflow: 'hidden' }}>
              {/* Background accent */}
              <div style={{ position: 'absolute', top: 0, left: 0, width: '4px', height: '100%', background: 'var(--primary)' }} />

              {/* Report meta */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, paddingLeft: 12 }}>
                <div>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Période analysée</p>
                  <h3 style={{ margin: '4px 0 0', fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
                    {reportData.date_from} → {reportData.date_to}
                  </h3>
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: '#64748b' }}>Généré le {new Date().toLocaleDateString('fr-DZ', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                </div>
                <button onClick={handlePrintReport} style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '9px 18px', borderRadius: '10px',
                  background: 'white', border: '1.5px solid #e2e8f0', color: '#475569', fontWeight: 700, fontSize: 13,
                  cursor: 'pointer', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', transition: 'all 0.15s'
                }}>
                  <Printer size={16} /> Imprimer
                </button>
              </div>

              {/* Summary KPIs */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14, paddingLeft: 12, marginBottom: 24 }}>
                {[
                  { label: 'Total Revenus',      value: fmt(reportData.total_revenue),    color: 'var(--success)', bg: 'rgba(16, 185, 129, 0.1)', icon: <TrendingUp size={18}/> },
                  { label: 'Total Dépenses',     value: fmt(reportData.total_expenses),   color: 'var(--danger)', bg: 'rgba(186, 26, 26, 0.1)', icon: <TrendingDown size={18}/> },
                  { label: 'Bénéfice Net',       value: fmt(reportData.net_profit),       color: reportData.net_profit >= 0 ? 'var(--primary)' : 'var(--danger)', bg: reportData.net_profit >= 0 ? 'var(--primary-light)' : 'rgba(186, 26, 26, 0.1)', icon: <DollarSign size={18}/> },
                  { label: 'Consultations',      value: String(reportData.consultations_count), color: '#06b6d4', bg: '#cffafe', icon: <Users size={18}/> },
                  { label: 'Paiements',          value: String(reportData.payments_count), color: '#f59e0b', bg: '#fef3c7', icon: <CreditCard size={18}/> },
                  { label: 'Dettes Restantes',   value: fmt(reportData.total_outstanding_debts), color: '#ec4899', bg: '#fce7f3', icon: <AlertCircle size={18}/> },
                ].map((kpi, i) => (
                  <div key={i} style={{ background: 'white', borderRadius: '12px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', border: '1px solid #f1f5f9' }}>
                    <div style={{ width: 36, height: 36, borderRadius: '10px', background: kpi.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: kpi.color, marginBottom: 12 }}>
                      {kpi.icon}
                    </div>
                    <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{kpi.label}</p>
                    <p style={{ margin: '4px 0 0', fontSize: 16, fontWeight: 800, color: kpi.color }}>{kpi.value}</p>
                  </div>
                ))}
              </div>

              {/* Detailed Transaction Table */}
              <div style={{ background: 'white', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0', marginBottom: 24, boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
                <h4 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <FileText size={16} color="var(--primary)" /> Transactions et Consultations Détaillées
                </h4>
                {(!reportData.details || reportData.details.length === 0) ? (
                  <p style={{ margin: 0, color: '#64748b', fontSize: 13, textAlign: 'center', padding: '20px 0' }}>Aucune transaction durant cette période.</p>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                      <thead>
                        <tr style={{ borderBottom: '2px solid #f1f5f9', background: '#f8fafc' }}>
                          <th style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 700, color: '#64748b' }}>Patient</th>
                          <th style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 700, color: '#64748b' }}>Date Consultation</th>
                          <th style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 700, color: '#64748b' }}>Motif</th>
                          <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: '#64748b' }}>Honoraires</th>
                          <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: '#64748b' }}>Montant Payé</th>
                          <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: '#64748b' }}>Dette Restante</th>
                          <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, color: '#64748b' }}>Statut</th>
                          <th style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 700, color: '#64748b' }}>Date Paiement</th>
                          <th style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 700, color: '#64748b' }}>Secrétaire</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reportData.details.map((item, index) => (
                          <tr key={index} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '10px 12px', fontWeight: 600, color: '#0f172a' }}>{item.patient_name}</td>
                            <td style={{ padding: '10px 12px', color: '#475569' }}>{item.consultation_date}</td>
                            <td style={{ padding: '10px 12px', color: '#475569' }}>{item.consultation_motif}</td>
                            <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600, color: '#0f172a' }}>{fmt(item.doctor_fee)}</td>
                            <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600, color: '#10b981' }}>{fmt(item.amount_paid)}</td>
                            <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600, color: item.remaining_debt > 0 ? '#ef4444' : '#64748b' }}>{fmt(item.remaining_debt)}</td>
                            <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                              <span className="badge-pill" style={{
                                background: item.payment_status === 'Paid' ? '#d1fae5' : item.payment_status === 'Partially Paid' ? '#fef3c7' : '#fee2e2',
                                color: item.payment_status === 'Paid' ? '#065f46' : item.payment_status === 'Partially Paid' ? '#92400e' : '#991b1b',
                              }}>
                                {item.payment_status === 'Paid' ? 'Payé' : item.payment_status === 'Partially Paid' ? 'Partiel' : 'Impayé'}
                              </span>
                            </td>
                            <td style={{ padding: '10px 12px', color: '#64748b' }}>{item.payment_date}</td>
                            <td style={{ padding: '10px 12px', color: '#475569' }}>{item.secretary_name}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* End of Report Financial Summary Block */}
              <div style={{ background: '#f8fafc', borderRadius: '12px', padding: '20px', border: '1.5px solid #e2e8f0' }}>
                <h4 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 700, color: '#0f172a', borderBottom: '2px solid #e2e8f0', paddingBottom: 8 }}>
                  Résumé Financier du Rapport
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span style={{ color: '#64748b', fontWeight: 500 }}>Total Consultations :</span>
                      <span style={{ color: '#0f172a', fontWeight: 700 }}>{reportData.consultations_count}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span style={{ color: '#64748b', fontWeight: 500 }}>Total Paiements (Transactions) :</span>
                      <span style={{ color: '#0f172a', fontWeight: 700 }}>{reportData.payments_count}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span style={{ color: '#64748b', fontWeight: 500 }}>Total Dettes Restantes :</span>
                      <span style={{ color: '#ef4444', fontWeight: 700 }}>{fmt(reportData.total_outstanding_debts)}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, borderLeft: '2px solid #e2e8f0', paddingLeft: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span style={{ color: '#64748b', fontWeight: 500 }}>Total Revenus :</span>
                      <span style={{ color: '#10b981', fontWeight: 700 }}>{fmt(reportData.total_revenue)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span style={{ color: '#64748b', fontWeight: 500 }}>Total Dépenses :</span>
                      <span style={{ color: '#ef4444', fontWeight: 700 }}>{fmt(reportData.total_expenses)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, borderTop: '1px dashed #cbd5e1', paddingTop: 8 }}>
                      <span style={{ color: '#0f172a', fontWeight: 700 }}>Bénéfice Net :</span>
                      <span style={{ color: reportData.net_profit >= 0 ? 'var(--primary)' : 'var(--danger)', fontWeight: 800 }}>{fmt(reportData.net_profit)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ─── Add Expense Modal ─── */}
      {showDepenseModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)' }}
          onClick={() => setShowDepenseModal(false)}
        >
          <div
            style={{ background: 'white', borderRadius: '20px', padding: '32px', width: '420px', boxShadow: '0 25px 60px rgba(0,0,0,0.2)', position: 'relative', animation: 'fadeInUp 0.25s ease' }}
            onClick={e => e.stopPropagation()}
          >
            <button onClick={() => setShowDepenseModal(false)} style={{ position: 'absolute', top: 20, right: 20, border: 'none', background: '#f1f5f9', borderRadius: '8px', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}>
              <X size={16} />
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
              <div style={{ width: 40, height: 40, borderRadius: '10px', background: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
                <Plus size={18} />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0f172a' }}>Ajouter une dépense</h2>
                <p style={{ margin: 0, fontSize: 12, color: '#94a3b8' }}>Enregistrer une nouvelle sortie de caisse</p>
              </div>
            </div>
            <form onSubmit={handleCreateDepense} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6 }}>Catégorie</label>
                <select
                  value={depenseForm.categorie}
                  onChange={e => setDepenseForm({ ...depenseForm, categorie: e.target.value })}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', fontSize: 13, fontWeight: 600, color: '#0f172a', outline: 'none', appearance: 'none', background: 'white' }}
                >
                  <option value="LOYER">Loyer</option>
                  <option value="FACTURES_ABONNEMENTS">Factures et Abonnements</option>
                  <option value="SALAIRES_REMUNERATIONS">Salaires et Rémunérations</option>
                  <option value="PROTHESISTE">Prothésiste / Laboratoire</option>
                  <option value="MATERIEL_CONSOMMABLES">Matériel et Consommables Médicaux</option>
                  <option value="IMPOTS_TAXES_COMPTABILITE">Impôts, Taxes et Comptabilité</option>
                  <option value="AUTRES">Autres</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6 }}>Titre / Description</label>
                <input
                  type="text"
                  value={depenseForm.titre}
                  onChange={e => setDepenseForm({ ...depenseForm, titre: e.target.value })}
                  placeholder="Ex: Achat matériel radiologie..."
                  required
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', fontSize: 13, color: '#0f172a', outline: 'none', boxSizing: 'border-box' }}
                  onFocus={e => (e.target.style.borderColor = 'var(--primary)')}
                  onBlur={e => (e.target.style.borderColor = '#e2e8f0')}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6 }}>Montant (DA)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={depenseForm.montant}
                  onChange={e => setDepenseForm({ ...depenseForm, montant: e.target.value })}
                  placeholder="0"
                  required
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', fontSize: 13, color: '#0f172a', outline: 'none', boxSizing: 'border-box' }}
                  onFocus={e => (e.target.style.borderColor = 'var(--primary)')}
                  onBlur={e => (e.target.style.borderColor = '#e2e8f0')}
                />
              </div>
              <button
                type="submit"
                style={{ marginTop: 4, padding: '12px', borderRadius: '10px', background: 'var(--primary)', border: 'none', color: 'white', fontWeight: 700, fontSize: 14, cursor: 'pointer', boxShadow: 'var(--shadow-md)' }}
              >
                Enregistrer la dépense
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


