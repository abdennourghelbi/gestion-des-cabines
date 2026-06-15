import { useState, useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import type { UserProfile } from './types';

// ─── Critical shell components: imported eagerly ──────────────────────────────
// These components own the critical-path CSS (index.css, Login.css,
// Dashboard.css, SecretaryDashboard.css). Lazy-loading them caused a flash
// of unstyled content (FOUC) because the CSS chunks were fetched AFTER the
// first render, leaving the page briefly naked.
import Login from './components/Login';
import Signup from './components/Signup';
import Dashboard from './components/Dashboard';
import SecretaryDashboard from './components/SecretaryDashboard';

// ─── Heavy inner views: lazy-loaded on demand ────────────────────────────────
// These are only mounted when the user navigates to their tab, so lazy is safe.
// (The actual lazy() calls live inside Dashboard.tsx and SecretaryDashboard.tsx)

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
