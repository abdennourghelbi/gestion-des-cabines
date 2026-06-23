// Dynamiquement lire l'URL du serveur depuis Electron (config.json) si disponible
export const API_BASE_URL = typeof window !== 'undefined' && (window as any).electronAPI?.getServerUrl()
  ? `${(window as any).electronAPI.getServerUrl()}/api`
  : '/api';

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
  const response = await fetch(`${API_BASE_URL}/appointments/live-queue/?_t=${Date.now()}`, {
    method: 'GET',
    headers: getHeaders(token),
  });
  if (!response.ok) throw new Error("Erreur de chargement de la file d'attente");
  return response.json();
};

export const getPlanning = async (token: string) => {
  const response = await fetch(`${API_BASE_URL}/appointments/planning/?_t=${Date.now()}`, {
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

export const getPatientsList = async (token: string, filter?: string, startDate?: string, endDate?: string, page?: number) => {
  let url = `${API_BASE_URL}/appointments/patients-list/`;
  const params = new URLSearchParams();
  if (filter) params.append('filter', filter);
  if (startDate) params.append('start_date', startDate);
  if (endDate) params.append('end_date', endDate);
  if (page) params.append('page', page.toString());
  params.append('_t', Date.now().toString());
  
  if (params.toString()) {
    url += `?${params.toString()}`;
  }

  const response = await fetch(url, {
    method: 'GET',
    headers: getHeaders(token),
  });
  if (!response.ok) throw new Error('Erreur récupération patients');
  return response.json();
};

export const getPatientDetail = async (patientId: number, token: string) => {
  const response = await fetch(`${API_BASE_URL}/appointments/patients/${patientId}/?_t=${Date.now()}`, {
    method: 'GET',
    headers: getHeaders(token),
  });
  if (!response.ok) throw new Error('Erreur récupération détails patient');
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
    method: 'PATCH',
    headers: getHeaders(token),
    body: JSON.stringify({ etat_actuel: status }),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const message = errorData?.error || "Erreur lors de la mise à jour du statut";
    throw new Error(message);
  }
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

export const terminateAppointment = async (rdvId: number, prix: number, token: string) => {
  const response = await fetch(`${API_BASE_URL}/appointments/terminate/${rdvId}/`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify({ prix }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => null);
    throw err || new Error("Erreur lors de la clôture de la consultation");
  }
  return response.json();
};

export const payAppointment = async (rdvId: number, token: string, paymentMethod: string, montant_verse?: number) => {
  const bodyData = {
    payment_method: paymentMethod,
    ...(montant_verse !== undefined ? { montant_verse } : {})
  };
  const response = await fetch(`${API_BASE_URL}/appointments/pay/${rdvId}/`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(bodyData),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => null);
    throw err || new Error("Erreur lors de la validation du paiement");
  }
  return response.json();
};

export const getFinanceStats = async (token: string, month?: number, year?: number) => {
  let url = `${API_BASE_URL}/finance/stats/?_t=${Date.now()}`;
  if (month && year) {
    url += `&month=${month}&year=${year}`;
  }
  
  const response = await fetch(url, {
    method: 'GET',
    headers: getHeaders(token),
  });
  if (!response.ok) throw new Error("Erreur lors de la récupération des statistiques financières");
  return response.json();
};

export const getDepenses = async (token: string) => {
  const response = await fetch(`${API_BASE_URL}/finance/depenses/?_t=${Date.now()}`, {
    method: 'GET',
    headers: getHeaders(token),
  });
  if (!response.ok) throw new Error("Erreur lors de la récupération des dépenses");
  return response.json();
};

export const createDepense = async (depenseData: any, token: string) => {
  const response = await fetch(`${API_BASE_URL}/finance/depenses/`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(depenseData),
  });
  if (!response.ok) throw new Error("Erreur lors de la création de la dépense");
  return response.json();
};

export const getCalendarData = async (token: string, month?: number, year?: number) => {
  let url = `${API_BASE_URL}/appointments/calendar-data/?_t=${Date.now()}`;
  if (month && year) {
    url += `&month=${month}&year=${year}`;
  }
  const response = await fetch(url, {
    method: 'GET',
    headers: getHeaders(token),
  });
  if (!response.ok) throw new Error("Erreur de chargement des données du calendrier");
  return response.json();
};

export const getFinanceReport = async (token: string, dateFrom: string, dateTo: string) => {
  const url = `${API_BASE_URL}/finance/report/?date_from=${dateFrom}&date_to=${dateTo}&_t=${Date.now()}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: getHeaders(token),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => null);
    throw err || new Error("Erreur lors de la génération du rapport financier");
  }
  return response.json();
};

export const getActivityLogs = async (
  token: string,
  page: number = 1,
  search: string = '',
  action_type: string = 'ALL',
  date: string = '',
  month: string = ''
) => {
  const params = new URLSearchParams({ page: page.toString(), _t: Date.now().toString() });
  if (search) params.append('search', search);
  if (action_type && action_type !== 'ALL') params.append('action_type', action_type);
  if (date) params.append('date', date);
  if (month) params.append('month', month);

  const response = await fetch(`${API_BASE_URL}/users/activity-logs/?${params.toString()}`, {
    method: 'GET',
    headers: getHeaders(token),
  });
  if (!response.ok) throw new Error("Erreur lors de la récupération de l'historique d'activité");
  return response.json();
};

export const getSecretaireStats = async (token: string) => {
  const response = await fetch(`${API_BASE_URL}/users/secretaire-stats/?_t=${Date.now()}`, {
    method: 'GET',
    headers: getHeaders(token),
  });
  if (!response.ok) throw new Error("Erreur lors de la récupération des performances de la secrétaire");
  return response.json();
};

// --- Consultations API ---
export const getConsultations = async (patientId: number, token: string) => {
  const response = await fetch(`${API_BASE_URL}/appointments/patients/${patientId}/consultations/?_t=${Date.now()}`, {
    method: 'GET',
    headers: getHeaders(token),
  });
  if (!response.ok) throw new Error('Erreur récupération consultations');
  return response.json();
};

export const createConsultation = async (patientId: number, token: string, observation: string, date_consultation: string, metrics?: any[]) => {
  const bodyData: any = { observation, date_consultation };
  if (metrics && metrics.length > 0) bodyData.metrics = metrics;
  
  const response = await fetch(`${API_BASE_URL}/appointments/patients/${patientId}/consultations/`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(bodyData),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => null);
    throw err || new Error('Erreur création consultation');
  }
  return response.json();
};

export const updateConsultation = async (consultationId: number, token: string, observation: string, date_consultation: string, metrics?: any[]) => {
  const bodyData: any = { observation, date_consultation };
  if (metrics && metrics.length > 0) bodyData.metrics = metrics;

  const response = await fetch(`${API_BASE_URL}/appointments/consultations/${consultationId}/`, {
    method: 'PUT',
    headers: getHeaders(token),
    body: JSON.stringify(bodyData),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => null);
    throw err || new Error('Erreur modification consultation');
  }
  return response.json();
};

export const fetchConsultationMetricLabels = async (token: string) => {
  const response = await fetch(`${API_BASE_URL}/appointments/consultation-metrics/labels/`, {
    method: 'GET',
    headers: getHeaders(token),
  });
  if (!response.ok) {
    throw new Error('Erreur récupération des labels de métriques');
  }
  return response.json();
};

export const updatePatient = async (patientId: number, data: Record<string, unknown>, token: string) => {
  const response = await fetch(`${API_BASE_URL}/appointments/patients/${patientId}/`, {
    method: 'PATCH',
    headers: getHeaders(token),
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => null);
    throw err || new Error('Erreur modification patient');
  }
  return response.json();
};
