import { X, AlertTriangle } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText = 'Confirmer',
  cancelText = 'Annuler',
  onConfirm,
  onCancel
}: ConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay animate-fade-in"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <div className="glass-panel" style={{ width: '400px', padding: '30px', position: 'relative', textAlign: 'center' }}>
        <button
          className="btn-icon-only"
          style={{ position: 'absolute', top: '15px', right: '15px' }}
          onClick={onCancel}
        >
          <X size={20} />
        </button>
        
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '15px' }}>
          <div style={{ background: '#fee2e2', padding: '12px', borderRadius: '50%', color: '#dc2626' }}>
            <AlertTriangle size={28} />
          </div>
        </div>

        <h2 style={{ marginBottom: '10px', fontSize: '18px', color: '#1e293b' }}>{title}</h2>
        <p className="text-muted" style={{ marginBottom: '25px', fontSize: '14px', lineHeight: '1.5' }}>
          {message}
        </p>

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
          <button className="btn btn-secondary" onClick={onCancel} style={{ flex: 1 }}>
            {cancelText}
          </button>
          <button className="btn btn-primary" onClick={onConfirm} style={{ flex: 1, background: '#ef4444', borderColor: '#ef4444', color: '#fff' }}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
