import { toast } from 'react-hot-toast';
import React, { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import ConfirmModal from './ConfirmModal';

interface Analyse {
  id: number;
  nom: string;
}

export default function AnalyseCatalog() {
  const [analyses, setAnalyses] = useState<Analyse[]>([]);
  const [formData, setFormData] = useState({ nom: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  useEffect(() => {
    fetchAnalyses();
  }, []);

  const fetchAnalyses = async () => {
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      const baseUrl = (window as any).electronAPI ? (window as any).electronAPI.getServerUrl() : '';
      const res = await fetch(`${baseUrl}/api/appointments/analyses/`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAnalyses(data);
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
      const res = await fetch(`${baseUrl}/api/appointments/analyses/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        setFormData({ nom: '' });
        fetchAnalyses();
      } else {
        const err = await res.json();
        toast.error(err.detail || "Erreur de création de l'analyse.");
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
      const res = await fetch(`${baseUrl}/api/appointments/analyses/${id}/`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchAnalyses();
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="tab-pane animate-fade-in">
      <div className="pane-grid-2">
        {/* Left column: List of analyses in catalog */}
        <div className="glass-panel content-card">
          <div className="card-header">
            <h2>Mon Catalogue d'Analyses ({analyses.length})</h2>
          </div>
          <div className="table-responsive">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Nom de l'analyse</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {analyses.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="text-center text-muted py-20">
                      Aucune analyse dans votre catalogue. Remplissez le formulaire pour en ajouter.
                    </td>
                  </tr>
                ) : (
                  analyses.map((analyse) => (
                    <tr key={analyse.id}>
                      <td><strong>{analyse.nom}</strong></td>
                      <td className="text-right">
                        <button
                          onClick={() => triggerDelete(analyse.id)}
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

        {/* Right column: Add new analysis form */}
        <div className="glass-panel content-card">
          <div className="card-header">
            <h2>Ajouter au Catalogue</h2>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Nom de l'analyse *</label>
              <input
                type="text"
                name="nom"
                className="form-input"
                placeholder="Ex: FNS, Glycémie à jeun, TSH"
                value={formData.nom}
                onChange={handleInputChange}
                required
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
        title="Retirer l'analyse"
        message="Voulez-vous vraiment retirer cette analyse de votre catalogue ?"
        confirmText="Retirer"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}
