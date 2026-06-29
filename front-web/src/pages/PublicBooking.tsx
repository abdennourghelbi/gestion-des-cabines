import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, Users, CheckCircle } from 'lucide-react';
import axios from 'axios';

const API_BASE_URL = `/api/appointments/public`;

interface QueueItem {
  id: number;
  numero_passage: number;
  patient: string;
  heure_rdv: string;
  statut: string;
}

const MOTIFS_LIST = [
  "Consultation standard",
  "Consultation de suivi",
  "Première consultation",
  "Renouvellement ordonnance",
  "Contrôle",
  "Urgence",
  "Autre"
];

const PublicBooking: React.FC = () => {
  const navigate = useNavigate();
  
  const [formData, setFormData] = useState({
    nom: '',
    prenom: '',
    telephone: '',
    date_naissance: '1990-01-01',
    genre: 'M',
    taille: '',
    poids: '',
    date_rdv: new Date().toISOString().split('T')[0],
    heure_rdv: '',
    motif: 'Consultation standard'
  });

  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [queueList, setQueueList] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Fetch Available Slots
  useEffect(() => {
    const fetchSlots = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/availability/?date=${formData.date_rdv}`);
        setAvailableSlots(response.data.available_slots);
        if (response.data.available_slots.length > 0) {
          setFormData(prev => ({ ...prev, heure_rdv: response.data.available_slots[0] }));
        } else {
          setFormData(prev => ({ ...prev, heure_rdv: '' }));
        }
      } catch (err) {
        console.error("Erreur de récupération des créneaux", err);
      }
    };
    fetchSlots();
  }, [formData.date_rdv]);

  // Fetch Live Queue
  useEffect(() => {
    const fetchQueue = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/live-queue/`);
        setQueueList(response.data);
      } catch (err) {
        console.error("Erreur Live Queue", err);
      }
    };
    fetchQueue();
    const interval = setInterval(fetchQueue, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      const payload = {
        ...formData,
        patient_data: {
          nom: formData.nom,
          prenom: formData.prenom,
          telephone: formData.telephone,
          date_naissance: formData.date_naissance,
          genre: formData.genre,
          taille: formData.taille ? parseFloat(formData.taille) : null,
          poids: formData.poids ? parseFloat(formData.poids) : null
        }
      };
      
      await axios.post(`${API_BASE_URL}/create/`, payload);
      setSuccess(true);
      setTimeout(() => {
        navigate('/');
      }, 4000);
    } catch (err: any) {
      setError(err.response?.data?.error || "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="portal-container">
        <div className="portal-mobile-wrapper" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '20px', textAlign: 'center', backgroundColor: '#f8fafc' }}>
          <CheckCircle size={80} color="#10b981" style={{ marginBottom: '20px' }} />
          <h2 style={{ marginBottom: '10px', color: '#0f172a' }}>Rendez-vous Confirmé !</h2>
          <p style={{ color: '#64748b' }}>Votre rendez-vous a été enregistré avec succès. Vous allez être redirigé vers l'accueil...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="portal-container">
      <div className="portal-mobile-wrapper">
        <header className="portal-header">
          <button className="back-btn" onClick={() => navigate('/')}>
            <ArrowLeft size={24} />
          </button>
          <h1>Prendre un RDV</h1>
        </header>

        <main className="portal-content">
          {error && <div className="error-alert">{error}</div>}
          
          <form onSubmit={handleSubmit} style={{ marginBottom: '2rem' }}>
            {/* Identity */}
            <div className="form-row">
              <div className="form-group">
                <label>Nom</label>
                <input required type="text" name="nom" className="form-control" value={formData.nom} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Prénom</label>
                <input required type="text" name="prenom" className="form-control" value={formData.prenom} onChange={handleChange} />
              </div>
            </div>

            {/* Contact */}
            <div className="form-group">
              <label>Téléphone</label>
              <input required type="tel" name="telephone" className="form-control" value={formData.telephone} onChange={handleChange} placeholder="05XXXXXXXX" />
            </div>

            {/* Demographics */}
            <div className="form-row">
              <div className="form-group">
                <label>Date de Naissance</label>
                <input required type="date" name="date_naissance" className="form-control" value={formData.date_naissance} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Genre</label>
                <select name="genre" className="form-control" value={formData.genre} onChange={handleChange} required>
                  <option value="M">Masculin</option>
                  <option value="F">Féminin</option>
                </select>
              </div>
            </div>

            {/* Clinical */}
            <div className="form-row">
              <div className="form-group">
                <label>Taille (cm)</label>
                <input type="number" step="0.1" name="taille" className="form-control" value={formData.taille} onChange={handleChange} placeholder="ex: 175" />
              </div>
              <div className="form-group">
                <label>Poids (kg)</label>
                <input type="number" step="0.1" name="poids" className="form-control" value={formData.poids} onChange={handleChange} placeholder="ex: 70" />
              </div>
            </div>

            {/* Appointment Details */}
            <div className="form-row">
              <div className="form-group">
                <label>Date du RDV</label>
                <input required type="date" name="date_rdv" className="form-control" value={formData.date_rdv} onChange={handleChange} min={new Date().toISOString().split('T')[0]} />
              </div>
              <div className="form-group">
                <label>Heure <Clock size={12} /></label>
                <select name="heure_rdv" className="form-control" value={formData.heure_rdv} onChange={handleChange} required>
                  {availableSlots.length > 0 ? (
                    availableSlots.map(slot => (
                      <option key={slot} value={slot}>{slot}</option>
                    ))
                  ) : (
                    <option value="" disabled>Complet</option>
                  )}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>Motif de la consultation</label>
              <select name="motif" className="form-control" value={formData.motif} onChange={handleChange} required>
                {MOTIFS_LIST.map((motif, index) => (
                  <option key={index} value={motif}>{motif}</option>
                ))}
              </select>
            </div>

            <button type="submit" className="submit-btn" disabled={loading || availableSlots.length === 0}>
              {loading ? 'Réservation...' : 'Confirmer le RDV'}
            </button>
          </form>

          {/* Live Waiting List */}
          <div className="live-queue-section">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '15px' }}>
              <Users size={18} /> File d'attente actuelle (Aujourd'hui)
            </h3>
            
            {queueList.length === 0 ? (
              <p style={{ color: '#64748b', textAlign: 'center' }}>Aucun patient dans la file d'attente pour le moment.</p>
            ) : (
              <div className="rdv-list">
                {queueList.map((item) => (
                  <div key={item.id} className="rdv-card">
                    <div className="rdv-header">
                      <span className="rdv-time">N° {item.numero_passage}</span>
                      <span className={`rdv-status status-${item.statut.toLowerCase()}`}>
                        {item.statut === 'EN_ATTENTE' ? 'En attente' : 
                         item.statut === 'PRESENT' ? 'Présent au cabinet' : 
                         item.statut === 'EN_CONSULT' ? 'En consultation' : item.statut}
                      </span>
                    </div>
                    <div className="rdv-patient">{item.patient}</div>
                    <div style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '4px' }}>
                      Prévu à: {item.heure_rdv}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default PublicBooking;
