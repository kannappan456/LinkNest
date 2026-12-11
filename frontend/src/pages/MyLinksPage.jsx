import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Bookmark } from 'lucide-react';
import Button from '../components/Button';
import LinkCard from '../components/LinkCard';
import LinkFormModal from '../components/LinkFormModal';
import ConfirmDialog from '../components/ConfirmDialog';
import ExportMenu from '../components/ExportMenu';
import { linksApi, collectionsApi } from '../services/api';

export default function MyLinksPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCollection = searchParams.get('collectionId') || '';

  const [links, setLinks] = useState([]);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [tag, setTag] = useState('all');
  const [collectionId, setCollectionId] = useState(initialCollection);
  const [sort, setSort] = useState('newest');

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingLink, setEditingLink] = useState(null);
  const [deletingLink, setDeletingLink] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchCollections = useCallback(async () => {
    try {
      const data = await collectionsApi.getAll();
      setCollections(data.collections || []);
    } catch (err) {
      setError((prev) => prev || err.message || 'Failed to load collections.');
    }
  }, []);

  const fetchLinks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await linksApi.getAll({
        search,
        category,
        tag,
        collectionId,
        sort,
      });
      setLinks(data.links || []);
    } catch (err) {
      setError(err.message || 'Failed to load links.');
    } finally {
      setLoading(false);
    }
  }, [search, category, tag, collectionId, sort]);

  useEffect(() => {
    fetchCollections();
  }, [fetchCollections]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLinks();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchLinks]);

  const availableCategories = useMemo(() => {
    const set = new Set(['General', 'Development', 'Study', 'Design', 'Tools', 'Articles', 'Video']);
    links.forEach((l) => l.category && set.add(l.category));
    return Array.from(set);
  }, [links]);

  const availableTags = useMemo(() => {
    const set = new Set();
    links.forEach((l) => (l.tags || []).forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [links]);

  const showFeedback = (message) => {
    setFeedback(message);
    setTimeout(() => setFeedback(''), 3500);
  };

  const handleCollectionChange = (value) => {
    setCollectionId(value);
    if (value) {
      setSearchParams({ collectionId: value });
    } else {
      setSearchParams({});
    }
  };

  const handleSaveLink = async (payload) => {
    if (editingLink) {
      await linksApi.update(editingLink._id, payload);
      showFeedback('Link updated successfully.');
    } else {
      await linksApi.create(payload);
      showFeedback('New link saved to LinkVault.');
    }
    setEditingLink(null);
    fetchLinks();
    fetchCollections();
  };

  const handleToggleFavourite = async (link) => {
    try {
      const res = await linksApi.toggleFavourite(link._id);
      setLinks((prev) => prev.map((item) => (item._id === link._id ? res.link : item)));
      showFeedback(res.message);
    } catch (err) {
      setError(err.message || 'Failed to update favourite status.');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingLink) return;
    setDeleteLoading(true);
    try {
      await linksApi.remove(deletingLink._id);
      setDeletingLink(null);
      showFeedback('Link deleted.');
      fetchLinks();
      fetchCollections();
    } catch (err) {
      setError(err.message || 'Failed to delete link.');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">My Links</h2>
          <p className="page-description">
            Save, search, filter, and organise your useful web links in LinkVault.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <ExportMenu links={links} disabled={loading} />
          <Button
            onClick={() => {
              setEditingLink(null);
              setFormModalOpen(true);
            }}
          >
            <Plus size={16} />
            Add Link
          </Button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} className="search-box-icon" />
          <input
            type="text"
            className="form-input search-input"
            placeholder="Search by title or URL..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="filter-select"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
        >
          <option value="all">All Categories</option>
          {availableCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          aria-label="Filter by tag"
        >
          <option value="all">All Tags</option>
          {availableTags.map((t) => (
            <option key={t} value={t}>
              #{t}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          value={collectionId}
          onChange={(e) => handleCollectionChange(e.target.value)}
          aria-label="Filter by collection"
        >
          <option value="">All Collections</option>
          <option value="none">Uncollected</option>
          {collections.map((col) => (
            <option key={col._id} value={col._id}>
              {col.name}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort links"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
        </select>
      </div>

      {loading ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
          Loading your links...
        </div>
      ) : links.length === 0 ? (
        <div className="empty-state">
          <Bookmark size={32} />
          <h3>No links found</h3>
          <p>
            {search || category !== 'all' || tag !== 'all' || collectionId
              ? 'Try adjusting your search or filter criteria.'
              : 'Save your first website link to start building your LinkVault.'}
          </p>
          <Button
            onClick={() => {
              setEditingLink(null);
              setFormModalOpen(true);
            }}
          >
            <Plus size={16} />
            Add Your First Link
          </Button>
        </div>
      ) : (
        <div className="links-grid">
          {links.map((link) => (
            <LinkCard
              key={link._id}
              link={link}
              onToggleFavourite={handleToggleFavourite}
              onEdit={(item) => {
                setEditingLink(item);
                setFormModalOpen(true);
              }}
              onDelete={(item) => setDeletingLink(item)}
            />
          ))}
        </div>
      )}

      <LinkFormModal
        isOpen={formModalOpen}
        initialLink={editingLink}
        collections={collections}
        onSubmit={handleSaveLink}
        onClose={() => {
          setFormModalOpen(false);
          setEditingLink(null);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingLink)}
        title="Delete Link"
        message={`Are you sure you want to delete "${deletingLink?.title}"? This cannot be undone.`}
        loading={deleteLoading}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeletingLink(null)}
      />
    </div>
  );
}
