import React, { useState, useEffect } from 'react';
import {
  Clock,
  Calendar,
  DollarSign,
  LogOut,
  Check,
  Search,
  TrendingUp,
  Stethoscope,
  X,
  Plus,
  Filter,
  AlertCircle,
  Phone,
  User
} from 'lucide-react';
import {
  getLiveQueue,
  getPlanning,
  createRendezVous,
  cancelRendezVous,
  reportRendezVous,
  updateQueueStatus,
  reorderQueue
} from '../api/appointments';
import './SecretaryDashboard.css';

interface SecretaryDashboardProps {
  user: {
    email: string;
    first_name: string;
    last_name: string;
    nom_cabinet: string;
    specialite: string;
    adresse_cabinet: string;
    tarif_consultation: string;
  };
  onLogout: () => void;
}

export default function SecretaryDashboard({ user, onLogout }: SecretaryDashboardProps) {
  const [activeTab, setActiveTab] = useState<'rdv' | 'finance'>('rdv');
  const [loading, setLoading] = useState(true);

  // ==================== STATE: RENDEZ-VOUS & QUEUE ====================
  const [queueList, setQueueList] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);

  // Drag and Drop state
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  // Booking Form Modal State
  const [showBookModal, setShowBookModal] = useState(false);
  const [bookForm, setBookForm] = useState({
    nom: '',
    prenom: '',
    telephone: '',
    date_naissance: '1990-01-01',
    genre: 'M',
    date_rdv: new Date().toISOString().split('T')[0],
    heure_rdv: '09:00',
    motif: 'Consultation standard'
  });

  // Reschedule Modal State
  const [reportingRdv, setReportingRdv] = useState<any>(null);
  const [reportDate, setReportDate] = useState('');
  const [reportTime, setReportTime] = useState('');

  // ==================== STATE: FINANCE & TRANSACTIONS ====================
  const [payments] = useState([
    { id: 1, patient: 'Brahimi Sofiane', total: 2000, paid: 2000, rest: 0, status: 'Payé', date: '2026-06-05', time: '10:30' },
    { id: 2, patient: 'Chaoui Amina', total: 6500, paid: 3000, rest: 3500, status: 'Partiellement payé', date: '2026-06-05', time: '11:45' },
    { id: 3, patient: 'Boumaza Yasmine', total: 2000, paid: 2000, rest: 0, status: 'Payé', date: '2026-06-04', time: '15:20' },
    { id: 4, patient: 'Zitouni Karim', total: 4000, paid: 0, rest: 4000, status: 'Impayé', date: '2026-06-04', time: '11:10' },
    { id: 5, patient: 'Ghozali Meriem', total: 5000, paid: 5000, rest: 0, status: 'Payé', date: '2026-06-02', time: '09:45' },
    { id: 6, patient: 'Mebarki Sidali', total: 3000, paid: 3000, rest: 0, status: 'Payé', date: '2026-06-01', time: '16:00' },
    { id: 7, patient: 'Hammadi Fatiha', total: 8000, paid: 4000, rest: 4000, status: 'Partiellement payé', date: '2026-05-28', time: '10:15' },
    { id: 8, patient: 'Belkacem Yacine', total: 2500, paid: 2500, rest: 0, status: 'Payé', date: '2026-05-25', time: '14:30' },
  ]);

  // Filters for Transactions
  const [finSearchName, setFinSearchName] = useState('');
  const [finTimeFilter, setFinTimeFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');

  // ==================== FETCH DATA FROM BACKEND ====================
  const fetchData = async () => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;

      const [queueData, planningData] = await Promise.all([
        getLiveQueue(token),
        getPlanning(token)
      ]);

      // Sort queue items by passage number
      const sortedQueue = [...queueData].sort((a, b) => a.numero_passage - b.numero_passage);
      setQueueList(sortedQueue);
      setAppointments(planningData);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ==================== ACTIONS: RENDEZ-VOUS & QUEUE ====================

  // Book a new appointment via Modal Form
  const handleBookRdv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookForm.nom.trim() || !bookForm.prenom.trim()) return;

    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) throw new Error("Authentification requise");

      const payload = {
        date_rdv: bookForm.date_rdv,
        heure_rdv: bookForm.heure_rdv,
        motif: bookForm.motif,
        patient_data: {
          nom: bookForm.nom,
          prenom: bookForm.prenom,
          telephone: bookForm.telephone,
          date_naissance: bookForm.date_naissance,
          genre: bookForm.genre
        }
      };

      await createRendezVous(payload, token);
      alert('Rendez-vous enregistré avec succès !');
      setShowBookModal(false);
      
      // Reset form
      setBookForm({
        nom: '',
        prenom: '',
        telephone: '',
        date_naissance: '1990-01-01',
        genre: 'M',
        date_rdv: new Date().toISOString().split('T')[0],
        heure_rdv: '09:00',
        motif: 'Consultation standard'
      });

      fetchData();
    } catch (error: any) {
      console.error("Booking error:", error);
      alert(error.detail || error.message || "Erreur lors de la création du rendez-vous");
    }
  };

  // Change active queue item status
  const handleQueueStatusChange = async (queueId: number, nextStatus: 'En attente' | 'Chez le médecin' | 'Terminé') => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;

      await updateQueueStatus(queueId, nextStatus, token);
      
      // Optimistic update of local state
      setQueueList(prev => prev.map(q => {
        if (q.id === queueId) {
          return { ...q, etat_actuel: nextStatus };
        }
        return q;
      }));

      fetchData();
    } catch (error) {
      console.error("Error updating queue status:", error);
      alert("Erreur lors de la mise à jour du statut");
    }
  };

  // Cancel an appointment
  const handleCancelRdv = async (id: number) => {
    if (!window.confirm('Voulez-vous vraiment annuler ce rendez-vous ?')) return;

    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;

      await cancelRendezVous(id, token);
      alert('Rendez-vous annulé avec succès !');
      fetchData();
    } catch (error) {
      console.error("Error cancelling appointment:", error);
      alert("Erreur lors de l'annulation");
    }
  };

  // Open reschedule (report) modal
  const openReportModal = (appt: any) => {
    setReportingRdv(appt);
    setReportDate(appt.date_rdv);
    setReportTime(appt.heure_rdv);
  };

  // Submit reschedule
  const handleReportRdvSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingRdv) return;

    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;

      const payload = {
        date_rdv: reportDate,
        heure_rdv: reportTime,
        motif: reportingRdv.motif
      };

      await reportRendezVous(reportingRdv.id, payload, token);
      setReportingRdv(null);
      alert('Rendez-vous reporté avec succès !');
      fetchData();
    } catch (error) {
      console.error("Error reporting appointment:", error);
      alert("Erreur lors du report du rendez-vous");
    }
  };

  // ==================== DRAG AND DROP HANDLERS ====================
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIdx(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === targetIndex) return;

    // Reorder queue array locally
    const rearrangedQueue = [...queueList];
    const [draggedItem] = rearrangedQueue.splice(draggedIdx, 1);
    rearrangedQueue.splice(targetIndex, 0, draggedItem);

    // Apply temporary state for instant feedback
    setQueueList(rearrangedQueue.map((item, idx) => ({ ...item, numero_passage: idx + 1 })));
    setDraggedIdx(null);

    // Save rearranged order to backend database
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;

      const orderedIds = rearrangedQueue.map(item => item.id);
      await reorderQueue(orderedIds, token);
      fetchData(); // Sync up fully
    } catch (error) {
      console.error("Error reordering queue:", error);
      alert("Erreur lors de la réorganisation du طابور");
      fetchData(); // Rollback to backend state
    }
  };

  // ==================== CALCULATION & DATA: FINANCES ====================
  const todayStr = new Date().toISOString().split('T')[0];

  // Filtered Payments
  const filteredPayments = payments.filter(pay => {
    const matchesName = pay.patient.toLowerCase().includes(finSearchName.toLowerCase());
    if (!matchesName) return false;

    if (finTimeFilter === 'today') {
      return pay.date === todayStr;
    } else if (finTimeFilter === 'week') {
      // Date within last 7 days
      const limitDate = new Date();
      limitDate.setDate(limitDate.getDate() - 7);
      const limitStr = limitDate.toISOString().split('T')[0];
      return pay.date >= limitStr;
    } else if (finTimeFilter === 'month') {
      // Date within last 30 days
      const limitDate = new Date();
      limitDate.setDate(limitDate.getDate() - 30);
      const limitStr = limitDate.toISOString().split('T')[0];
      return pay.date >= limitStr;
    }
    return true;
  });

  // Financial Stats Totals
  const totalRevenue = payments.reduce((sum, p) => sum + p.paid, 0);
  const monthlyRevenue = payments
    .filter(p => p.date.startsWith(todayStr.substring(0, 7)))
    .reduce((sum, p) => sum + p.paid, 0);
  const totalDues = payments.reduce((sum, p) => sum + p.rest, 0);

  // Graph Data
  const graphData = [
    { label: '30 Mai', value: 12000 },
    { label: '31 Mai', value: 18000 },
    { label: '01 Juin', value: 8000 },
    { label: '02 Juin', value: 25000 },
    { label: '03 Juin', value: 15000 },
    { label: '04 Juin', value: 31000 },
    { label: '05 Juin', value: 39000 },
  ];

  const maxVal = Math.max(...graphData.map(d => d.value), 40000);
  const chartWidth = 550;
  const chartHeight = 160;
  const paddingX = 40;
  const paddingY = 20;

  const points = graphData.map((d, index) => {
    const x = paddingX + (index * (chartWidth - paddingX * 2)) / (graphData.length - 1);
    const y = chartHeight - paddingY - (d.value / maxVal) * (chartHeight - paddingY * 2);
    return { x, y, label: d.label, val: d.value };
  });

  const polylinePoints = points.map(p => `${p.x},${p.y}`).join(' ');
  const polygonPoints = `${points[0].x},${chartHeight - paddingY} ${polylinePoints} ${points[points.length - 1].x},${chartHeight - paddingY}`;

  return (
    <div className="dashboard-container">
      {/* Sidebar Navigation */}
      <aside className="dashboard-sidebar">
        <div className="sidebar-brand">
          <div className="logo-icon-container">
            <Stethoscope size={32} className="logo-brand-icon" />
          </div>
          <span className="brand-logo-text">Clinix</span>
          <div className="specialty-badge secretary-role-badge">Secrétariat</div>
        </div>

        <nav className="sidebar-nav">
          <button
            className={`nav-item ${activeTab === 'rdv' ? 'active' : ''}`}
            onClick={() => setActiveTab('rdv')}
          >
            <Clock size={18} />
            <span>Rendez-vous & File</span>
            {queueList.filter(q => q.etat_actuel === 'En attente').length > 0 && (
              <span className="badge-count">
                {queueList.filter(q => q.etat_actuel === 'En attente').length}
              </span>
            )}
          </button>

          <button
            className={`nav-item ${activeTab === 'finance' ? 'active' : ''}`}
            onClick={() => setActiveTab('finance')}
          >
            <DollarSign size={18} />
            <span>Statistiques & Caisse</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile-summary">
            <div className="user-avatar secretary-avatar">
              {user.last_name[0]}{user.first_name[0]}
            </div>
            <div className="user-info">
              <div className="user-name">{user.first_name} {user.last_name}</div>
              <div className="user-role">Secrétaire</div>
            </div>
          </div>
          <button className="btn-logout" onClick={onLogout}>
            <LogOut size={16} />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className="dashboard-main">
        {/* Top Navbar */}
        <header className="main-header">
          <div className="header-title-section">
            <h1>{user.nom_cabinet}</h1>
            <p className="header-subtitle">
              {user.adresse_cabinet || 'Alger, Algérie'} &bull; Espace Secrétaire connecté
            </p>
          </div>
          <div className="local-network-status">
            <div className="status-dot online"></div>
            <span>LAN Client Actif</span>
          </div>
        </header>

        <div className="workspace-content">
          {loading ? (
            <div className="loading-state glass-panel" style={{ padding: '40px', textAlign: 'center' }}>
              <p>Chargement des données locales...</p>
            </div>
          ) : (
            <>
              {/* TAB 1: RENDEZ-VOUS & FILE D'ATTENTE */}
              {activeTab === 'rdv' && (
                <div className="tab-pane animate-fade-in">
                  <div className="sec-rdv-grid-single">
                    {/* FILE D'ATTENTE SYSTEM WITH DRAG & DROP */}
                    <div className="glass-panel content-card">
                      <div className="card-header">
                        <div className="card-header-icon-title">
                          <Clock className="header-icon" size={20} />
                          <h2>File d'attente du jour (Actifs)</h2>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <span className="patient-count-indicator">
                            {queueList.filter(q => q.etat_actuel !== 'Terminé').length} patients au cabinet
                          </span>
                          <button
                            className="btn btn-primary btn-sm flex-align-center"
                            onClick={() => setShowBookModal(true)}
                            style={{ padding: '6px 12px', gap: '4px' }}
                          >
                            <Plus size={16} /> Prendre RDV
                          </button>
                        </div>
                      </div>

                      <div className="queue-list-wrapper scrollable-container-large">
                        {queueList.length === 0 ? (
                          <div className="empty-state">
                            <AlertCircle size={36} className="text-muted" />
                            <p>Aucun patient dans la file d'attente actuellement.</p>
                            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                              Cliquez sur "+ Prendre RDV" pour planifier et inscrire un patient.
                            </p>
                          </div>
                        ) : (
                          <div className="dnd-queue-container">
                            {queueList.map((item, idx) => (
                              <div
                                key={item.id}
                                draggable
                                onDragStart={(e) => handleDragStart(e, idx)}
                                onDragOver={(e) => handleDragOver(e)}
                                onDrop={(e) => handleDrop(e, idx)}
                                onDragEnd={() => setDraggedIdx(null)}
                                className={`queue-list-item draggable-ticket ${
                                  item.etat_actuel === 'Chez le médecin' ? 'current-patient' : ''
                                } ${draggedIdx === idx ? 'dragging' : ''}`}
                              >
                                <div className="drag-handle-dots" title="Glisser pour réorganiser">
                                  <div className="dot"></div>
                                  <div className="dot"></div>
                                  <div className="dot"></div>
                                </div>
                                <div className="ticket-number">N° {item.numero_passage}</div>
                                <div className="item-details">
                                  <div className="item-name">
                                    {item.rdv?.patient?.nom?.toUpperCase()} {item.rdv?.patient?.prenom}
                                  </div>
                                  <div className="item-meta">
                                    {item.rdv?.patient?.telephone && (
                                      <>
                                        <span className="phone-span">
                                          <Phone size={10} style={{ marginRight: '3px' }} />
                                          {item.rdv.patient.telephone}
                                        </span>
                                        <span className="dot-divider">&bull;</span>
                                      </>
                                    )}
                                    <span>Planifié à: {item.rdv?.heure_rdv || '09:00'}</span>
                                    <span className="dot-divider">&bull;</span>
                                    <span>Motif: {item.rdv?.motif || 'Consultation'}</span>
                                  </div>
                                </div>
                                <div className="item-actions">
                                  {item.etat_actuel === 'En attente' && (
                                    <button
                                      className="btn btn-primary btn-sm"
                                      onClick={() => handleQueueStatusChange(item.id, 'Chez le médecin')}
                                    >
                                      Appeler
                                    </button>
                                  )}
                                  {item.etat_actuel === 'Chez le médecin' && (
                                    <button
                                      className="btn btn-success btn-sm"
                                      onClick={() => handleQueueStatusChange(item.id, 'Terminé')}
                                    >
                                      Terminer
                                    </button>
                                  )}
                                  {item.etat_actuel === 'Terminé' && (
                                    <span className="status-tag success">Terminé</span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* PLANNING APPOINTMENTS LIST */}
                  <div className="glass-panel content-card mt-20">
                    <div className="card-header">
                      <div className="card-header-icon-title">
                        <Calendar className="header-icon" size={20} />
                        <h2>Planning complet des rendez-vous</h2>
                      </div>
                    </div>

                    <div className="table-responsive">
                      <table className="ledger-table">
                        <thead>
                          <tr>
                            <th>Patient</th>
                            <th>Téléphone</th>
                            <th>Date de visite</th>
                            <th>Heure</th>
                            <th>Motif</th>
                            <th>Statut</th>
                            <th className="text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {appointments.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="text-center text-muted py-20">
                                Aucun rendez-vous planifié.
                              </td>
                            </tr>
                          ) : (
                            appointments.map((appt) => (
                              <tr key={appt.id}>
                                <td>
                                  <strong>
                                    {appt.patient?.nom?.toUpperCase()} {appt.patient?.prenom}
                                  </strong>
                                </td>
                                <td>{appt.patient?.telephone || '—'}</td>
                                <td>{appt.date_rdv}</td>
                                <td>{appt.heure_rdv}</td>
                                <td>{appt.motif}</td>
                                <td>
                                  <span
                                    className={`status-tag ${
                                      appt.statut === 'Terminé'
                                        ? 'success'
                                        : appt.statut === 'Présent'
                                        ? 'info'
                                        : appt.statut === 'Annulé'
                                        ? 'danger'
                                        : 'warning'
                                    }`}
                                  >
                                    {appt.statut}
                                  </span>
                                </td>
                                <td className="text-right actions-column">
                                  {appt.statut !== 'Annulé' && appt.statut !== 'Terminé' && (
                                    <>
                                      <button
                                        className="btn btn-secondary btn-sm mr-5"
                                        onClick={() => openReportModal(appt)}
                                      >
                                        Reporter
                                      </button>
                                      <button
                                        className="btn btn-danger-outline btn-sm"
                                        onClick={() => handleCancelRdv(appt.id)}
                                      >
                                        Annuler
                                      </button>
                                    </>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: FINANCIAL STATS & GRAPH */}
              {activeTab === 'finance' && (
                <div className="tab-pane animate-fade-in">
                  <div className="finance-summary-grid">
                    <div className="glass-panel stats-card">
                      <div className="stats-icon-box invoiced">
                        <TrendingUp size={20} />
                      </div>
                      <div className="stats-data">
                        <span className="stats-title">Revenu Global Encaissé</span>
                        <span className="stats-value">{totalRevenue.toLocaleString()} DA</span>
                      </div>
                    </div>

                    <div className="glass-panel stats-card">
                      <div className="stats-icon-box collected">
                        <Check size={20} />
                      </div>
                      <div className="stats-data">
                        <span className="stats-title">Revenu du Mois ({todayStr.substring(5, 7)})</span>
                        <span className="stats-value">{monthlyRevenue.toLocaleString()} DA</span>
                      </div>
                    </div>

                    <div className="glass-panel stats-card">
                      <div className="stats-icon-box remaining">
                        <Clock size={20} />
                      </div>
                      <div className="stats-data">
                        <span className="stats-title">Total Restant à Percevoir</span>
                        <span className="stats-value">{totalDues.toLocaleString()} DA</span>
                      </div>
                    </div>
                  </div>

                  <div className="pane-grid-2 mt-20">
                    {/* 1. VISUAL REVENUE GRAPH */}
                    <div className="glass-panel content-card">
                      <div className="card-header">
                        <h2>Graphique des revenus par temps</h2>
                      </div>
                      <div className="chart-container">
                        <svg width="100%" height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="svg-chart">
                          <defs>
                            <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.4" />
                              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>

                          {/* Y Axis Grid lines */}
                          {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                            const y = paddingY + ratio * (chartHeight - paddingY * 2);
                            return (
                              <line
                                key={i}
                                x1={paddingX}
                                y1={y}
                                x2={chartWidth - paddingX}
                                y2={y}
                                stroke="rgba(0, 101, 145, 0.08)"
                                strokeWidth="1"
                                strokeDasharray="4 4"
                              />
                            );
                          })}

                          {/* Area polygon */}
                          <polygon points={polygonPoints} fill="url(#chartGrad)" />

                          {/* Path line */}
                          <path
                            d={`M ${points.map(p => `${p.x} ${p.y}`).join(' L ')}`}
                            fill="none"
                            stroke="var(--primary)"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />

                          {/* Dots and Labels */}
                          {points.map((p, idx) => (
                            <g key={idx} className="chart-node">
                              <circle
                                cx={p.x}
                                cy={p.y}
                                r="5"
                                fill="var(--primary)"
                                stroke="#fff"
                                strokeWidth="2"
                              >
                                <title>{`${p.val} DA`}</title>
                              </circle>
                              {/* Value Tag on hover */}
                              <text
                                x={p.x}
                                y={p.y - 10}
                                textAnchor="middle"
                                fontSize="10"
                                fontWeight="600"
                                fill="var(--text-primary)"
                                className="chart-value-text"
                              >
                                {p.val / 1000}k
                              </text>
                              {/* X-axis labels */}
                              <text
                                x={p.x}
                                y={chartHeight - 4}
                                textAnchor="middle"
                                fontSize="10"
                                fill="var(--text-muted)"
                                fontWeight="500"
                              >
                                {p.label}
                              </text>
                            </g>
                          ))}
                        </svg>
                      </div>
                    </div>

                    {/* 2. TRANSACTION FILTERS */}
                    <div className="glass-panel content-card">
                      <div className="card-header">
                        <h2>Filtres des transactions</h2>
                      </div>
                      <div className="filters-form">
                        <div className="form-group">
                          <label className="form-label">
                            <Search size={14} /> Rechercher par Patient
                          </label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Entrez le nom du patient..."
                            value={finSearchName}
                            onChange={(e) => setFinSearchName(e.target.value)}
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">
                            <Filter size={14} /> Période Temporelle
                          </label>
                          <div className="time-filter-buttons">
                            <button
                              className={`btn btn-sm ${finTimeFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
                              onClick={() => setFinTimeFilter('all')}
                            >
                              Tout l'historique
                            </button>
                            <button
                              className={`btn btn-sm ${finTimeFilter === 'today' ? 'btn-primary' : 'btn-secondary'}`}
                              onClick={() => setFinTimeFilter('today')}
                            >
                              Aujourd'hui
                            </button>
                            <button
                              className={`btn btn-sm ${finTimeFilter === 'week' ? 'btn-primary' : 'btn-secondary'}`}
                              onClick={() => setFinTimeFilter('week')}
                            >
                              Cette semaine
                            </button>
                            <button
                              className={`btn btn-sm ${finTimeFilter === 'month' ? 'btn-primary' : 'btn-secondary'}`}
                              onClick={() => setFinTimeFilter('month')}
                            >
                              Ce mois
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* TRANSACTIONS HISTORY TABLE */}
                  <div className="glass-panel content-card mt-20">
                    <div className="card-header">
                      <h2>Historique détaillé des transactions</h2>
                      <span className="patient-count-indicator">
                        {filteredPayments.length} transactions trouvées
                      </span>
                    </div>

                    <div className="table-responsive">
                      <table className="ledger-table">
                        <thead>
                          <tr>
                            <th>Patient</th>
                            <th>Montant Total</th>
                            <th>Reçu (DA)</th>
                            <th>Reste (DA)</th>
                            <th>Date & Heure</th>
                            <th>Statut</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredPayments.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="text-center text-muted py-20">
                                Aucune transaction ne correspond aux critères de recherche.
                              </td>
                            </tr>
                          ) : (
                            filteredPayments.map((pay) => (
                              <tr key={pay.id}>
                                <td><strong>{pay.patient}</strong></td>
                                <td>{pay.total.toLocaleString()} DA</td>
                                <td className="text-success">{pay.paid.toLocaleString()} DA</td>
                                <td className={pay.rest > 0 ? 'text-danger' : 'text-muted'}>
                                  {pay.rest.toLocaleString()} DA
                                </td>
                                <td>{pay.date} à {pay.time}</td>
                                <td>
                                  <span
                                    className={`status-tag ${
                                      pay.status === 'Payé'
                                        ? 'success'
                                        : pay.status === 'Partiellement payé'
                                        ? 'warning'
                                        : 'danger'
                                    }`}
                                  >
                                    {pay.status}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* 1. BOOKING RDV OVERLAY MODAL */}
      {showBookModal && (
        <div
          className="modal-overlay animate-fade-in"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div className="glass-panel" style={{ width: '500px', padding: '30px', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
            <button
              className="btn-icon-only"
              style={{ position: 'absolute', top: '20px', right: '20px' }}
              onClick={() => setShowBookModal(false)}
            >
              <X size={20} />
            </button>
            
            <div className="card-header-icon-title" style={{ marginBottom: '20px' }}>
              <Calendar className="header-icon" size={24} />
              <h2>Prendre un Rendez-vous</h2>
            </div>

            <form onSubmit={handleBookRdv}>
              {/* Patient Details */}
              <div className="form-group-section-title">Informations du Patient</div>
              
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label"><User size={13} /> Nom de famille</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ex: Benali"
                    value={bookForm.nom}
                    onChange={(e) => setBookForm(prev => ({ ...prev, nom: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label"><User size={13} /> Prénom</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ex: Farid"
                    value={bookForm.prenom}
                    onChange={(e) => setBookForm(prev => ({ ...prev, prenom: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label"><Phone size={13} /> Numéro de Téléphone</label>
                <input
                  type="tel"
                  className="form-input"
                  placeholder="Ex: 0550123456"
                  value={bookForm.telephone}
                  onChange={(e) => setBookForm(prev => ({ ...prev, telephone: e.target.value }))}
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Date de Naissance</label>
                  <input
                    type="date"
                    className="form-input"
                    value={bookForm.date_naissance}
                    onChange={(e) => setBookForm(prev => ({ ...prev, date_naissance: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Genre</label>
                  <select
                    className="form-input form-select"
                    value={bookForm.genre}
                    onChange={(e) => setBookForm(prev => ({ ...prev, genre: e.target.value }))}
                  >
                    <option value="M">Masculin</option>
                    <option value="F">Féminin</option>
                  </select>
                </div>
              </div>

              {/* Consultation Details */}
              <div className="form-group-section-title" style={{ marginTop: '15px' }}>Détails de la Consultation</div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Date du rdv</label>
                  <input
                    type="date"
                    className="form-input"
                    value={bookForm.date_rdv}
                    onChange={(e) => setBookForm(prev => ({ ...prev, date_rdv: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Heure du rdv</label>
                  <input
                    type="time"
                    className="form-input"
                    value={bookForm.heure_rdv}
                    onChange={(e) => setBookForm(prev => ({ ...prev, heure_rdv: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '25px' }}>
                <label className="form-label">Motif de Visite</label>
                <select
                  className="form-input form-select"
                  value={bookForm.motif}
                  onChange={(e) => setBookForm(prev => ({ ...prev, motif: e.target.value }))}
                >
                  <option value="Consultation standard">Consultation standard</option>
                  <option value="Détartrage">Détartrage</option>
                  <option value="Douleur Molaire">Douleur dentaire</option>
                  <option value="Orthodontie">Contrôle ODF</option>
                  <option value="Extraction">Extraction chirurgicale</option>
                </select>
              </div>

              <button type="submit" className="btn btn-primary btn-full-width">
                <Plus size={18} />
                Planifier le Rendez-vous
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. REPORT MODAL (RESCHEDULE APPOINTMENT) */}
      {reportingRdv && (
        <div
          className="modal-overlay animate-fade-in"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div className="glass-panel" style={{ width: '400px', padding: '30px', position: 'relative' }}>
            <button
              className="btn-icon-only"
              style={{ position: 'absolute', top: '20px', right: '20px' }}
              onClick={() => setReportingRdv(null)}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '10px' }}>Reporter le Rendez-vous</h2>
            <p className="text-muted" style={{ marginBottom: '20px', fontSize: '14px' }}>
              Patient: <strong>{reportingRdv.patient?.nom?.toUpperCase()} {reportingRdv.patient?.prenom}</strong>
            </p>

            <form onSubmit={handleReportRdvSubmit}>
              <div className="form-group" style={{ marginBottom: '15px' }}>
                <label className="form-label">Nouvelle Date</label>
                <input
                  type="date"
                  className="form-input"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label className="form-label">Nouvel Heure</label>
                <input
                  type="time"
                  className="form-input"
                  value={reportTime}
                  onChange={(e) => setReportTime(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary btn-full-width">
                Enregistrer la modification
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
