import React, { useState, useEffect, lazy, Suspense } from 'react';
import { 
  Users, 
  DollarSign, 
  LogOut, 
  Check, 
  Search, 
  UserPlus, 
  Clock, 
  FileText, 
  TrendingUp, 
  Stethoscope,
  X,
  Calendar,
  User,
  Filter,
  Activity,
  Building2,
  Plus,
  Edit2,
  Microscope,
  BarChart2
} from 'lucide-react';
import { LineChart, Line, BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { addSecretaire } from '../api/auth';
import { 
  getLiveQueue, 
  updateQueueStatus, 
  terminateAppointment, 
  getCalendarData, 
  getPatientsList, 
  getPatientDetail,
  getConsultations,
  createConsultation,
  updateConsultation,
  fetchConsultationMetricLabels,
  updatePatient,
} from '../api/appointments';
import type { UserProfile, LiveQueueItem, Appointment, Medicament, Patient, CalendarData, FinanceData } from '../types';
const MedicamentCatalog = lazy(() => import('./MedicamentCatalog'));
const AnalyseCatalog = lazy(() => import('./AnalyseCatalog'));
const PrescriptionTab = lazy(() => import('./PrescriptionTab'));
const CabinetProfile = lazy(() => import('./CabinetProfile'));
const FinanceView = lazy(() => import('./FinanceView'));
const ActivityLogView = lazy(() => import('./ActivityLogView'));
import QueueTable from './dashboard/QueueTable';
import toast from 'react-hot-toast';
import './Dashboard.css';
import './CalendarView.css';

interface DashboardProps {
  user: {
    id: number;
    email: string;
    first_name: string;
    last_name: string;
    nom_cabinet: string;
    specialite: string;
    adresse_cabinet: string;
    tarif_consultation: string;
    role?: string;
    telephone?: string;
    photo_profile?: string;
  };
  onLogout: () => void;
}

export default function Dashboard({ user, onLogout }: DashboardProps) {
  const [activeTab, setActiveTab] = useState<'queue' | 'patients' | 'finance' | 'calendar' | 'medicaments' | 'audit' | 'cabinet'>('queue');
  const [currentUser, setCurrentUserState] = useState(user);

  // Persist user updates to localStorage so the profile survives page reloads
  const setCurrentUser = (updated: typeof user) => {
    setCurrentUserState(updated);
    localStorage.setItem('clinix_medecin_profile', JSON.stringify(updated));
  };

  
  // LIVE QUEUE STATE
  // LIVE QUEUE STATE (Connected to backend)
  const [queueList, setQueueList] = useState<LiveQueueItem[]>([]);
  
  // Termination state
  const [terminatingQueueId, setTerminatingQueueId] = useState<number | null>(null);
  const [consultationPrice, setConsultationPrice] = useState('2000');
  
  // Quick Add State (Removed)

  // CALENDAR STATE
  const [currentDate, setCurrentDate] = useState(new Date());
  const [calendarData, setCalendarData] = useState<CalendarData>({ stats: { today_count: 0, month_count: 0 }, appointments: [] });
  const [selectedDayRdv, setSelectedDayRdv] = useState<{date: string, appointments: Appointment[]} | null>(null);


  const fetchDoctorQueue = async () => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const data = await getLiveQueue(token);
      setQueueList(data);
      
      const calData = await getCalendarData(token, currentDate.getMonth() + 1, currentDate.getFullYear());
      setCalendarData(calData);
    } catch (error) {
      console.error("Error fetching doctor queue:", error);
    }
  };

  // Référence mutable pour toujours appeler la dernière version de fetchDoctorQueue
  // sans jamais avoir besoin de nettoyer ou recréer l'intervalle
  const fetchDoctorQueueRef = React.useRef(fetchDoctorQueue);
  React.useEffect(() => {
    fetchDoctorQueueRef.current = fetchDoctorQueue;
  }, [fetchDoctorQueue]);

  React.useEffect(() => {
    // 1. Déclenchement initial
    fetchDoctorQueueRef.current();

    // 2. Sychronisation en temps réel : Polling silencieux et robuste toutes les 5 secondes
    const intervalId = setInterval(() => {
      fetchDoctorQueueRef.current();
    }, 5000);

    // 3. Nettoyage uniquement au démontage complet du composant
    return () => clearInterval(intervalId);
  }, []);

  // PATIENTS REGISTER STATE
  const [searchTerm, setSearchTerm] = useState('');
  const [patientsList, setPatientsList] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [patientDetail, setPatientDetail] = useState<any | null>(null);
  const [patientActiveTab, setPatientActiveTab] = useState<'infos' | 'consultations' | 'rdvs' | 'documents'>('infos');

  // Date filters for patients
  const [patientDateFilter, setPatientDateFilter] = useState<'all' | 'today' | 'month' | 'year' | 'custom'>('all');
  const [patientStartDate, setPatientStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [patientEndDate, setPatientEndDate] = useState(new Date().toISOString().split('T')[0]);

  // Patient edit state
  const [isEditingPatient, setIsEditingPatient] = useState(false);
  const [isSavingPatient, setIsSavingPatient] = useState(false);
  const [patientEditForm, setPatientEditForm] = useState({
    nom: '', prenom: '', date_naissance: '', genre: '', telephone: '', poids: '', taille: '', antecedents: ''
  });

  // Pagination states
  const [patientPage, setPatientPage] = useState(1);
  const [patientTotalPages, setPatientTotalPages] = useState(1);
  const [patientTotalCount, setPatientTotalCount] = useState(0);

  // Load patient list
  const fetchPatientsList = async () => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      
      const filterParam = patientDateFilter === 'all' ? undefined : patientDateFilter;
      const startParam = patientDateFilter === 'custom' ? patientStartDate : undefined;
      const endParam = patientDateFilter === 'custom' ? patientEndDate : undefined;

      const data = await getPatientsList(token, filterParam, startParam, endParam, patientPage);
      if (data && data.results) {
        setPatientsList(data.results);
        setPatientTotalPages(Math.ceil(data.count / 20));
        setPatientTotalCount(data.count);
      } else {
        setPatientsList(data || []);
        setPatientTotalPages(1);
        setPatientTotalCount(data?.length || 0);
      }
    } catch (error) {
      console.error("Error fetching patients list:", error);
    }
  };

  // Load Patient Detail
  const fetchPatientDetail = async (id: number) => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const data = await getPatientDetail(id, token);
      setPatientDetail(data);
    } catch (error) {
      console.error("Error fetching patient detail:", error);
    }
  };

  React.useEffect(() => {
    fetchPatientsList();
  }, [patientDateFilter, patientStartDate, patientEndDate, patientPage]);

  React.useEffect(() => {
    if (selectedPatientId) {
      fetchPatientDetail(selectedPatientId);
      setPatientActiveTab('infos'); // reset tab on new selection
      setIsEditingPatient(false);
    } else {
      setPatientDetail(null);
    }
  }, [selectedPatientId]);

  // Sync edit form when patientDetail loads
  React.useEffect(() => {
    if (patientDetail?.info) {
      const info = patientDetail.info;
      let formattedDate = info.date_naissance || '';
      if (formattedDate && formattedDate.includes('/')) {
        const parts = formattedDate.split('/');
        if (parts.length === 3) {
          formattedDate = `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
      }

      setPatientEditForm({
        nom: info.nom || '',
        prenom: info.prenom || '',
        date_naissance: formattedDate,
        genre: info.genre || '',
        telephone: info.telephone || '',
        poids: info.poids != null ? String(info.poids) : '',
        taille: info.taille != null ? String(info.taille) : '',
        antecedents: info.antecedents || '',
      });
    }
  }, [patientDetail]);

  // Financial data is now managed by the dedicated <FinanceDashboard /> component

  // Form states for new payment recording (Removed since Secretary handles payments)

  // Add Secretary Modal State
  const [showAddSecModal, setShowAddSecModal] = useState(false);
  const [secFormData, setSecFormData] = useState({
    email: '',
    password: '',
    first_name: '',
    last_name: '',
    telephone: ''
  });
  const [secErrors, setSecErrors] = useState<Record<string, string>>({});
  const [isSubmittingSec, setIsSubmittingSec] = useState(false);

  const handleSecInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setSecFormData(prev => ({ ...prev, [name]: value }));
  };

  // --- Consultations State & Logic ---
  const [patientConsultations, setPatientConsultations] = useState<any[]>([]);
  const [showConsultationModal, setShowConsultationModal] = useState(false);
  const [editingConsultationId, setEditingConsultationId] = useState<number | null>(null);
  const [isSubmittingConsultation, setIsSubmittingConsultation] = useState(false);
  const [metricLabels, setMetricLabels] = useState<string[]>([]);
  const [selectedMetricToAnalyze, setSelectedMetricToAnalyze] = useState<string>('');
  const [chartFormat, setChartFormat] = useState<'line' | 'bar' | 'area'>('line');
  const [consultationForm, setConsultationForm] = useState({
    date_consultation: new Date().toISOString().split('T')[0],
    observation: '',
    metrics: [] as any[]
  });

  const fetchConsultations = async (patientId: number) => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const data = await getConsultations(patientId, token);
      setPatientConsultations(data);
    } catch (error) {
      console.error("Error fetching consultations:", error);
    }
  };

  // --- Analytics Chart Data ---
  const getChartData = () => {
    if (!selectedMetricToAnalyze || !patientConsultations || patientConsultations.length === 0) return [];

    const sortedConsultations = [...patientConsultations].sort(
      (a, b) => new Date(a.date_consultation).getTime() - new Date(b.date_consultation).getTime()
    );

    const data: any[] = [];
    sortedConsultations.forEach(c => {
      if (c.metrics && Array.isArray(c.metrics)) {
        const targetMetric = c.metrics.find((m: any) => m.label === selectedMetricToAnalyze);
        if (targetMetric) {
          data.push({
            date: c.date_consultation,
            value: targetMetric.value,
            unit: targetMetric.unit
          });
        }
      }
    });

    return data;
  };
  const chartData = getChartData();
  const availableMetricsToAnalyze = Array.from(
    new Set(
      patientConsultations.flatMap(c => (c.metrics || []).map((m: any) => m.label))
    )
  );

  React.useEffect(() => {
    if (availableMetricsToAnalyze.length > 0 && !selectedMetricToAnalyze) {
      setSelectedMetricToAnalyze(availableMetricsToAnalyze[0]);
    }
  }, [availableMetricsToAnalyze, selectedMetricToAnalyze]);

  React.useEffect(() => {
    if (selectedPatientId && patientActiveTab === 'consultations') {
      fetchConsultations(selectedPatientId);
    }
  }, [patientActiveTab, selectedPatientId]);

  React.useEffect(() => {
    const loadLabels = async () => {
      const token = localStorage.getItem('clinix_access_token');
      if (token) {
        try {
          const labels = await fetchConsultationMetricLabels(token);
          setMetricLabels(labels);
        } catch (e) {}
      }
    };
    loadLabels();
  }, []);

  const handleConsultationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId) return;
    setIsSubmittingConsultation(true);
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) throw new Error("Non authentifié");

      if (editingConsultationId) {
        await updateConsultation(editingConsultationId, token, consultationForm.observation, consultationForm.date_consultation, consultationForm.metrics);
        toast.success("Consultation modifiée avec succès.");
      } else {
        await createConsultation(selectedPatientId, token, consultationForm.observation, consultationForm.date_consultation, consultationForm.metrics);
        toast.success("Consultation ajoutée avec succès.");
      }
      setShowConsultationModal(false);
      setEditingConsultationId(null);
      setConsultationForm({ date_consultation: new Date().toISOString().split('T')[0], observation: '', metrics: [] });
      fetchConsultations(selectedPatientId);
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de l'enregistrement de la consultation");
    } finally {
      setIsSubmittingConsultation(false);
    }
  };

  const openEditConsultation = (c: any) => {
    setConsultationForm({
      date_consultation: c.date_consultation,
      observation: c.observation,
      metrics: c.metrics || []
    });
    setEditingConsultationId(c.id);
    setShowConsultationModal(true);
  };


  const handleSecSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingSec(true);
    setSecErrors({});
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) throw new Error("Non authentifié");
      
      await addSecretaire(secFormData, token);
      alert("Secrétaire ajoutée avec succès !");
      setShowAddSecModal(false);
      setSecFormData({ email: '', password: '', first_name: '', last_name: '', telephone: '' });
    } catch (error: any) {
      setSecErrors({ api: error.detail || error.message || "Erreur lors de l'ajout" });
    } finally {
      setIsSubmittingSec(false);
    }
  };

  // Change queue status
  const handleQueueStatusChange = async (rdvId: number, nextStatus: 'EN_ATTENTE' | 'PRESENT' | 'EN_CONSULT' | 'TERMINE') => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      await updateQueueStatus(rdvId, nextStatus, token);
      fetchDoctorQueue();
    } catch (error: any) {
      toast.error(error.message || "Erreur de mise à jour");
    }
  };

  const handleTerminateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminatingQueueId) return;
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      await terminateAppointment(terminatingQueueId, Number(consultationPrice), token);
      setTerminatingQueueId(null);
      fetchDoctorQueue();
    } catch (error) {
      alert("Erreur lors de la terminaison");
    }
  };

  // Financial summary aggregations (computed from backend financeData)
  // Payments are handled by the Secretary via the SecretaryDashboard — read-only here

  return (
    <div className="dashboard-container">
      {/* Sidebar Navigation */}
      <aside className="dashboard-sidebar">
        <div className="sidebar-brand">
          <div className="logo-icon-container">
            <Stethoscope size={32} className="logo-brand-icon" />
          </div>
          <span className="brand-logo-text">Clinix</span>
          <div className="specialty-badge">Dentaire</div>
        </div>

        <nav className="sidebar-nav">
          <button 
            className={`nav-item ${activeTab === 'queue' ? 'active' : ''}`}
            onClick={() => setActiveTab('queue')}
          >
            <Clock size={18} />
            <span>File d'attente</span>
            {queueList.length > 0 && (
              <span className="badge-count">
                {queueList.length}
              </span>
            )}
          </button>
          
          <button 
            className={`nav-item ${activeTab === 'patients' ? 'active' : ''}`}
            onClick={() => { setActiveTab('patients'); setSelectedPatientId(null); }}
          >
            <Users size={18} />
            <span>Patients</span>
          </button>

          <button 
            className={`nav-item ${activeTab === 'finance' ? 'active' : ''}`}
            onClick={() => setActiveTab('finance')}
          >
            <DollarSign size={18} />
            <span>Caisse & Finances</span>
          </button>

          <button 
            className={`nav-item ${activeTab === 'calendar' ? 'active' : ''}`}
            onClick={() => setActiveTab('calendar')}
          >
            <Calendar size={18} />
            <span>Calendrier</span>
          </button>

          {user.role !== 'SECRETAIRE' && (
            <button 
              className={`nav-item ${activeTab === 'medicaments' ? 'active' : ''}`}
              onClick={() => setActiveTab('medicaments')}
            >
              <FileText size={18} />
              <span>Gestion des Médicaments</span>
            </button>
          )}

          {user.role !== 'SECRETAIRE' && (
            <button 
              className={`nav-item ${activeTab === 'analyses' ? 'active' : ''}`}
              onClick={() => setActiveTab('analyses')}
            >
              <Microscope size={18} />
              <span>Gestion des Analyses</span>
            </button>
          )}

          {user.role !== 'SECRETAIRE' && (
            <button 
              className={`nav-item ${activeTab === 'audit' ? 'active' : ''}`}
              onClick={() => setActiveTab('audit')}
            >
              <Activity size={18} />
              <span>Traçabilité & Audit</span>
            </button>
          )}

          {user.role !== 'SECRETAIRE' && (
            <button 
              className={`nav-item ${activeTab === 'cabinet' ? 'active' : ''}`}
              onClick={() => setActiveTab('cabinet')}
            >
              <Building2 size={18} />
              <span>Mon Cabinet</span>
            </button>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile-summary">
            <div className="user-avatar" style={{ overflow: 'hidden' }}>
              {currentUser.photo_profile ? (() => {
                const p = currentUser.photo_profile;
                const src = p.startsWith('http') ? p
                  : p.startsWith('/media/') ? p
                  : p.startsWith('/') ? p
                  : `/media/${p}`;
                return <img src={src} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />;
              })() : (
                <>{currentUser.last_name[0]}{currentUser.first_name[0]}</>
              )}
            </div>
            <div className="user-info">
              <div className="user-name">Dr. {currentUser.last_name}</div>
              <div className="user-role">Administrateur</div>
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
            <h1>{currentUser.nom_cabinet}</h1>
            <p className="header-subtitle">{currentUser.adresse_cabinet} &bull; Cabinet {currentUser.specialite === 'DENTISTE' ? 'Chirurgie Dentaire' : currentUser.specialite}</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div className="local-network-status">
              <div className="status-dot online"></div>
              <span>LAN Serveur Actif</span>
            </div>
            {user.role !== 'SECRETAIRE' && (
              <button 
                className="btn btn-secondary btn-sm"
                onClick={() => setShowAddSecModal(true)}
              >
                <UserPlus size={16} /> Ajouter une secrétaire
              </button>
            )}
          </div>
        </header>

        <div className="workspace-content">
          {/* TAB 1: LIVE QUEUE SYSTEM */}
          {activeTab === 'queue' && (
            <div className="tab-pane animate-fade-in">
              <div className="pane-grid-1">
                <QueueTable 
                  queueList={queueList}
                  userRole={user.role}
                  onStatusChange={handleQueueStatusChange}
                  onTerminate={(id) => setTerminatingQueueId(id)}
                />
              </div>
            </div>
          )}

          {/* TAB 2: PATIENTS SECTION */}
          {activeTab === 'patients' && (
            <div className="tab-pane animate-fade-in">
              {!selectedPatientId ? (
                /* Patient List View */
                <div className="glass-panel content-card">
                  <div className="card-header" style={{ flexWrap: 'wrap', gap: '15px' }}>
                    <h2>Base de Données Patients</h2>
                    
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center', background: 'var(--bg-secondary)', padding: '5px', borderRadius: '8px' }}>
                      <button 
                        className={`btn-filter ${patientDateFilter === 'all' ? 'active' : ''}`} 
                        onClick={() => setPatientDateFilter('all')}
                        style={{ padding: '6px 12px', border: 'none', background: patientDateFilter === 'all' ? '#fff' : 'transparent', borderRadius: '6px', cursor: 'pointer', fontWeight: patientDateFilter === 'all' ? '600' : '500', color: patientDateFilter === 'all' ? 'var(--primary)' : 'var(--text-muted)', boxShadow: patientDateFilter === 'all' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
                      >Tous</button>
                      <button 
                        className={`btn-filter ${patientDateFilter === 'today' ? 'active' : ''}`} 
                        onClick={() => setPatientDateFilter('today')}
                        style={{ padding: '6px 12px', border: 'none', background: patientDateFilter === 'today' ? '#fff' : 'transparent', borderRadius: '6px', cursor: 'pointer', fontWeight: patientDateFilter === 'today' ? '600' : '500', color: patientDateFilter === 'today' ? 'var(--primary)' : 'var(--text-muted)', boxShadow: patientDateFilter === 'today' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
                      >Aujourd'hui</button>
                      <button 
                        className={`btn-filter ${patientDateFilter === 'month' ? 'active' : ''}`} 
                        onClick={() => setPatientDateFilter('month')}
                        style={{ padding: '6px 12px', border: 'none', background: patientDateFilter === 'month' ? '#fff' : 'transparent', borderRadius: '6px', cursor: 'pointer', fontWeight: patientDateFilter === 'month' ? '600' : '500', color: patientDateFilter === 'month' ? 'var(--primary)' : 'var(--text-muted)', boxShadow: patientDateFilter === 'month' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
                      >Ce mois</button>
                      <button 
                        className={`btn-filter ${patientDateFilter === 'year' ? 'active' : ''}`} 
                        onClick={() => setPatientDateFilter('year')}
                        style={{ padding: '6px 12px', border: 'none', background: patientDateFilter === 'year' ? '#fff' : 'transparent', borderRadius: '6px', cursor: 'pointer', fontWeight: patientDateFilter === 'year' ? '600' : '500', color: patientDateFilter === 'year' ? 'var(--primary)' : 'var(--text-muted)', boxShadow: patientDateFilter === 'year' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
                      >Cette année</button>
                      <button 
                        className={`btn-filter ${patientDateFilter === 'custom' ? 'active' : ''}`} 
                        onClick={() => setPatientDateFilter('custom')}
                        style={{ padding: '6px 12px', border: 'none', background: patientDateFilter === 'custom' ? '#fff' : 'transparent', borderRadius: '6px', cursor: 'pointer', fontWeight: patientDateFilter === 'custom' ? '600' : '500', color: patientDateFilter === 'custom' ? 'var(--primary)' : 'var(--text-muted)', boxShadow: patientDateFilter === 'custom' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
                      >Période</button>
                    </div>

                    <div className="patient-search-bar" style={{ width: '300px', margin: 0 }}>
                      <Search size={18} className="search-icon" />
                      <input 
                        type="text" 
                        placeholder="Rechercher (Nom, Prénom, Tél)..."
                        className="search-input"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </div>
                  </div>

                  {patientDateFilter === 'custom' && (
                    <div style={{ padding: '0 20px 15px 20px', display: 'flex', gap: '15px', alignItems: 'center' }}>
                      <div className="form-group" style={{ margin: 0, width: 'auto' }}>
                        <label className="form-label" style={{ fontSize: '12px' }}>Du</label>
                        <input type="date" className="form-input" style={{ padding: '6px 12px' }} value={patientStartDate} onChange={(e) => setPatientStartDate(e.target.value)} />
                      </div>
                      <div className="form-group" style={{ margin: 0, width: 'auto' }}>
                        <label className="form-label" style={{ fontSize: '12px' }}>Au</label>
                        <input type="date" className="form-input" style={{ padding: '6px 12px' }} value={patientEndDate} onChange={(e) => setPatientEndDate(e.target.value)} />
                      </div>
                    </div>
                  )}

                  <div className="table-responsive">
                    <table className="ledger-table">
                      <thead>
                        <tr>
                          <th>Nom & Prénom</th>
                          <th>Date de Naissance</th>
                          <th>Sexe</th>
                          <th>Téléphone</th>
                          <th className="text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {patientsList
                          .filter(p => `${p.nom} ${p.prenom} ${p.telephone}`.toLowerCase().includes(searchTerm.toLowerCase()))
                          .map((p) => (
                            <tr key={p.id}>
                              <td><strong>{p.nom.toUpperCase()} {p.prenom}</strong></td>
                              <td>{p.date_naissance}</td>
                              <td>{p.genre === 'M' ? 'Masculin' : p.genre === 'F' ? 'Féminin' : 'Autre'}</td>
                              <td>{p.telephone || '—'}</td>
                              <td className="text-right">
                                <button className="btn btn-secondary btn-sm" onClick={() => setSelectedPatientId(p.id)}>
                                  Ouvrir Dossier
                                </button>
                              </td>
                            </tr>
                        ))}
                        {patientsList.length === 0 && (
                          <tr><td colSpan={5} className="text-center text-muted py-20">Aucun patient trouvé.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Patient Pagination Controls */}
                  {patientTotalPages > 1 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '15px 20px', borderTop: '1px solid var(--border-color)' }}>
                      <span className="text-muted" style={{ fontSize: '14px' }}>
                        Affichage de {patientsList.length} sur {patientTotalCount} patients
                      </span>
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        <button 
                          className="btn btn-secondary btn-sm" 
                          disabled={patientPage === 1} 
                          onClick={() => setPatientPage(p => Math.max(1, p - 1))}
                        >
                          &larr; Précédent
                        </button>
                        <span style={{ fontSize: '14px', fontWeight: '500' }}>
                          Page {patientPage} / {patientTotalPages}
                        </span>
                        <button 
                          className="btn btn-secondary btn-sm" 
                          disabled={patientPage === patientTotalPages} 
                          onClick={() => setPatientPage(p => Math.min(patientTotalPages, p + 1))}
                        >
                          Suivant &rarr;
                        </button>
                      </div>
                    </div>
                  )}

                </div>
              ) : (
                /* Patient Detail View */
                <div className="glass-panel content-card animate-fade-in" style={{ padding: 0 }}>
                  {patientDetail ? (
                    <>
                      <div style={{ padding: '20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                          <button className="btn btn-secondary btn-sm" onClick={() => setSelectedPatientId(null)}>
                            &larr; Retour
                          </button>
                          <h2 style={{ margin: 0, fontSize: '20px' }}>
                            {patientDetail.info.nom.toUpperCase()} {patientDetail.info.prenom}
                          </h2>
                        </div>
                      </div>
                      
                      <div className="patient-tabs-nav" style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-secondary)', padding: '10px 10px 0 10px', gap: '5px' }}>
                        {[
                          { id: 'infos', label: 'Infos Générales', icon: <User size={16} /> },
                          { id: 'consultations', label: 'Consultations', icon: <Stethoscope size={16} /> },
                          { id: 'rdvs', label: 'Rendez-vous', icon: <Calendar size={16} /> },
                          { id: 'documents', label: 'Documents Médicaux', icon: <FileText size={16} /> }
                        ].map(tab => (
                          <button 
                            key={tab.id}
                            className={`nav-item ${patientActiveTab === tab.id ? 'active' : ''}`}
                            style={{ 
                              borderRadius: '8px 8px 0 0', 
                              borderBottom: patientActiveTab === tab.id ? '3px solid var(--primary)' : '3px solid transparent', 
                              flex: 1, 
                              justifyContent: 'center',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              padding: '12px 10px',
                              background: patientActiveTab === tab.id ? 'var(--bg-primary)' : 'transparent',
                              fontWeight: patientActiveTab === tab.id ? '600' : '500',
                              color: patientActiveTab === tab.id ? 'var(--primary)' : 'var(--text-muted)'
                            }}
                            onClick={() => setPatientActiveTab(tab.id as any)}
                          >
                            {tab.icon}
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <div className="patient-tab-content" style={{ padding: '20px' }}>
                        {patientActiveTab === 'infos' && (
                          <div>
                            <div className="form-row-2">
                              {/* Nom */}
                              <div className="form-group">
                                <label className="form-label">Nom</label>
                                {isEditingPatient
                                  ? <input className="form-input" value={patientEditForm.nom} onChange={e => setPatientEditForm({ ...patientEditForm, nom: e.target.value })} />
                                  : <div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.nom}</div>}
                              </div>
                              {/* Prénom */}
                              <div className="form-group">
                                <label className="form-label">Prénom</label>
                                {isEditingPatient
                                  ? <input className="form-input" value={patientEditForm.prenom} onChange={e => setPatientEditForm({ ...patientEditForm, prenom: e.target.value })} />
                                  : <div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.prenom}</div>}
                              </div>
                              {/* Date de Naissance */}
                              <div className="form-group">
                                <label className="form-label">Date de Naissance</label>
                                {isEditingPatient
                                  ? <input type="date" className="form-input" value={patientEditForm.date_naissance} onChange={e => setPatientEditForm({ ...patientEditForm, date_naissance: e.target.value })} />
                                  : <div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.date_naissance}</div>}
                              </div>
                              {/* Sexe */}
                              <div className="form-group">
                                <label className="form-label">Sexe</label>
                                {isEditingPatient
                                  ? <select className="form-input" value={patientEditForm.genre} onChange={e => setPatientEditForm({ ...patientEditForm, genre: e.target.value })}>
                                      <option value="M">Masculin</option>
                                      <option value="F">Féminin</option>
                                    </select>
                                  : <div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.genre === 'M' ? 'Masculin' : 'Féminin'}</div>}
                              </div>
                              {/* Téléphone */}
                              <div className="form-group">
                                <label className="form-label">Téléphone</label>
                                {isEditingPatient
                                  ? <input className="form-input" value={patientEditForm.telephone} onChange={e => setPatientEditForm({ ...patientEditForm, telephone: e.target.value })} />
                                  : <div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.telephone || '—'}</div>}
                              </div>
                              {/* Poids */}
                              <div className="form-group">
                                <label className="form-label">Poids (kg)</label>
                                {isEditingPatient
                                  ? <input type="number" className="form-input" value={patientEditForm.poids} onChange={e => setPatientEditForm({ ...patientEditForm, poids: e.target.value })} />
                                  : <div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.poids || '—'}</div>}
                              </div>
                              {/* Taille */}
                              <div className="form-group">
                                <label className="form-label">Taille (cm)</label>
                                {isEditingPatient
                                  ? <input type="number" className="form-input" value={patientEditForm.taille} onChange={e => setPatientEditForm({ ...patientEditForm, taille: e.target.value })} />
                                  : <div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.taille || '—'}</div>}
                              </div>
                              {/* Antécédents */}
                              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                                <label className="form-label">Antécédents Médicaux</label>
                                {isEditingPatient
                                  ? <textarea className="form-input" rows={4} style={{ resize: 'vertical' }} value={patientEditForm.antecedents} onChange={e => setPatientEditForm({ ...patientEditForm, antecedents: e.target.value })} />
                                  : <div className="form-input" style={{ background: 'var(--bg-secondary)', minHeight: '80px' }}>
                                      {patientDetail.info.antecedents || 'Aucun antécédent médical renseigné.'}
                                    </div>}
                              </div>
                            </div>

                            {/* Action buttons below the card */}
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
                              {isEditingPatient ? (
                                <>
                                  <button
                                    className="btn btn-secondary"
                                    onClick={() => { setIsEditingPatient(false); }}
                                  >
                                    Annuler
                                  </button>
                                  <button
                                    className="btn btn-primary"
                                    disabled={isSavingPatient}
                                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                                    onClick={async () => {
                                      setIsSavingPatient(true);
                                      try {
                                        const token = localStorage.getItem('clinix_access_token');
                                        if (!token || !selectedPatientId) return;
                                        const payload: Record<string, unknown> = {
                                          nom: patientEditForm.nom,
                                          prenom: patientEditForm.prenom,
                                          date_naissance: patientEditForm.date_naissance,
                                          genre: patientEditForm.genre,
                                          telephone: patientEditForm.telephone,
                                          antecedents: patientEditForm.antecedents,
                                        };
                                        if (patientEditForm.poids !== '') payload.poids = parseFloat(patientEditForm.poids);
                                        if (patientEditForm.taille !== '') payload.taille = parseInt(patientEditForm.taille, 10);
                                        await updatePatient(selectedPatientId, payload, token);
                                        toast.success('Informations du patient mises à jour !');
                                        fetchPatientDetail(selectedPatientId);
                                        setIsEditingPatient(false);
                                      } catch (err: unknown) {
                                        const msg = err instanceof Error
                                          ? err.message
                                          : (err && typeof err === 'object' && 'error' in (err as object))
                                            ? (err as {error: string}).error
                                            : 'Erreur lors de la mise à jour.';
                                        toast.error(msg);
                                      } finally {
                                        setIsSavingPatient(false);
                                      }
                                    }}
                                  >
                                    <Check size={15} /> {isSavingPatient ? 'Enregistrement...' : 'Enregistrer'}
                                  </button>
                                </>
                              ) : (
                                <button
                                  className="btn btn-secondary"
                                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                                  onClick={() => setIsEditingPatient(true)}
                                >
                                  <Edit2 size={15} /> Modifier
                                </button>
                              )}
                            </div>
                          </div>
                        )}


                        {patientActiveTab === 'consultations' && (
                          <div className="consultations-container">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                              <h3 style={{ margin: 0 }}>Historique Médical</h3>
                              <button 
                                className="btn btn-primary"
                                style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                                onClick={() => {
                                  setEditingConsultationId(null);
                                  setConsultationForm({ date_consultation: new Date().toISOString().split('T')[0], observation: '', metrics: [] });
                                  setShowConsultationModal(true);
                                }}
                              >
                                <Plus size={16} /> Ajouter une Consultation
                              </button>
                            </div>

                            {patientConsultations.length === 0 ? (
                              <div className="text-center text-muted py-20" style={{ background: 'var(--bg-secondary)', borderRadius: '8px', padding: '40px' }}>
                                Aucune consultation enregistrée.
                              </div>
                            ) : (
                              <div className="timeline-container" style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                                {patientConsultations.map((c: any) => (
                                  <div key={c.id} className="consultation-card glass-panel" style={{ padding: '15px', position: 'relative', borderLeft: '4px solid var(--primary)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <Calendar size={16} color="var(--primary)" />
                                        <strong style={{ fontSize: '15px', color: 'var(--text-primary)' }}>{c.date_consultation}</strong>
                                      </div>
                                      <button 
                                        onClick={() => openEditConsultation(c)}
                                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                                        title="Modifier"
                                      >
                                        <Edit2 size={16} />
                                      </button>
                                    </div>
                                    <div style={{ background: 'var(--bg-secondary)', padding: '12px', borderRadius: '6px', whiteSpace: 'pre-wrap', color: 'var(--text-secondary)', fontSize: '14px', lineHeight: '1.6' }}>
                                      {c.observation}
                                    </div>
                                    {c.metrics && c.metrics.length > 0 && (
                                      <div style={{ marginTop: '10px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                        {c.metrics.map((m: any, i: number) => (
                                          <div key={i} style={{ background: 'var(--surface-color)', padding: '4px 8px', borderRadius: '4px', fontSize: '13px', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>
                                            <Activity size={12} style={{ marginRight: '4px', display: 'inline' }} color="var(--primary)" />
                                            <strong>{m.label}:</strong> {m.value} {m.unit}
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Analytics Dashboard */}
                            {availableMetricsToAnalyze.length > 0 && (
                              <div className="glass-panel animate-fade-in" style={{ padding: '20px', marginTop: '30px', borderLeft: '4px solid var(--primary)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                                  <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <BarChart2 size={20} color="var(--primary)" /> Tableau de Bord Analytique
                                  </h3>
                                  <div style={{ display: 'flex', gap: '10px' }}>
                                    <select 
                                      className="form-input" 
                                      style={{ padding: '6px 12px', minWidth: '150px' }}
                                      value={selectedMetricToAnalyze}
                                      onChange={(e) => setSelectedMetricToAnalyze(e.target.value)}
                                    >
                                      {availableMetricsToAnalyze.map(m => (
                                        <option key={m} value={m}>{m}</option>
                                      ))}
                                    </select>
                                    <select 
                                      className="form-input" 
                                      style={{ padding: '6px 12px' }}
                                      value={chartFormat}
                                      onChange={(e) => setChartFormat(e.target.value as any)}
                                    >
                                      <option value="line">Courbe</option>
                                      <option value="bar">Barres</option>
                                      <option value="area">Zone</option>
                                    </select>
                                  </div>
                                </div>
                                <div style={{ width: '100%', height: '300px' }}>
                                  <ResponsiveContainer width="100%" height="100%">
                                    {chartFormat === 'line' ? (
                                      <LineChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                                        <XAxis dataKey="date" stroke="var(--text-muted)" />
                                        <YAxis stroke="var(--text-muted)" />
                                        <Tooltip 
                                          contentStyle={{ background: 'var(--surface-color)', border: '1px solid var(--border-color)', borderRadius: '8px', color: 'var(--text-primary)' }}
                                          formatter={(value: any, name: string, props: any) => [`${value} ${props.payload.unit || ''}`, selectedMetricToAnalyze]}
                                        />
                                        <Line type="monotone" dataKey="value" stroke="var(--primary)" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                                      </LineChart>
                                    ) : chartFormat === 'bar' ? (
                                      <BarChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                                        <XAxis dataKey="date" stroke="var(--text-muted)" />
                                        <YAxis stroke="var(--text-muted)" />
                                        <Tooltip 
                                          contentStyle={{ background: 'var(--surface-color)', border: '1px solid var(--border-color)', borderRadius: '8px', color: 'var(--text-primary)' }}
                                          formatter={(value: any, name: string, props: any) => [`${value} ${props.payload.unit || ''}`, selectedMetricToAnalyze]}
                                        />
                                        <Bar dataKey="value" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                                      </BarChart>
                                    ) : (
                                      <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                                        <XAxis dataKey="date" stroke="var(--text-muted)" />
                                        <YAxis stroke="var(--text-muted)" />
                                        <Tooltip 
                                          contentStyle={{ background: 'var(--surface-color)', border: '1px solid var(--border-color)', borderRadius: '8px', color: 'var(--text-primary)' }}
                                          formatter={(value: any, name: string, props: any) => [`${value} ${props.payload.unit || ''}`, selectedMetricToAnalyze]}
                                        />
                                        <Area type="monotone" dataKey="value" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.2} strokeWidth={3} />
                                      </AreaChart>
                                    )}
                                  </ResponsiveContainer>
                                </div>
                              </div>
                            )}

                            {/* Modal Consultation */}
                            {showConsultationModal && (
                              <div className="modal-overlay animate-fade-in" style={{ zIndex: 1000, position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                                <div className="modal-content glass-panel" style={{ width: '600px', maxWidth: '95vw', padding: '24px' }}>
                                  <h2 style={{ marginBottom: '20px' }}>{editingConsultationId ? 'Modifier la Consultation' : 'Nouvelle Consultation'}</h2>
                                  <form onSubmit={handleConsultationSubmit}>
                                    <div className="form-group">
                                      <label className="form-label">Date</label>
                                      <input 
                                        type="date" 
                                        className="form-input" 
                                        disabled={!!editingConsultationId}
                                        value={consultationForm.date_consultation}
                                        onChange={e => setConsultationForm({...consultationForm, date_consultation: e.target.value})}
                                        required 
                                      />
                                    </div>
                                    <div className="form-group">
                                      <label className="form-label">Observation / Compte-rendu</label>
                                      <textarea 
                                        className="form-input" 
                                        rows={8}
                                        value={consultationForm.observation}
                                        onChange={e => setConsultationForm({...consultationForm, observation: e.target.value})}
                                        placeholder="Actes effectués, diagnostic, notes..."
                                        required 
                                        style={{ resize: 'vertical' }}
                                      />
                                    </div>

                                    {/* Patient Vital Signs Tracker */}
                                    <div className="form-group" style={{ background: 'var(--bg-secondary)', padding: '15px', borderRadius: '8px', marginTop: '15px' }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                                        <Activity size={18} color="var(--primary)" />
                                        <h4 style={{ margin: 0 }}>Signes Vitaux & Métriques</h4>
                                      </div>
                                      
                                      <div style={{ display: 'flex', gap: '10px', marginBottom: '15px', flexWrap: 'wrap' }}>
                                        <select id="metric-label-select" className="form-input" style={{ flex: 1, minWidth: '150px' }}>
                                          <option value="">Sélectionner...</option>
                                          {metricLabels.map(label => <option key={label} value={label}>{label}</option>)}
                                        </select>
                                        <input type="number" id="metric-value-input" className="form-input" placeholder="Valeur" style={{ width: '100px' }} step="any" />
                                        <input type="text" id="metric-unit-input" className="form-input" placeholder="Unité (ex: kg)" style={{ width: '100px' }} />
                                        <button type="button" className="btn btn-outline" style={{ padding: '8px 12px' }} onClick={() => {
                                          const label = (document.getElementById('metric-label-select') as HTMLSelectElement).value;
                                          const value = parseFloat((document.getElementById('metric-value-input') as HTMLInputElement).value);
                                          const unit = (document.getElementById('metric-unit-input') as HTMLInputElement).value;
                                          if (label && !isNaN(value)) {
                                            setConsultationForm(prev => ({
                                              ...prev,
                                              metrics: [...prev.metrics, { label, value, unit }]
                                            }));
                                            (document.getElementById('metric-label-select') as HTMLSelectElement).value = '';
                                            (document.getElementById('metric-value-input') as HTMLInputElement).value = '';
                                            (document.getElementById('metric-unit-input') as HTMLInputElement).value = '';
                                          }
                                        }}>
                                          <Plus size={16} /> Ajouter
                                        </button>
                                      </div>

                                      {consultationForm.metrics.length > 0 && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                          {consultationForm.metrics.map((m: any, i: number) => (
                                            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--surface-color)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                                              <span><strong>{m.label}:</strong> {m.value} {m.unit}</span>
                                              <button type="button" style={{ background: 'none', border: 'none', color: 'var(--danger-color)', cursor: 'pointer' }} onClick={() => {
                                                setConsultationForm(prev => ({
                                                  ...prev,
                                                  metrics: prev.metrics.filter((_, idx) => idx !== i)
                                                }));
                                              }}>
                                                <X size={16} />
                                              </button>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                    <div className="modal-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                                      <button type="button" className="btn btn-secondary" onClick={() => setShowConsultationModal(false)}>Annuler</button>
                                      <button type="submit" className="btn btn-primary" disabled={isSubmittingConsultation}>
                                        {isSubmittingConsultation ? 'Enregistrement...' : 'Enregistrer'}
                                      </button>
                                    </div>
                                  </form>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {patientActiveTab === 'rdvs' && (
                          <div className="table-responsive">
                            <table className="ledger-table">
                              <thead>
                                <tr>
                                  <th>Date & Heure</th>
                                  <th>Motif</th>
                                  <th>Médecin</th>
                                  <th>Statut</th>
                                </tr>
                              </thead>
                              <tbody>
                                {patientDetail.rdvs.length === 0 ? (
                                  <tr><td colSpan={4} className="text-center text-muted py-20">Aucun rendez-vous.</td></tr>
                                ) : patientDetail.rdvs.map((r: any) => (
                                  <tr key={r.id}>
                                    <td>{r.date} à {r.heure.substring(0, 5)}</td>
                                    <td>{r.motif}</td>
                                    <td>Dr. {r.medecin}</td>
                                    <td><span className={`status-tag ${r.statut === 'TERMINE' ? 'success' : r.statut === 'ANNULE' ? 'danger' : 'info'}`}>{r.statut}</span></td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {patientActiveTab === 'documents' && (
                          <Suspense fallback={<div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>Chargement des documents...</div>}>
                            <PrescriptionTab
                              patientId={patientDetail.info.id || selectedPatientId!}
                              patientName={`${patientDetail.info.nom} ${patientDetail.info.prenom}`}
                              patientAge={patientDetail.info.date_naissance ? (new Date().getFullYear() - new Date(patientDetail.info.date_naissance).getFullYear()).toString() + ' ans' : 'N/A'}
                              patientPoids={patientDetail.info.poids?.toString()}
                              patientTaille={patientDetail.info.taille?.toString()}
                              patientSexe={patientDetail.info.genre}
                              doctorName={`${currentUser.first_name} ${currentUser.last_name}`}
                              doctorCabinet={currentUser.nom_cabinet}
                              doctorSpecialty={currentUser.specialite === 'DENTISTE' ? 'Chirurgien Dentiste' : currentUser.specialite}
                              doctorAddress={currentUser.adresse_cabinet}
                              doctorPhone={currentUser.telephone}
                            />
                          </Suspense>
                        )}
                      </div>
                    </>
                  ) : (
                    <div style={{ padding: '40px', textAlign: 'center' }}>Chargement du dossier...</div>
                  )}
                </div>
              )}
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
                    <span className="stats-value">{calendarData.stats.month_count}</span>
                  </div>
                </div>
                <div className="glass-panel stats-card">
                  <div className="stats-icon-box collected">
                    <Clock size={20} />
                  </div>
                  <div className="stats-data">
                    <span className="stats-title">RDV aujourd'hui</span>
                    <span className="stats-value">{calendarData.stats.today_count}</span>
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
                    <button className="calendar-nav-btn" onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))}>
                      &lt;
                    </button>
                    <button className="calendar-nav-btn" onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))}>
                      &gt;
                    </button>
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
                      const dayRdvs = calendarData.appointments.filter(a => a.date_rdv === dateStr);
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
                              <div key={rdv.id} className={`calendar-event-block event-status-${rdv.statut.toLowerCase()}`}>
                                <span className="calendar-event-time">{rdv.heure_rdv.substring(0, 5)}</span>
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

          {/* TAB 4: FINANCE & SPLIT-PAYMENTS */}
          {activeTab === 'finance' && (
            <Suspense fallback={<div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>Chargement des données financières...</div>}>
              <FinanceView
                userRole={user.role || ''}
                clinicName={currentUser.nom_cabinet || 'Cabinet Médical'}
                doctorName={`Dr. ${currentUser.last_name} ${currentUser.first_name}`}
              />
            </Suspense>
          )}

          {/* TAB 5: MEDICAMENT CATALOG */}
          {activeTab === 'medicaments' && (
            <Suspense fallback={<div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>Chargement du catalogue...</div>}>
              <MedicamentCatalog />
            </Suspense>
          )}

          {/* TAB: GESTION DES ANALYSES */}
          {activeTab === 'analyses' && (
            <Suspense fallback={<div className="loading-state">Chargement...</div>}>
              <AnalyseCatalog />
            </Suspense>
          )}

          {/* TAB 6: AUDIT & TRAÇABILITÉ */}
          {activeTab === 'audit' && (
            <Suspense fallback={<div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>Chargement des journaux...</div>}>
              <ActivityLogView />
            </Suspense>
          )}

          {activeTab === 'cabinet' && (
            <Suspense fallback={<div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>Chargement du profil...</div>}>
              <CabinetProfile user={currentUser} onUpdate={setCurrentUser} />
            </Suspense>
          )}

        </div>
      </main>

      {/* Add Secretary Modal Overlay */}
      {showAddSecModal && (
        <div className="modal-overlay animate-fade-in" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
          backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000, 
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <div className="glass-panel" style={{ width: '450px', padding: '30px', position: 'relative' }}>
            <button 
              className="btn-icon-only" 
              style={{ position: 'absolute', top: '20px', right: '20px' }}
              onClick={() => setShowAddSecModal(false)}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '20px' }}>Ajouter une Secrétaire</h2>
            {secErrors.api && <div className="form-api-error" style={{ color: 'red', marginBottom: '15px' }}>{secErrors.api}</div>}
            
            <form onSubmit={handleSecSubmit}>
              <div className="form-row-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                <div className="form-group">
                  <label className="form-label">Nom de famille</label>
                  <input type="text" className="form-input" name="last_name" value={secFormData.last_name} onChange={handleSecInputChange} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Prénom</label>
                  <input type="text" className="form-input" name="first_name" value={secFormData.first_name} onChange={handleSecInputChange} required />
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: '15px' }}>
                <label className="form-label">Email</label>
                <input type="email" className="form-input" name="email" value={secFormData.email} onChange={handleSecInputChange} required />
              </div>
              <div className="form-group" style={{ marginBottom: '15px' }}>
                <label className="form-label">Téléphone (Optionnel)</label>
                <input type="text" className="form-input" name="telephone" value={secFormData.telephone} onChange={handleSecInputChange} />
              </div>
              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label className="form-label">Mot de passe provisoire</label>
                <input type="password" className="form-input" name="password" value={secFormData.password} onChange={handleSecInputChange} required />
              </div>
              <button type="submit" className="btn btn-primary btn-full-width" disabled={isSubmittingSec}>
                {isSubmittingSec ? 'Ajout en cours...' : 'Ajouter'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Terminate Appointment Modal */}
      {terminatingQueueId && (
        <div className="modal-overlay animate-fade-in" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
          backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000, 
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <div className="glass-panel" style={{ width: '400px', padding: '30px', position: 'relative' }}>
            <button 
              className="btn-icon-only" 
              style={{ position: 'absolute', top: '20px', right: '20px' }}
              onClick={() => setTerminatingQueueId(null)}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '10px' }}>Terminer la Consultation</h2>
            <p className="text-muted" style={{ marginBottom: '20px', fontSize: '14px' }}>
              Veuillez saisir le prix de la prestation. Le rendez-vous sera envoyé à la caisse.
            </p>
            
            <form onSubmit={handleTerminateSubmit}>
              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label className="form-label">Prix de la consultation (DA)</label>
                <input 
                  type="number" 
                  className="form-input" 
                  value={consultationPrice} 
                  onChange={(e) => setConsultationPrice(e.target.value)} 
                  required 
                  min="0"
                  step="100"
                />
              </div>
              <button type="submit" className="btn btn-success btn-full-width">
                <Check size={18} /> Valider et Terminer
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Day Details (Read-only for doctor for now) */}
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

            {selectedDayRdv.appointments.length === 0 ? (
              <p className="text-muted">Aucun rendez-vous pour ce jour.</p>
            ) : (
              <div className="table-responsive">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>Heure</th>
                      <th>Motif</th>
                      <th>Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedDayRdv.appointments.map(appt => (
                      <tr key={appt.id}>
                        <td>{appt.patient?.nom?.toUpperCase()} {appt.patient?.prenom}</td>
                        <td>{appt.heure_rdv}</td>
                        <td>{appt.motif}</td>
                        <td>
                          <span className={`status-tag ${appt.statut === 'TERMINE' ? 'success' : 'info'}`}>
                            {appt.statut}
                          </span>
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

    </div>
  );
}
