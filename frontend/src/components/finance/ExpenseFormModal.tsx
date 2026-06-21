import React from 'react';
import { X, Plus } from 'lucide-react';

interface ExpenseFormModalProps {
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  depenseForm: { categorie: string; titre: string; montant: string };
  setDepenseForm: (val: any) => void;
}

export default function ExpenseFormModal({ onClose, onSubmit, depenseForm, setDepenseForm }: ExpenseFormModalProps) {
  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        style={{ background: 'white', borderRadius: '20px', padding: '32px', width: '420px', boxShadow: '0 25px 60px rgba(0,0,0,0.2)', position: 'relative', animation: 'fadeInUp 0.25s ease' }}
        onClick={e => e.stopPropagation()}
      >
        <button onClick={onClose} style={{ position: 'absolute', top: 20, right: 20, border: 'none', background: '#f1f5f9', borderRadius: '8px', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}>
          <X size={16} />
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
          <div style={{ width: 40, height: 40, borderRadius: '10px', background: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
            <Plus size={18} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0f172a' }}>Ajouter une dépense</h2>
            <p style={{ margin: 0, fontSize: 12, color: '#94a3b8' }}>Enregistrer une nouvelle sortie de caisse</p>
          </div>
        </div>
        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6 }}>Catégorie</label>
            <select
              value={depenseForm.categorie}
              onChange={e => setDepenseForm({ ...depenseForm, categorie: e.target.value })}
              style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', fontSize: 13, fontWeight: 600, color: '#0f172a', outline: 'none', appearance: 'none', background: 'white' }}
            >
              <option value="LOYER">Loyer</option>
              <option value="FACTURES_ABONNEMENTS">Factures et Abonnements</option>
              <option value="SALAIRES_REMUNERATIONS">Salaires et Rémunérations</option>
              <option value="PROTHESISTE">Prothésiste / Laboratoire</option>
              <option value="MATERIEL_CONSOMMABLES">Matériel et Consommables Médicaux</option>
              <option value="IMPOTS_TAXES_COMPTABILITE">Impôts, Taxes et Comptabilité</option>
              <option value="AUTRES">Autres</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6 }}>Titre / Description</label>
            <input
              type="text"
              value={depenseForm.titre}
              onChange={e => setDepenseForm({ ...depenseForm, titre: e.target.value })}
              placeholder="Ex: Achat matériel radiologie..."
              required
              style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', fontSize: 13, color: '#0f172a', outline: 'none', boxSizing: 'border-box' }}
              onFocus={e => (e.target.style.borderColor = 'var(--primary)')}
              onBlur={e => (e.target.style.borderColor = '#e2e8f0')}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6 }}>Montant (DA)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={depenseForm.montant}
              onChange={e => setDepenseForm({ ...depenseForm, montant: e.target.value })}
              placeholder="0"
              required
              style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', fontSize: 13, color: '#0f172a', outline: 'none', boxSizing: 'border-box' }}
              onFocus={e => (e.target.style.borderColor = 'var(--primary)')}
              onBlur={e => (e.target.style.borderColor = '#e2e8f0')}
            />
          </div>
          <button
            type="submit"
            style={{ marginTop: 4, padding: '12px', borderRadius: '10px', background: 'var(--primary)', border: 'none', color: 'white', fontWeight: 700, fontSize: 14, cursor: 'pointer', boxShadow: 'var(--shadow-md)' }}
          >
            Enregistrer la dépense
          </button>
        </form>
      </div>
    </div>
  );
}
