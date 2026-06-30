import { toast } from 'react-hot-toast';
import React, { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import ConfirmModal from './ConfirmModal';

interface Medicament {
  id: number;
  nom: string;
  forme: string;
  dosage: string;
}

export default function MedicamentCatalog() {
  const [meds, setMeds] = useState<Medicament[]>([]);
  const [formData, setFormData] = useState({ nom: '', forme: '', dosage: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  useEffect(() => {
    fetchMeds();
  }, []);

  const fetchMeds = async () => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const baseUrl = (window as any).electronAPI ? (window as any).electronAPI.getServerUrl() : '';
      const res = await fetch(`${baseUrl}/api/appointments/medicaments/`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMeds(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nom) return;
    setIsLoading(true);

    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const baseUrl = (window as any).electronAPI ? (window as any).electronAPI.getServerUrl() : '';
      const res = await fetch(`${baseUrl}/api/appointments/medicaments/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        setFormData({ nom: '', forme: '', dosage: '' });
        fetchMeds();
      } else {
        const err = await res.json();
        toast.error(err.detail || "Erreur de création du médicament.");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const triggerDelete = (id: number) => {
    setDeleteConfirmId(id);
  };

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    const id = deleteConfirmId;
    setDeleteConfirmId(null);
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const baseUrl = (window as any).electronAPI ? (window as any).electronAPI.getServerUrl() : '';
      const res = await fetch(`${baseUrl}/api/appointments/medicaments/${id}/`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchMeds();
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="tab-pane animate-fade-in">
      <div className="pane-grid-2">
        {/* Left column: List of medicines in catalog */}
        <div className="glass-panel content-card">
          <div className="card-header">
            <h2>Mon Catalogue de Médicaments ({meds.length})</h2>
          </div>
          <div className="table-responsive">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Nom du médicament</th>
                  <th>Forme</th>
                  <th>Dosage</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {meds.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-muted py-20">
                      Aucun médicament dans votre catalogue. Remplissez le formulaire pour en ajouter.
                    </td>
                  </tr>
                ) : (
                  meds.map((med) => (
                    <tr key={med.id}>
                      <td><strong>{med.nom}</strong></td>
                      <td>{med.forme || '—'}</td>
                      <td>{med.dosage || '—'}</td>
                      <td className="text-right">
                        <button
                          onClick={() => triggerDelete(med.id)}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: '#e74c3c',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '4px',
                            borderRadius: '4px',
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
        </div>

        {/* Right column: Add new medicine form */}
        <div className="glass-panel content-card">
          <div className="card-header">
            <h2>Ajouter au Catalogue</h2>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Nom du médicament *</label>
              <input
                type="text"
                name="nom"
                className="form-input"
                placeholder="Ex: Amoxicilline, Doliprane"
                value={formData.nom}
                onChange={handleInputChange}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Forme galénique</label>
              <input
                type="text"
                name="forme"
                className="form-input"
                placeholder="Ex: Comprimé, Sirop, Gélule"
                value={formData.forme}
                onChange={handleInputChange}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Dosage / Concentration</label>
              <input
                type="text"
                name="dosage"
                className="form-input"
                placeholder="Ex: 500mg, 1g, 125mg/5ml"
                value={formData.dosage}
                onChange={handleInputChange}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-full-width" disabled={isLoading} style={{ marginTop: '10px' }}>
              <Plus size={16} /> Ajouter au catalogue
            </button>
          </form>
        </div>
      </div>

      <ConfirmModal
        isOpen={deleteConfirmId !== null}
        title="Retirer le médicament"
        message="Voulez-vous vraiment retirer ce médicament de votre catalogue ?"
        confirmText="Retirer"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}

