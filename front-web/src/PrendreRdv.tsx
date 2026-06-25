import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const PrendreRdv: React.FC = () => {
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
    heure_rdv: '09:00',
    motif: 'Consultation standard'
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Here would be the actual API call. We're mocking the frontend behavior.
    alert('Votre rendez-vous a été demandé avec succès !');
    navigate('/liste-rdv');
  };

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
          <form onSubmit={handleSubmit}>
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

            <div className="form-group">
              <label>Téléphone</label>
              <input required type="tel" name="telephone" className="form-control" value={formData.telephone} onChange={handleChange} placeholder="05XXXXXXXX" />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Date de Naissance</label>
                <input required type="date" name="date_naissance" className="form-control" value={formData.date_naissance} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Genre</label>
                <select name="genre" className="form-control" value={formData.genre} onChange={handleChange}>
                  <option value="M">Masculin</option>
                  <option value="F">Féminin</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Taille (cm)</label>
                <input type="number" name="taille" className="form-control" value={formData.taille} onChange={handleChange} placeholder="ex: 175" />
              </div>
              <div className="form-group">
                <label>Poids (kg)</label>
                <input type="number" step="0.1" name="poids" className="form-control" value={formData.poids} onChange={handleChange} placeholder="ex: 70.5" />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Date du RDV</label>
                <input required type="date" name="date_rdv" className="form-control" value={formData.date_rdv} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Heure</label>
                <input required type="time" name="heure_rdv" className="form-control" value={formData.heure_rdv} onChange={handleChange} />
              </div>
            </div>

            <div className="form-group">
              <label>Motif de la consultation</label>
              <input required type="text" name="motif" className="form-control" value={formData.motif} onChange={handleChange} />
            </div>

            <button type="submit" className="submit-btn">Confirmer le RDV</button>
          </form>
        </main>
      </div>
    </div>
  );
};

export default PrendreRdv;
