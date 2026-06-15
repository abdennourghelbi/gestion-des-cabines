export interface Patient {
  id: number;
  nom: string;
  prenom: string;
  date_naissance: string;
  genre: 'M' | 'F' | 'O';
  telephone: string;
  poids?: number;
  taille?: number;
  antecedents?: string;
}

export interface DoctorUser {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  nom_cabinet: string;
  specialite: string;
  adresse_cabinet: string;
  tarif_consultation: string;
  role: 'MEDECIN' | 'SECRETAIRE';
}

export interface Appointment {
  id: number;
  patient: Patient;
  medecin: string | DoctorUser;
  date_rdv: string;
  heure_rdv: string;
  motif: string;
  statut: 'EN_ATTENTE' | 'PRESENT' | 'EN_CONSULT' | 'TERMINE' | 'PENDING_PAYMENT' | 'PAID' | 'ARCHIVED' | 'ANNULE';
  montant_total?: string | number;
  montant_paye?: string | number;
  reste_a_payer?: string | number;
}

export interface LiveQueueItem {
  id: number;
  rdv: Appointment;
  numero_passage: number;
  etat_actuel: string;
  heure_entree: string;
}

export interface FinanceData {
  recette_aujourdhui: number;
  recette_totale: number;
  transactions: any[];
  a_payer: Appointment[];
}

export interface CalendarStats {
  today_count: number;
  month_count: number;
}

export interface CalendarData {
  stats: CalendarStats;
  appointments: Appointment[];
}

/** Shared user profile (doctor or secretary) from the backend */
export interface UserProfile {
  id?: number;
  email: string;
  first_name: string;
  last_name: string;
  nom_cabinet: string;
  specialite: string;
  adresse_cabinet: string;
  tarif_consultation: string;
  telephone?: string;
  role?: 'MEDECIN' | 'SECRETAIRE';
  photo_profile?: string;
}

export interface Medicament {
  id: number;
  nom: string;
  forme: string;
  dosage: string;
}

export interface Consultation {
  id: number;
  patient: number;
  medecin: number;
  date_consultation: string;
  observation: string;
  created_at: string;
}
