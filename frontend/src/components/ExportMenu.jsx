import { useState, useRef, useEffect } from 'react';
import { Download, FileText, FileSpreadsheet, FileDown, ChevronDown, Loader } from 'lucide-react';
import { exportCSV, exportExcel, exportPDF } from '../utils/exportLinks';

/**
 * ExportMenu
 * A dropdown button that offers CSV / Excel / PDF export of the given links array.
 *
 * Props:
 *   links  – array of link objects (from the existing API response)
 *   disabled – optional boolean
 */
export default function ExportMenu({ links = [], disabled = false }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState('');   // 'csv' | 'excel' | 'pdf' | ''
  const [error, setError] = useState('');
  const menuRef = useRef(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  async function run(format) {
    setError('');
    setBusy(format);
    setOpen(false);
    try {
      if (format === 'csv')   await exportCSV(links);
      if (format === 'excel') await exportExcel(links);
      if (format === 'pdf')   await exportPDF(links);
    } catch (err) {
      console.error('Export error:', err);
      setError(`Export failed: ${err.message}`);
    } finally {
      setBusy('');
    }
  }

  const isLoading = Boolean(busy);

  return (
    <div ref={menuRef} style={{ position: 'relative', display: 'inline-block' }}>
      {/* Trigger button */}
      <button
        type="button"
        className="btn btn-secondary btn-md"
        onClick={() => setOpen((v) => !v)}
        disabled={disabled || isLoading}
        aria-haspopup="true"
        aria-expanded={open}
      >
        {isLoading ? (
          <Loader size={15} style={{ animation: 'spin 1s linear infinite' }} />
        ) : (
          <Download size={15} />
        )}
        {isLoading ? `Exporting ${busy.toUpperCase()}…` : 'Export'}
        {!isLoading && <ChevronDown size={13} />}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="export-dropdown" role="menu" aria-label="Export options">
          <button
            type="button"
            className="export-dropdown-item"
            onClick={() => run('csv')}
            role="menuitem"
          >
            <FileText size={16} />
            <div>
              <div className="export-item-label">Export as CSV</div>
              <div className="export-item-desc">Comma-separated values</div>
            </div>
          </button>

          <button
            type="button"
            className="export-dropdown-item"
            onClick={() => run('excel')}
            role="menuitem"
          >
            <FileSpreadsheet size={16} />
            <div>
              <div className="export-item-label">Export as Excel</div>
              <div className="export-item-desc">.xlsx spreadsheet</div>
            </div>
          </button>

          <button
            type="button"
            className="export-dropdown-item"
            onClick={() => run('pdf')}
            role="menuitem"
          >
            <FileDown size={16} />
            <div>
              <div className="export-item-label">Export as PDF</div>
              <div className="export-item-desc">Printable document</div>
            </div>
          </button>
        </div>
      )}

      {/* Inline error (shown below button if export throws) */}
      {error && (
        <div
          className="alert alert-error"
          style={{ position: 'absolute', top: '100%', right: 0, marginTop: 8, whiteSpace: 'nowrap', zIndex: 50 }}
        >
          {error}
          <button
            type="button"
            onClick={() => setError('')}
            style={{ background: 'none', border: 'none', cursor: 'pointer', marginLeft: 8, color: 'inherit' }}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
