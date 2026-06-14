import { useState, useEffect } from 'react';
import Signup from './components/Signup';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import SecretaryDashboard from './components/SecretaryDashboard';
import { Toaster } from 'react-hot-toast';

type ViewState = 'signup' | 'login' | 'dashboard';

function App() {
  const [view, setView] = useState<ViewState>('login');
  const [user, setUser] = useState<any>(null);

  // Check if a session already exists in localStorage on startup
  useEffect(() => {
    const saved = localStorage.getItem('clinix_medecin_profile');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setUser(parsed);
        setView('dashboard');
      } catch (e) {
        // Clear corrupt storage
        localStorage.removeItem('clinix_medecin_profile');
      }
    }
  }, []);

  const handleSignupSuccess = (data: any) => {
    setUser(data);
    setView('dashboard');
  };

  const handleLoginSuccess = (data: any) => {
    localStorage.setItem('clinix_medecin_profile', JSON.stringify(data));
    setUser(data);
    setView('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('clinix_medecin_profile');
    localStorage.removeItem('clinix_access_token');
    localStorage.removeItem('clinix_refresh_token');
    setUser(null);
    setView('login');
  };

  return (
    <>
      <Toaster position="top-right" />
      {view === 'signup' && (
        <Signup 
          onSuccess={handleSignupSuccess} 
          onNavigateToLogin={() => setView('login')} 
        />
      )}
      {view === 'login' && (
        <Login 
          onSuccess={handleLoginSuccess} 
          onNavigateToSignup={() => setView('signup')} 
        />
      )}
      {view === 'dashboard' && user && (
        user.role === 'SECRETAIRE' ? (
          <SecretaryDashboard 
            user={user} 
            onLogout={handleLogout} 
          />
        ) : (
          <Dashboard 
            user={user} 
            onLogout={handleLogout} 
          />
        )
      )}
    </>
  );
}

export default App;
