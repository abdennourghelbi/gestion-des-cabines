import { toast } from 'react-hot-toast';
import React, { useState, useEffect } from 'react';
import {
  Clock,
  Calendar,
  DollarSign,
  LogOut,
  Check,
  Search,
  Stethoscope,
  X,
  Plus,
  Filter,
  AlertCircle,
  Phone,
  User
} from 'lucide-react';
import ConfirmModal from './ConfirmModal';
import {
  getLiveQueue,
  getPlanning,
  createRendezVous,
  cancelRendezVous,
  reportRendezVous,
  updateQueueStatus,
  reorderQueue,
  getCalendarData,
  getFinanceStats,
  payAppointment,
  getPatientsList
} from '../api/appointments';
import type { LiveQueueItem, Appointment, Patient, CalendarData, FinanceData } from '../types';
import './SecretaryDashboard.css';
import './CalendarView.css';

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
  const [activeTab, setActiveTab] = useState<'rdv' | 'finance' | 'calendar'>('rdv');
  const [loading, setLoading] = useState(true);

  // ==================== STATE: CALENDAR ====================
  const [currentDate, setCurrentDate] = useState(new Date());
  const [calendarData, setCalendarData] = useState<CalendarData>({ stats: { today_count: 0, month_count: 0 }, appointments: [] });
  const [selectedDayRdv, setSelectedDayRdv] = useState<{date: string, appointments: Appointment[]} | null>(null);

  // ==================== STATE: RENDEZ-VOUS & QUEUE ====================
  const [queueList, setQueueList] = useState<LiveQueueItem[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  // Drag and Drop state
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  // Booking Form Modal State
  const [patientsList, setPatientsList] = useState<Patient[]>([]);
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);
  const [showBookModal, setShowBookModal] = useState(false);
  const [bookForm, setBookForm] = useState({
    nom: '',
    prenom: '',
    telephone: '',
    date_naissance: '1990-01-01',
    genre: 'M',
    date_rdv: new Date().toISOString().split('T')[0],
    heure_rdv: '09:00',
    motif: 'Consultation standard',
    taille: '',
    poids: ''
  });

  // Reschedule Modal State
  const [reportingRdv, setReportingRdv] = useState<Appointment | null>(null);
  const [reportDate, setReportDate] = useState('');
  const [reportTime, setReportTime] = useState('');

  // ==================== STATE: FINANCE & TRANSACTIONS ====================
  const [financeData, setFinanceData] = useState<FinanceData>({
    recette_aujourdhui: 0,
    recette_totale: 0,
    transactions: [],
    a_payer: []
  });

  const [selectedPayAppt, setSelectedPayAppt] = useState<any | null>(null);
  const [payPaymentMethod, setPayPaymentMethod] = useState<string>('ESPECE');
  const [payMontantVerse, setPayMontantVerse] = useState<string>('');

  // Filters for Transactions
  const [finSearchName, setFinSearchName] = useState('');
  const [finTimeFilter, setFinTimeFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');

  // Cancel confirm modal
  const [cancelConfirmId, setCancelConfirmId] = useState<number | null>(null);

  // ==================== FETCH DATA FROM BACKEND ====================
  const fetchData = async () => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;

      const [queueData, planningData, calData, finData, patData] = await Promise.all([
        getLiveQueue(token),
        getPlanning(token),
        getCalendarData(token, currentDate.getMonth() + 1, currentDate.getFullYear()),
        // Graceful fallback for finance stats – returns mock data on error/403
        getFinanceStats(token).catch(() => ({
          recette_aujourdhui: 0,
          recette_totale: 0,
          transactions: [],
          a_payer: []
        })),
        getPatientsList(token).catch(() => [])
      ]);

      const sortedQueue = [...(queueData || [])].sort((a, b) => {
        const timeA = a.rdv?.heure_rdv || '99:99';
        const timeB = b.rdv?.heure_rdv || '99:99';
        return timeA.localeCompare(timeB);
      });
      setQueueList(sortedQueue);
      setAppointments(planningData || []);
      setCalendarData(calData || { stats: { today_count: 0, month_count: 0 }, appointments: [] });
      setFinanceData(finData || { recette_aujourdhui: 0, recette_totale: 0, transactions: [], a_payer: [] });
      setPatientsList(patData?.results ? patData.results : (patData || []));
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  // Référence mutable pour toujours appeler la dernière version de fetchData
  // sans jamais avoir besoin de nettoyer ou recréer l'intervalle
  const fetchRef = React.useRef(fetchData);
  React.useEffect(() => {
    fetchRef.current = fetchData;
  }, [fetchData]);

  useEffect(() => {
    // 1. Déclenchement initial
    fetchRef.current();

    // 2. Sychronisation en temps réel : Polling silencieux et robuste toutes les 5 secondes
    const intervalId = setInterval(() => {
      console.log("Polling triggered at:", new Date().toLocaleTimeString());
      fetchRef.current().catch(err => console.error("Polling Error:", err));
    }, 5000);

    // 3. Nettoyage uniquement au démontage complet du composant
    return () => clearInterval(intervalId);
  }, []);

  // ==================== ACTIONS: RENDEZ-VOUS & QUEUE ====================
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
          genre: bookForm.genre,
          taille: bookForm.taille ? parseInt(bookForm.taille) : null,
          poids: bookForm.poids ? parseFloat(bookForm.poids) : null
        }
      };

      await createRendezVous(payload, token);
      toast.success('Rendez-vous enregistré avec succès !');
      setShowBookModal(false);

      // Reset form
      setBookForm({
        nom: '',
        prenom: '',
        telephone: '',
        date_naissance: '1990-01-01',
        genre: 'M',
        taille: '',
        poids: '',
        date_rdv: new Date().toISOString().split('T')[0],
        heure_rdv: '09:00',
        motif: 'Consultation standard'
      });

      fetchData();
    } catch (error: any) {
      console.error("Booking error:", error);
      toast.error(error.detail || error.message || "Erreur lors de la création du rendez-vous");
    }
  };

  const handleQueueStatusChange = async (rdvId: number, nextStatus: 'EN_ATTENTE' | 'PRESENT' | 'EN_CONSULT' | 'TERMINE') => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;

      await updateQueueStatus(rdvId, nextStatus, token);

      setQueueList(prev => prev.map(q => {
        if (q.rdv.id === rdvId) {
          return { ...q, etat_actuel: nextStatus };
        }
        return q;
      }));

      fetchData();
    } catch (error: any) {
      console.error("Error updating queue status:", error);
      toast.error(error.message || "Erreur lors de la mise à jour du statut");
    }
  };

  const handleCancelRdv = (id: number) => {
    setCancelConfirmId(id);
  };

  const confirmCancelRdv = async () => {
    if (cancelConfirmId === null) return;
    const id = cancelConfirmId;
    setCancelConfirmId(null);

    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;

      await cancelRendezVous(id, token);
      toast.success('Rendez-vous annulé avec succès !');
      fetchData();
    } catch (error) {
      console.error("Error cancelling appointment:", error);
      toast.error("Erreur lors de l'annulation");
    }
  };

  const openReportModal = (appt: any) => {
    setReportingRdv(appt);
    setReportDate(appt.date_rdv);
    setReportTime(appt.heure_rdv);
  };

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
      toast.success('Rendez-vous reporté avec succès !');
      fetchData();
    } catch (error) {
      console.error("Error reporting appointment:", error);
      toast.error("Erreur lors du report du rendez-vous");
    }
  };

  // ==================== ACTIONS: FINANCE ====================
  const handleOpenPayModal = (appt: any) => {
    setSelectedPayAppt(appt);
    setPayPaymentMethod('ESPECE');
    setPayMontantVerse(String(appt.reste_a_payer !== undefined ? appt.reste_a_payer : (appt.montant_total || '')));
  };

  const handlePayAppointmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPayAppt) return;
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;

      const amt = payMontantVerse ? Number(payMontantVerse) : undefined;
      await payAppointment(selectedPayAppt.id, token, payPaymentMethod, amt);
      toast.success('Paiement validé avec succès !');
      setSelectedPayAppt(null);
      fetchData(); // Refresh data to move it to transactions
    } catch (error) {
      console.error("Error paying appointment:", error);
      toast.error("Erreur lors de la validation du paiement");
    }
  };

  // ==================== DRAG & DROP HANDLERS ====================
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

    const rearrangedQueue = [...queueList];
    const [draggedItem] = rearrangedQueue.splice(draggedIdx, 1);
    rearrangedQueue.splice(targetIndex, 0, draggedItem);

    setQueueList(rearrangedQueue.map((item, idx) => ({ ...item, numero_passage: idx + 1 })));
    setDraggedIdx(null);

    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;

      const orderedIds = rearrangedQueue.map(item => item.id);
      await reorderQueue(orderedIds, token);
      fetchData(); // Sync up fully
    } catch (error) {
      console.error("Error reordering queue:", error);
      toast.error("Erreur lors de la réorganisation du طابور");
      fetchData(); // Rollback to backend state
    }
  };

  // ==================== CALCULATION & FILTERING ====================
  const todayStr = new Date().toISOString().split('T')[0];

  const filteredPayments = (financeData?.transactions || []).filter(pay => {
    // Name filter: only apply if the user typed something
    if (finSearchName.trim()) {
      const nameMatch = pay.patient
        ? pay.patient.toLowerCase().includes(finSearchName.toLowerCase())
        : false;
      if (!nameMatch) return false;
    }

    // Time filter using the ISO date field from backend
    const payDateStr = pay.date_iso || (pay.date ? pay.date.substring(0, 10) : '');
    if (!payDateStr) return finTimeFilter === 'all';

    if (finTimeFilter === 'today') {
      return payDateStr === todayStr;
    } else if (finTimeFilter === 'week') {
      // Current calendar week: Monday to today
      const now = new Date();
      const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon ...
      const daysToMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - daysToMon);
      const weekStartStr = weekStart.toISOString().split('T')[0];
      return payDateStr >= weekStartStr;
    } else if (finTimeFilter === 'month') {
      // Current calendar month
      const now = new Date();
      const monthStartStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      return payDateStr >= monthStartStr;
    }
    // 'all' — show everything
    return true;
  });

  const monthlyRevenue = financeData?.recette_aujourdhui || 0; // Using this as today revenue conceptually

  // Autocomplete patient filter
  const filteredPatients = patientsList.filter(p => 
    p.nom?.toLowerCase().includes(bookForm.nom.toLowerCase()) || 
    p.prenom?.toLowerCase().includes(bookForm.nom.toLowerCase())
  );

  const handlePatientSelect = (patient: any) => {
    setBookForm(prev => ({
      ...prev,
      nom: patient.nom,
      prenom: patient.prenom,
      telephone: patient.telephone || '',
      date_naissance: patient.date_naissance || '1990-01-01',
      genre: patient.genre || 'M'
    }));
    setShowPatientDropdown(false);
  };

  // ==================== RENDER ====================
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
            {(queueList || []).filter(q => q.etat_actuel === 'EN_ATTENTE' || q.etat_actuel === 'PRESENT').length > 0 && (
              <span className="badge-count">
                {(queueList || []).filter(q => q.etat_actuel === 'EN_ATTENTE' || q.etat_actuel === 'PRESENT').length}
              </span>
            )}
          </button>

          <button
            className={`nav-item ${activeTab === 'calendar' ? 'active' : ''}`}
            onClick={() => setActiveTab('calendar')}
          >
            <Calendar size={18} />
            <span>Calendrier</span>
          </button>

          <button
            className={`nav-item ${activeTab === 'finance' ? 'active' : ''}`}
            onClick={() => setActiveTab('finance')}
            style={{ position: 'relative' }}
          >
            <DollarSign size={18} />
            <span>Statistiques & Caisse</span>
            {(financeData?.a_payer || []).length > 0 && (
              <span style={{
                position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
                background: '#e74c3c', color: 'white', borderRadius: '50%', width: '20px', height: '20px',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 'bold'
              }}>
                {(financeData?.a_payer || []).length}
              </span>
            )}
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile-summary">
            <div className="user-avatar secretary-avatar">
              {user.last_name ? user.last_name[0] : ''}{user.first_name ? user.first_name[0] : ''}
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
                            {(queueList || []).filter(q => q.etat_actuel !== 'TERMINE').length} patients au cabinet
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
                        {(queueList || []).length === 0 ? (
                          <div className="empty-state">
                            <AlertCircle size={36} className="text-muted" />
                            <p>Aucun patient dans la file d'attente actuellement.</p>
                            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                              Cliquez sur "+" Prendre RDV pour planifier et inscrire un patient.
                            </p>
                          </div>
                        ) : (
                          <div className="dnd-queue-container">
                            {(queueList || []).map((item, idx) => (
                              <div
                                key={item.id}
                                draggable
                                onDragStart={(e) => handleDragStart(e, idx)}
                                onDragOver={(e) => handleDragOver(e)}
                                onDrop={(e) => handleDrop(e, idx)}
                                onDragEnd={() => setDraggedIdx(null)}
                                className={`queue-list-item draggable-ticket ${item.etat_actuel === 'EN_CONSULT' ? 'current-patient' : ''} ${draggedIdx === idx ? 'dragging' : ''}`}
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
                                  {item.etat_actuel === 'EN_ATTENTE' && (
                                    <button
                                      className="btn btn-primary btn-sm"
                                      onClick={() => handleQueueStatusChange(item.rdv.id, 'PRESENT')}
                                    >
                                      Patient Arrivé
                                    </button>
                                  )}
                                  {item.etat_actuel === 'PRESENT' && (
                                    <button
                                      className="btn btn-success btn-sm"
                                      onClick={() => handleQueueStatusChange(item.rdv.id, 'EN_CONSULT')}
                                    >
                                      Faire entrer
                                    </button>
                                  )}
                                  {item.etat_actuel === 'EN_CONSULT' && (
                                    <span className="status-tag warning">En Consultation</span>
                                  )}
                                  {(item.etat_actuel === 'TERMINE' || item.etat_actuel === 'PENDING_PAYMENT') && (
                                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                      <span className="status-tag success">En Attente de Paiement</span>
                                      <button 
                                        className="btn btn-success btn-sm"
                                        onClick={() => handleOpenPayModal(item.rdv)}
                                      >
                                        Encaisser
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* PLANNING APPOINTMENTS LIST */}
                    <div className="glass-panel content-card mt-20">
                      <div className="card-header">
                        <div className="card-header-icon-title">
                          <Calendar className="header-icon" size={20} />
                          <h2>Rendez-vous du jour en attente</h2>
                        </div>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => setActiveTab('calendar')}
                        >
                          Voir tout (Calendrier)
                        </button>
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
                              <th className="text-right">Statut</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(appointments || []).length === 0 ? (
                              <tr>
                                <td colSpan={7} className="text-center text-muted py-20">
                                  Aucun rendez-vous planifié.
                                </td>
                              </tr>
                            ) : (
                              (appointments || []).map((appt) => (
                                <tr key={appt.id}>
                                  <td>
                                    <strong>{appt.patient?.nom?.toUpperCase()} {appt.patient?.prenom}</strong>
                                  </td>
                                  <td>{appt.patient?.telephone || '—'}</td>
                                  <td>{appt.date_rdv}</td>
                                  <td>{appt.heure_rdv}</td>
                                  <td>{appt.motif}</td>
                                  <td className="text-right">
                                     <span className={`status-tag ${
                                       appt.statut === 'TERMINE' || appt.statut === 'ARCHIVED' || appt.statut === 'PAID' ? 'success' :
                                         appt.statut === 'PRESENT' || appt.statut === 'EN_CONSULT' ? 'info' :
                                           appt.statut === 'ANNULE' ? 'danger' : 'warning'
                                     }`}>
                                       {appt.statut}
                                     </span>
                                   </td>
                                   <td className="text-right actions-column">
                                     {appt.statut === 'EN_ATTENTE' && (
                                       <button
                                         className="btn btn-success btn-sm mr-5"
                                         onClick={() => handleQueueStatusChange(appt.id, 'PRESENT')}
                                         style={{ marginRight: '8px' }}
                                       >
                                         Marquer Présent
                                       </button>
                                     )}
                                     {appt.statut !== 'ANNULE' && appt.statut !== 'TERMINE' && appt.statut !== 'PAID' && appt.statut !== 'ARCHIVED' && appt.statut !== 'PENDING_PAYMENT' && (
                                       <>
                                         <button
                                           className="btn btn-secondary btn-sm mr-5"
                                           onClick={() => openReportModal(appt)}
                                         >Reporter</button>
                                         <button
                                           className="btn btn-danger-outline btn-sm"
                                           onClick={() => handleCancelRdv(appt.id)}
                                         >Annuler</button>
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
                </div>
              )}

              {/* TAB 3: CALENDAR */}
              {activeTab === 'calendar' && (
                <div className="tab-pane animate-fade-in">
                  <div className="finance-summary-grid">
                    <div className="glass-panel stats-card">
                      <div className="stats-icon-box invoiced">
                        <Calendar size={20} />
                      </div>
                      <div className="stats-data">
                        <span className="stats-title">RDV ce mois-ci</span>
                        <span className="stats-value">{calendarData?.stats?.month_count || 0}</span>
                      </div>
                    </div>
                    <div className="glass-panel stats-card">
                      <div className="stats-icon-box collected">
                        <Clock size={20} />
                      </div>
                      <div className="stats-data">
                        <span className="stats-title">RDV aujourd'hui</span>
                        <span className="stats-value">{calendarData?.stats?.today_count || 0}</span>
                      </div>
                    </div>
                  </div>

                  <div className="calendar-full-view mt-20" style={{ height: '700px' }}>
                    <div className="calendar-header-toolbar">
                      <h2 className="calendar-current-month">
                        {currentDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
                      </h2>
                      <div className="calendar-nav-controls">
                        <button className="calendar-today-btn" onClick={() => setCurrentDate(new Date())}>Aujourd'hui</button>
                        <button className="calendar-nav-btn" onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))}>&lt;</button>
                        <button className="calendar-nav-btn" onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))}>&gt;</button>
                      </div>
                    </div>

                    <div className="calendar-grid-wrapper">
                      <div className="calendar-days-header">
                        {['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'].map(d => (
                          <div key={d} className="calendar-day-name">{d}</div>
                        ))}
                      </div>

                      <div className="calendar-month-grid">
                        {/* Empty cells before month start */}
                        {Array.from({ length: new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay() }).map((_, i) => (
                          <div key={`empty-${i}`} className="calendar-cell other-month"></div>
                        ))}

                        {/* Month days */}
                        {Array.from({ length: new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate() }).map((_, i) => {
                          const day = i + 1;
                          const dateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                          const dayRdvs = (calendarData?.appointments || []).filter(a => a.date_rdv === dateStr);
                          const isToday = dateStr === new Date().toISOString().split('T')[0];

                          return (
                            <div
                              key={day}
                              className={`calendar-cell ${isToday ? 'is-today' : ''}`}
                              onClick={() => setSelectedDayRdv({ date: dateStr, appointments: dayRdvs })}
                            >
                              <div className="calendar-date-header">
                                <span className="calendar-date-number">{day}</span>
                              </div>
                              <div className="calendar-events-container">
                                {dayRdvs.slice(0, 4).map(rdv => (
                                  <div key={rdv.id} className={`calendar-event-block event-status-${rdv.statut ? rdv.statut.toLowerCase() : 'en_attente'}`}>
                                    <span className="calendar-event-time">{rdv.heure_rdv ? rdv.heure_rdv.substring(0, 5) : '09:00'}</span>
                                    <span className="calendar-event-title">{rdv.patient?.nom} {rdv.patient?.prenom}</span>
                                  </div>
                                ))}
                                {dayRdvs.length > 4 && (
                                  <div className="calendar-more-events">+{dayRdvs.length - 4} autres</div>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {/* Empty cells after month end */}
                        {Array.from({ length: 42 - (new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay() + new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate()) }).map((_, i) => (
                          <div key={`empty-end-${i}`} className="calendar-cell other-month"></div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: FINANCIAL STATS & GRAPH */}
              {activeTab === 'finance' && (
                <div className="tab-pane animate-fade-in">
                  {/* Caisse du jour Card */}
                  <div className="finance-summary-grid">
                    <div className="glass-panel stats-card">
                      <div className="stats-icon-box collected">
                        <Check size={20} />
                      </div>
                      <div className="stats-data">
                        <span className="stats-title">Caisse du jour</span>
                        <span className="stats-value">{monthlyRevenue.toLocaleString()} DA</span>
                      </div>
                    </div>
                  </div>
                  {/* File d'attente des paiements */}
                  <div className="glass-panel content-card mt-20">
                    <div className="card-header">
                      <h2>File d'attente des paiements</h2>
                      <span className="patient-count-indicator">
                        {(financeData?.a_payer || []).length} patient(s) en attente de paiement
                      </span>
                    </div>

                    <div className="table-responsive">
                      <table className="ledger-table">
                        <thead>
                          <tr>
                            <th>Patient</th>
                            <th>Motif</th>
                            <th>Médecin</th>
                            <th>Montant total (DA)</th>
                            <th>Montant payé (DA)</th>
                            <th>Reste à payer (DA)</th>
                            <th className="text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(financeData?.a_payer || []).length === 0 ? (
                            <tr>
                              <td colSpan={7} className="text-center text-muted py-20">
                                Aucun patient en attente de paiement.
                              </td>
                            </tr>
                          ) : (
                            (financeData?.a_payer || []).map((appt) => (
                              <tr key={appt.id}>
                                <td><strong>{appt.patient}</strong></td>
                                <td>{appt.motif}</td>
                                <td>{appt.doctor}</td>
                                <td>{appt.montant_total} DA</td>
                                <td>{appt.montant_paye} DA</td>
                                <td className="font-bold text-red-600" style={{ color: '#e74c3c', fontWeight: 'bold' }}>{appt.reste_a_payer} DA</td>
                                <td className="text-right">
                                  <button
                                    className="btn btn-success btn-sm"
                                    onClick={() => handleOpenPayModal(appt)}
                                  >
                                    Encaisser
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Transaction Filters */}
                  <div className="pane-grid-2 mt-20">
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
                            >Tout l'historique</button>
                            <button
                              className={`btn btn-sm ${finTimeFilter === 'today' ? 'btn-primary' : 'btn-secondary'}`}
                              onClick={() => setFinTimeFilter('today')}
                            >Aujourd'hui</button>
                            <button
                              className={`btn btn-sm ${finTimeFilter === 'week' ? 'btn-primary' : 'btn-secondary'}`}
                              onClick={() => setFinTimeFilter('week')}
                            >Cette semaine</button>
                            <button
                              className={`btn btn-sm ${finTimeFilter === 'month' ? 'btn-primary' : 'btn-secondary'}`}
                              onClick={() => setFinTimeFilter('month')}
                            >Ce mois</button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Transaction History Table */}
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
                            <th>Date & Heure</th>
                            <th>Patient</th>
                            <th>Motif</th>
                            <th>Prix (DA)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredPayments.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="text-center text-muted py-20">
                                Aucune transaction ne correspond aux critères de recherche.
                              </td>
                            </tr>
                          ) : (
                            filteredPayments.map((pay) => (
                              <tr key={pay.id}>
                                <td>{pay.date}</td>
                                <td><strong>{pay.patient}</strong></td>
                                <td>{pay.motif}</td>
                                <td className="text-success" style={{ fontWeight: 'bold' }}>{pay.prix} DA</td>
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

        {/* MODAL: Day Details */}
        {selectedDayRdv && (
          <div className="modal-overlay animate-fade-in" style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000,
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <div className="glass-panel" style={{ width: '600px', maxHeight: '80vh', overflowY: 'auto', padding: '30px', position: 'relative' }}>
              <button
                className="btn-icon-only"
                style={{ position: 'absolute', top: '20px', right: '20px' }}
                onClick={() => setSelectedDayRdv(null)}
              >
                <X size={20} />
              </button>
              <h2 style={{ marginBottom: '20px' }}>Rendez-vous du {selectedDayRdv.date}</h2>

              <button
                className="btn btn-primary btn-sm"
                style={{ marginBottom: '20px' }}
                onClick={() => {
                  setBookForm(prev => ({ ...prev, date_rdv: selectedDayRdv.date }));
                  setShowBookModal(true);
                }}
              >
                <Plus size={16} /> Ajouter un RDV
              </button>

              {(selectedDayRdv.appointments || []).length === 0 ? (
                <p className="text-muted">Aucun rendez-vous pour ce jour.</p>
              ) : (
                <div className="table-responsive">
                  <table className="ledger-table">
                    <thead>
                      <tr>
                        <th>Patient</th>
                        <th>Heure</th>
                        <th>Statut</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedDayRdv.appointments.map(appt => (
                        <tr key={appt.id}>
                          <td>{appt.patient?.nom?.toUpperCase()} {appt.patient?.prenom}</td>
                          <td>{appt.heure_rdv}</td>
                          <td>
                            <span className={`status-tag ${appt.statut === 'ARCHIVED' || appt.statut === 'PAID' ? 'success' : 'info'}`}>{appt.statut}</span>
                          </td>
                          <td className="text-right actions-column">
                            {appt.statut !== 'ARCHIVED' && appt.statut !== 'PAID' && appt.statut !== 'TERMINE' && appt.statut !== 'PENDING_PAYMENT' && (
                              <>
                                <button className="btn btn-secondary btn-sm mr-5" onClick={() => openReportModal(appt)}>Reporter</button>
                                <button className="btn btn-danger-outline btn-sm" onClick={() => handleCancelRdv(appt.id)}>Annuler</button>
                              </>
                            )}
                            {(appt.statut === 'TERMINE' || appt.statut === 'PENDING_PAYMENT') && (
                              <button className="btn btn-success btn-sm" onClick={() => handleOpenPayModal(appt)}>Payé</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* BOOKING RDV OVERLAY MODAL */}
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
              justifyContent: 'center'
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
                  <div className="form-group" style={{ position: 'relative' }}>
                    <label className="form-label"><User size={13} /> Nom de famille</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Ex: Benali"
                      value={bookForm.nom}
                      onFocus={() => setShowPatientDropdown(true)}
                      onBlur={() => setTimeout(() => setShowPatientDropdown(false), 200)}
                      onChange={e => {
                        setBookForm(prev => ({ ...prev, nom: e.target.value }));
                        setShowPatientDropdown(true);
                      }}
                      required
                    />
                    {showPatientDropdown && bookForm.nom.trim() && filteredPatients.length > 0 && (
                      <div className="dropdown-autocomplete shadow-md border rounded-md" style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        backgroundColor: '#fff',
                        zIndex: 10,
                        maxHeight: '200px',
                        overflowY: 'auto',
                        borderRadius: '6px',
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
                      }}>
                        {filteredPatients.map((p, idx) => (
                          <div
                            key={p.id || idx}
                            style={{ padding: '10px 12px', cursor: 'pointer', borderBottom: '1px solid #f1f5f9', transition: 'background-color 0.2s' }}
                            onMouseDown={() => handlePatientSelect(p)}
                            onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#f8fafc')}
                            onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#fff')}
                          >
                            <div style={{ fontWeight: 600, color: '#1e293b' }}>{p.nom} {p.prenom}</div>
                            <div style={{ fontSize: '12px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                              <Phone size={10} /> {p.telephone || 'Non renseigné'}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="form-group">
                    <label className="form-label"><User size={13} /> Prénom</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Ex: Farid"
                      value={bookForm.prenom}
                      onChange={e => setBookForm(prev => ({ ...prev, prenom: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                {/* --- New fields: Taille and Poids --- */}
                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Taille (cm)</label>
                    <input
                      type="number"
                      className="form-input"
                      value={bookForm.taille}
                      onChange={e => setBookForm(prev => ({ ...prev, taille: e.target.value }))}
                      placeholder="Ex: 175"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Poids (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      className="form-input"
                      value={bookForm.poids}
                      onChange={e => setBookForm(prev => ({ ...prev, poids: e.target.value }))}
                      placeholder="Ex: 70.5"
                    />
                  </div>
                </div>
                {/* -------------------------------------- */}

                <div className="form-group">
                  <label className="form-label"><Phone size={13} /> Numéro de Téléphone</label>
                  <input
                    type="tel"
                    className="form-input"
                    placeholder="Ex: 0550123456"
                    value={bookForm.telephone}
                    onChange={e => setBookForm(prev => ({ ...prev, telephone: e.target.value }))}
                    pattern="^\d{10}$"
                    title="Le numéro de téléphone doit contenir exactement 10 chiffres."
                    required
                  />
                  {bookForm.telephone && bookForm.telephone.length !== 10 && (
                    <small style={{ color: 'red', marginTop: '4px', display: 'block' }}>Le numéro doit comporter exactement 10 chiffres.</small>
                  )}
                </div>

                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Date de Naissance</label>
                    <input
                      type="date"
                      className="form-input"
                      value={bookForm.date_naissance}
                      onChange={e => setBookForm(prev => ({ ...prev, date_naissance: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Genre</label>
                    <select
                      className="form-input form-select"
                      value={bookForm.genre}
                      onChange={e => setBookForm(prev => ({ ...prev, genre: e.target.value }))}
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
                      onChange={e => setBookForm(prev => ({ ...prev, date_rdv: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Heure du rdv</label>
                    <input
                      type="time"
                      className="form-input"
                      value={bookForm.heure_rdv}
                      onChange={e => setBookForm(prev => ({ ...prev, heure_rdv: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: '25px' }}>
                  <label className="form-label">Motif de Visite</label>
                  <select
                    className="form-input form-select"
                    value={bookForm.motif}
                    onChange={e => setBookForm(prev => ({ ...prev, motif: e.target.value }))}
                  >
                    <option value="Consultation standard">Consultation standard</option>
                    <option value="Détartrage">Détartrage</option>
                    <option value="Douleur Molaire">Douleur dentaire</option>
                    <option value="Orthodontie">Contrôle ODF</option>
                    <option value="Extraction">Extraction chirurgicale</option>
                  </select>
                </div>

                <button type="submit" className="btn btn-primary btn-full-width" disabled={bookForm.telephone.length !== 10}>
                  <Plus size={18} />
                  Planifier le Rendez-vous
                </button>
              </form>
            </div>
          </div>
        )}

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
              justifyContent: 'center'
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
                    onChange={e => setReportDate(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group" style={{ marginBottom: '20px' }}>
                  <label className="form-label">Nouvel Heure</label>
                  <input
                    type="time"
                    className="form-input"
                    value={reportTime}
                    onChange={e => setReportTime(e.target.value)}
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
        {/* PAYMENT MODAL (CONFIRM PAYMENT) */}
        {selectedPayAppt && (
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
              justifyContent: 'center'
            }}
          >
            <div className="glass-panel" style={{ width: '450px', padding: '30px', position: 'relative' }}>
              <button
                className="btn-icon-only"
                style={{ position: 'absolute', top: '20px', right: '20px' }}
                onClick={() => setSelectedPayAppt(null)}
              >
                <X size={20} />
              </button>
              <h2 style={{ marginBottom: '10px' }}>Encaisser le Paiement</h2>
              <p className="text-muted" style={{ marginBottom: '20px', fontSize: '14px' }}>
                Veuillez valider le paiement du patient.
              </p>

              <div style={{ background: 'var(--bg-secondary)', padding: '15px', borderRadius: '8px', marginBottom: '20px' }}>
                <div style={{ marginBottom: '8px' }}>Patient: <strong>{typeof selectedPayAppt.patient === 'string' ? selectedPayAppt.patient : `${selectedPayAppt.patient?.nom?.toUpperCase()} ${selectedPayAppt.patient?.prenom}`}</strong></div>
                <div style={{ marginBottom: '8px' }}>Médecin: <strong>{selectedPayAppt.doctor || 'Médecin du cabinet'}</strong></div>
                <div style={{ marginBottom: '8px' }}>Motif: <strong>{selectedPayAppt.motif}</strong></div>
                <div>Tarif fixé par le Médecin: <strong className="text-success">{selectedPayAppt.montant_total || selectedPayAppt.prix} DA</strong></div>
              </div>

              <form onSubmit={handlePayAppointmentSubmit}>
                <div className="form-group" style={{ marginBottom: '15px' }}>
                  <label className="form-label">Montant à encaisser (DA)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={payMontantVerse}
                    onChange={e => setPayMontantVerse(e.target.value)}
                    required
                    min="1"
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '25px' }}>
                  <label className="form-label">Méthode de paiement</label>
                  <select
                    className="form-input form-select"
                    value={payPaymentMethod}
                    onChange={e => setPayPaymentMethod(e.target.value)}
                  >
                    <option value="ESPECE">Espèce</option>
                    <option value="CARTE">Carte</option>
                    <option value="CHEQUE">Chèque</option>
                  </select>
                </div>

                <button type="submit" className="btn btn-success btn-full-width">
                  <Check size={18} />
                  Marquer comme payé
                </button>
              </form>
            </div>
          </div>
        )}
        <ConfirmModal
          isOpen={cancelConfirmId !== null}
          title="Annuler le rendez-vous"
          message="Voulez-vous vraiment annuler ce rendez-vous ?"
          confirmText="Annuler le RDV"
          onConfirm={confirmCancelRdv}
          onCancel={() => setCancelConfirmId(null)}
        />
      </main>
    </div>
  );
}
