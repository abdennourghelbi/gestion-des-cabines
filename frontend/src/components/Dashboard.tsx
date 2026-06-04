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
  Sliders,
  ChevronRight,
  Stethoscope,
  X
} from 'lucide-react';
import { addSecretaire } from '../api/auth';
import './Dashboard.css';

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
  };
  onLogout: () => void;
}

export default function Dashboard({ user, onLogout }: DashboardProps) {
  const [activeTab, setActiveTab] = useState<'queue' | 'patients' | 'finance'>('queue');
  
  // LIVE QUEUE STATE
  const [queueList, setQueueList] = useState([
    { id: 1, name: 'Brahimi Sofiane', time: '09:15', reason: 'Détartrage', num: 1, status: 'Chez le médecin' },
    { id: 2, name: 'Chaoui Amina', time: '10:00', reason: 'Douleur Molaire', num: 2, status: 'En attente' },
    { id: 3, name: 'Zitouni Karim', time: '10:30', reason: 'Extraction', num: 3, status: 'En attente' },
    { id: 4, name: 'Boumaza Yasmine', time: '11:15', reason: 'Consultation Contrôle', num: 4, status: 'En attente' }
  ]);
  const [newQueueName, setNewQueueName] = useState('');
  const [newQueueReason, setNewQueueReason] = useState('Consultation');

  // PATIENTS REGISTER STATE
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(1);
  const [patients, setPatients] = useState([
    { id: 1, nom: 'Brahimi', prenom: 'Sofiane', naissance: '1988-05-14', tel: '0552345678', antecedents: 'Diabète Type 2', specialty_data: {} as Record<number, string> },
    { id: 2, nom: 'Chaoui', prenom: 'Amina', naissance: '1995-11-23', tel: '0663456789', antecedents: 'Hypertension artérielle', specialty_data: {} as Record<number, string> },
    { id: 3, nom: 'Zitouni', prenom: 'Karim', naissance: '1974-02-03', tel: '0774567890', antecedents: 'Aucun', specialty_data: {} as Record<number, string> },
    { id: 4, nom: 'Boumaza', prenom: 'Yasmine', naissance: '2001-08-30', tel: '0558765432', antecedents: 'Allergie Pénicilline', specialty_data: {} as Record<number, string> }
  ]);

  // Selected tooth matrix state (For Dental Clinics)
  const [selectedTooth, setSelectedTooth] = useState<number | null>(null);

  // FINANCIAL LEDGER STATE
  const [payments, setPayments] = useState([
    { id: 1, patient: 'Brahimi Sofiane', total: 2000, paid: 2000, rest: 0, status: 'Payé', date: 'Aujourd\'hui' },
    { id: 2, patient: 'Chaoui Amina', total: 6500, paid: 3000, rest: 3500, status: 'Partiellement payé', date: 'Aujourd\'hui' },
    { id: 3, patient: 'Zitouni Karim', total: 4000, paid: 0, rest: 4000, status: 'Impayé', date: 'Hier' },
    { id: 4, patient: 'Boumaza Yasmine', total: 2000, paid: 2000, rest: 0, status: 'Payé', date: 'Hier' }
  ]);

  // Form states for new payment recording
  const [payTotal, setPayTotal] = useState('2000');
  const [payPaid, setPayPaid] = useState('2000');
  const [payPatient, setPayPatient] = useState('Brahimi Sofiane');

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

  // Handle adding patient to queue
  const handleAddToQueue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQueueName.trim()) return;
    
    const nextNum = queueList.length > 0 ? Math.max(...queueList.map(q => q.num)) + 1 : 1;
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    setQueueList(prev => [
      ...prev,
      {
        id: Date.now(),
        name: newQueueName,
        time: timeStr,
        reason: newQueueReason,
        num: nextNum,
        status: 'En attente'
      }
    ]);
    setNewQueueName('');
  };

  // Change queue status
  const handleQueueStatusChange = (id: number, nextStatus: 'En attente' | 'Chez le médecin' | 'Terminé') => {
    setQueueList(prev => prev.map(q => {
      if (q.id === id) {
        return { ...q, status: nextStatus };
      }
      return q;
    }));
  };

  // Change individual tooth status
  const handleToothStatusChange = (status: string) => {
    if (selectedTooth === null || selectedPatientId === null) return;

    setPatients(prev => prev.map(p => {
      if (p.id === selectedPatientId) {
        const updatedSpecialtyData = {
          ...p.specialty_data,
          [selectedTooth]: status
        };
        return {
          ...p,
          specialty_data: updatedSpecialtyData
        };
      }
      return p;
    }));
    setSelectedTooth(null);
  };

  // Record payment
  const handleAddPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const tot = Number(payTotal);
    const pd = Number(payPaid);
    const rst = tot - pd;
    
    let stat = 'Partiellement payé';
    if (pd === 0) stat = 'Impayé';
    if (pd >= tot) stat = 'Payé';

    setPayments(prev => [
      {
        id: Date.now(),
        patient: payPatient,
        total: tot,
        paid: pd,
        rest: rst,
        status: stat,
        date: 'Aujourd\'hui'
      },
      ...prev
    ]);
  };

  // Dental teeth arrays (Standard FDI Notation)
  // Upper Teeth left-to-right (from patient view perspective, quadrant 1 & 2)
  const upperTeeth = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
  // Lower Teeth left-to-right (quadrant 4 & 3)
  const lowerTeeth = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

  const currentPatient = patients.find(p => p.id === selectedPatientId);

  // Financial summary aggregations
  const totalInvoiced = payments.reduce((acc, curr) => acc + curr.total, 0);
  const totalCollected = payments.reduce((acc, curr) => acc + curr.paid, 0);
  const totalRemaining = payments.reduce((acc, curr) => acc + curr.rest, 0);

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
            {queueList.filter(q => q.status === 'En attente').length > 0 && (
              <span className="badge-count">
                {queueList.filter(q => q.status === 'En attente').length}
              </span>
            )}
          </button>
          
          <button 
            className={`nav-item ${activeTab === 'patients' ? 'active' : ''}`}
            onClick={() => setActiveTab('patients')}
          >
            <Users size={18} />
            <span>Dossiers Médicaux</span>
          </button>

          <button 
            className={`nav-item ${activeTab === 'finance' ? 'active' : ''}`}
            onClick={() => setActiveTab('finance')}
          >
            <DollarSign size={18} />
            <span>Caisse & Finances</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile-summary">
            <div className="user-avatar">
              {user.last_name[0]}{user.first_name[0]}
            </div>
            <div className="user-info">
              <div className="user-name">Dr. {user.last_name}</div>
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
            <h1>{user.nom_cabinet}</h1>
            <p className="header-subtitle">{user.adresse_cabinet} &bull; Cabinet {user.specialite === 'DENTISTE' ? 'Chirurgie Dentaire' : user.specialite}</p>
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
              <div className="pane-grid-2">
                {/* Left Side: Queue list */}
                <div className="glass-panel content-card">
                  <div className="card-header">
                    <h2>File d'attente du jour</h2>
                    <span className="patient-count-indicator">{queueList.filter(q => q.status !== 'Terminé').length} patients en attente</span>
                  </div>

                  <div className="queue-list-wrapper">
                    {queueList.map((item) => (
                      <div key={item.id} className={`queue-list-item ${item.status === 'Chez le médecin' ? 'current-patient' : ''}`}>
                        <div className="ticket-number">N° {item.num}</div>
                        <div className="item-details">
                          <div className="item-name">{item.name}</div>
                          <div className="item-meta">
                            <span>Arrivé à: {item.time}</span>
                            <span className="dot-divider">&bull;</span>
                            <span>Motif: {item.reason}</span>
                          </div>
                        </div>
                        <div className="item-actions">
                          {item.status === 'En attente' && (
                            <button 
                              className="btn btn-primary btn-sm"
                              onClick={() => handleQueueStatusChange(item.id, 'Chez le médecin')}
                            >
                              Appeler en consultation
                            </button>
                          )}
                          {item.status === 'Chez le médecin' && (
                            <button 
                              className="btn btn-success btn-sm"
                              onClick={() => handleQueueStatusChange(item.id, 'Terminé')}
                            >
                              Terminer consultation
                            </button>
                          )}
                          {item.status === 'Terminé' && (
                            <span className="status-tag success">Terminé</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right Side: Quick Add Patient to Queue */}
                <div className="glass-panel content-card">
                  <div className="card-header">
                    <h2>Ajouter à la file d'attente</h2>
                  </div>
                  <form onSubmit={handleAddToQueue} className="quick-add-form">
                    <div className="form-group">
                      <label className="form-label">
                        <Users size={16} /> Nom Complet du Patient
                      </label>
                      <input 
                        type="text" 
                        className="form-input" 
                        placeholder="Ex: Benali Farid"
                        value={newQueueName}
                        onChange={(e) => setNewQueueName(e.target.value)}
                        required
                      />
                    </div>
                    
                    <div className="form-group">
                      <label className="form-label">
                        <FileText size={16} /> Motif de Consultation
                      </label>
                      <select 
                        className="form-input form-select"
                        value={newQueueReason}
                        onChange={(e) => setNewQueueReason(e.target.value)}
                      >
                        <option value="Consultation">Consultation standard</option>
                        <option value="Détartrage">Détartrage</option>
                        <option value="Douleur Molaire">Douleur dentaire</option>
                        <option value="Orthodontie">Contrôle ODF</option>
                        <option value="Extraction">Extraction chirurgicale</option>
                      </select>
                    </div>

                    <button type="submit" className="btn btn-primary btn-full-width mt-10">
                      <UserPlus size={18} />
                      Enregistrer comme "Au cabinet"
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PATIENTS & INTERACTIVE TOOTH MATRIX */}
          {activeTab === 'patients' && (
            <div className="tab-pane animate-fade-in">
              <div className="pane-grid-patients">
                {/* Left Panel: Search & Patient List */}
                <div className="glass-panel patient-list-card">
                  <div className="patient-search-bar">
                    <Search size={18} className="search-icon" />
                    <input 
                      type="text" 
                      placeholder="Rechercher un patient (Nom, Tél)..."
                      className="search-input"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>

                  <div className="patient-items-scroller">
                    {patients
                      .filter(p => `${p.nom} ${p.prenom}`.toLowerCase().includes(searchTerm.toLowerCase()))
                      .map((p) => (
                        <div 
                          key={p.id} 
                          className={`patient-item ${selectedPatientId === p.id ? 'active' : ''}`}
                          onClick={() => setSelectedPatientId(p.id)}
                        >
                          <div className="patient-avatar-mini">{p.nom[0]}{p.prenom[0]}</div>
                          <div className="patient-item-info">
                            <div className="patient-item-name">{p.nom.toUpperCase()} {p.prenom}</div>
                            <div className="patient-item-tel">{p.tel}</div>
                          </div>
                          <ChevronRight size={16} className="item-arrow" />
                        </div>
                      ))}
                  </div>
                </div>

                {/* Right Panel: Medical file & interactive matrix */}
                <div className="glass-panel patient-detail-card">
                  {currentPatient ? (
                    <div className="patient-detail-content">
                      <div className="detail-header-panel">
                        <h2>{currentPatient.nom.toUpperCase()} {currentPatient.prenom}</h2>
                        <div className="detail-meta">
                          <span>Né le: {currentPatient.naissance}</span>
                          <span className="dot-divider">&bull;</span>
                          <span>Tél: {currentPatient.tel}</span>
                        </div>
                        <div className="antecedents-banner">
                          <strong>Antécédents médicaux :</strong> {currentPatient.antecedents || 'Aucun'}
                        </div>
                      </div>

                      {/* Tooth Matrix section (shown for Dentistry specialites) */}
                      <div className="tooth-matrix-section">
                        <div className="section-title-wrapper">
                          <Sliders size={18} className="section-title-icon" />
                          <h3>Schéma Dentaire Interactif (specialty_data)</h3>
                        </div>
                        <p className="matrix-helper-text">
                          Sélectionnez une dent dans le quadrant ci-dessous pour modifier son statut thérapeutique.
                        </p>

                        <div className="matrix-visual-container">
                          {/* Upper Jaw Row */}
                          <div className="tooth-row upper-jaw">
                            <span className="jaw-label">Maxillaire</span>
                            {upperTeeth.map(num => {
                              const toothStatus = currentPatient.specialty_data[num] || 'Sain';
                              return (
                                <button
                                  key={num}
                                  className={`tooth-btn status-${toothStatus.toLowerCase()} ${selectedTooth === num ? 'selected' : ''}`}
                                  onClick={() => setSelectedTooth(num)}
                                  title={`Dent ${num} (${toothStatus})`}
                                >
                                  <div className="tooth-num">{num}</div>
                                  <div className="tooth-body"></div>
                                </button>
                              );
                            })}
                          </div>

                          {/* Lower Jaw Row */}
                          <div className="tooth-row lower-jaw">
                            <span className="jaw-label">Mandibule</span>
                            {lowerTeeth.map(num => {
                              const toothStatus = currentPatient.specialty_data[num] || 'Sain';
                              return (
                                <button
                                  key={num}
                                  className={`tooth-btn status-${toothStatus.toLowerCase()} ${selectedTooth === num ? 'selected' : ''}`}
                                  onClick={() => setSelectedTooth(num)}
                                  title={`Dent ${num} (${toothStatus})`}
                                >
                                  <div className="tooth-num">{num}</div>
                                  <div className="tooth-body"></div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Tooth status editor panel */}
                        {selectedTooth !== null && (
                          <div className="tooth-status-picker glass-panel animate-fade-in">
                            <h4>Configurer la dent N°{selectedTooth} :</h4>
                            <div className="status-options-grid">
                              <button className="status-pick sain" onClick={() => handleToothStatusChange('Sain')}>Sain</button>
                              <button className="status-pick carie" onClick={() => handleToothStatusChange('Carie')}>Carie</button>
                              <button className="status-pick couronne" onClick={() => handleToothStatusChange('Couronne')}>Couronne</button>
                              <button className="status-pick obture" onClick={() => handleToothStatusChange('Obturé')}>Obturé / Plombé</button>
                              <button className="status-pick manquante" onClick={() => handleToothStatusChange('Manquante')}>Manquante</button>
                            </div>
                            <button className="btn btn-secondary btn-sm mt-10" onClick={() => setSelectedTooth(null)}>
                              Annuler
                            </button>
                          </div>
                        )}

                        {/* Tooth status summary legends */}
                        <div className="matrix-legends">
                          <div className="legend-item"><span className="legend-dot status-sain"></span> Sain</div>
                          <div className="legend-item"><span className="legend-dot status-carie"></span> Carie</div>
                          <div className="legend-item"><span className="legend-dot status-couronne"></span> Couronne</div>
                          <div className="legend-item"><span className="legend-dot status-obture"></span> Obturé</div>
                          <div className="legend-item"><span className="legend-dot status-manquante"></span> Manquante</div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="no-patient-selected">
                      <Users size={48} className="placeholder-icon" />
                      <p>Veuillez sélectionner un patient à gauche pour voir son dossier et son schéma dentaire.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: FINANCE & SPLIT-PAYMENTS */}
          {activeTab === 'finance' && (
            <div className="tab-pane animate-fade-in">
              {/* Top stats panels */}
              <div className="finance-summary-grid">
                <div className="glass-panel stats-card">
                  <div className="stats-icon-box invoiced">
                    <TrendingUp size={20} />
                  </div>
                  <div className="stats-data">
                    <span className="stats-title">Facturé Total</span>
                    <span className="stats-value">{totalInvoiced.toLocaleString()} DA</span>
                  </div>
                </div>

                <div className="glass-panel stats-card">
                  <div className="stats-icon-box collected">
                    <Check size={20} />
                  </div>
                  <div className="stats-data">
                    <span className="stats-title">Recouvré</span>
                    <span className="stats-value">{totalCollected.toLocaleString()} DA</span>
                  </div>
                </div>

                <div className="glass-panel stats-card">
                  <div className="stats-icon-box remaining">
                    <Clock size={20} />
                  </div>
                  <div className="stats-data">
                    <span className="stats-title">Restant à percevoir</span>
                    <span className="stats-value">{totalRemaining.toLocaleString()} DA</span>
                  </div>
                </div>
              </div>

              <div className="pane-grid-2">
                {/* Payments Ledger table */}
                <div className="glass-panel content-card">
                  <div className="card-header">
                    <h2>Journal des transactions (Split Payments)</h2>
                  </div>
                  
                  <div className="table-responsive">
                    <table className="ledger-table">
                      <thead>
                        <tr>
                          <th>Patient</th>
                          <th>Montant Invoiced</th>
                          <th>Payé (DA)</th>
                          <th>Dû (DA)</th>
                          <th>Statut</th>
                          <th>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payments.map(pay => (
                          <tr key={pay.id}>
                            <td><strong>{pay.patient}</strong></td>
                            <td>{pay.total.toLocaleString()} DA</td>
                            <td className="text-success">{pay.paid.toLocaleString()} DA</td>
                            <td className={pay.rest > 0 ? "text-danger" : "text-muted"}>
                              {pay.rest.toLocaleString()} DA
                            </td>
                            <td>
                              <span className={`status-tag ${
                                pay.status === 'Payé' ? 'success' : 
                                pay.status === 'Partiellement payé' ? 'warning' : 'danger'
                              }`}>
                                {pay.status}
                              </span>
                            </td>
                            <td>{pay.date}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Record New Payment Form */}
                <div className="glass-panel content-card">
                  <div className="card-header">
                    <h2>Enregistrer un paiement</h2>
                  </div>
                  <form onSubmit={handleAddPayment} className="payment-record-form">
                    <div className="form-group">
                      <label className="form-label">Patient débiteur</label>
                      <select 
                        className="form-input form-select"
                        value={payPatient}
                        onChange={(e) => setPayPatient(e.target.value)}
                      >
                        {patients.map(p => (
                          <option key={p.id} value={`${p.nom} ${p.prenom}`}>
                            {p.nom.toUpperCase()} {p.prenom}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label className="form-label">Montant Total Consultation (DA)</label>
                        <input 
                          type="number" 
                          className="form-input"
                          value={payTotal}
                          onChange={(e) => setPayTotal(e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Montant Versé (DA)</label>
                        <input 
                          type="number" 
                          className="form-input"
                          value={payPaid}
                          onChange={(e) => setPayPaid(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="payment-calculation-summary">
                      <div className="calc-row">
                        <span>Montant dû restant :</span>
                        <strong className="text-danger">
                          {(Number(payTotal) - Number(payPaid) >= 0 ? Number(payTotal) - Number(payPaid) : 0).toLocaleString()} DA
                        </strong>
                      </div>
                    </div>

                    <button type="submit" className="btn btn-primary btn-full-width mt-10">
                      <Check size={18} />
                      Enregistrer la transaction
                    </button>
                  </form>
                </div>
              </div>
            </div>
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

    </div>
  );
}
