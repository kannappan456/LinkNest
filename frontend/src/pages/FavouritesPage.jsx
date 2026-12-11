import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Star, Search } from 'lucide-react';
import Button from '../components/Button';
import LinkCard from '../components/LinkCard';
import LinkFormModal from '../components/LinkFormModal';
import ConfirmDialog from '../components/ConfirmDialog';
import { linksApi, collectionsApi } from '../services/api';

export default function FavouritesPage() {
  const navigate = useNavigate();

  const [links, setLinks] = useState([]);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');

  const [editingLink, setEditingLink] = useState(null);
  const [deletingLink, setDeletingLink] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const fetchFavourites = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await linksApi.getAll({
        favourite: 'true',
        search,
        sort,
      });
      setLinks(data.links || []);
    } catch (err) {
      setError(err.message || 'Failed to load favourite links.');
    } finally {
      setLoading(false);
    }
  }, [search, sort]);

  useEffect(() => {
    collectionsApi
      .getAll()
      .then((res) => setCollections(res.collections || []))
      .catch((err) => setError((prev) => prev || err.message || 'Failed to load collections.'));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchFavourites();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchFavourites]);

  const handleToggleFavourite = async (link) => {
    try {
      const res = await linksApi.toggleFavourite(link._id);
      if (!res.link.isFavourite) {
        setLinks((prev) => prev.filter((item) => item._id !== link._id));
      }
      showFeedback(res.message);
    } catch (err) {
      setError(err.message || 'Failed to update favourite.');
    }
  };

  const handleSaveEdit = async (payload) => {
    if (!editingLink) return;
    await linksApi.update(editingLink._id, payload);
    setEditingLink(null);
    showFeedback('Link updated.');
    fetchFavourites();
  };

  const handleConfirmDelete = async () => {
    if (!deletingLink) return;
    setDeleteLoading(true);
    try {
      await linksApi.remove(deletingLink._id);
      setDeletingLink(null);
      showFeedback('Link deleted.');
      fetchFavourites();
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
          <h2 className="page-heading">Favourites</h2>
          <p className="page-description">
            Quick access to your starred and most important links.
          </p>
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
            placeholder="Search favourite links..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="filter-select"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort favourites"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
        </select>
      </div>

      {loading ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
          Loading favourites...
        </div>
      ) : links.length === 0 ? (
        <div className="empty-state">
          <Star size={32} />
          <h3>No favourite links yet</h3>
          <p>
            Star any link from My Links to keep it pinned here for quick access.
          </p>
          <Button variant="secondary" onClick={() => navigate('/links')}>
            Go to My Links
          </Button>
        </div>
      ) : (
        <div className="links-grid">
          {links.map((link) => (
            <LinkCard
              key={link._id}
              link={link}
              onToggleFavourite={handleToggleFavourite}
              onEdit={(item) => setEditingLink(item)}
              onDelete={(item) => setDeletingLink(item)}
            />
          ))}
        </div>
      )}

      <LinkFormModal
        isOpen={Boolean(editingLink)}
        initialLink={editingLink}
        collections={collections}
        onSubmit={handleSaveEdit}
        onClose={() => setEditingLink(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingLink)}
        title="Delete Link"
        message={`Are you sure you want to delete "${deletingLink?.title}"?`}
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingLink(null)}
      />
    </div>
  );
}
