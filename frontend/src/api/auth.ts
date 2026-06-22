// Dynamiquement lire l'URL du serveur depuis Electron (config.json) si disponible
export const API_BASE_URL = typeof window !== 'undefined' && (window as any).electronAPI?.getServerUrl()
  ? `${(window as any).electronAPI.getServerUrl()}/api`
  : '/api';


export const registerMedecin = async (medecinData: Record<string, string>) => {
  const response = await fetch(`${API_BASE_URL}/users/register/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(medecinData),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    // You can handle specific field errors here if DRF returns them
    if (errorData) {
      console.error("Backend Error:", errorData);
      throw errorData; 
    }
    throw new Error('Erreur lors de l\'inscription');
  }

  return response.json();
};
export const loginUser = async (credentials: Record<string, string>) => {
  const response = await fetch(`${API_BASE_URL}/users/login/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    if (errorData) {
      console.error("Backend Error:", errorData);
      throw errorData; 
    }
    throw new Error('Identifiants invalides');
  }

  return response.json();
};

export const addSecretaire = async (secretaireData: Record<string, string>, token: string) => {
  const response = await fetch(`${API_BASE_URL}/users/add-secretaire/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(secretaireData),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    if (errorData) {
      console.error("Backend Error:", errorData);
      throw errorData; 
    }
    throw new Error('Erreur lors de l\'ajout de la secrétaire');
  }

  return response.json();
};

export const updateProfile = async (profileData: Record<string, any> | FormData, token: string) => {
  const isFormData = profileData instanceof FormData;
  
  const headers: Record<string, string> = {
    'Accept': 'application/json',
    'Authorization': `Bearer ${token}`
  };
  
  // Only set Content-Type for JSON. Fetch automatically sets it for FormData (with boundaries).
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE_URL}/users/profile/`, {
    method: 'PATCH',
    headers,
    body: isFormData ? profileData as FormData : JSON.stringify(profileData),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    if (errorData) {
      console.error("Backend Error:", errorData);
      throw errorData; 
    }
    throw new Error('Erreur lors de la mise à jour du profil');
  }

  return response.json();
};
