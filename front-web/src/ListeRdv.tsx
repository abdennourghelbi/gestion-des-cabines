import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import axios from 'axios';

// Nginx proxies /api/* → backend:8000 internally. No hardcoded IP needed.
const API_BASE_URL = '/api/appointments/public'; // Adjust for production

interface QueueItem {
  id: number;
  numero_passage: number;
  patient: string;
  heure_rdv: string;
  statut: string;
}

const ListeRdv: React.FC = () => {
  const navigate = useNavigate();
  const [rdvs, setRdvs] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  
  // 5-second polling fetch on the Secretary's Dashboard component inside front-web
  useEffect(() => {
    const fetchQueue = async () => {
      try {
        // Here we just fetch the public queue for now, but in a real secretary dash
        // it might hit a protected endpoint. Since we're in the public portal scope, 
        // we'll hit the public live queue endpoint.
        const response = await axios.get(`${API_BASE_URL}/live-queue/`);
        setRdvs(response.data);
      } catch (err) {
        console.error("Erreur de chargement de la file d'attente", err);
      } finally {
        setLoading(false);
      }
    };
    
    fetchQueue(); // Initial fetch
    const interval = setInterval(fetchQueue, 5000); // 5-second polling
    
    return () => clearInterval(interval); // Clean up on unmount
  }, []);

  return (
    <div className="portal-container">
      <div className="portal-mobile-wrapper">
        <header className="portal-header">
          <button className="back-btn" onClick={() => navigate('/')}>
            <ArrowLeft size={24} />
          </button>
          <h1>Tableau de bord (Secrétariat)</h1>
        </header>

        <main className="portal-content">
          <p style={{ color: '#64748b', marginBottom: '20px', textAlign: 'center' }}>
            Rendez-vous prévus pour aujourd'hui (Synchronisation en temps réel)
          </p>

          {loading ? (
            <p style={{ textAlign: 'center' }}>Chargement de la file d'attente...</p>
          ) : (
            <div className="rdv-list">
              {rdvs.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#64748b' }}>Aucun patient dans la file pour le moment.</p>
              ) : (
                rdvs.map((rdv) => (
                  <div key={rdv.id} className="rdv-card">
                    <div className="rdv-header">
                      <span className="rdv-time">{rdv.heure_rdv} (N° {rdv.numero_passage})</span>
                      <span className={`rdv-status status-${rdv.statut.toLowerCase()}`}>
                        {rdv.statut === 'EN_ATTENTE' ? 'En attente' : 
                         rdv.statut === 'PRESENT' ? 'Présent' : 
                         rdv.statut === 'EN_CONSULT' ? 'En consultation' : 
                         rdv.statut === 'TERMINE' ? 'Terminé' : rdv.statut}
                      </span>
                    </div>
                    <div className="rdv-patient">{rdv.patient}</div>
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default ListeRdv;
