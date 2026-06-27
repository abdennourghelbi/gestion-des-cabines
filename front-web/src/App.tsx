import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Home from './Home';
import PublicBooking from './pages/PublicBooking';
import LiveTracker from './pages/LiveTracker';
import ListeRdv from './ListeRdv';
import './App.css';

const App: React.FC = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/prendre-rdv" element={<PublicBooking />} />
        <Route path="/tracker/:id" element={<LiveTracker />} />
        <Route path="/liste-rdv" element={<ListeRdv />} />
      </Routes>
    </Router>
  );
};

export default App;
