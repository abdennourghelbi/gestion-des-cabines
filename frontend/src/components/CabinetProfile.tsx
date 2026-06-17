import React, { useState } from 'react';
import { User, Building2, Phone, MapPin, Mail, Award, Camera, Save, X, Edit } from 'lucide-react';
import { updateProfile } from '../api/auth';
import toast from 'react-hot-toast';
import './CabinetProfile.css';

interface UserProfile {
  email: string;
  first_name: string;
  last_name: string;
  nom_cabinet: string;
  specialite: string;
  adresse_cabinet: string;
  tarif_consultation: string;
  telephone?: string;
  role?: string;
  photo_profile?: string;
}

interface CabinetProfileProps {
  user: UserProfile;
  onUpdate: (updatedUser: UserProfile) => void;
}

export default function CabinetProfile({ user, onUpdate }: CabinetProfileProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<UserProfile>(user);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  
  // Build a URL that works on both dev (Vite proxy → localhost:8000)
  // and production (Nginx proxies /media/ → Django container).
  // Django returns paths like "/media/profiles/photo.jpg" or full URLs.
  const getImageUrl = (path: string | undefined) => {
    if (!path) return null;
    if (path.startsWith('http')) return path;         // already absolute
    return path.startsWith('/') ? path : `/${path}`;  // make it root-relative
  };

  const [previewUrl, setPreviewUrl] = useState<string | null>(getImageUrl(user.photo_profile));

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setPhotoFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) throw new Error("Non authentifié");
      
      // Champs autorisés par le ProfileUpdateSerializer côté backend
      const allowedFields: (keyof UserProfile)[] = [
        'first_name', 'last_name', 'email', 'telephone',
        'specialite', 'nom_cabinet', 'adresse_cabinet', 'tarif_consultation'
      ];
      const payload = new FormData();
      allowedFields.forEach(key => {
        const value = formData[key];
        if (value !== undefined && value !== null) {
          payload.append(key, value as string);
        }
      });
      if (photoFile) {
        payload.append('photo_profile', photoFile);
      }
      
      const response = await updateProfile(payload, token);
      
      // Update local state in Dashboard/App
      onUpdate({ ...formData, photo_profile: response.photo_profile });
      
      // Also update local storage so it persists on reload
      const saved = localStorage.getItem('clinix_medecin_profile');
      if (saved) {
        const parsed = JSON.parse(saved);
        const updatedLocal = { ...parsed, ...formData, photo_profile: response.photo_profile };
        localStorage.setItem('clinix_medecin_profile', JSON.stringify(updatedLocal));
      }

      toast.success("Profil mis à jour avec succès");
      setIsEditing(false);
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la mise à jour");
    }
  };

  const handleCancel = () => {
    setFormData(user);
    setPhotoFile(null);
    setPreviewUrl(getImageUrl(user.photo_profile));
    setIsEditing(false);
  };

  return (
    <div className="cabinet-profile-container animate-fade-in">
      <div className="profile-header">
        <div>
          <h2>Mon Cabinet</h2>
          <p>Gérez vos informations personnelles et les détails de votre cabinet médical.</p>
        </div>
        <div className="profile-actions">
          {!isEditing ? (
            <button className="btn btn-primary" onClick={() => setIsEditing(true)}>
              <Edit size={16} style={{ marginRight: '8px' }} /> Modifier les informations
            </button>
          ) : (
            <>
              <button className="btn btn-secondary" onClick={handleCancel}>
                <X size={16} style={{ marginRight: '8px' }} /> Annuler
              </button>
              <button className="btn btn-primary" onClick={handleSubmit}>
                <Save size={16} style={{ marginRight: '8px' }} /> Enregistrer
              </button>
            </>
          )}
        </div>
      </div>

      <div className="profile-card">
        <div className="profile-cover"></div>
        
        <div className="profile-main-info">
          <div className="profile-avatar-container">
            <label className={`profile-avatar ${isEditing ? 'editable' : ''}`} htmlFor="photo-upload">
              {previewUrl ? (
                <img src={previewUrl} alt="Profile" />
              ) : (
                <div className="avatar-placeholder">
                  {user.last_name[0]}{user.first_name[0]}
                </div>
              )}
              {isEditing && (
                <div className="avatar-edit-overlay">
                  <Camera size={20} />
                </div>
              )}
            </label>
            {isEditing && (
              <input 
                id="photo-upload" 
                type="file" 
                accept="image/*" 
                onChange={handleFileChange} 
                style={{ display: 'none' }} 
              />
            )}
          </div>
          
          <div className="profile-titles">
            <div>
              <h1>Dr. {user.first_name} {user.last_name}</h1>
              <p className="profile-subtitle">
                Spécialité : <strong>{user.specialite === 'DENTISTE' ? 'Chirurgie Dentaire' : user.specialite}</strong>
              </p>
            </div>
          </div>
        </div>

        <div className="profile-details-grid">
          {/* Section Informations Personnelles */}
          <div className="details-section">
            <h3 className="section-title">
              <User size={20} /> Informations Personnelles
            </h3>
            
            <div className="form-group">
              <label>Nom</label>
              <input 
                type="text" 
                className="form-control" 
                name="last_name"
                value={formData.last_name}
                onChange={handleInputChange}
                disabled={!isEditing}
              />
            </div>
            
            <div className="form-group">
              <label>Prénom</label>
              <input 
                type="text" 
                className="form-control" 
                name="first_name"
                value={formData.first_name}
                onChange={handleInputChange}
                disabled={!isEditing}
              />
            </div>

            <div className="form-group">
              <label>Email</label>
              <div className="input-with-icon">
                <input 
                  type="email" 
                  className="form-control" 
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  disabled={!isEditing}
                />
              </div>
            </div>

            <div className="form-group">
              <label>Téléphone Personnel</label>
              <input 
                type="text" 
                className="form-control" 
                name="telephone"
                value={formData.telephone || ''}
                onChange={handleInputChange}
                disabled={!isEditing}
                placeholder="Ex: 0555 12 34 56"
              />
            </div>
          </div>

          {/* Section Informations du Cabinet */}
          <div className="details-section">
            <h3 className="section-title">
              <Building2 size={20} /> Informations du Cabinet
            </h3>
            
            <div className="form-group">
              <label>Nom du Cabinet</label>
              <input 
                type="text" 
                className="form-control" 
                name="nom_cabinet"
                value={formData.nom_cabinet}
                onChange={handleInputChange}
                disabled={!isEditing}
              />
            </div>
            
            <div className="form-group">
              <label>Spécialité</label>
              <input 
                type="text" 
                className="form-control" 
                name="specialite"
                value={formData.specialite}
                onChange={handleInputChange}
                disabled={!isEditing}
              />
            </div>

            <div className="form-group">
              <label>Adresse du Cabinet</label>
              <input 
                type="text" 
                className="form-control" 
                name="adresse_cabinet"
                value={formData.adresse_cabinet}
                onChange={handleInputChange}
                disabled={!isEditing}
              />
            </div>

            <div className="form-group">
              <label>Tarif de Consultation Standard (DA)</label>
              <input 
                type="number" 
                className="form-control" 
                name="tarif_consultation"
                value={formData.tarif_consultation}
                onChange={handleInputChange}
                disabled={!isEditing}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
