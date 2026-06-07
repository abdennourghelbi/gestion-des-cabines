import React, { useState } from 'react';
import { 
  Mail, 
  Lock, 
  User, 
  Phone, 
  Stethoscope, 
  MapPin, 
  Activity, 
  ChevronRight, 
  ChevronLeft, 
  CheckCircle, 
  DollarSign, 
  Eye, 
  EyeOff, 
  ArrowRight
} from 'lucide-react';
import signUpPic from '../assets/sign_up_pic.jpg';
import './Signup.css';
import { registerMedecin } from '../api/auth';

interface SignupProps {
  onSuccess: (data: any) => void;
  onNavigateToLogin: () => void;
}

export default function Signup({ onSuccess, onNavigateToLogin }: SignupProps) {
  const [step, setStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    first_name: '',
    last_name: '',
    telephone: '',
    specialite: 'DENTISTE', // Chirurgie Dentaire par défaut
    nom_cabinet: '',
    adresse_cabinet: '',
    tarif_consultation: '2000', // DA par défaut
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const specialties = [
    { value: 'DENTISTE', label: 'Chirurgie Dentaire' },
    { value: 'GENERALISTE', label: 'Médecine Générale' },
    { value: 'CARDIOLOGIE', label: 'Cardiologie' },
    { value: 'DERMATOLOGIE', label: 'Dermatologie' },
    { value: 'OPHTALMOLOGIE', label: 'Ophtalmologie' },
    { value: 'PEDIATRIE', label: 'Pédiatrie' },
    { value: 'GYNECOLOGIE', label: 'Gynécologie-Obstétrique' },
    { value: 'ORTHOPEDIE', label: 'Orthopédie' },
    { value: 'GASTRO_ENTEROLOGIE', label: 'Gastro-entérologie' },
    { value: 'ENDOCRINOLOGIE', label: 'Endocrinologie' },
    { value: 'PSYCHIATRIE', label: 'Psychiatrie' },
    { value: 'NEUROLOGIE', label: 'Neurologie' },
    { value: 'UROLOGIE', label: 'Urologie' },
    { value: 'ORL', label: 'Oto-rhino-laryngologie (ORL)' },
  ];

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear validation error when typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateStep = (currentStep: number) => {
    const stepErrors: Record<string, string> = {};

    if (currentStep === 1) {
      if (!formData.email) {
        stepErrors.email = "L'adresse email est requise.";
      } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
        stepErrors.email = "Veuillez entrer une adresse email valide.";
      }
      
      if (!formData.password) {
        stepErrors.password = "Le mot de passe est requis.";
      } else if (formData.password.length < 8) {
        stepErrors.password = "Le mot de passe doit contenir au moins 8 caractères.";
      }

      if (formData.password !== formData.confirmPassword) {
        stepErrors.confirmPassword = "Les mots de passe ne correspondent pas.";
      }
    }

    if (currentStep === 2) {
      if (!formData.first_name.trim()) {
        stepErrors.first_name = "Le prénom est requis.";
      }
      if (!formData.last_name.trim()) {
        stepErrors.last_name = "Le nom est requis.";
      }
      // telephone is optional in the database backend
      if (formData.telephone.trim()) {
        const cleanTel = formData.telephone.trim().replace(/\s/g, '');
        if (!/^(05|06|07|02|03|04)\d{8}$/.test(cleanTel)) {
          stepErrors.telephone = "Veuillez entrer un numéro de téléphone algérien valide.";
        }
      }
    }

    if (currentStep === 3) {
      if (!formData.nom_cabinet.trim()) {
        stepErrors.nom_cabinet = "Le nom du cabinet est requis.";
      }
      if (!formData.adresse_cabinet.trim()) {
        stepErrors.adresse_cabinet = "L'adresse du cabinet est requise.";
      }
      // tarif_consultation is optional (defaults to 0.0 in database backend)
      if (formData.tarif_consultation.trim()) {
        if (isNaN(Number(formData.tarif_consultation)) || Number(formData.tarif_consultation) < 0) {
          stepErrors.tarif_consultation = "Veuillez entrer un tarif valide.";
        }
      }
    }

    setErrors(stepErrors);
    return Object.keys(stepErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep(prev => prev + 1);
    }
  };

  const handleBack = () => {
    setStep(prev => prev - 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(3)) return;

    setIsSubmitting(true);
    
    try {
      // Prepare exactly the payload required by DRF
      const payload = {
        email: formData.email,
        password: formData.password,
        first_name: formData.first_name,
        last_name: formData.last_name,
        telephone: formData.telephone,
        specialite: formData.specialite,
        nom_cabinet: formData.nom_cabinet,
        adresse_cabinet: formData.adresse_cabinet,
        tarif_consultation: formData.tarif_consultation || '0'
      };

      const responseData = await registerMedecin(payload);
      
      // Store in local storage for local testing
      localStorage.setItem('clinix_medecin_profile', JSON.stringify(responseData));

      setSubmitSuccess(true);
    } catch (error: any) {
      console.error(error);
      
      // Try to extract the first error message from DRF payload
      let errorMessage = "Une erreur est survenue lors de l'inscription. Veuillez réessayer.";
      if (error && typeof error === 'object') {
        const firstErrorKey = Object.keys(error)[0];
        if (firstErrorKey && Array.isArray(error[firstErrorKey])) {
          errorMessage = `${firstErrorKey}: ${error[firstErrorKey][0]}`;
        } else if (error.detail) {
          errorMessage = error.detail;
        }
      }
      setErrors({ api: errorMessage });
    } finally {
      setIsSubmitting(false);
    }
  };

  const finishSignupFlow = () => {
    // Navigate to login page so doctor can log in with new credentials
    onNavigateToLogin();
  };

  if (submitSuccess) {
    return (
      <div className="signup-success-container animate-fade-in">
        <div className="success-card glass-panel">
          <div className="success-icon-wrapper">
            <CheckCircle className="success-icon" size={64} />
          </div>
          <h2>Cabinet créé avec succès !</h2>
          <p className="success-subtitle">
            Félicitations Dr. {formData.last_name}, votre compte a été configuré pour <strong>{formData.nom_cabinet}</strong>.
          </p>
          
          <div className="details-summary">
            <div className="summary-item">
              <span className="summary-label">Spécialité :</span>
              <span className="summary-value">{specialties.find(s => s.value === formData.specialite)?.label}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Adresse :</span>
              <span className="summary-value">{formData.adresse_cabinet}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Tarif de Consultation :</span>
              <span className="summary-value">{formData.tarif_consultation || '0'} DA</span>
            </div>
          </div>

          <button className="btn btn-primary btn-full-width" onClick={finishSignupFlow}>
            Se connecter maintenant
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="signup-container">
      {/* Left panel - Brand Showcase with sign_up_pic */}
      <div className="signup-brand-panel" style={{ backgroundImage: `url(${signUpPic})` }}>
        <div className="brand-overlay"></div>
        
        <div className="brand-header">
          <div className="logo-icon-container">
            <Stethoscope size={32} className="logo-brand-icon" />
          </div>
          <span className="brand-logo-text">Clinix</span>
        </div>
        
        <div className="brand-content">
          <h1>Votre cabinet, connecté et simplifié.</h1>
          <p>
            Gérez vos patients, votre file d'attente en direct, vos ordonnances et vos finances en toute sécurité, sans connexion Internet requise.
          </p>
          <div className="brand-features">
            <div className="feature-item">
              <div className="feature-dot"></div>
              <span>Optimisé pour la chirurgie dentaire et les cabinets médicaux</span>
            </div>
            <div className="feature-item">
              <div className="feature-dot"></div>
              <span>Base de données locale hautement sécurisée</span>
            </div>
            <div className="feature-item">
              <div className="feature-dot"></div>
              <span>Réseau Local (LAN) synchronisé entre Docteur et Secrétaire</span>
            </div>
          </div>
        </div>
        
        <div className="brand-footer">
          <span>Clinix v1.0.0 &copy; 2026</span>
        </div>
      </div>

      {/* Right panel - Registration Form */}
      <div className="signup-form-panel">
        <div className="form-panel-header">
          <p className="login-link-text">
            Déjà inscrit ? <button className="btn-link" onClick={onNavigateToLogin}>Se connecter</button>
          </p>
        </div>

        <div className="form-content-wrapper">
          <div className="wizard-progress-bar">
            <div className={`step-dot ${step >= 1 ? 'active' : ''} ${step > 1 ? 'completed' : ''}`}>
              <span>1</span>
              <span className="step-label">Compte</span>
            </div>
            <div className="step-connector-line">
              <div className="line-fill" style={{ width: step === 1 ? '0%' : step === 2 ? '50%' : '100%' }}></div>
            </div>
            <div className={`step-dot ${step >= 2 ? 'active' : ''} ${step > 2 ? 'completed' : ''}`}>
              <span>2</span>
              <span className="step-label">Médecin</span>
            </div>
            <div className="step-connector-line">
              <div className="line-fill" style={{ width: step <= 2 ? '0%' : '100%' }}></div>
            </div>
            <div className={`step-dot ${step >= 3 ? 'active' : ''} ${step > 3 ? 'completed' : ''}`}>
              <span>3</span>
              <span className="step-label">Cabinet</span>
            </div>
          </div>

          <div className="glass-panel signup-card animate-fade-in">
            <h2>Créer votre compte cabinet</h2>
            <p className="card-subtitle">Étape {step} sur 3 &bull; Veuillez remplir les informations requises</p>

            {errors.api && <div className="form-api-error">{errors.api}</div>}

            <form onSubmit={handleSubmit} className="signup-wizard-form">
              {/* STEP 1: CREDENTIALS */}
              {step === 1 && (
                <div className="form-step-content animate-fade-in">
                  <div className="form-group">
                    <label className="form-label" htmlFor="email">
                      <Mail size={16} /> Email Professionnel
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      className={`form-input ${errors.email ? 'input-error' : ''}`}
                      placeholder="exemple@cabinet.com"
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

                  <div className="form-group">
                    <label className="form-label" htmlFor="confirmPassword">
                      <Lock size={16} /> Confirmer le mot de passe
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="confirmPassword"
                      name="confirmPassword"
                      className={`form-input ${errors.confirmPassword ? 'input-error' : ''}`}
                      placeholder="••••••••"
                      value={formData.confirmPassword}
                      onChange={handleInputChange}
                      required
                    />
                    {errors.confirmPassword && <span className="error-message">{errors.confirmPassword}</span>}
                  </div>

                  <button type="button" className="btn btn-primary btn-full-width mt-20" onClick={handleNext}>
                    Continuer
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}

              {/* STEP 2: DOCTOR DETAILS */}
              {step === 2 && (
                <div className="form-step-content animate-fade-in">
                  <div className="form-row-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="last_name">
                        <User size={16} /> Nom de famille
                      </label>
                      <input
                        type="text"
                        id="last_name"
                        name="last_name"
                        className={`form-input ${errors.last_name ? 'input-error' : ''}`}
                        placeholder="El Khour"
                        value={formData.last_name}
                        onChange={handleInputChange}
                        required
                      />
                      {errors.last_name && <span className="error-message">{errors.last_name}</span>}
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="first_name">
                        <User size={16} /> Prénom
                      </label>
                      <input
                        type="text"
                        id="first_name"
                        name="first_name"
                        className={`form-input ${errors.first_name ? 'input-error' : ''}`}
                        placeholder="Mohamed"
                        value={formData.first_name}
                        onChange={handleInputChange}
                        required
                      />
                      {errors.first_name && <span className="error-message">{errors.first_name}</span>}
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="telephone">
                      <Phone size={16} /> Numéro de Téléphone (Optionnel)
                    </label>
                    <input
                      type="tel"
                      id="telephone"
                      name="telephone"
                      className={`form-input ${errors.telephone ? 'input-error' : ''}`}
                      placeholder="0550123456"
                      value={formData.telephone}
                      onChange={handleInputChange}
                    />
                    {errors.telephone && <span className="error-message">{errors.telephone}</span>}
                  </div>

                  <div className="wizard-actions">
                    <button type="button" className="btn btn-secondary" onClick={handleBack}>
                      <ChevronLeft size={18} />
                      Retour
                    </button>
                    <button type="button" className="btn btn-primary" onClick={handleNext}>
                      Continuer
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: CABINET DETAILS */}
              {step === 3 && (
                <div className="form-step-content animate-fade-in">
                  <div className="form-group">
                    <label className="form-label" htmlFor="nom_cabinet">
                      <Activity size={16} /> Nom du Cabinet Médical
                    </label>
                    <input
                      type="text"
                      id="nom_cabinet"
                      name="nom_cabinet"
                      className={`form-input ${errors.nom_cabinet ? 'input-error' : ''}`}
                      placeholder="Cabinet Dentaire Dr. El Khour"
                      value={formData.nom_cabinet}
                      onChange={handleInputChange}
                      required
                    />
                    {errors.nom_cabinet && <span className="error-message">{errors.nom_cabinet}</span>}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="specialite">
                      <Stethoscope size={16} /> Spécialité Médicale
                    </label>
                    <select
                      id="specialite"
                      name="specialite"
                      className="form-input form-select"
                      value={formData.specialite}
                      onChange={handleInputChange}
                    >
                      {specialties.map(spec => (
                        <option key={spec.value} value={spec.value}>
                          {spec.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="adresse_cabinet">
                      <MapPin size={16} /> Adresse Complète du Cabinet
                    </label>
                    <input
                      type="text"
                      id="adresse_cabinet"
                      name="adresse_cabinet"
                      className={`form-input ${errors.adresse_cabinet ? 'input-error' : ''}`}
                      placeholder="03, Rue Didouche Mourad, Alger"
                      value={formData.adresse_cabinet}
                      onChange={handleInputChange}
                      required
                    />
                    {errors.adresse_cabinet && <span className="error-message">{errors.adresse_cabinet}</span>}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="tarif_consultation">
                      <DollarSign size={16} /> Tarif Standard Consultation (DA) (Optionnel)
                    </label>
                    <input
                      type="number"
                      id="tarif_consultation"
                      name="tarif_consultation"
                      className={`form-input ${errors.tarif_consultation ? 'input-error' : ''}`}
                      placeholder="2000"
                      value={formData.tarif_consultation}
                      onChange={handleInputChange}
                    />
                    {errors.tarif_consultation && <span className="error-message">{errors.tarif_consultation}</span>}
                  </div>

                  <div className="wizard-actions">
                    <button type="button" className="btn btn-secondary" onClick={handleBack} disabled={isSubmitting}>
                      <ChevronLeft size={18} />
                      Retour
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                      {isSubmitting ? 'Création en cours...' : "S'inscrire"}
                      {!isSubmitting && <CheckCircle size={18} />}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
