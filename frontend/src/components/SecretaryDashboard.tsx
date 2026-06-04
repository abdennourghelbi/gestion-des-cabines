import React, { useState } from 'react';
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
  AlertCircle
} from 'lucide-react';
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

  // ==================== STATE: RENDEZ-VOUS & QUEUE ====================
  
  // Attending queue of the day (Patients currently in the waiting room)
  const [queueList, setQueueList] = useState([
    { id: 1, name: 'Brahimi Sofiane', time: '09:15', reason: 'Détartrage', num: 1, status: 'Chez le médecin' },
    { id: 2, name: 'Chaoui Amina', time: '10:00', reason: 'Douleur Molaire', num: 2, status: 'En attente' },
    { id: 3, name: 'Zitouni Karim', time: '10:30', reason: 'Extraction', num: 3, status: 'En attente' },
  ]);

  // Master Scheduled Appointments List (Planning)
  const [appointments, setAppointments] = useState([
    { id: 101, name: 'Brahimi Sofiane', date: '2026-06-04', time: '09:15', reason: 'Détartrage', status: 'Présent' },
    { id: 102, name: 'Chaoui Amina', date: '2026-06-04', time: '10:00', reason: 'Douleur Molaire', status: 'Présent' },
    { id: 103, name: 'Zitouni Karim', date: '2026-06-04', time: '10:30', reason: 'Extraction', status: 'Présent' },
    { id: 104, name: 'Boumaza Yasmine', date: '2026-06-04', time: '14:00', reason: 'Consultation Contrôle', status: 'En attente' },
    { id: 105, name: 'Benali Farid', date: '2026-06-05', time: '09:00', reason: 'Consultation standard', status: 'En attente' },
    { id: 106, name: 'Amrani Sarah', date: '2026-06-05', time: '11:15', reason: 'Orthodontie', status: 'En attente' },
    { id: 107, name: 'Kaddour Mourad', date: '2026-06-06', time: '10:30', reason: 'Détartrage', status: 'En attente' },
  ]);

  // Booking Form Fields
  const [bookName, setBookName] = useState('');
  const [bookDate, setBookDate] = useState('2026-06-04');
  const [bookTime, setBookTime] = useState('11:00');
  const [bookReason, setBookReason] = useState('Consultation standard');

  // Reschedule Modal State
  const [reportingRdv, setReportingRdv] = useState<any>(null);
  const [reportDate, setReportDate] = useState('');
  const [reportTime, setReportTime] = useState('');

  // Queue additions
  const [newQueueName, setNewQueueName] = useState('');
  const [newQueueReason] = useState('Consultation standard');

  // ==================== STATE: FINANCE & TRANSACTIONS ====================
  
  const [payments] = useState([
    { id: 1, patient: 'Brahimi Sofiane', total: 2000, paid: 2000, rest: 0, status: 'Payé', date: '2026-06-04', time: '10:30' },
    { id: 2, patient: 'Chaoui Amina', total: 6500, paid: 3000, rest: 3500, status: 'Partiellement payé', date: '2026-06-04', time: '11:45' },
    { id: 3, patient: 'Boumaza Yasmine', total: 2000, paid: 2000, rest: 0, status: 'Payé', date: '2026-06-03', time: '15:20' },
    { id: 4, patient: 'Zitouni Karim', total: 4000, paid: 0, rest: 4000, status: 'Impayé', date: '2026-06-03', time: '11:10' },
    { id: 5, patient: 'Ghozali Meriem', total: 5000, paid: 5000, rest: 0, status: 'Payé', date: '2026-06-02', time: '09:45' },
    { id: 6, patient: 'Mebarki Sidali', total: 3000, paid: 3000, rest: 0, status: 'Payé', date: '2026-06-01', time: '16:00' },
    { id: 7, patient: 'Hammadi Fatiha', total: 8000, paid: 4000, rest: 4000, status: 'Partiellement payé', date: '2026-05-28', time: '10:15' },
    { id: 8, patient: 'Belkacem Yacine', total: 2500, paid: 2500, rest: 0, status: 'Payé', date: '2026-05-25', time: '14:30' },
  ]);

  // Filters for Transactions
  const [finSearchName, setFinSearchName] = useState('');
  const [finTimeFilter, setFinTimeFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');

  // ==================== ACTIONS: RENDEZ-VOUS & QUEUE ====================

  // Book a new appointment
  const handleBookRdv = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookName.trim()) return;

    const newRdv = {
      id: Date.now(),
      name: bookName,
      date: bookDate,
      time: bookTime,
      reason: bookReason,
      status: 'En attente'
    };

    setAppointments(prev => [newRdv, ...prev]);

    // If appointment is booked for today, check if they should go to queue
    if (bookDate === '2026-06-04') {
      const nextNum = queueList.length > 0 ? Math.max(...queueList.map(q => q.num)) + 1 : 1;
      setQueueList(prev => [
        ...prev,
        {
          id: newRdv.id,
          name: newRdv.name,
          time: newRdv.time,
          reason: newRdv.reason,
          num: nextNum,
          status: 'En attente'
        }
      ]);
    }

    setBookName('');
    alert('Rendez-vous enregistré avec succès !');
  };

  // Add someone manually to the attending queue (arriving now)
  const handleAddToQueue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQueueName.trim()) return;

    const nextNum = queueList.length > 0 ? Math.max(...queueList.map(q => q.num)) + 1 : 1;
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const newQueueItem = {
      id: Date.now(),
      name: newQueueName,
      time: timeStr,
      reason: newQueueReason,
      num: nextNum,
      status: 'En attente' as const
    };

    setQueueList(prev => [...prev, newQueueItem]);
    
    // Also create an appt record for tracking
    setAppointments(prev => [
      {
        id: newQueueItem.id,
        name: newQueueItem.name,
        date: '2026-06-04',
        time: newQueueItem.time,
        reason: newQueueItem.reason,
        status: 'Présent'
      },
      ...prev
    ]);

    setNewQueueName('');
  };

  // Update Status of Patient in the active queue
  const handleQueueStatusChange = (id: number, nextStatus: 'En attente' | 'Chez le médecin' | 'Terminé') => {
    setQueueList(prev => prev.map(q => {
      if (q.id === id) {
        return { ...q, status: nextStatus };
      }
      return q;
    }));

    // Update corresponding appt status
    setAppointments(prev => prev.map(appt => {
      if (appt.id === id) {
        return { ...appt, status: nextStatus === 'Terminé' ? 'Terminé' : 'Présent' };
      }
      return appt;
    }));
  };

  // Cancel an appointment
  const handleCancelRdv = (id: number) => {
    if (!window.confirm('Voulez-vous vraiment annuler ce rendez-vous ?')) return;

    setAppointments(prev => prev.map(appt => {
      if (appt.id === id) {
        return { ...appt, status: 'Annulé' };
      }
      return appt;
    }));

    // Also remove from active queue if present
    setQueueList(prev => prev.filter(q => q.id !== id));
  };

  // Open report modal
  const openReportModal = (appt: any) => {
    setReportingRdv(appt);
    setReportDate(appt.date);
    setReportTime(appt.time);
  };

  // Submit reschedule
  const handleReportRdvSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingRdv) return;

    setAppointments(prev => prev.map(appt => {
      if (appt.id === reportingRdv.id) {
        return {
          ...appt,
          date: reportDate,
          time: reportTime,
          status: 'En attente'
        };
      }
      return appt;
    }));

    // If they were in today's queue but rescheduled to another date, remove them from queue
    if (reportingRdv.date === '2026-06-04' && reportDate !== '2026-06-04') {
      setQueueList(prev => prev.filter(q => q.id !== reportingRdv.id));
    }
    // If rescheduled to today, check if already in queue, otherwise add them
    else if (reportDate === '2026-06-04' && reportingRdv.date !== '2026-06-04') {
      if (!queueList.some(q => q.id === reportingRdv.id)) {
        const nextNum = queueList.length > 0 ? Math.max(...queueList.map(q => q.num)) + 1 : 1;
        setQueueList(prev => [
          ...prev,
          {
            id: reportingRdv.id,
            name: reportingRdv.name,
            time: reportTime,
            reason: reportingRdv.reason,
            num: nextNum,
            status: 'En attente'
          }
        ]);
      }
    }

    setReportingRdv(null);
    alert('Rendez-vous reporté avec succès !');
  };

  // ==================== CALCULATION & DATA: FINANCES ====================

  // Filtered Payments
  const filteredPayments = payments.filter(pay => {
    // 1. Filter by Name
    const matchesName = pay.patient.toLowerCase().includes(finSearchName.toLowerCase());
    
    // 2. Filter by Date range
    if (!matchesName) return false;

    if (finTimeFilter === 'today') {
      return pay.date === '2026-06-04';
    } else if (finTimeFilter === 'week') {
      // Simplification: dates between 2026-05-28 and 2026-06-04
      return pay.date >= '2026-05-28';
    } else if (finTimeFilter === 'month') {
      // Simplification: dates starting with 2026-06 or 2026-05 (last 30 days)
      return pay.date >= '2026-05-04';
    }
    return true;
  });

  // Financial Stats Totals (Based on all payments)
  const totalRevenue = payments.reduce((sum, p) => sum + p.paid, 0);
  
  // Calculate monthly revenue (e.g. June 2026 payments starting with '2026-06')
  const monthlyRevenue = payments
    .filter(p => p.date.startsWith('2026-06'))
    .reduce((sum, p) => sum + p.paid, 0);

  const totalDues = payments.reduce((sum, p) => sum + p.rest, 0);

  // MOCK GRAPH DATA (Last 7 Days)
  const graphData = [
    { label: '29 Mai', value: 12000 },
    { label: '30 Mai', value: 18000 },
    { label: '31 Mai', value: 8000 },
    { label: '01 Juin', value: 25000 },
    { label: '02 Juin', value: 15000 },
    { label: '03 Juin', value: 31000 },
    { label: '04 Juin', value: 39000 },
  ];

  // SVG Chart Computations
  const maxVal = Math.max(...graphData.map(d => d.value), 40000);
  const chartWidth = 550;
  const chartHeight = 160;
  const paddingX = 40;
  const paddingY = 20;

  // Build points string for SVG polyline and polygon fill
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
            {queueList.filter(q => q.status === 'En attente').length > 0 && (
              <span className="badge-count">
                {queueList.filter(q => q.status === 'En attente').length}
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
          {/* TAB 1: RENDUEZ-VOUS & FILE D'ATTENTE */}
          {activeTab === 'rdv' && (
            <div className="tab-pane animate-fade-in">
              <div className="sec-rdv-grid">
                {/* 1. PRENDRE RDV FORM */}
                <div className="glass-panel content-card">
                  <div className="card-header">
                    <div className="card-header-icon-title">
                      <Calendar className="header-icon" size={20} />
                      <h2>Prendre un Rendez-vous</h2>
                    </div>
                  </div>
                  <form onSubmit={handleBookRdv} className="booking-form">
                    <div className="form-group">
                      <label className="form-label">Nom Complet du Patient</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Ex: Benali Farid"
                        value={bookName}
                        onChange={(e) => setBookName(e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label className="form-label">Date du rdv</label>
                        <input
                          type="date"
                          className="form-input"
                          value={bookDate}
                          onChange={(e) => setBookDate(e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Heure du rdv</label>
                        <input
                          type="time"
                          className="form-input"
                          value={bookTime}
                          onChange={(e) => setBookTime(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Motif de Visite</label>
                      <select
                        className="form-input form-select"
                        value={bookReason}
                        onChange={(e) => setBookReason(e.target.value)}
                      >
                        <option value="Consultation standard">Consultation standard</option>
                        <option value="Détartrage">Détartrage</option>
                        <option value="Douleur Molaire">Douleur dentaire</option>
                        <option value="Orthodontie">Contrôle ODF</option>
                        <option value="Extraction">Extraction chirurgicale</option>
                      </select>
                    </div>

                    <button type="submit" className="btn btn-primary btn-full-width mt-10">
                      <Plus size={18} />
                      Enregistrer le Rendez-vous
                    </button>
                  </form>
                </div>

                {/* 2. ATTENDING LIVE QUEUE OF THE DAY */}
                <div className="glass-panel content-card">
                  <div className="card-header">
                    <div className="card-header-icon-title">
                      <Clock className="header-icon" size={20} />
                      <h2>File d'attente du jour (04 Juin)</h2>
                    </div>
                    <span className="patient-count-indicator">
                      {queueList.filter(q => q.status !== 'Terminé').length} Actifs
                    </span>
                  </div>

                  {/* Quick Manually Check In Patient */}
                  <form onSubmit={handleAddToQueue} className="quick-queue-add">
                    <input
                      type="text"
                      className="form-input quick-input"
                      placeholder="Patient arrivé au cabinet..."
                      value={newQueueName}
                      onChange={(e) => setNewQueueName(e.target.value)}
                    />
                    <button type="submit" className="btn btn-primary btn-sm" title="Ajouter à la file">
                      <Plus size={16} />
                    </button>
                  </form>

                  <div className="queue-list-wrapper scrollable-container">
                    {queueList.length === 0 ? (
                      <div className="empty-state">
                        <AlertCircle size={32} className="text-muted" />
                        <p>Aucun patient dans la file d'attente actuellement.</p>
                      </div>
                    ) : (
                      queueList.map((item) => (
                        <div
                          key={item.id}
                          className={`queue-list-item ${
                            item.status === 'Chez le médecin' ? 'current-patient' : ''
                          }`}
                        >
                          <div className="ticket-number">N° {item.num}</div>
                          <div className="item-details">
                            <div className="item-name">{item.name}</div>
                            <div className="item-meta">
                              <span>Arrivé à: {item.time}</span>
                              <span className="dot-divider">&bull;</span>
                              <span>{item.reason}</span>
                            </div>
                          </div>
                          <div className="item-actions">
                            {item.status === 'En attente' && (
                              <button
                                className="btn btn-primary btn-sm"
                                onClick={() => handleQueueStatusChange(item.id, 'Chez le médecin')}
                              >
                                Appeler
                              </button>
                            )}
                            {item.status === 'Chez le médecin' && (
                              <button
                                className="btn btn-success btn-sm"
                                onClick={() => handleQueueStatusChange(item.id, 'Terminé')}
                              >
                                Terminer
                              </button>
                            )}
                            {item.status === 'Terminé' && (
                              <span className="status-tag success">Terminé</span>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* 3. PLANNING APPOINTMENTS LIST */}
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
                        <th>Date de visite</th>
                        <th>Heure</th>
                        <th>Motif</th>
                        <th>Statut</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {appointments.map((appt) => (
                        <tr key={appt.id}>
                          <td><strong>{appt.name}</strong></td>
                          <td>{appt.date}</td>
                          <td>{appt.time}</td>
                          <td>{appt.reason}</td>
                          <td>
                            <span
                              className={`status-tag ${
                                appt.status === 'Terminé'
                                  ? 'success'
                                  : appt.status === 'Présent'
                                  ? 'info'
                                  : appt.status === 'Annulé'
                                  ? 'danger'
                                  : 'warning'
                              }`}
                            >
                              {appt.status}
                            </span>
                          </td>
                          <td className="text-right actions-column">
                            {appt.status !== 'Annulé' && appt.status !== 'Terminé' && (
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
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FINANCIAL STATS & GRAPH */}
          {activeTab === 'finance' && (
            <div className="tab-pane animate-fade-in">
              {/* Financial Metrics Cards */}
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
                    <span className="stats-title">Revenu du Mois (Juin)</span>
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
                          {/* Value Tag on hover (simulated overlay) */}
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
        </div>
      </main>

      {/* REPORT MODAL (RESCHEDULE APPOINTMENT) */}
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
              Patient: <strong>{reportingRdv.name}</strong>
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
