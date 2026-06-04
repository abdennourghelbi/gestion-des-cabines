import React, { useState } from 'react';
import { Mail, Lock, Stethoscope, Eye, EyeOff, CheckCircle } from 'lucide-react';
import loginPic from '../assets/login_pic.jpg';
import './Login.css';
import { loginUser } from '../api/auth';

interface LoginProps {
  onSuccess: (data: any) => void;
  onNavigateToSignup: () => void;
}

export default function Login({ onSuccess, onNavigateToSignup }: LoginProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const formErrors: Record<string, string> = {};

    if (!formData.email) {
      formErrors.email = "L'adresse email est requise.";
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      formErrors.email = "Veuillez entrer une adresse email valide.";
    }

    if (!formData.password) {
      formErrors.password = "Le mot de passe est requis.";
    } else if (formData.password.length < 8) {
      formErrors.password = "Le mot de passe doit contenir au moins 8 caractères.";
    }

    setErrors(formErrors);
    return Object.keys(formErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);

    try {
      const response = await loginUser({
        email: formData.email,
        password: formData.password
      });

      // Save token
      if (response.access) {
        localStorage.setItem('clinix_access_token', response.access);
        localStorage.setItem('clinix_refresh_token', response.refresh);
      }

      // We extract what we can from JWT.
      const userData = { 
        email: response.email, 
        role: response.role, 
        first_name: response.first_name, 
        last_name: response.last_name,
        profile_id: response.profile_id,
        // Optional/Default values for dashboard UI
        nom_cabinet: 'Cabinet Médical',
        specialite: 'DENTISTE',
        adresse_cabinet: '',
        tarif_consultation: ''
      };

      onSuccess(userData);
    } catch (error: any) {
      setErrors({ api: error.detail || "Identifiants invalides. Veuillez réessayer." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-container" style={{ backgroundImage: `url(${loginPic})` }}>
      <div className="login-overlay"></div>
      
      <div className="login-content-wrapper">
        <div className="glass-panel login-card animate-fade-in">
          <div className="login-logo-header">
            <div className="logo-icon-container">
              <Stethoscope size={32} className="logo-brand-icon" />
            </div>
            <span className="brand-logo-text">Clinix</span>
          </div>

          <h2>Se connecter à Clinix</h2>
          <p className="card-subtitle">Entrez vos identifiants pour démarrer votre session locale</p>

          {errors.api && <div className="form-api-error">{errors.api}</div>}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label className="form-label" htmlFor="email">
                <Mail size={16} /> Email Professionnel
              </label>
              <input
                type="email"
                id="email"
                name="email"
                className={`form-input ${errors.email ? 'input-error' : ''}`}
                placeholder="dr.nom@clinix.com"
                value={formData.email}
                onChange={handleInputChange}
                required
              />
              {errors.email && <span className="error-message">{errors.email}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">
                <Lock size={16} /> Mot de passe
              </label>
              <div className="password-input-wrapper">
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  name="password"
                  className={`form-input ${errors.password ? 'input-error' : ''}`}
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleInputChange}
                  required
                />
                <button
                  type="button"
                  className="btn-icon-only"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && <span className="error-message">{errors.password}</span>}
            </div>

            <button type="submit" className="btn btn-primary btn-full-width mt-20" disabled={isSubmitting}>
              {isSubmitting ? 'Connexion en cours...' : 'Se connecter'}
              {!isSubmitting && <CheckCircle size={18} />}
            </button>
          </form>

          <div className="login-footer">
            <p className="signup-link-text">
              Nouveau cabinet ? <button className="btn-link" onClick={onNavigateToSignup}>S'inscrire</button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
