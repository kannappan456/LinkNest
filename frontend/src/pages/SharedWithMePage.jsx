import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Folder, ArrowRight, LogOut } from 'lucide-react';
import Button from '../components/Button';
import ConfirmDialog from '../components/ConfirmDialog';
import { getColour } from './CollectionsPage';
import { collectionsApi } from '../services/api';

export default function SharedWithMePage() {
  const navigate = useNavigate();

  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [leavingCol, setLeavingCol] = useState(null);
  const [leaving, setLeaving] = useState(false);

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const fetchSharedCollections = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await collectionsApi.getSharedWithMe();
      setCollections(data.collections || []);
    } catch (err) {
      setError(err.message || 'Failed to load shared collections.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSharedCollections();
  }, [fetchSharedCollections]);

  const handleConfirmLeave = async () => {
    if (!leavingCol) return;
    setLeaving(true);
    setError('');
    try {
      await collectionsApi.leaveShared(leavingCol._id);
      setCollections((prev) => prev.filter((c) => c._id !== leavingCol._id));
      setLeavingCol(null);
      showFeedback('You have left the shared collection.');
    } catch (err) {
      setError(err.message || 'Failed to leave collection.');
    } finally {
      setLeaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Shared With Me</h2>
          <p className="page-description">
            Collections that other LinkNest users have shared with you.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      {loading ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
          Loading shared collections…
        </div>
      ) : collections.length === 0 ? (
        <div className="empty-state">
          <Users size={36} />
          <h3>No shared collections yet</h3>
          <p>When someone shares a collection with your LinkNest email, it will appear here.</p>
        </div>
      ) : (
        <div className="collections-grid">
          {collections.map((col) => {
            const c = getColour(col.colour);
            const isEditor = col.permission === 'editor';
            return (
              <div
                key={col._id}
                className="collection-card"
                style={{
                  borderColor: c.border,
                  background: `linear-gradient(160deg, ${c.bg} 0%, #ffffff 55%)`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  <div
                    className="collection-card-icon"
                    style={{
                      background: c.icon,
                      boxShadow: `0 3px 10px ${c.border}`,
                      border: 'none',
                    }}
                  >
                    <Folder size={20} color="#ffffff" />
                  </div>

                  <span
                    className={`badge ${isEditor ? 'badge-accent' : ''}`}
                    style={{ textTransform: 'capitalize' }}
                  >
                    {col.permission}
                  </span>
                </div>

                <div>
                  <p className="collection-card-name">{col.name}</p>
                  {col.description && <p className="collection-card-desc">{col.description}</p>}
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Owner: <strong>{col.owner?.name}</strong> ({col.owner?.email})
                  </div>
                  <span className="collection-card-count" style={{ color: c.icon }}>
                    {col.linkCount} {col.linkCount === 1 ? 'link' : 'links'}
                  </span>
                </div>

                <div className="collection-card-footer">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/shared/${col._id}`)}
                  >
                    Open <ArrowRight size={13} />
                  </Button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => setLeavingCol(col)}
                    title="Leave shared collection"
                    aria-label={`Leave ${col.name}`}
                  >
                    <LogOut size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(leavingCol)}
        title="Leave Shared Collection"
        message={`Are you sure you want to leave "${leavingCol?.name}"? You will lose access unless the owner invites you again.`}
        confirmLabel="Leave"
        loading={leaving}
        onConfirm={handleConfirmLeave}
        onClose={() => setLeavingCol(null)}
      />
    </div>
  );
}
