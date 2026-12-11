import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  ExternalLink,
  Pencil,
  Trash2,
  Folder,
  LogOut,
  Bookmark,
  Shield,
} from 'lucide-react';
import Button from '../components/Button';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { getColour } from './CollectionsPage';
import { collectionsApi, linksApi } from '../services/api';

const DEFAULT_CATEGORIES = ['General', 'Development', 'Study', 'Design', 'Tools', 'Articles', 'Video'];

function isValidUrl(value) {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function SharedCollectionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [collection, setCollection] = useState(null);
  const [owner, setOwner] = useState(null);
  const [role, setRole] = useState('viewer');
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Link add/edit modal (Editor/Owner only)
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [editingLink, setEditingLink] = useState(null);
  const [title, setTitle] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('General');
  const [tagsInput, setTagsInput] = useState('');
  const [formError, setFormError] = useState('');
  const [savingLink, setSavingLink] = useState(false);

  // Remove link dialog (Editor/Owner only)
  const [removingLink, setRemovingLink] = useState(null);
  const [removing, setRemoving] = useState(false);

  // Leave collection dialog (Viewer/Editor)
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const loadCollection = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await collectionsApi.getById(id);
      setCollection(data.collection);
      setOwner(data.owner);
      setRole(data.role);
      setLinks(data.links || []);
    } catch (err) {
      setError(err.message || 'Failed to load shared collection.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCollection();
  }, [loadCollection]);

  const canEdit = role === 'editor' || role === 'owner';

  const openAddLink = () => {
    setEditingLink(null);
    setTitle('');
    setOriginalUrl('');
    setDescription('');
    setCategory('General');
    setTagsInput('');
    setFormError('');
    setLinkModalOpen(true);
  };

  const openEditLink = (link) => {
    setEditingLink(link);
    setTitle(link.title || '');
    setOriginalUrl(link.originalUrl || '');
    setDescription(link.description || '');
    setCategory(link.category || 'General');
    setTagsInput((link.tags || []).join(', '));
    setFormError('');
    setLinkModalOpen(true);
  };

  const handleSaveLink = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!title.trim()) {
      setFormError('Please enter a title for this link.');
      return;
    }
    if (!isValidUrl(originalUrl)) {
      setFormError('Please enter a valid URL starting with http:// or https://');
      return;
    }

    setSavingLink(true);
    try {
      const payload = {
        title: title.trim(),
        originalUrl: originalUrl.trim(),
        description: description.trim(),
        category: category.trim() || 'General',
        tags: tagsInput,
        collectionId: id,
      };

      if (editingLink) {
        await linksApi.update(editingLink._id, payload);
        showFeedback('Link updated.');
      } else {
        await linksApi.create(payload);
        showFeedback('Link added to shared collection.');
      }
      setLinkModalOpen(false);
      loadCollection();
    } catch (err) {
      setFormError(err.message || 'Failed to save link.');
    } finally {
      setSavingLink(false);
    }
  };

  const handleRemoveLink = async () => {
    if (!removingLink) return;
    setRemoving(true);
    try {
      await linksApi.remove(removingLink._id);
      setRemovingLink(null);
      showFeedback('Link removed from shared collection.');
      loadCollection();
    } catch (err) {
      setError(err.message || 'Failed to remove link.');
    } finally {
      setRemoving(false);
    }
  };

  const handleLeave = async () => {
    setLeaving(true);
    try {
      await collectionsApi.leaveShared(id);
      navigate('/shared', { replace: true });
    } catch (err) {
      setError(err.message || 'Failed to leave shared collection.');
      setLeaveModalOpen(false);
    } finally {
      setLeaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
        Loading shared collection…
      </div>
    );
  }

  if (error && !collection) {
    return (
      <div>
        <div className="alert alert-error">{error}</div>
        <Button variant="secondary" onClick={() => navigate('/shared')}>
          <ArrowLeft size={16} /> Back to Shared With Me
        </Button>
      </div>
    );
  }

  const c = getColour(collection?.colour);

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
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
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 className="page-heading">{collection?.name}</h2>
              <span
                className={`badge ${role === 'editor' ? 'badge-accent' : ''}`}
                style={{ textTransform: 'capitalize' }}
              >
                <Shield size={12} />
                {role === 'viewer' ? 'Viewer (Read-only)' : role}
              </span>
            </div>
            <p className="page-description">
              {collection?.description || 'Shared collection'}
              {owner && ` · Owner: ${owner.name} (${owner.email})`}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={() => navigate('/shared')}>
            <ArrowLeft size={15} /> Back
          </Button>
          {canEdit && (
            <Button onClick={openAddLink}>
              <Plus size={16} /> Add Link
            </Button>
          )}
          {role !== 'owner' && (
            <Button
              variant="secondary"
              onClick={() => setLeaveModalOpen(true)}
              style={{ color: 'var(--danger-text)', borderColor: 'var(--danger-border)' }}
            >
              <LogOut size={15} /> Leave
            </Button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      {links.length === 0 ? (
        <div className="empty-state">
          <Bookmark size={32} />
          <h3>No links in this collection yet</h3>
          <p>
            {canEdit
              ? 'Add the first link to start collaborating in this collection.'
              : 'The owner or editors have not added any links yet.'}
          </p>
          {canEdit && (
            <Button onClick={openAddLink}>
              <Plus size={16} /> Add First Link
            </Button>
          )}
        </div>
      ) : (
        <div className="links-grid">
          {links.map((link) => (
            <article key={link._id} className="link-card">
              <div className="link-card-header">
                <div style={{ minWidth: 0 }}>
                  <h3 className="link-card-title">{link.title}</h3>
                  <a
                    href={link.originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-card-url"
                  >
                    <span>{link.originalUrl}</span>
                    <ExternalLink size={13} />
                  </a>
                </div>
              </div>

              {link.description && <p className="link-card-desc">{link.description}</p>}

              <div className="link-card-meta">
                {link.category && <span className="badge badge-accent">{link.category}</span>}
                {link.tags?.map((tag) => (
                  <span key={tag} className="badge">
                    #{tag}
                  </span>
                ))}
              </div>

              <div className="link-card-footer">
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Added {new Date(link.createdAt).toLocaleDateString()}
                  {link.userId?.name ? ` by ${link.userId.name}` : ''}
                </span>

                {canEdit && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => openEditLink(link)}
                      title="Edit link"
                      aria-label="Edit link"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => setRemovingLink(link)}
                      title="Remove from collection"
                      aria-label="Remove from collection"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {canEdit && (
        <>
          <Modal
            isOpen={linkModalOpen}
            title={editingLink ? 'Edit Link in Collection' : 'Add Link to Collection'}
            onClose={() => setLinkModalOpen(false)}
          >
            {formError && <div className="alert alert-error">{formError}</div>}

            <form onSubmit={handleSaveLink}>
              <div className="form-group">
                <label className="form-label" htmlFor="shared-link-title">
                  Title *
                </label>
                <input
                  id="shared-link-title"
                  type="text"
                  className="form-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="shared-link-url">
                  URL *
                </label>
                <input
                  id="shared-link-url"
                  type="url"
                  className="form-input"
                  value={originalUrl}
                  onChange={(e) => setOriginalUrl(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="shared-link-desc">
                  Description
                </label>
                <input
                  id="shared-link-desc"
                  type="text"
                  className="form-input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="form-grid-two">
                <div className="form-group">
                  <label className="form-label" htmlFor="shared-link-category">
                    Category
                  </label>
                  <select
                    id="shared-link-category"
                    className="form-input"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {DEFAULT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="shared-link-tags">
                    Tags
                  </label>
                  <input
                    id="shared-link-tags"
                    type="text"
                    className="form-input"
                    placeholder="react, docs"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <Button variant="secondary" onClick={() => setLinkModalOpen(false)} disabled={savingLink}>
                  Cancel
                </Button>
                <Button type="submit" disabled={savingLink}>
                  {savingLink ? 'Saving…' : editingLink ? 'Save Changes' : 'Add Link'}
                </Button>
              </div>
            </form>
          </Modal>

          <ConfirmDialog
            isOpen={Boolean(removingLink)}
            title="Remove Link"
            message={`Remove "${removingLink?.title}" from this shared collection?`}
            confirmLabel="Remove"
            loading={removing}
            onConfirm={handleRemoveLink}
            onClose={() => setRemovingLink(null)}
          />
        </>
      )}

      <ConfirmDialog
        isOpen={leaveModalOpen}
        title="Leave Shared Collection"
        message={`Are you sure you want to leave "${collection?.name}"?`}
        confirmLabel="Leave"
        loading={leaving}
        onConfirm={handleLeave}
        onClose={() => setLeaveModalOpen(false)}
      />
    </div>
  );
}
