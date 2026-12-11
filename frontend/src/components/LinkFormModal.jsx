import { useState, useEffect } from 'react';
import Modal from './Modal';
import Button from './Button';

const DEFAULT_CATEGORIES = ['General', 'Development', 'Study', 'Design', 'Tools', 'Articles', 'Video'];

function isValidUrl(value) {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function LinkFormModal({
  isOpen,
  initialLink = null,
  collections = [],
  onSubmit,
  onClose,
}) {
  const [title, setTitle] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('General');
  const [tagsInput, setTagsInput] = useState('');
  const [collectionId, setCollectionId] = useState('');
  const [isFavourite, setIsFavourite] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setError('');
      if (initialLink) {
        setTitle(initialLink.title || '');
        setOriginalUrl(initialLink.originalUrl || '');
        setDescription(initialLink.description || '');
        setCategory(initialLink.category || 'General');
        setTagsInput((initialLink.tags || []).join(', '));
        setCollectionId(initialLink.collectionId?._id || initialLink.collectionId || '');
        setIsFavourite(Boolean(initialLink.isFavourite));
      } else {
        setTitle('');
        setOriginalUrl('');
        setDescription('');
        setCategory('General');
        setTagsInput('');
        setCollectionId('');
        setIsFavourite(false);
      }
    }
  }, [isOpen, initialLink]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Please enter a title for this link.');
      return;
    }

    if (!isValidUrl(originalUrl)) {
      setError('Please enter a valid URL starting with http:// or https://');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        originalUrl: originalUrl.trim(),
        description: description.trim(),
        category: category.trim() || 'General',
        tags: tagsInput,
        collectionId: collectionId || null,
        isFavourite,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title={initialLink ? 'Edit Saved Link' : 'Add New Link'}
      onClose={onClose}
    >
      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="link-title">
            Title *
          </label>
          <input
            id="link-title"
            type="text"
            className="form-input"
            placeholder="e.g. React Official Documentation"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="link-url">
            URL *
          </label>
          <input
            id="link-url"
            type="url"
            className="form-input"
            placeholder="https://react.dev"
            value={originalUrl}
            onChange={(e) => setOriginalUrl(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="link-desc">
            Description
          </label>
          <input
            id="link-desc"
            type="text"
            className="form-input"
            placeholder="Optional short note about this link"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="form-grid-two">
          <div className="form-group">
            <label className="form-label" htmlFor="link-category">
              Category
            </label>
            <select
              id="link-category"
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
            <label className="form-label" htmlFor="link-collection">
              Collection (Optional)
            </label>
            <select
              id="link-collection"
              className="form-input"
              value={collectionId}
              onChange={(e) => setCollectionId(e.target.value)}
            >
              <option value="">No collection</option>
              {collections.map((col) => (
                <option key={col._id} value={col._id}>
                  {col.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="link-tags">
            Tags (comma separated)
          </label>
          <input
            id="link-tags"
            type="text"
            className="form-input"
            placeholder="e.g. react, frontend, docs"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
          />
        </div>

        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.88rem',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={isFavourite}
            onChange={(e) => setIsFavourite(e.target.checked)}
          />
          Mark as favourite
        </label>

        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving...' : initialLink ? 'Save Changes' : 'Add Link'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
