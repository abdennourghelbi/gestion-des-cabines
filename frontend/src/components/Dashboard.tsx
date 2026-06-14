import React, { useState } from 'react';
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
  Building2
} from 'lucide-react';
import { addSecretaire } from '../api/auth';
import { getLiveQueue, updateQueueStatus, terminateAppointment, getCalendarData, getPatientsList, getPatientDetail } from '../api/appointments';
import type { UserProfile, LiveQueueItem, Appointment, Medicament } from '../types';
import MedicamentCatalog from './MedicamentCatalog';
import PrescriptionTab from './PrescriptionTab';
import CabinetProfile from './CabinetProfile';
import FinanceView from './FinanceView';
import ActivityLogView from './ActivityLogView';
import './Dashboard.css';
import './CalendarView.css';

interface DashboardProps {
  user: {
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
  const [currentUser, setCurrentUser] = useState(user);

  
  // LIVE QUEUE STATE
  // LIVE QUEUE STATE (Connected to backend)
  const [queueList, setQueueList] = useState<any[]>([]);
  
  // Termination state
  const [terminatingQueueId, setTerminatingQueueId] = useState<number | null>(null);
  const [consultationPrice, setConsultationPrice] = useState('2000');
  
  // Quick Add State (Removed)

  // CALENDAR STATE
  const [currentDate, setCurrentDate] = useState(new Date());
  const [calendarData, setCalendarData] = useState<{
    stats: { today_count: number, month_count: number },
    appointments: any[]
  }>({ stats: { today_count: 0, month_count: 0 }, appointments: [] });
  const [selectedDayRdv, setSelectedDayRdv] = useState<{date: string, appointments: any[]} | null>(null);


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

  React.useEffect(() => {
    fetchDoctorQueue();
  }, [currentDate]);

  // PATIENTS REGISTER STATE
  const [searchTerm, setSearchTerm] = useState('');
  const [patientsList, setPatientsList] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [patientDetail, setPatientDetail] = useState<any | null>(null);
  const [patientActiveTab, setPatientActiveTab] = useState<'infos' | 'consultations' | 'rdvs' | 'documents'>('infos');

  // Load Patients list
  const fetchPatientsList = async () => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const data = await getPatientsList(token);
      setPatientsList(data);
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
  }, []);

  React.useEffect(() => {
    if (selectedPatientId) {
      fetchPatientDetail(selectedPatientId);
      setPatientActiveTab('infos'); // reset tab on new selection
    } else {
      setPatientDetail(null);
    }
  }, [selectedPatientId]);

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
  const handleQueueStatusChange = async (queueId: number, nextStatus: 'EN_ATTENTE' | 'PRESENT' | 'EN_CONSULT' | 'TERMINE') => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      await updateQueueStatus(queueId, nextStatus, token);
      fetchDoctorQueue();
    } catch (error) {
      alert("Erreur de mise à jour");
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
              {currentUser.photo_profile ? (
                <img 
                  src={currentUser.photo_profile.startsWith('http') ? currentUser.photo_profile : `http://localhost:8000${currentUser.photo_profile}`} 
                  alt="Avatar" 
                  style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} 
                />
              ) : (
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
                {/* Left Side: Queue list */}
                <div className="glass-panel content-card">
                  <div className="card-header">
                    <h2>File d'attente du jour</h2>
                    <span className="patient-count-indicator">{queueList.length} patients à voir</span>
                  </div>

                  <div className="queue-list-wrapper">
                    {queueList.map((item) => (
                      <div key={item.id} className={`queue-list-item ${item.etat_actuel === 'EN_CONSULT' ? 'current-patient' : ''}`}>
                        <div className="ticket-number">N° {item.numero_passage}</div>
                        <div className="item-details">
                          <div className="item-name">{item.rdv?.patient?.nom?.toUpperCase()} {item.rdv?.patient?.prenom}</div>
                          <div className="item-meta">
                            <span>Planifié à: {item.rdv?.heure_rdv || '09:00'}</span>
                            <span className="dot-divider">&bull;</span>
                            <span>Motif: {item.rdv?.motif || 'Consultation'}</span>
                          </div>
                        </div>
                        <div className="item-actions">
                          {item.etat_actuel === 'PRESENT' && (
                            <button 
                              className="btn btn-primary btn-sm"
                              onClick={() => handleQueueStatusChange(item.id, 'EN_CONSULT')}
                            >
                              Faire entrer
                            </button>
                          )}
                          {item.etat_actuel === 'EN_CONSULT' && (
                            <button 
                              className="btn btn-success btn-sm"
                              onClick={() => setTerminatingQueueId(item.rdv.id)}
                            >
                              Terminer
                            </button>
                          )}
                          {item.etat_actuel === 'TERMINE' && (
                            <span className="status-tag success">Terminé</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PATIENTS SECTION */}
          {activeTab === 'patients' && (
            <div className="tab-pane animate-fade-in">
              {!selectedPatientId ? (
                /* Patient List View */
                <div className="glass-panel content-card">
                  <div className="card-header">
                    <h2>Base de Données Patients</h2>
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
                          <div className="form-row-2">
                            <div className="form-group"><label className="form-label">Nom</label><div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.nom}</div></div>
                            <div className="form-group"><label className="form-label">Prénom</label><div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.prenom}</div></div>
                            <div className="form-group"><label className="form-label">Date de Naissance</label><div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.date_naissance}</div></div>
                            <div className="form-group"><label className="form-label">Sexe</label><div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.genre}</div></div>
                            <div className="form-group"><label className="form-label">Téléphone</label><div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.telephone || '—'}</div></div>
                            
                            <div className="form-group"><label className="form-label">Poids (kg)</label><div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.poids || '—'}</div></div>
                            <div className="form-group"><label className="form-label">Taille (cm)</label><div className="form-input" style={{ background: 'var(--bg-secondary)' }}>{patientDetail.info.taille || '—'}</div></div>

                            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                              <label className="form-label">Antécédents Médicaux</label>
                              <div className="form-input" style={{ background: 'var(--bg-secondary)', minHeight: '80px' }}>
                                {patientDetail.info.antecedents || 'Aucun antécédent médical renseigné.'}
                              </div>
                            </div>
                          </div>
                        )}

                        {patientActiveTab === 'consultations' && (
                          <div className="table-responsive">
                            <table className="ledger-table">
                              <thead>
                                <tr>
                                  <th>Date</th>
                                  <th>Motif</th>
                                  <th>Médecin</th>
                                  <th>Prix Payé</th>
                                </tr>
                              </thead>
                              <tbody>
                                {patientDetail.consultations.length === 0 ? (
                                  <tr><td colSpan={4} className="text-center text-muted py-20">Aucune consultation terminée.</td></tr>
                                ) : patientDetail.consultations.map((c: any) => (
                                  <tr key={c.id}>
                                    <td>{c.date} à {c.heure.substring(0, 5)}</td>
                                    <td>{c.motif}</td>
                                    <td>Dr. {c.medecin}</td>
                                    <td><strong className="text-success">{c.prix} DA</strong></td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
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
                          <PrescriptionTab
                            patientId={patientDetail.info.id || selectedPatientId!}
                            patientName={`${patientDetail.info.nom} ${patientDetail.info.prenom}`}
                            patientAge={patientDetail.info.date_naissance ? (new Date().getFullYear() - new Date(patientDetail.info.date_naissance).getFullYear()).toString() + ' ans' : 'N/A'}
                            doctorName={`${currentUser.first_name} ${currentUser.last_name}`}
                            doctorCabinet={currentUser.nom_cabinet}
                            doctorSpecialty={currentUser.specialite === 'DENTISTE' ? 'Chirurgien Dentiste' : currentUser.specialite}
                            doctorAddress={currentUser.adresse_cabinet}
                            doctorPhone={currentUser.telephone}
                          />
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
            <FinanceView
              userRole={user.role || ''}
              clinicName={currentUser.nom_cabinet || 'Cabinet Médical'}
              doctorName={`Dr. ${currentUser.last_name} ${currentUser.first_name}`}
            />
          )}

          {/* TAB 5: MEDICAMENT CATALOG */}
          {activeTab === 'medicaments' && (
            <MedicamentCatalog />
          )}

          {/* TAB 6: AUDIT & TRAÇABILITÉ */}
          {activeTab === 'audit' && (
            <ActivityLogView />
          )}

          {activeTab === 'cabinet' && (
            <CabinetProfile user={currentUser} onUpdate={setCurrentUser} />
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
