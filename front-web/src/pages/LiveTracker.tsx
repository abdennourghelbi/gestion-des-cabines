import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, Edit2 } from 'lucide-react';
import axios from 'axios';

const API_BASE_URL = `/api/appointments/public`;

interface TrackerData {
  id: number;
  patient: string;
  date_rdv: string;
  heure_rdv: string;
  statut: string;
  numero_passage: number | null;
  motif: string;
}

const LiveTracker: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<TrackerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Reschedule state
  const [isRescheduling, setIsRescheduling] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);

  useEffect(() => {
    const fetchTracker = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/tracker/${id}/`);
        setData(response.data);
        setError('');
      } catch (err: any) {
        setError("Rendez-vous introuvable ou erreur de connexion.");
      } finally {
        setLoading(false);
      }
    };
    
    fetchTracker();
    const interval = setInterval(fetchTracker, 10000); // Poll every 10s
    return () => clearInterval(interval);
  }, [id]);

  useEffect(() => {
    if (newDate) {
      const fetchSlots = async () => {
        try {
          const response = await axios.get(`${API_BASE_URL}/availability/?date=${newDate}`);
          setAvailableSlots(response.data.available_slots);
          if (response.data.available_slots.length > 0) {
            setNewTime(response.data.available_slots[0]);
          } else {
            setNewTime('');
          }
        } catch (err) {
          console.error(err);
        }
      };
      fetchSlots();
    }
  }, [newDate]);

  const handleCancel = async () => {
    if (window.confirm("Voulez-vous vraiment annuler votre rendez-vous ?")) {
      try {
        await axios.delete(`${API_BASE_URL}/tracker/${id}/`);
        alert("Rendez-vous annulé avec succès.");
        // Data will refresh on next poll or we can manually refresh
        setData(prev => prev ? { ...prev, statut: 'ANNULE' } : null);
      } catch (err: any) {
        alert(err.response?.data?.message || "Erreur lors de l'annulation.");
      }
    }
  };

  const handleReschedule = async () => {
    if (!newDate || !newTime) {
      alert("Veuillez sélectionner une date et une heure.");
      return;
    }
    try {
      await axios.patch(`${API_BASE_URL}/tracker/${id}/`, {
        date_rdv: newDate,
        heure_rdv: newTime
      });
      alert("Rendez-vous reporté avec succès.");
      setIsRescheduling(false);
      // Manually refresh data or wait for poll
      setData(prev => prev ? { 
        ...prev, 
        date_rdv: newDate, 
        heure_rdv: newTime,
        statut: 'EN_ATTENTE' 
      } : null);
    } catch (err: any) {
      alert(err.response?.data?.error || "Erreur lors du report.");
    }
  };

  if (loading) {
    return <div className="portal-container"><div className="portal-mobile-wrapper"><p style={{padding: '20px', textAlign: 'center'}}>Chargement...</p></div></div>;
  }

  if (error || !data) {
    return (
      <div className="portal-container">
        <div className="portal-mobile-wrapper">
          <header className="portal-header">
            <button className="back-btn" onClick={() => navigate('/')}><ArrowLeft size={24} /></button>
            <h1>Suivi RDV</h1>
          </header>
          <div className="error-alert" style={{ margin: '20px' }}>{error}</div>
        </div>
      </div>
    );
  }

  const isActive = !['ANNULE', 'TERMINE'].includes(data.statut);

  return (
    <div className="portal-container">
      <div className="portal-mobile-wrapper">
        <header className="portal-header">
          <button className="back-btn" onClick={() => navigate('/')}>
            <ArrowLeft size={24} />
          </button>
          <h1>Suivi en temps réel</h1>
        </header>

        <main className="portal-content">
          <div className={`rdv-card highlighted ${data.statut === 'EN_CONSULT' ? 'bg-green-500 text-white' : ''}`} style={{ margin: '0' }}>
            <div className="rdv-header">
              <span className="rdv-time">{data.heure_rdv}</span>
              <span className={`rdv-status ${data.statut === 'EN_CONSULT' ? 'bg-green-600 text-white border-green-400' : 'status-' + data.statut.toLowerCase()}`}>
                {data.statut === 'EN_ATTENTE' ? 'En attente' : 
                 data.statut === 'PRESENT' ? 'Présent' : 
                 data.statut === 'EN_CONSULT' ? 'En consultation' : 
                 data.statut === 'TERMINE' ? 'Terminé' : 
                 data.statut === 'ANNULE' ? 'Annulé' : data.statut}
              </span>
            </div>
            
            <div className="rdv-patient" style={{ fontSize: '1.2rem', marginBottom: '8px' }}>
              {data.patient}
            </div>
            
            
            <div style={{ color: data.statut === 'EN_CONSULT' ? '#d1fae5' : '#64748b', marginBottom: '15px' }}>
              <p>Date: {data.date_rdv}</p>
              <p>Motif: {data.motif?.replace('[QR] ', '') || 'Non spécifié'}</p>
            </div>

            {data.statut === 'EN_CONSULT' && (
              <div className="animate-pulse font-bold text-center mt-4 mb-4 text-xl" style={{ padding: '15px', background: 'rgba(255,255,255,0.2)', borderRadius: '8px' }}>
                C'est votre tour ! Entrez chez le médecin.
              </div>
            )}

            {data.numero_passage && isActive && (
              <div style={{ 
                background: '#e0e7ff', 
                color: '#4f46e5', 
                padding: '12px', 
                borderRadius: '8px', 
                textAlign: 'center',
                fontWeight: '600',
                marginBottom: '15px'
              }}>
                Votre ticket (Aujourd'hui) : N° {data.numero_passage}
              </div>
            )}

            {isActive && (
              <div className="rdv-actions" style={{ marginTop: '20px', borderTop: '1px solid #e2e8f0', paddingTop: '15px' }}>
                <button className="action-btn action-edit" onClick={() => {
                  setIsRescheduling(!isRescheduling);
                  if (!isRescheduling) {
                    setNewDate(data.date_rdv);
                  }
                }}>
                  <Edit2 size={16} /> Reporter
                </button>
                <button className="action-btn action-remove" onClick={handleCancel}>
                  <Trash2 size={16} /> Annuler
                </button>
              </div>
            )}
          </div>

          {isRescheduling && (
            <div className="glass-panel" style={{ marginTop: '20px', padding: '20px', borderRadius: '12px' }}>
              <h3>Reporter le rendez-vous</h3>
              <div className="form-group" style={{ marginTop: '10px' }}>
                <label>Nouvelle Date</label>
                <input 
                  type="date" 
                  className="form-control" 
                  value={newDate} 
                  min={new Date().toISOString().split('T')[0]}
                  onChange={e => setNewDate(e.target.value)} 
                />
              </div>
              <div className="form-group">
                <label>Nouvelle Heure</label>
                <select 
                  className="form-control" 
                  value={newTime} 
                  onChange={e => setNewTime(e.target.value)}
                >
                  {availableSlots.length > 0 ? (
                    availableSlots.map(slot => (
                      <option key={slot} value={slot}>{slot}</option>
                    ))
                  ) : (
                    <option value="" disabled>Aucun créneau</option>
                  )}
                </select>
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
                <button className="btn btn-primary" onClick={handleReschedule} disabled={!newDate || !newTime}>Confirmer</button>
                <button className="btn btn-secondary" onClick={() => setIsRescheduling(false)}>Annuler</button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default LiveTracker;
