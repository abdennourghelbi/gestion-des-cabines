import { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  Search,
  Filter,
  Trash2,
  Edit,
  PlusCircle,
  XCircle,
  Calendar,
  RefreshCw,
  Clock,
  UserCheck,
} from 'lucide-react';
import { getActivityLogs, getSecretaireStats } from '../api/appointments';

interface LogItem {
  id: number;
  user: string;
  user_role: string;
  action_type: 'CREATE' | 'UPDATE' | 'DELETE' | 'CANCEL' | 'RESCHEDULE';
  target_model: string;
  description: string;
  created_at: string;
}

interface SecStat {
  secretaire_name: string;
  email: string;
  rdv_created_today: number;
  rdv_created_this_month: number;
  collected_today: number;
  collected_this_month: number;
}

const fmt = (n: number) =>
  new Intl.NumberFormat('fr-DZ', { maximumFractionDigits: 0 }).format(n) + ' DA';

export default function ActivityLogView() {
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [stats, setStats] = useState<SecStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filterAction, setFilterAction] = useState<string>('ALL');
  const [filterDate, setFilterDate] = useState<string>('');
  const [filterMonth, setFilterMonth] = useState<string>('');

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filterAction, filterDate, filterMonth]);

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const [logsData, statsData] = await Promise.all([
        getActivityLogs(token, currentPage, debouncedSearch, filterAction, filterDate, filterMonth),
        getSecretaireStats(token)
      ]);
      
      if (logsData && logsData.results !== undefined) {
        setLogs(logsData.results);
        setTotalPages(Math.ceil((logsData.count || 0) / 20) || 1);
      } else {
        setLogs(logsData || []);
        setTotalPages(1);
      }
      setStats(statsData);
    } catch (e) {
      console.error("Erreur lors de la récupération de la traçabilité", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentPage, debouncedSearch, filterAction, filterDate, filterMonth]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const getActionIcon = (action: string) => {
    switch (action) {
      case 'CREATE':
        return <PlusCircle size={15} color="#10b981" />;
      case 'UPDATE':
        return <Edit size={15} color="#3b82f6" />;
      case 'DELETE':
        return <Trash2 size={15} color="#ef4444" />;
      case 'CANCEL':
        return <XCircle size={15} color="#f59e0b" />;
      case 'RESCHEDULE':
        return <Calendar size={15} color="#8b5cf6" />;
      default:
        return <Activity size={15} color="#64748b" />;
    }
  };

  const getActionBadgeStyle = (action: string) => {
    switch (action) {
      case 'CREATE':
        return { bg: '#d1fae5', color: '#065f46', label: 'Création' };
      case 'UPDATE':
        return { bg: '#dbeafe', color: '#1e40af', label: 'Modification' };
      case 'DELETE':
        return { bg: '#fee2e2', color: '#991b1b', label: 'Suppression' };
      case 'CANCEL':
        return { bg: '#fef3c7', color: '#92400e', label: 'Annulation' };
      case 'RESCHEDULE':
        return { bg: '#ede9fe', color: '#5b21b6', label: 'Report' };
      default:
        return { bg: '#f1f5f9', color: '#334155', label: action };
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '400px', flexDirection: 'column', gap: 16 }}>
        <div style={{ width: 40, height: 40, border: '3px solid #e2e8f0', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <p style={{ color: '#94a3b8', fontWeight: 500 }}>Chargement des journaux de traçabilité…</p>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  return (
    <div className="fin-animate" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <style>{`
        .stats-grid-audit { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px; }
        .audit-card { background: white; border-radius: 16px; padding: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04); border: 1px solid rgba(226,232,240,0.8); }
        .timeline-container { display: flex; flex-direction: column; gap: 14px; margin-top: 16px; position: relative; }
        .timeline-item { display: flex; gap: 16px; padding: 12px 16px; background: white; border-radius: 12px; border: 1px solid #f1f5f9; position: relative; transition: all 0.2s; }
        .timeline-item:hover { border-color: #cbd5e1; box-shadow: 0 2px 8px rgba(0,0,0,0.02); }
        .timeline-item::before { content: ''; position: absolute; left: 24px; top: 40px; bottom: -22px; width: 2px; background: #e2e8f0; }
        .timeline-item:last-child::before { display: none; }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Activity size={24} color="#6366f1" />
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a' }}>Traçabilité & Activité Cabinet</h1>
          </div>
          <p style={{ margin: 0, color: '#64748b', fontSize: 14, marginTop: 4 }}>
            Surveillance en temps réel des actions de la secrétaire et audit de sécurité
          </p>
        </div>
        <button
          onClick={() => fetchData(true)}
          disabled={refreshing}
          style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', borderRadius: '10px',
            background: 'white', border: '1.5px solid #e2e8f0', color: '#475569', fontWeight: 700, fontSize: 13,
            cursor: 'pointer', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', transition: 'all 0.15s'
          }}
        >
          <RefreshCw size={14} className={refreshing ? 'spin-icon' : ''} /> {refreshing ? 'Actualisation...' : 'Actualiser'}
          <style>{`.spin-icon { animation: spin 1s linear infinite; }`}</style>
        </button>
      </div>

      {/* Secretary Stats & KPI Cards */}
      <div>
        <h2 style={{ fontSize: 15, fontWeight: 700, color: '#1e293b', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
          <UserCheck size={18} color="#6366f1" /> Performance Journalière / Mensuelle des Secrétaires
        </h2>
        {stats.length === 0 ? (
          <div className="audit-card" style={{ textAlign: 'center', padding: '30px 0', color: '#64748b' }}>
            <UserCheck size={36} style={{ opacity: 0.3, marginBottom: 8 }} />
            <p style={{ margin: 0 }}>Aucune secrétaire enregistrée sous votre compte.</p>
          </div>
        ) : (
          <div className="stats-grid-audit">
            {stats.map((s, idx) => (
              <div key={idx} className="audit-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: 10 }}>
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0f172a' }}>{s.secretaire_name}</h3>
                  <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>{s.email}</p>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '12px' }}>
                    <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.04em' }}>RDV Fixés (Aujourd'hui)</p>
                    <p style={{ margin: '4px 0 0', fontSize: 18, fontWeight: 800, color: '#6366f1' }}>{s.rdv_created_today}</p>
                  </div>
                  <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '12px' }}>
                    <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.04em' }}>RDV Fixés (Ce mois)</p>
                    <p style={{ margin: '4px 0 0', fontSize: 18, fontWeight: 800, color: '#6366f1' }}>{s.rdv_created_this_month}</p>
                  </div>
                  <div style={{ background: '#ecfdf5', borderRadius: '10px', padding: '12px', gridColumn: 'span 2', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: '#047857', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Encaissé en Caisse</p>
                      <p style={{ margin: '2px 0 0', fontSize: 16, fontWeight: 800, color: '#065f46' }}>{fmt(s.collected_this_month)} <span style={{ fontSize: 10, color: '#059669', fontWeight: 600 }}>ce mois-ci</span></p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <p style={{ margin: 0, fontSize: 10, color: '#047857', fontWeight: 600 }}>Aujourd'hui:</p>
                      <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#065f46' }}>{fmt(s.collected_today)}</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Activity Timeline Section */}
      <div className="audit-card">
        {/* Filters */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, borderBottom: '1px solid #f1f5f9', paddingBottom: 16, marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={16} /> Journal d'activité (Historique)
          </h3>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '8px 14px', width: '240px' }}>
              <Search size={16} color="#94a3b8" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Rechercher une action, secrétaire..."
                style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: 13, color: '#0f172a', width: '100%' }}
              />
            </div>

            {/* Month Filter */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '8px 14px' }}>
              <Calendar size={14} color="#94a3b8" />
              <input
                type="month"
                value={filterMonth}
                onChange={e => { setFilterMonth(e.target.value); setFilterDate(''); }}
                style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: 13, fontWeight: 600, color: '#475569', cursor: 'pointer' }}
              />
              {filterMonth && (
                <button onClick={() => setFilterMonth('')} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#ef4444', display: 'flex', padding: 0 }}>
                  <XCircle size={14} />
                </button>
              )}
            </div>

            {/* Date Filter */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '8px 14px' }}>
              <Calendar size={14} color="#94a3b8" />
              <input
                type="date"
                value={filterDate}
                onChange={e => { setFilterDate(e.target.value); setFilterMonth(''); }}
                style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: 13, fontWeight: 600, color: '#475569', cursor: 'pointer' }}
              />
              {filterDate && (
                <button onClick={() => setFilterDate('')} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#ef4444', display: 'flex', padding: 0 }}>
                  <XCircle size={14} />
                </button>
              )}
            </div>

            {/* Action Filter */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '8px 14px' }}>
              <Filter size={14} color="#94a3b8" />
              <select
                value={filterAction}
                onChange={e => setFilterAction(e.target.value)}
                style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: 13, fontWeight: 600, color: '#475569', cursor: 'pointer' }}
              >
                <option value="ALL">Toutes les actions</option>
                <option value="CREATE">Créations</option>
                <option value="UPDATE">Modifications</option>
                <option value="DELETE">Suppressions</option>
                <option value="CANCEL">Annulations</option>
                <option value="RESCHEDULE">Reports</option>
              </select>
            </div>
          </div>
        </div>

        {/* Logs Timeline */}
        {logs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '50px 0', color: '#94a3b8' }}>
            <Activity size={40} style={{ opacity: 0.3, marginBottom: 12 }} />
            <p style={{ margin: 0 }}>Aucun journal d'activité ne correspond à vos critères.</p>
          </div>
        ) : (
          <div className="timeline-container">
            {logs.map(log => {
              const badge = getActionBadgeStyle(log.action_type);
              return (
                <div key={log.id} className="timeline-item">
                  {/* Left Action Icon Ring */}
                  <div style={{
                    width: 32, height: 32, borderRadius: '50%', background: badge.bg,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 2
                  }}>
                    {getActionIcon(log.action_type)}
                  </div>
                  
                  {/* Log description & details */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, textAlign: 'left' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: badge.color, background: badge.bg, padding: '2px 8px', borderRadius: '12px' }}>
                        {badge.label}
                      </span>
                      <span style={{ fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={12} /> {log.created_at}
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: 13, color: '#1e293b', fontWeight: 500, lineHeight: '1.4' }}>
                      {log.description}
                    </p>
                    <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>
                      Par: {log.user} ({log.user_role === 'SECRETAIRE' ? 'Secrétaire' : 'Médecin'}) · Type: {log.target_model}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, marginTop: 24, paddingTop: 16, borderTop: '1px solid #f1f5f9' }}>
            <button 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: currentPage === 1 ? '#f8fafc' : 'white', color: currentPage === 1 ? '#cbd5e1' : '#475569', cursor: currentPage === 1 ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: 13, transition: 'all 0.2s' }}
            >
              Précédent
            </button>
            
            <span style={{ fontSize: 13, fontWeight: 600, color: '#64748b' }}>
              Page {currentPage} sur {totalPages}
            </span>
            
            <button 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: currentPage === totalPages ? '#f8fafc' : 'white', color: currentPage === totalPages ? '#cbd5e1' : '#475569', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: 13, transition: 'all 0.2s' }}
            >
              Suivant
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
