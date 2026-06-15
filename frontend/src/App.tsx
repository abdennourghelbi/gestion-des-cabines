import { useState, useEffect, Suspense, lazy } from 'react';
import { Toaster } from 'react-hot-toast';
import type { UserProfile } from './types';

const Signup = lazy(() => import('./components/Signup'));
const Login = lazy(() => import('./components/Login'));
const Dashboard = lazy(() => import('./components/Dashboard'));
const SecretaryDashboard = lazy(() => import('./components/SecretaryDashboard'));

type ViewState = 'signup' | 'login' | 'dashboard';

function App() {
  const [view, setView] = useState<ViewState>('login');
  const [user, setUser] = useState<UserProfile | null>(null);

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

  const handleSignupSuccess = (data: UserProfile) => {
    setUser(data);
    setView('dashboard');
  };

  const handleLoginSuccess = (data: UserProfile) => {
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
      <Suspense fallback={<div style={{ display: 'flex', height: '100vh', justifyContent: 'center', alignItems: 'center', fontSize: '24px', color: 'var(--primary)' }}>Chargement...</div>}>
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
      </Suspense>
    </>
  );
}

export default App;
