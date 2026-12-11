import { useState, useEffect, useCallback } from 'react';
import { UserPlus, Trash2, Users } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import { collectionsApi } from '../services/api';

export default function ShareCollectionModal({ isOpen, collection, onClose, onUpdated }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [permission, setPermission] = useState('viewer');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadMembers = useCallback(async () => {
    if (!collection?._id) return;
    setLoading(true);
    setError('');
    try {
      const data = await collectionsApi.getShares(collection._id);
      setMembers(data.members || []);
    } catch (err) {
      setError(err.message || 'Failed to load shared members.');
    } finally {
      setLoading(false);
    }
  }, [collection?._id]);

  useEffect(() => {
    if (isOpen && collection?._id) {
      setEmail('');
      setPermission('viewer');
      setFeedback('');
      setError('');
      loadMembers();
    }
  }, [isOpen, collection?._id, loadMembers]);

  const handleInvite = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await collectionsApi.invite(collection._id, {
        email: trimmedEmail,
        permission,
      });
      setMembers((prev) => [res.member, ...prev]);
      setEmail('');
      setPermission('viewer');
      setFeedback(res.message || 'Invitation sent.');
      if (onUpdated) onUpdated();
    } catch (err) {
      setError(err.message || 'Failed to share collection.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePermissionChange = async (shareId, nextPermission) => {
    setError('');
    setFeedback('');
    setBusyId(shareId);
    try {
      const res = await collectionsApi.updateSharePermission(
        collection._id,
        shareId,
        nextPermission
      );
      setMembers((prev) => prev.map((m) => (m._id === shareId ? res.member : m)));
      setFeedback('Permission updated.');
    } catch (err) {
      setError(err.message || 'Failed to update permission.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (shareId) => {
    setError('');
    setFeedback('');
    setBusyId(shareId);
    try {
      await collectionsApi.revokeShare(collection._id, shareId);
      setMembers((prev) => prev.filter((m) => m._id !== shareId));
      setFeedback('Access revoked.');
      if (onUpdated) onUpdated();
    } catch (err) {
      setError(err.message || 'Failed to revoke access.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title={collection ? `Share "${collection.name}"` : 'Share Collection'}
      onClose={onClose}
    >
      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <form onSubmit={handleInvite} style={{ marginBottom: '20px' }}>
        <div className="form-group">
          <label className="form-label" htmlFor="share-invite-email">
            Invite LinkNest user by email
          </label>
          <input
            id="share-invite-email"
            type="email"
            className="form-input"
            placeholder="colleague@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            className="filter-select"
            value={permission}
            onChange={(e) => setPermission(e.target.value)}
            aria-label="Permission level"
            style={{ flex: '1 1 140px' }}
          >
            <option value="viewer">Viewer (Read only)</option>
            <option value="editor">Editor (Can manage links)</option>
          </select>

          <Button type="submit" disabled={submitting}>
            <UserPlus size={15} />
            {submitting ? 'Inviting…' : 'Invite'}
          </Button>
        </div>
      </form>

      <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.84rem',
            fontWeight: 600,
            color: 'var(--text-secondary)',
            marginBottom: '10px',
          }}
        >
          <Users size={15} />
          <span>Shared With ({members.length})</span>
        </div>

        {loading ? (
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Loading members…
          </p>
        ) : members.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            This collection is private. Invite a registered user above to collaborate.
          </p>
        ) : (
          <ul className="info-list">
            {members.map((member) => (
              <li key={member._id} className="info-row" style={{ gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0, flex: '1 1 160px' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                    {member.user?.name || 'Unknown User'}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {member.user?.email}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <select
                    className="filter-select"
                    value={member.permission}
                    disabled={busyId === member._id}
                    onChange={(e) => handlePermissionChange(member._id, e.target.value)}
                    aria-label={`Change permission for ${member.user?.email}`}
                    style={{ minWidth: '108px', padding: '6px 10px', fontSize: '0.82rem' }}
                  >
                    <option value="viewer">Viewer</option>
                    <option value="editor">Editor</option>
                  </select>

                  <button
                    type="button"
                    className="icon-btn danger"
                    disabled={busyId === member._id}
                    onClick={() => handleRevoke(member._id)}
                    title="Revoke access"
                    aria-label={`Revoke access for ${member.user?.email}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
