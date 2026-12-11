import { ExternalLink, Star, Pencil, Trash2, Folder } from 'lucide-react';

export default function LinkCard({ link, onToggleFavourite, onEdit, onDelete }) {
  return (
    <article className="link-card">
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

        <button
          type="button"
          className={`icon-btn ${link.isFavourite ? 'fav-active' : ''}`}
          onClick={() => onToggleFavourite(link)}
          title={link.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
          aria-label="Toggle favourite"
        >
          <Star size={16} fill={link.isFavourite ? 'currentColor' : 'none'} />
        </button>
      </div>

      {link.description && <p className="link-card-desc">{link.description}</p>}

      <div className="link-card-meta">
        {link.category && <span className="badge badge-accent">{link.category}</span>}
        {link.collectionId?.name && (
          <span className="badge">
            <Folder size={12} />
            {link.collectionId.name}
          </span>
        )}
        {link.tags?.map((tag) => (
          <span key={tag} className="badge">
            #{tag}
          </span>
        ))}
      </div>

      <div className="link-card-footer">
        <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
          Added {new Date(link.createdAt).toLocaleDateString()}
        </span>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className="icon-btn"
            onClick={() => onEdit(link)}
            title="Edit link"
            aria-label="Edit link"
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            onClick={() => onDelete(link)}
            title="Delete link"
            aria-label="Delete link"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
