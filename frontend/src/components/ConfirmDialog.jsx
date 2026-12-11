import Modal from './Modal';
import Button from './Button';

export default function ConfirmDialog({
  isOpen,
  title = 'Confirm Action',
  message,
  confirmLabel = 'Delete',
  loading = false,
  onConfirm,
  onClose,
}) {
  return (
    <Modal isOpen={isOpen} title={title} onClose={onClose}>
      <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
        {message}
      </p>
      <div className="modal-actions">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          onClick={onConfirm}
          disabled={loading}
          style={{ backgroundColor: 'var(--danger-text)', color: '#ffffff' }}
        >
          {loading ? 'Deleting...' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
