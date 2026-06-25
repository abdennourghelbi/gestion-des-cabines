import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Edit2, Trash2 } from 'lucide-react';

const ListeRdv: React.FC = () => {
  const navigate = useNavigate();

  // Mocking data for frontend display
  const [rdvs, setRdvs] = useState([
    { id: 1, patient: "Ali Benmoussa", heure: "09:00", motif: "Consultation de suivi", statut: "TERMINE", isUser: false },
    { id: 2, patient: "Sara Cherif", heure: "09:30", motif: "Première consultation", statut: "EN_CONSULT", isUser: false },
    { id: 3, patient: "Vous", heure: "10:00", motif: "Consultation standard", statut: "PRESENT", isUser: true },
    { id: 4, patient: "Karim Slimani", heure: "10:30", motif: "Contrôle", statut: "EN_ATTENTE", isUser: false },
    { id: 5, patient: "Amina Taleb", heure: "11:00", motif: "Renouvellement ordonnance", statut: "EN_ATTENTE", isUser: false },
  ]);

  const handleDelete = (id: number) => {
    if(window.confirm("Voulez-vous vraiment annuler votre rendez-vous ?")) {
      setRdvs(rdvs.filter(r => r.id !== id));
    }
  };

  const handleEdit = (id: number) => {
    alert("Modification du rendez-vous...");
    navigate('/prendre-rdv');
  };

  return (
    <div className="portal-container">
      <div className="portal-mobile-wrapper">
        <header className="portal-header">
          <button className="back-btn" onClick={() => navigate('/')}>
            <ArrowLeft size={24} />
          </button>
          <h1>File d'attente</h1>
        </header>

        <main className="portal-content">
          <p style={{ color: '#64748b', marginBottom: '20px', textAlign: 'center' }}>
            Rendez-vous prévus pour aujourd'hui
          </p>

          <div className="rdv-list">
            {rdvs.map((rdv) => (
              <div key={rdv.id} className={`rdv-card ${rdv.isUser ? 'highlighted' : ''}`}>
                <div className="rdv-header">
                  <span className="rdv-time">{rdv.heure}</span>
                  <span className={`rdv-status status-${rdv.statut.toLowerCase()}`}>
                    {rdv.statut === 'EN_ATTENTE' ? 'En attente' : 
                     rdv.statut === 'PRESENT' ? 'Présent' : 
                     rdv.statut === 'EN_CONSULT' ? 'En consultation' : 
                     rdv.statut === 'TERMINE' ? 'Terminé' : rdv.statut}
                  </span>
                </div>
                <div className="rdv-patient">{rdv.patient}</div>
                <div className="rdv-motif">{rdv.motif}</div>

                {rdv.isUser && rdv.statut !== 'TERMINE' && rdv.statut !== 'EN_CONSULT' && (
                  <div className="rdv-actions">
                    <button className="action-btn action-edit" onClick={() => handleEdit(rdv.id)}>
                      <Edit2 size={16} /> Modifier
                    </button>
                    <button className="action-btn action-remove" onClick={() => handleDelete(rdv.id)}>
                      <Trash2 size={16} /> Annuler
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
};

export default ListeRdv;
