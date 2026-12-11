import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Replace, Trash2, RotateCcw } from 'lucide-react';
import Button from './Button';
import { collectionsApi } from '../services/api';

const MAX_COVER_SIZE = 5 * 1024 * 1024;
const ALLOWED_COVER_TYPES = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
]);

export function useCollectionCoverImage(collectionId, hasCover) {
  const [imageUrl, setImageUrl] = useState('');

  useEffect(() => {
    if (!collectionId || !hasCover) {
      setImageUrl('');
      return undefined;
    }

    let active = true;
    let objectUrl = '';
    collectionsApi.getCover(collectionId)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setImageUrl(objectUrl);
      })
      .catch(() => {
        if (active) setImageUrl('');
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setImageUrl('');
    };
  }, [collectionId, hasCover]);

  return imageUrl;
}

export default function CollectionCoverField({
  collectionId,
  hasExistingCover = false,
  file,
  onFileChange,
  removeExisting = false,
  onRemoveExisting,
}) {
  const inputRef = useRef(null);
  const [filePreview, setFilePreview] = useState('');
  const [error, setError] = useState('');
  const savedCoverUrl = useCollectionCoverImage(collectionId, hasExistingCover && !removeExisting);

  useEffect(() => {
    if (!file) {
      setFilePreview('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(file);
    setFilePreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const previewUrl = filePreview || savedCoverUrl;

  const selectFile = (event) => {
    const selectedFile = event.target.files?.[0];
    event.target.value = '';
    if (!selectedFile) return;

    const extension = selectedFile.name.slice(selectedFile.name.lastIndexOf('.')).toLowerCase();
    if (ALLOWED_COVER_TYPES.get(extension) !== selectedFile.type) {
      setError('Choose a matching JPG, PNG, or WebP image.');
      return;
    }
    if (selectedFile.size > MAX_COVER_SIZE) {
      setError('Cover images must be 5 MB or smaller.');
      return;
    }

    setError('');
    if (removeExisting) onRemoveExisting(false);
    onFileChange(selectedFile);
  };

  const removeSelected = () => {
    setError('');
    if (file) {
      onFileChange(null);
    } else if (hasExistingCover && !removeExisting) {
      onRemoveExisting(true);
    }
  };

  return (
    <div className="collection-cover-field">
      <div className="collection-cover-field-heading">
        <div>
          <span className="form-label">Cover image <span className="collection-cover-optional">Optional</span></span>
          <p>JPG, PNG or WebP. Up to 5 MB.</p>
        </div>
      </div>

      {removeExisting ? (
        <div className="collection-cover-removed" role="status">
          <span>Current cover will be removed when saved.</span>
          <button type="button" onClick={() => onRemoveExisting(false)}>
            <RotateCcw size={14} /> Keep image
          </button>
        </div>
      ) : previewUrl ? (
        <div className="collection-cover-preview">
          <img src={previewUrl} alt="Collection cover preview" />
          <div className="collection-cover-preview-actions">
            <Button variant="secondary" size="sm" type="button" onClick={() => inputRef.current?.click()}>
              <Replace size={14} /> Change image
            </Button>
            <button type="button" className="icon-btn danger" onClick={removeSelected} title="Remove cover image" aria-label="Remove cover image">
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="collection-cover-upload" onClick={() => inputRef.current?.click()}>
          <ImagePlus size={19} />
          <span>Upload cover image</span>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        onChange={selectFile}
        hidden
      />
      {error && <span className="collection-cover-error" role="alert">{error}</span>}
    </div>
  );
}
