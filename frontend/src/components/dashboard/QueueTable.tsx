import React from 'react';
import type { LiveQueueItem } from '../../types';

interface QueueTableProps {
  queueList: LiveQueueItem[];
  userRole: string | undefined;
  onStatusChange: (id: number, status: string) => void;
  onTerminate: (id: number) => void;
}

export default function QueueTable({ queueList, userRole, onStatusChange, onTerminate }: QueueTableProps) {
  return (
    <div className="glass-panel content-card">
      <div className="card-header">
        <h2>File d'attente du jour</h2>
        <span className="patient-count-indicator">{queueList.length} patients à voir</span>
      </div>

      <div className="queue-list-wrapper">
        {queueList.map((item) => (
          <div key={item.id} className={`queue-list-item ${item.etat_actuel === 'EN_CONSULT' ? 'current-patient' : ''}`}>
            <div className="ticket-number">N° {item.numero_passage}</div>
            <div className="item-details">
              <div className="item-name">{item.rdv?.patient?.nom?.toUpperCase()} {item.rdv?.patient?.prenom}</div>
              <div className="item-meta">
                <span>Planifié à: {item.rdv?.heure_rdv || '09:00'}</span>
                <span className="dot-divider">&bull;</span>
                <span>Motif: {item.rdv?.motif || 'Consultation'}</span>
              </div>
            </div>
            <div className="item-actions">
              {userRole === 'SECRETAIRE' && item.etat_actuel === 'PRESENT' && (
                <span className="status-tag active">En salle d'attente</span>
              )}
              {userRole === 'SECRETAIRE' && item.etat_actuel === 'EN_ATTENTE' && (
                <button 
                  className="btn btn-primary btn-sm"
                  onClick={() => onStatusChange(item.rdv.id, 'PRESENT')}
                >
                  Marquer Présent
                </button>
              )}

              {userRole === 'MEDECIN' && (item.etat_actuel === 'PRESENT' || item.etat_actuel === 'EN_ATTENTE') && (
                <button 
                  className="btn btn-primary btn-sm"
                  onClick={() => onStatusChange(item.rdv.id, 'EN_CONSULT')}
                >
                  Faire entrer
                </button>
              )}

              {item.etat_actuel === 'EN_CONSULT' && (
                <button 
                  className="btn btn-success btn-sm"
                  onClick={() => onTerminate(item.rdv.id)}
                >
                  Terminer
                </button>
              )}
              {item.etat_actuel === 'TERMINE' && (
                <span className="status-tag success">Terminé</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
