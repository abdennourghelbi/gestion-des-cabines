export const API_BASE_URL = 'http://localhost:8000/api';

const getHeaders = (token?: string | null) => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

export const getLiveQueue = async (token: string) => {
  const response = await fetch(`${API_BASE_URL}/appointments/live-queue/`, {
    method: 'GET',
    headers: getHeaders(token),
  });
  if (!response.ok) throw new Error("Erreur de chargement de la file d'attente");
  return response.json();
};

export const getPlanning = async (token: string) => {
  const response = await fetch(`${API_BASE_URL}/appointments/planning/`, {
    method: 'GET',
    headers: getHeaders(token),
  });
  if (!response.ok) throw new Error("Erreur de chargement du planning");
  return response.json();
};

export const createRendezVous = async (rdvData: any, token: string) => {
  const response = await fetch(`${API_BASE_URL}/appointments/create/`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(rdvData),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => null);
    throw err || new Error("Erreur lors de la création du rendez-vous");
  }
  return response.json();
};

export const cancelRendezVous = async (rdvId: number, token: string) => {
  const response = await fetch(`${API_BASE_URL}/appointments/cancel/${rdvId}/`, {
    method: 'POST',
    headers: getHeaders(token),
  });
  if (!response.ok) throw new Error("Erreur lors de l'annulation du rendez-vous");
  return response.json();
};

export const reportRendezVous = async (rdvId: number, rdvData: any, token: string) => {
  const response = await fetch(`${API_BASE_URL}/appointments/report/${rdvId}/`, {
    method: 'PUT',
    headers: getHeaders(token),
    body: JSON.stringify(rdvData),
  });
  if (!response.ok) throw new Error("Erreur lors du report du rendez-vous");
  return response.json();
};

export const updateQueueStatus = async (queueId: number, status: string, token: string) => {
  const response = await fetch(`${API_BASE_URL}/appointments/update-status/${queueId}/`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify({ etat_actuel: status }),
  });
  if (!response.ok) throw new Error("Erreur lors de la mise à jour du statut");
  return response.json();
};

export const reorderQueue = async (orderedIds: number[], token: string) => {
  const response = await fetch(`${API_BASE_URL}/appointments/reorder-queue/`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify({ ordered_ids: orderedIds }),
  });
  if (!response.ok) throw new Error("Erreur lors de la réorganisation du طابور");
  return response.json();
};
