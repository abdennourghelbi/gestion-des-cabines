import { toast } from 'react-hot-toast';
import { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Printer, X, PlusCircle, Check, Stethoscope, Activity } from 'lucide-react';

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

interface Ordonnance {
  id: number;
  patient: number;
  date_prescription: string;
  items: PrescriptionItem[];
}

interface PrescriptionTabProps {
  patientId: number;
  patientName: string;
  patientAge: string;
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
  const [searchQuery, setSearchQuery] = useState('');
  const [posologie, setPosologie] = useState('');
  const [suggestions, setSuggestions] = useState<Medicament[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Load patient ordonnances & doctor medicaments catalog
  useEffect(() => {
    fetchPrescriptions();
    fetchCatalog();
  }, [patientId]);

  // Click outside listener for autocomplete
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchPrescriptions = async () => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const res = await fetch(`http://localhost:8000/api/appointments/patients/${patientId}/ordonnances/`, {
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
      const res = await fetch('http://localhost:8000/api/appointments/medicaments/', {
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

  const savePrescription = async () => {
    if (prescriptionItems.length === 0) return;
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const res = await fetch(`http://localhost:8000/api/appointments/patients/${patientId}/ordonnances/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ items: prescriptionItems })
      });
      if (res.ok) {
        toast.error('Ordonnance enregistrée avec succès !');
        setPrescriptionItems([]);
        setShowAddForm(false);
        fetchPrescriptions();
      } else {
        toast.error('Erreur lors de la sauvegarde.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const printPrescription = (ord: Ordonnance) => {
    setSelectedOrdonnance(ord);
    setTimeout(() => {
      window.print();
    }, 300);
  };

  return (
    <div className="prescription-tab-wrapper">
      {/* Printable Paper Area (Hidden on screen via CSS) */}
      {selectedOrdonnance && (
        <div id="printable-prescription-pad" className="printable-pad print-watermark prescription-print-sheet">
          {/* Header */}
          <div className="print-header">
            <div className="clinic-info">
              <div className="clinic-title-row">
                <Stethoscope size={36} className="clinic-icon" />
                <span className="clinic-name">{doctorCabinet || "Cabinet Médical"}</span>
              </div>
              <div className="clinic-contact" style={{ marginTop: '8px' }}>
                <p>📍 <span>{doctorAddress}</span></p>
              </div>
            </div>

            <div className="doctor-info">
              <h2 className="doctor-name">Dr. {doctorName}</h2>
              <p className="doctor-specialty">{doctorSpecialty}</p>
              {doctorPhone && (
                <div className="clinic-contact" style={{ marginTop: '8px', textAlign: 'right' }}>
                  <p>📞 <span>{doctorPhone}</span></p>
                </div>
              )}
            </div>
          </div>

          <div className="print-divider">
             <div className="print-divider-line"></div>
             <Activity className="print-divider-icon" size={24} />
          </div>

          {/* Patient Details */}
          <div className="patient-details">
            <p><strong>Nom & Prénom:</strong> <span>{patientName.toUpperCase()}</span></p>
            <p><strong>Âge:</strong> <span>{patientAge}</span></p>
          </div>

          {/* Rx Body */}
          <div className="prescription-body">
            <div className="rx-symbol">R</div>
            
            <ol className="prescribed-medications-list">
              {selectedOrdonnance.items.map((item, idx) => (
                <li key={idx} className="prescription-item">
                  <div className="med-header">
                    <span className="med-name">{item.medicament_nom}</span>
                  </div>
                  <p className="med-posology">↳ {item.posologie}</p>
                </li>
              ))}
            </ol>
          </div>

          {/* Footer */}
          <div className="print-footer">
            <div className="print-footer-top">
              <div className="date-location">
                <p>Fait à : ______________________</p>
                <p style={{ marginTop: '8px' }}>Le : <strong>{new Date(selectedOrdonnance.date_prescription).toLocaleDateString('fr-FR')}</strong></p>
              </div>
              <div className="signature-section">
                <p className="signature-title">Signature & Cachet</p>
                <div className="signature-line"></div>
              </div>
            </div>

            <div className="print-footer-bottom">
              <div>
                <p>Généré via <span className="brand-name">ClinFlow</span></p>
              </div>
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
                    <th>Médicaments Prescrits</th>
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
                            <button className="btn btn-icon-only text-danger" onClick={() => removePrescriptionLine(idx)}>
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
                <button className="btn btn-primary" onClick={savePrescription} disabled={prescriptionItems.length === 0}>
                  <Check size={16} /> Enregistrer l'ordonnance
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
                </div>
                {prescriptionItems.length === 0 ? (
                  <p className="text-muted" style={{ fontStyle: 'italic', textAlign: 'center' }}>Aucun médicament ajouté.</p>
                ) : (
                  <ol style={{ paddingLeft: '20px' }}>
                    {prescriptionItems.map((item, i) => (
                      <li key={i} style={{ marginBottom: '8px' }}>
                        <strong>{item.medicament_nom}</strong>
                        <div style={{ fontSize: '10px', color: '#666', marginTop: '2px' }}>{item.posologie}</div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


