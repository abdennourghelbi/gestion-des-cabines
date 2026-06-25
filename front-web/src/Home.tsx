import React from 'react';
import { useNavigate } from 'react-router-dom';

const Home: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="portal-container">
      <div className="portal-mobile-wrapper home-wrapper">
        <header className="portal-header">
          <div className="header-logo">
            <img src="/appicon.ico" alt="Clinix Logo" className="logo-img" />
            <h1>Clinix</h1>
          </div>
        </header>
        
        <main className="portal-content">
          <section className="portal-welcome">
            <h2>Bienvenue !</h2>
            <p>
              Gérez vos rendez-vous et suivez votre tour en temps réel depuis votre smartphone.
            </p>
          </section>

          <section className="portal-actions">
            <button 
              className="portal-btn portal-btn-primary" 
              onClick={() => navigate('/prendre-rdv')}
            >
              <span className="btn-title">Prendre RDV</span>
              <span className="btn-subtitle">Choisir un créneau horaire</span>
            </button>

            <button 
              className="portal-btn portal-btn-secondary" 
              onClick={() => navigate('/liste-rdv')}
            >
              <span className="btn-title">Liste des RDV</span>
              <span className="btn-subtitle">Voir la file d'attente et suivre votre tour</span>
            </button>
          </section>
        </main>
      </div>
    </div>
  );
};

export default Home;
