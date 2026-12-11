import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderPlus, FolderKanban, Pencil, Trash2, ArrowRight, Folder, Share2 } from 'lucide-react';
import Button from '../components/Button';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ShareCollectionModal from '../components/ShareCollectionModal';
import CollectionCoverField, { useCollectionCoverImage } from '../components/CollectionCoverField';
import { collectionsApi } from '../services/api';

/* ── Colour palette definition ─────────────────────────────────── */
export const COLOUR_PALETTE = [
  { key: 'orange',   label: 'Orange',   bg: '#FFF1E6', icon: '#F28C38', border: 'rgba(242,140,56,0.35)' },
  { key: 'coral',    label: 'Coral',    bg: '#FFF0F0', icon: '#E94B4B', border: 'rgba(233,75,75,0.35)' },
  { key: 'yellow',   label: 'Yellow',   bg: '#FFFBEC', icon: '#E0A820', border: 'rgba(246,190,69,0.40)' },
  { key: 'purple',   label: 'Purple',   bg: '#F5F0FF', icon: '#7C3AED', border: 'rgba(124,58,237,0.30)' },
  { key: 'blue',     label: 'Blue',     bg: '#EFF6FF', icon: '#2563EB', border: 'rgba(37,99,235,0.28)' },
  { key: 'green',    label: 'Green',    bg: '#F0FDF4', icon: '#16A34A', border: 'rgba(22,163,74,0.28)' },
  { key: 'pink',     label: 'Pink',     bg: '#FDF2F8', icon: '#DB2777', border: 'rgba(219,39,119,0.28)' },
  { key: 'teal',     label: 'Teal',     bg: '#F0FDFA', icon: '#0D9488', border: 'rgba(13,148,136,0.28)' },
  { key: 'lavender', label: 'Lavender', bg: '#F8F5FF', icon: '#9B86E8', border: 'rgba(155,134,232,0.35)' },
  { key: 'grey',     label: 'Grey',     bg: '#F7F7F7', icon: '#777777', border: 'rgba(100,100,100,0.22)' },
];

export function getColour(key) {
  return COLOUR_PALETTE.find((c) => c.key === key) || COLOUR_PALETTE[0];
}

function makeCollectionFormData({ name, description, colour, coverFile, removeCoverImage = false }) {
  const formData = new FormData();
  formData.append('name', name);
  formData.append('description', description);
  formData.append('colour', colour);
  if (coverFile) formData.append('coverImage', coverFile);
  if (removeCoverImage) formData.append('removeCoverImage', 'true');
  return formData;
}

function CollectionCover({ collection }) {
  const imageUrl = useCollectionCoverImage(collection._id, Boolean(collection.coverImage));
  if (!imageUrl) return null;
  return <img className="collection-cover-image" src={imageUrl} alt="" aria-hidden="true" />;
}

/* ── Colour picker component ───────────────────────────────────── */
function ColourPicker({ value, onChange }) {
  return (
    <div>
      <div className="form-label" style={{ marginBottom: 8 }}>Folder colour</div>
      <div className="colour-picker-grid">
        {COLOUR_PALETTE.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => onChange(c.key)}
            title={c.label}
            aria-label={c.label}
            className={`colour-swatch${value === c.key ? ' selected' : ''}`}
            style={{ '--swatch-color': c.icon }}
          />
        ))}
      </div>
    </div>
  );
}

export default function CollectionsPage() {
  const navigate = useNavigate();

  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  /* Create form state */
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [colour, setColour] = useState('orange');
  const [coverFile, setCoverFile] = useState(null);
  const [creating, setCreating] = useState(false);

  /* Edit modal state */
  const [editingCol, setEditingCol] = useState(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editColour, setEditColour] = useState('orange');
  const [editCoverFile, setEditCoverFile] = useState(null);
  const [removeEditCover, setRemoveEditCover] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  /* Delete dialog state */
  const [deletingCol, setDeletingCol] = useState(null);
  const [deleting, setDeleting] = useState(false);

  /* Share modal state */
  const [sharingCol, setSharingCol] = useState(null);

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const fetchCollections = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await collectionsApi.getAll();
      setCollections(data.collections || []);
    } catch (err) {
      setError(err.message || 'Failed to load collections.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchCollections(); }, [fetchCollections]);

  /* ── Create ── */
  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) { setError('Please enter a collection name.'); return; }
    setCreating(true);
    try {
      await collectionsApi.create(makeCollectionFormData({
        name: name.trim(),
        description: description.trim(),
        colour,
        coverFile,
      }));
      setName('');
      setDescription('');
      setColour('orange');
      setCoverFile(null);
      setShowCreateForm(false);
      showFeedback('Collection created.');
      fetchCollections();
    } catch (err) {
      setError(err.message || 'Failed to create collection.');
    } finally {
      setCreating(false);
    }
  };

  /* ── Edit ── */
  const openEditModal = (col) => {
    setEditingCol(col);
    setEditName(col.name);
    setEditDescription(col.description || '');
    setEditColour(col.colour || 'orange');
    setEditCoverFile(null);
    setRemoveEditCover(false);
    setError('');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingCol) return;
    setError('');
    if (!editName.trim()) { setError('Collection name cannot be empty.'); return; }
    setSavingEdit(true);
    try {
      await collectionsApi.update(editingCol._id, makeCollectionFormData({
        name: editName.trim(),
        description: editDescription.trim(),
        colour: editColour,
        coverFile: editCoverFile,
        removeCoverImage: removeEditCover,
      }));
      setEditingCol(null);
      setEditCoverFile(null);
      setRemoveEditCover(false);
      showFeedback('Collection updated.');
      fetchCollections();
    } catch (err) {
      setError(err.message || 'Failed to update collection.');
    } finally {
      setSavingEdit(false);
    }
  };

  /* ── Delete ── */
  const handleConfirmDelete = async () => {
    if (!deletingCol) return;
    setDeleting(true);
    try {
      await collectionsApi.remove(deletingCol._id);
      setDeletingCol(null);
      showFeedback('Collection deleted. Links inside were kept in My Links.');
      fetchCollections();
    } catch (err) {
      setError(err.message || 'Failed to delete collection.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Collections</h2>
          <p className="page-description">Organise your saved links into topic-based folders.</p>
        </div>
        <Button onClick={() => setShowCreateForm(true)}>
          <FolderPlus size={16} />
          New Collection
        </Button>
      </div>

      {error    && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      {loading ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
          Loading collections…
        </div>
      ) : collections.length === 0 ? (
        <div className="empty-state">
          <FolderKanban size={36} />
          <h3>No collections yet</h3>
          <p>Create your first collection to start organising your links by topic or project.</p>
          <Button onClick={() => setShowCreateForm(true)}>
            <FolderPlus size={16} />
            Create a Collection
          </Button>
        </div>
      ) : (
        <div className="collections-grid">
          {collections.map((col) => {
            const c = getColour(col.colour);
            return (
              <div
                key={col._id}
                className={`collection-card${col.coverImage ? ' has-cover' : ''}`}
                style={{
                  borderColor: c.border,
                  background: `linear-gradient(160deg, ${c.bg} 0%, #ffffff 55%)`,
                  '--collection-cover-fade': c.bg,
                }}
              >
                {col.coverImage && (
                  <div className="collection-cover-visual" aria-hidden="true">
                    <CollectionCover collection={col} />
                  </div>
                )}
                {/* Colour icon */}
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

                <div className="collection-card-details">
                  <p className="collection-card-name">{col.name}</p>
                  {col.description && <p className="collection-card-desc">{col.description}</p>}
                  <span className="collection-card-count" style={{ color: c.icon }}>
                    {col.linkCount} {col.linkCount === 1 ? 'link' : 'links'}
                    {col.shareCount > 0 && ` · Shared (${col.shareCount})`}
                  </span>
                </div>

                <div className="collection-card-footer">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/links?collectionId=${col._id}`)}
                  >
                    View Links <ArrowRight size={13} />
                  </Button>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setSharingCol(col)}
                      title="Share collection"
                      aria-label="Share collection"
                    >
                      <Share2 size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => openEditModal(col)}
                      title="Edit collection"
                      aria-label="Edit collection"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => setDeletingCol(col)}
                      title="Delete collection"
                      aria-label="Delete collection"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Create collection modal ── */}
      <Modal
        isOpen={showCreateForm}
        title="Create New Collection"
        onClose={() => {
          setShowCreateForm(false);
          setName('');
          setDescription('');
          setColour('orange');
          setCoverFile(null);
          setError('');
        }}
      >
        <form onSubmit={handleCreate}>
          <div className="form-group">
            <label className="form-label" htmlFor="col-name">Collection Name *</label>
            <input
              id="col-name"
              type="text"
              className="form-input"
              placeholder="e.g. Semester 6 Research"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="col-desc">Description</label>
            <input
              id="col-desc"
              type="text"
              className="form-input"
              placeholder="Optional short description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="form-group">
            <ColourPicker value={colour} onChange={setColour} />
          </div>

          <div className="form-group">
            <CollectionCoverField
              file={coverFile}
              onFileChange={setCoverFile}
            />
          </div>

          <div className="modal-actions">
            <Button
              variant="secondary"
              type="button"
              onClick={() => {
                setShowCreateForm(false);
                setName('');
                setDescription('');
                setColour('orange');
                setCoverFile(null);
              }}
              disabled={creating}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              <FolderPlus size={15} />
              {creating ? 'Creating…' : 'Create Collection'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Edit collection modal ── */}
      <Modal
        isOpen={Boolean(editingCol)}
        title="Edit Collection"
        onClose={() => setEditingCol(null)}
      >
        <form onSubmit={handleSaveEdit}>
          <div className="form-group">
            <label className="form-label" htmlFor="edit-col-name">Collection Name *</label>
            <input
              id="edit-col-name"
              type="text"
              className="form-input"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="edit-col-desc">Description</label>
            <input
              id="edit-col-desc"
              type="text"
              className="form-input"
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
            />
          </div>

          <div className="form-group">
            <ColourPicker value={editColour} onChange={setEditColour} />
          </div>

          <div className="form-group">
            <CollectionCoverField
              collectionId={editingCol?._id}
              hasExistingCover={Boolean(editingCol?.coverImage)}
              file={editCoverFile}
              onFileChange={setEditCoverFile}
              removeExisting={removeEditCover}
              onRemoveExisting={setRemoveEditCover}
            />
          </div>

          <div className="modal-actions">
            <Button variant="secondary" type="button" onClick={() => setEditingCol(null)} disabled={savingEdit}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingEdit}>
              {savingEdit ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingCol)}
        title="Delete Collection"
        message={`Delete "${deletingCol?.name}"? Any links inside will remain safe in My Links.`}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingCol(null)}
      />

      <ShareCollectionModal
        isOpen={Boolean(sharingCol)}
        collection={sharingCol}
        onClose={() => setSharingCol(null)}
        onUpdated={fetchCollections}
      />
    </div>
  );
}
