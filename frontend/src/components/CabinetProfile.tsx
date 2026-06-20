import React, { useState, useEffect } from 'react';
import { User, Building2, Camera, Save, X, Edit, Loader } from 'lucide-react';
import { updateProfile } from '../api/auth';
import toast from 'react-hot-toast';
import './CabinetProfile.css';

interface UserProfile {
  id?: number;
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

const API_BASE = '/api';

const SPECIALITES = [
  'GENERALISTE', 'CARDIOLOGUE', 'DENTISTE', 'DERMATOLOGUE', 'GYNÉCOLOGUE',
  'NEUROLOGUE', 'OPHTALMOLOGUE', 'ORL', 'PÉDIATRE', 'PSYCHIATRE',
  'RHUMATOLOGUE', 'UROLOGUE', 'AUTRE'
];

export default function CabinetProfile({ user, onUpdate }: CabinetProfileProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // serverData: what was last confirmed by the server (for display & cancel)
  const [serverData, setServerData] = useState<UserProfile>(user);
  // formData: working copy while editing
  const [formData, setFormData] = useState<UserProfile>(user);

  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const getImageUrl = (path: string | undefined) => {
    if (!path) return null;
    // Already an absolute URL (from serializer with request context)
    if (path.startsWith('http')) return path;
    // Root-relative path already starting with /media/ or /
    if (path.startsWith('/media/')) return path;
    if (path.startsWith('/')) return path;
    // Bare relative path like "profiles/photo.jpg" → prepend /media/
    return `/media/${path}`;
  };
  const [previewUrl, setPreviewUrl] = useState<string | null>(getImageUrl(user.photo_profile));

  // ── Fetch fresh profile from server on mount ────────────────────────────────
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem('clinix_access_token');
        if (!token) return;
        const response = await fetch(`${API_BASE}/users/profile/`, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        });
        if (!response.ok) return;
        const data = await response.json();

        // Merge: server Medecin profile + user props (id, role, etc.)
        const merged: UserProfile = {
          ...user,
          first_name: data.first_name ?? user.first_name,
          last_name: data.last_name ?? user.last_name,
          email: data.email ?? user.email,
          telephone: data.telephone ?? user.telephone ?? '',
          nom_cabinet: data.nom_cabinet ?? user.nom_cabinet,
          specialite: data.specialite ?? user.specialite,
          adresse_cabinet: data.adresse_cabinet ?? user.adresse_cabinet,
          tarif_consultation: data.tarif_consultation ?? user.tarif_consultation,
          photo_profile: data.photo_profile ?? user.photo_profile,
        };
        setServerData(merged);
        setFormData(merged);
        setPreviewUrl(getImageUrl(merged.photo_profile));
        onUpdate(merged); // keep parent + localStorage in sync
      } catch {
        // Use prop data as fallback — no crash
      } finally {
        setIsLoading(false);
      }
    };
    fetchProfile();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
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
    setIsSaving(true);
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) throw new Error('Non authentifié');

      const payload = new FormData();
      const allowedFields: (keyof UserProfile)[] = [
        'first_name', 'last_name', 'email', 'telephone',
        'specialite', 'nom_cabinet', 'adresse_cabinet', 'tarif_consultation',
      ];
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

      // Build the new full profile from server response
      const updated: UserProfile = {
        ...serverData,
        ...formData,
        photo_profile: response.photo_profile ?? serverData.photo_profile,
        first_name: response.first_name ?? formData.first_name,
        last_name: response.last_name ?? formData.last_name,
        email: response.email ?? formData.email,
        telephone: response.telephone ?? formData.telephone,
      };

      setServerData(updated);
      setFormData(updated);
      setPreviewUrl(getImageUrl(updated.photo_profile));
      setPhotoFile(null);

      // Propagate to parent (Dashboard) and localStorage
      onUpdate(updated);

      toast.success('Profil mis à jour avec succès !');
      setIsEditing(false);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Erreur lors de la mise à jour';
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData(serverData);
    setPhotoFile(null);
    setPreviewUrl(getImageUrl(serverData.photo_profile));
    setIsEditing(false);
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '400px', gap: 12, color: 'var(--text-muted)' }}>
        <Loader size={22} style={{ animation: 'spin 0.8s linear infinite' }} />
        <span style={{ fontWeight: 500 }}>Chargement du profil…</span>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  const displayName = `Dr. ${serverData.first_name} ${serverData.last_name}`;
  const specialiteLabel = serverData.specialite === 'DENTISTE' ? 'Chirurgie Dentaire' : serverData.specialite;

  return (
    <div className="cabinet-profile-container animate-fade-in">
      {/* ── Header ── */}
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
              <button className="btn btn-secondary" onClick={handleCancel} disabled={isSaving}>
                <X size={16} style={{ marginRight: '8px' }} /> Annuler
              </button>
              <button className="btn btn-primary" onClick={handleSubmit} disabled={isSaving}>
                {isSaving
                  ? <><Loader size={14} style={{ marginRight: '8px', animation: 'spin 0.8s linear infinite' }} /> Enregistrement…</>
                  : <><Save size={16} style={{ marginRight: '8px' }} /> Enregistrer</>}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="profile-card">
        <div className="profile-cover"></div>

        {/* ── Avatar + name ── */}
        <div className="profile-main-info">
          <div className="profile-avatar-container">
            <label className={`profile-avatar ${isEditing ? 'editable' : ''}`} htmlFor="photo-upload">
              {previewUrl ? (
                <img src={previewUrl} alt="Profile" />
              ) : (
                <div className="avatar-placeholder">
                  {serverData.last_name?.[0]}{serverData.first_name?.[0]}
                </div>
              )}
              {isEditing && (
                <div className="avatar-edit-overlay">
                  <Camera size={20} />
                </div>
              )}
            </label>
            {isEditing && (
              <input id="photo-upload" type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
            )}
          </div>

          <div className="profile-titles">
            <div>
              <h1>{displayName}</h1>
              <p className="profile-subtitle">
                Spécialité : <strong>{specialiteLabel}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* ── Details grid ── */}
        <div className="profile-details-grid">

          {/* Section Informations Personnelles */}
          <div className="details-section">
            <h3 className="section-title">
              <User size={20} /> Informations Personnelles
            </h3>

            <div className="form-group">
              <label>Nom</label>
              <input type="text" className="form-control" name="last_name"
                value={formData.last_name} onChange={handleInputChange} disabled={!isEditing} />
            </div>

            <div className="form-group">
              <label>Prénom</label>
              <input type="text" className="form-control" name="first_name"
                value={formData.first_name} onChange={handleInputChange} disabled={!isEditing} />
            </div>

            <div className="form-group">
              <label>Email</label>
              <input type="email" className="form-control" name="email"
                value={formData.email} onChange={handleInputChange} disabled={!isEditing} />
            </div>

            <div className="form-group">
              <label>Téléphone</label>
              <input type="text" className="form-control" name="telephone"
                value={formData.telephone || ''} onChange={handleInputChange} disabled={!isEditing}
                placeholder="Ex: 0555 12 34 56" />
            </div>
          </div>

          {/* Section Informations du Cabinet */}
          <div className="details-section">
            <h3 className="section-title">
              <Building2 size={20} /> Informations du Cabinet
            </h3>

            <div className="form-group">
              <label>Nom du Cabinet</label>
              <input type="text" className="form-control" name="nom_cabinet"
                value={formData.nom_cabinet} onChange={handleInputChange} disabled={!isEditing} />
            </div>

            <div className="form-group">
              <label>Spécialité</label>
              {isEditing ? (
                <select className="form-control" name="specialite"
                  value={formData.specialite} onChange={handleInputChange}>
                  {SPECIALITES.map(s => (
                    <option key={s} value={s}>{s === 'DENTISTE' ? 'Chirurgie Dentaire (DENTISTE)' : s}</option>
                  ))}
                </select>
              ) : (
                <input type="text" className="form-control" value={specialiteLabel} disabled />
              )}
            </div>

            <div className="form-group">
              <label>Adresse du Cabinet</label>
              <input type="text" className="form-control" name="adresse_cabinet"
                value={formData.adresse_cabinet} onChange={handleInputChange} disabled={!isEditing}
                placeholder="Ex: 12 Rue des Médecins, Alger" />
            </div>

            <div className="form-group">
              <label>Tarif de Consultation Standard (DA)</label>
              <input type="number" className="form-control" name="tarif_consultation"
                value={formData.tarif_consultation} onChange={handleInputChange} disabled={!isEditing}
                min="0" />
            </div>
          </div>
        </div>

        {/* ── Bottom action buttons (below the card) ── */}
        {isEditing && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '20px 24px', borderTop: '1px solid var(--border-color)' }}>
            <button className="btn btn-secondary" onClick={handleCancel} disabled={isSaving}>
              <X size={16} style={{ marginRight: '6px' }} /> Annuler
            </button>
            <button className="btn btn-primary" onClick={handleSubmit} disabled={isSaving}>
              {isSaving
                ? 'Enregistrement…'
                : <><Save size={16} style={{ marginRight: '6px' }} /> Enregistrer</>}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
