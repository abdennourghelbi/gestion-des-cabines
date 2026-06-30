import { toast } from 'react-hot-toast';
import { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Printer, X, PlusCircle, Check, Activity } from 'lucide-react';

interface Medicament {
  id: number;
  nom: string;
  forme: string;
  dosage: string;
}

interface PrescriptionItem {
  medicament_nom: string;
  posologie: string;
}

interface Analyse {
  id: number;
  nom: string;
}

interface AnalyseItem {
  analyse_nom: string;
}

interface Ordonnance {
  id: number;
  patient: number;
  date_prescription: string;
  items: PrescriptionItem[];
  analyses_items?: AnalyseItem[];
}

interface PrescriptionTabProps {
  patientId: number;
  patientName: string;
  patientAge: string;
  patientPoids?: string;
  patientTaille?: string;
  patientSexe?: string;
  doctorName: string;
  doctorCabinet: string;
  doctorSpecialty: string;
  doctorAddress: string;
  doctorPhone?: string;
}

export default function PrescriptionTab({
  patientId,
  patientName,
  patientAge,
  patientPoids,
  patientTaille,
  patientSexe,
  doctorName,
  doctorCabinet,
  doctorSpecialty,
  doctorAddress,
  doctorPhone
}: PrescriptionTabProps) {
  const [ordonnances, setOrdonnances] = useState<Ordonnance[]>([]);
  const [catalog, setCatalog] = useState<Medicament[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedOrdonnance, setSelectedOrdonnance] = useState<Ordonnance | null>(null);

  // New Prescription Form state
  const [prescriptionItems, setPrescriptionItems] = useState<PrescriptionItem[]>([]);
  const [analyseItems, setAnalyseItems] = useState<AnalyseItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [posologie, setPosologie] = useState('');
  const [suggestions, setSuggestions] = useState<Medicament[]>([]);
  
  const [analyseQuery, setAnalyseQuery] = useState('');
  const [analyseSuggestions, setAnalyseSuggestions] = useState<Analyse[]>([]);
  const [analysesCatalog, setAnalysesCatalog] = useState<Analyse[]>([]);

  const [showDropdown, setShowDropdown] = useState(false);
  const [showAnalyseDropdown, setShowAnalyseDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const analyseDropdownRef = useRef<HTMLDivElement>(null);

  // Load patient ordonnances & doctor medicaments catalog
  useEffect(() => {
    fetchPrescriptions();
    fetchCatalog();
    fetchAnalysesCatalog();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId]);

  // Click outside listener for autocomplete
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
      if (analyseDropdownRef.current && !analyseDropdownRef.current.contains(event.target as Node)) {
        setShowAnalyseDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchPrescriptions = async () => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const baseUrl = (window as any).electronAPI ? (window as any).electronAPI.getServerUrl() : '';
      const res = await fetch(`${baseUrl}/api/appointments/patients/${patientId}/ordonnances/`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setOrdonnances(data);
      }
    } catch (err) {
      console.error('Error fetching prescriptions:', err);
    }
  };

  const fetchCatalog = async () => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const baseUrl = (window as any).electronAPI ? (window as any).electronAPI.getServerUrl() : '';
      const res = await fetch(`${baseUrl}/api/appointments/medicaments/`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCatalog(data);
      }
    } catch (err) {
      console.error('Error fetching catalog:', err);
    }
  };

  const fetchAnalysesCatalog = async () => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const baseUrl = (window as any).electronAPI ? (window as any).electronAPI.getServerUrl() : '';
      const res = await fetch(`${baseUrl}/api/appointments/analyses/`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAnalysesCatalog(data);
      }
    } catch (err) {
      console.error('Error fetching analyses catalog:', err);
    }
  };

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    if (!val.trim()) {
      setSuggestions([]);
      setShowDropdown(false);
      return;
    }
    const filtered = catalog.filter(m =>
      m.nom.toLowerCase().includes(val.toLowerCase())
    );
    setSuggestions(filtered);
    setShowDropdown(true);
  };

  const selectSuggested = (med: Medicament) => {
    setSearchQuery(`${med.nom} ${med.forme} ${med.dosage}`.trim());
    setShowDropdown(false);
  };

  const handleAnalyseSearchChange = (val: string) => {
    setAnalyseQuery(val);
    if (!val.trim()) {
      setAnalyseSuggestions([]);
      setShowAnalyseDropdown(false);
      return;
    }
    const filtered = analysesCatalog.filter(a =>
      a.nom.toLowerCase().includes(val.toLowerCase())
    );
    setAnalyseSuggestions(filtered);
    setShowAnalyseDropdown(true);
  };

  const selectSuggestedAnalyse = (analyse: Analyse) => {
    setAnalyseQuery(analyse.nom);
    setShowAnalyseDropdown(false);
  };

  const addPrescriptionLine = () => {
    if (!searchQuery.trim()) return;
    setPrescriptionItems([...prescriptionItems, {
      medicament_nom: searchQuery.trim(),
      posologie: posologie.trim() || 'Comme indiqué'
    }]);
    setSearchQuery('');
    setPosologie('');
  };

  const removePrescriptionLine = (idx: number) => {
    setPrescriptionItems(prescriptionItems.filter((_, i) => i !== idx));
  };

  const addAnalyseLine = () => {
    if (!analyseQuery.trim()) return;
    setAnalyseItems([...analyseItems, {
      analyse_nom: analyseQuery.trim()
    }]);
    setAnalyseQuery('');
  };

  const removeAnalyseLine = (idx: number) => {
    setAnalyseItems(analyseItems.filter((_, i) => i !== idx));
  };

  const generateAndPrintPrescription = async () => {
    if (prescriptionItems.length === 0 && analyseItems.length === 0) return;
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const baseUrl = (window as any).electronAPI ? (window as any).electronAPI.getServerUrl() : '';
      const res = await fetch(`${baseUrl}/api/appointments/patients/${patientId}/ordonnances/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ items: prescriptionItems, analyses_items: analyseItems })
      });
      if (res.ok) {
        const newOrdonnance = await res.json();
        toast.success('Ordonnance générée avec succès !');
        
        // Clear forms
        setPrescriptionItems([]);
        setAnalyseItems([]);
        setShowAddForm(false);
        fetchPrescriptions();

        // Print directly
        printPrescription(newOrdonnance);
      } else {
        toast.error('Erreur lors de la génération.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const printPrescription = (ord: Ordonnance) => {
    setSelectedOrdonnance(ord);
    setTimeout(() => {
      // Use Electron IPC print if available (sandbox-compatible), else fallback to window.print()
      if ((window as any).electronAPI?.printPage) {
        (window as any).electronAPI.printPage();
      } else {
        window.print();
      }
    }, 300);
  };

  return (
    <div className="prescription-tab-wrapper">
      {/* Printable Paper Area (Hidden on screen via CSS) */}
      {selectedOrdonnance && (
        <div id="printable-prescription-pad" className="printable-pad print-watermark prescription-print-sheet">
          <style>{`
            @page {
              size: A3 portrait;
              margin: 0mm;
            }
            @media print {
              body * {
                visibility: hidden;
              }
              html, body {
                width: 100%;
                height: 100vh;
                margin: 0 !important;
                padding: 0 !important;
                overflow: hidden !important;
              }
              #root, 
              .dashboard-container, 
              .dashboard-main, 
              .workspace-content {
                display: block !important;
                width: 100% !important;
                height: 100vh !important;
                overflow: hidden !important;
                padding: 0 !important;
                margin: 0 !important;
                background: none !important;
                border: none !important;
                box-shadow: none !important;
                visibility: visible;
              }
              .prescription-tab-wrapper {
                display: block !important;
                width: 100% !important;
                height: 100vh !important;
                margin: 0 !important;
                padding: 0 !important;
                border: none !important;
                box-shadow: none !important;
                visibility: visible;
              }
              #printable-prescription-pad, #printable-prescription-pad * {
                visibility: visible;
              }
              #printable-prescription-pad {
                position: absolute;
                left: 0;
                top: 0;
                width: 100%;
                height: 100vh !important;
                max-height: 100vh !important;
                font-family: 'Inter', sans-serif !important;
                background-color: #fff !important;
                display: flex !important;
                flex-direction: column !important;
                color: #000 !important;
                padding: 40px !important;
                box-sizing: border-box !important;
                overflow: hidden !important;
                page-break-inside: avoid;
                page-break-after: avoid;
              }
              /* Hide UI elements during print */
              .dashboard-sidebar,
              .main-header,
              .prescriptions-list-view,
              .prescription-creator-panel,
              button,
              input,
              select,
              label {
                display: none !important;
              }

              .rx-header-left { flex: 1; }
              .rx-header-right { text-align: right; flex: 1; }
              .rx-header-title { font-size: 24px; font-weight: bold; color: var(--primary) !important; margin-bottom: 4px; }
              .rx-header-subtitle { font-size: 14px; font-weight: 500; color: #475569 !important; margin-bottom: 12px; }
              .rx-header-text { font-size: 12px; color: #64748b !important; line-height: 1.4; }
              
              .rx-doctor-name { font-size: 16px; font-weight: bold; text-transform: uppercase; color: #1e293b !important; margin-bottom: 2px; }
              .rx-doctor-spec { font-size: 12px; font-weight: bold; color: #334155 !important; }

              .rx-divider-container { display: flex; align-items: center; margin: 30px 0; gap: 10px; }
              .rx-divider-line { flex-grow: 1; height: 2px; background-color: #bae6fd !important; }
              
              .rx-patient-info { display: flex; flex-direction: column; gap: 12px; margin-bottom: 30px; font-size: 14px; }
              .rx-patient-row { display: flex; align-items: center; gap: 10px; }
              .rx-patient-label { font-weight: 600; color: #475569 !important; min-width: 60px; }
              .rx-patient-value { flex-grow: 1; border-bottom: 1px dotted #94a3b8 !important; padding-bottom: 2px; font-weight: bold; }

              .rx-sex-box { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border: 1px solid #94a3b8; font-weight: bold; font-size: 12px; margin-left: 8px; }
              .rx-sex-box.active { background-color: #f1f5f9 !important; border-color: #000 !important; color: #000 !important; }

              .rx-body { flex-grow: 1; }
              .rx-symbol { font-size: 32px; font-weight: bold; font-style: italic; color: var(--primary) !important; margin-bottom: 20px; }
              
              .rx-item { margin-bottom: 20px; border-bottom: 1px solid #f1f5f9 !important; padding-bottom: 10px; }
              .rx-item-name { font-weight: bold; font-size: 15px; margin-bottom: 4px; }
              .rx-item-poso { font-size: 13px; color: #475569 !important; padding-left: 15px; }

              .rx-analyses-title { font-weight: bold; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8 !important; margin: 30px 0 15px 0; }
              
              .rx-footer { display: flex; justify-content: space-between; margin-top: 50px; text-align: center; }
              .rx-footer-col { width: 40%; }
              .rx-footer-line { border-top: 2px solid #1e293b !important; margin-bottom: 8px; width: 100%; }
              .rx-footer-text { font-size: 13px; font-weight: bold; letter-spacing: 1px; color: #1e293b !important; }
            }
          `}</style>
          
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div className="rx-header-left">
              <h1 className="rx-header-title">{doctorCabinet || "Cabinet Médical"}</h1>
              <p className="rx-header-subtitle">Soins et Consultations</p>
              <div className="rx-header-text">
                {doctorPhone && <p>Tél: {doctorPhone}</p>}
                {doctorAddress && <p>{doctorAddress}</p>}
              </div>
            </div>
            <div className="rx-header-right">
              <h2 className="rx-doctor-name">DR. {doctorName}</h2>
              <p className="rx-doctor-spec">{doctorSpecialty}</p>
            </div>
          </div>

          <div className="rx-divider-container">
            <div className="rx-divider-line"></div>
            <Activity size={24} style={{ color: 'var(--primary)' }} />
            <div className="rx-divider-line"></div>
          </div>

          {/* Patient Details */}
          <div className="rx-patient-info">
            <div className="rx-patient-row">
              <span className="rx-patient-label">Nom:</span>
              <div className="rx-patient-value">{patientName.toUpperCase()}</div>
            </div>
            <div style={{ display: 'flex', gap: '40px' }}>
              <div className="rx-patient-row" style={{ flex: 1 }}>
                <span className="rx-patient-label">Âge:</span>
                <div className="rx-patient-value">{patientAge}</div>
              </div>
              <div className="rx-patient-row" style={{ flex: 1 }}>
                <span className="rx-patient-label">Sexe:</span>
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <div className={`rx-sex-box ${patientSexe === 'M' ? 'active' : ''}`}>M</div>
                  <div className={`rx-sex-box ${patientSexe === 'F' ? 'active' : ''}`}>F</div>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '40px' }}>
              <div className="rx-patient-row" style={{ flex: 1 }}>
                <span className="rx-patient-label">Taille:</span>
                <div className="rx-patient-value">{patientTaille ? patientTaille + ' cm' : ''}</div>
              </div>
              <div className="rx-patient-row" style={{ flex: 1 }}>
                <span className="rx-patient-label">Poids:</span>
                <div className="rx-patient-value">{patientPoids ? patientPoids + ' kg' : ''}</div>
              </div>
            </div>
          </div>

          {/* Rx Body */}
          <div className="rx-body">
            <div className="rx-symbol">Rx</div>
            
            <div>
              {selectedOrdonnance.items.map((item, idx) => (
                <div key={idx} className="rx-item">
                  <div className="rx-item-name">{item.medicament_nom}</div>
                  <div className="rx-item-poso">↳ {item.posologie}</div>
                </div>
              ))}
            </div>

            {selectedOrdonnance.analyses_items && selectedOrdonnance.analyses_items.length > 0 && (
              <div style={{ marginTop: '30px' }}>
                <h3 className="rx-analyses-title">Analyses / Examens</h3>
                <div>
                  {selectedOrdonnance.analyses_items.map((item, idx) => (
                    <div key={idx} className="rx-item">
                      <div className="rx-item-name">{item.analyse_nom}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="rx-footer">
            <div className="rx-footer-col">
              <div className="rx-footer-line"></div>
              <span className="rx-footer-text">LE {new Date(selectedOrdonnance.date_prescription).toLocaleDateString('fr-FR')}</span>
            </div>
            <div className="rx-footer-col">
              <div className="rx-footer-line"></div>
              <span className="rx-footer-text">SIGNATURE & CACHET</span>
            </div>
          </div>
        </div>
      )}

      {/* Interface Views */}
      {!showAddForm ? (
        <div className="prescriptions-list-view">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h3 style={{ margin: 0 }}>Historique des Ordonnances ({ordonnances.length})</h3>
            <button className="btn btn-primary btn-sm" onClick={() => setShowAddForm(true)}>
              <Plus size={16} /> Nouvelle Ordonnance
            </button>
          </div>

          {ordonnances.length === 0 ? (
            <div className="empty-state" style={{ padding: '40px 0' }}>
              <PlusCircle size={40} className="text-muted" style={{ opacity: 0.5, marginBottom: '10px' }} />
              <p className="text-muted">Aucune ordonnance rédigée pour le moment.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Date d'émission</th>
                    <th>Prescriptions</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {ordonnances.map((ord) => (
                    <tr key={ord.id}>
                      <td>{new Date(ord.date_prescription).toLocaleString('fr-FR')}</td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {ord.items.map((it, i) => (
                            <span key={i} className="status-tag info" style={{ fontSize: '11px', padding: '2px 6px' }}>
                              {it.medicament_nom}
                            </span>
                          ))}
                          {ord.analyses_items?.map((it, i) => (
                            <span key={`a-${i}`} className="status-tag" style={{ fontSize: '11px', padding: '2px 6px', background: '#e2e8f0', color: '#475569' }}>
                              {it.analyse_nom}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="text-right">
                        <button className="btn btn-secondary btn-sm" onClick={() => printPrescription(ord)}>
                          <Printer size={14} /> Imprimer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="prescription-creator-panel animate-fade-in">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
            <h3 style={{ margin: 0 }}>Rédiger une Ordonnance</h3>
            <button className="btn-icon-only" onClick={() => setShowAddForm(false)}>
              <X size={20} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '20px' }}>
            {/* Editor column */}
            <div className="glass-panel" style={{ padding: '20px', background: 'var(--bg-secondary)', border: 'none' }}>
              <h4 style={{ marginBottom: '15px' }}>Rechercher / Saisir un Médicament</h4>
              <div style={{ display: 'flex', gap: '10px', marginBottom: '15px', position: 'relative' }} ref={dropdownRef}>
                <div style={{ flex: 1, position: 'relative' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Nom du médicament..."
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                  />
                  {showDropdown && suggestions.length > 0 && (
                    <ul className="autocomplete-dropdown-list">
                      {suggestions.map((med) => (
                        <li key={med.id} onClick={() => selectSuggested(med)}>
                          <strong>{med.nom}</strong> — <small>{med.forme} ({med.dosage})</small>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div style={{ flex: 1 }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Posologie (Ex: 1 comp 3x/jour)"
                    value={posologie}
                    onChange={(e) => setPosologie(e.target.value)}
                  />
                </div>
                <button className="btn btn-primary" onClick={addPrescriptionLine} style={{ height: '42px' }}>
                  Ajouter
                </button>
              </div>

              {/* Table of items added */}
              <div className="table-responsive" style={{ background: '#fff', borderRadius: '8px', padding: '10px' }}>
                <table className="ledger-table" style={{ background: '#fff' }}>
                  <thead>
                    <tr>
                      <th>Médicament</th>
                      <th>Posologie / Instructions</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prescriptionItems.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="text-center text-muted py-20">
                          Aucune ligne ajoutée à l'ordonnance.
                        </td>
                      </tr>
                    ) : (
                      prescriptionItems.map((item, idx) => (
                        <tr key={idx}>
                          <td><strong>{item.medicament_nom}</strong></td>
                          <td>{item.posologie}</td>
                          <td className="text-right">
                            <button
                              onClick={() => removePrescriptionLine(idx)}
                              style={{
                                background: 'none', border: 'none', cursor: 'pointer',
                                color: '#e74c3c', display: 'inline-flex',
                                alignItems: 'center', padding: '4px', borderRadius: '4px',
                              }}
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Analyse Section */}
              <h4 style={{ marginBottom: '15px', marginTop: '20px' }}>Rechercher / Saisir une Analyse</h4>
              <div style={{ display: 'flex', gap: '10px', marginBottom: '15px', position: 'relative' }} ref={analyseDropdownRef}>
                <div style={{ flex: 1, position: 'relative' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Nom de l'analyse..."
                    value={analyseQuery}
                    onChange={(e) => handleAnalyseSearchChange(e.target.value)}
                  />
                  {showAnalyseDropdown && analyseSuggestions.length > 0 && (
                    <ul className="autocomplete-dropdown-list">
                      {analyseSuggestions.map((analyse) => (
                        <li key={analyse.id} onClick={() => selectSuggestedAnalyse(analyse)}>
                          <strong>{analyse.nom}</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <button className="btn btn-primary" onClick={addAnalyseLine} style={{ height: '42px' }}>
                  Ajouter
                </button>
              </div>

              {/* Table of analyses added */}
              <div className="table-responsive" style={{ background: '#fff', borderRadius: '8px', padding: '10px' }}>
                <table className="ledger-table" style={{ background: '#fff' }}>
                  <thead>
                    <tr>
                      <th>Analyse</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analyseItems.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="text-center text-muted py-20">
                          Aucune analyse ajoutée.
                        </td>
                      </tr>
                    ) : (
                      analyseItems.map((item, idx) => (
                        <tr key={idx}>
                          <td><strong>{item.analyse_nom}</strong></td>
                          <td className="text-right">
                            <button
                              onClick={() => removeAnalyseLine(idx)}
                              style={{
                                background: 'none', border: 'none', cursor: 'pointer',
                                color: '#e74c3c', display: 'inline-flex',
                                alignItems: 'center', padding: '4px', borderRadius: '4px',
                              }}
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button className="btn btn-secondary" onClick={() => setShowAddForm(false)}>
                  Annuler
                </button>
                {/* Generated and print button */}
                <button className="btn btn-primary" onClick={generateAndPrintPrescription} disabled={prescriptionItems.length === 0 && analyseItems.length === 0}>
                  <Printer size={16} /> Générer l'ordonnance
                </button>
              </div>
            </div>

            {/* Live Preview column */}
            <div className="glass-panel" style={{ padding: '20px', background: '#fff', border: '1px solid #e2e8f0', minHeight: '300px' }}>
              <h4 style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '8px', marginBottom: '15px' }}>Prévisualisation</h4>
              <div style={{ textAlign: 'left', fontSize: '12px', color: '#555' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
                  <div>
                    <strong>Dr. {doctorName}</strong>
                    <div style={{ fontSize: '10px', color: '#888' }}>{doctorSpecialty}</div>
                  </div>
                  <div>Le: {new Date().toLocaleDateString('fr-FR')}</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '8px', borderRadius: '6px', marginBottom: '15px' }}>
                  <strong>Patient:</strong> {patientName.toUpperCase()}
                  {patientPoids && <span style={{marginLeft:'10px'}}>Poids: {patientPoids}kg</span>}
                  {patientTaille && <span style={{marginLeft:'10px'}}>Taille: {patientTaille}cm</span>}
                  {patientSexe && <span style={{marginLeft:'10px'}}>Sexe: {patientSexe}</span>}
                </div>
                {prescriptionItems.length === 0 ? (
                  <p className="text-muted" style={{ fontStyle: 'italic', textAlign: 'center' }}>Aucun médicament ajouté.</p>
                ) : (
                  <ol style={{ paddingLeft: '20px', marginBottom: '20px' }}>
                    {prescriptionItems.map((item, i) => (
                      <li key={i} style={{ marginBottom: '8px' }}>
                        <strong>{item.medicament_nom}</strong>
                        <div style={{ fontSize: '10px', color: '#666', marginTop: '2px' }}>{item.posologie}</div>
                      </li>
                    ))}
                  </ol>
                )}
                
                {analyseItems.length > 0 && (
                  <>
                    <h5 style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '4px', marginBottom: '10px' }}>Analyses :</h5>
                    <ul style={{ listStyleType: 'disc', paddingLeft: '20px' }}>
                      {analyseItems.map((item, i) => (
                        <li key={i} style={{ marginBottom: '4px' }}>
                          <strong>{item.analyse_nom}</strong>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
