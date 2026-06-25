import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Home from './Home';
import PrendreRdv from './PrendreRdv';
import ListeRdv from './ListeRdv';
import './App.css';

const App: React.FC = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/prendre-rdv" element={<PrendreRdv />} />
        <Route path="/liste-rdv" element={<ListeRdv />} />
      </Routes>
    </Router>
  );
};

export default App;
