/**
 * exportLinks.js
 * Client-side export helpers for saved links.
 * Supports CSV, Excel (.xlsx) and PDF.
 * No backend changes required – data comes from the existing /api/links response.
 */

/* ── Shared helpers ───────────────────────────────────────────────── */

/** Build a flat row object from a link document. */
function buildRow(link) {
  return {
    Title: link.title || '',
    URL: link.originalUrl || '',
    Description: link.description || '',
    Category: link.category || 'General',
    Tags: Array.isArray(link.tags) ? link.tags.join(', ') : '',
    Collection: link.collectionId?.name || '',
    Favourite: link.isFavourite ? 'Yes' : 'No',
    'Date Added': link.createdAt
      ? new Date(link.createdAt).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })
      : '',
  };
}

/** Trigger a browser file download. */
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Stamp a filename with today's date. */
function stampedName(base, ext) {
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `${base}_${stamp}.${ext}`;
}

/* ── CSV ──────────────────────────────────────────────────────────── */

/** Escape a single CSV cell value (RFC 4180). */
function csvCell(value) {
  const str = String(value ?? '');
  // Wrap in quotes if the cell contains comma, quote, or newline
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCSV(links) {
  if (!links.length) {
    alert('No links to export.');
    return;
  }

  const rows = links.map(buildRow);
  const headers = Object.keys(rows[0]);

  const lines = [
    headers.map(csvCell).join(','),
    ...rows.map((row) => headers.map((h) => csvCell(row[h])).join(',')),
  ];

  const csvString = lines.join('\r\n');
  const blob = new Blob(['\uFEFF' + csvString], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, stampedName('linknest_links', 'csv'));
}

/* ── Excel ────────────────────────────────────────────────────────── */

export async function exportExcel(links) {
  if (!links.length) {
    alert('No links to export.');
    return;
  }

  // Dynamic import keeps the bundle lean for users who never export
  const XLSX = await import('xlsx');

  const rows = links.map(buildRow);
  const ws = XLSX.utils.json_to_sheet(rows);

  // Set sensible column widths
  ws['!cols'] = [
    { wch: 30 }, // Title
    { wch: 50 }, // URL
    { wch: 40 }, // Description
    { wch: 15 }, // Category
    { wch: 25 }, // Tags
    { wch: 20 }, // Collection
    { wch: 10 }, // Favourite
    { wch: 14 }, // Date Added
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'My Links');

  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, stampedName('linknest_links', 'xlsx'));
}

/* ── PDF ──────────────────────────────────────────────────────────── */

export async function exportPDF(links) {
  if (!links.length) {
    alert('No links to export.');
    return;
  }

  const { default: jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  // Header
  const exportDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  doc.setFontSize(18);
  doc.setTextColor(242, 140, 56); // orange
  doc.text('LinkNest – My Links', 40, 40);

  doc.setFontSize(10);
  doc.setTextColor(119, 119, 119);
  doc.text(`Exported on ${exportDate}  ·  ${links.length} link${links.length !== 1 ? 's' : ''}`, 40, 58);

  const rows = links.map(buildRow);
  const headers = Object.keys(rows[0]);

  autoTable(doc, {
    startY: 72,
    head: [headers],
    body: rows.map((r) => headers.map((h) => r[h])),
    styles: {
      fontSize: 8,
      cellPadding: 4,
      overflow: 'linebreak',
      valign: 'top',
    },
    headStyles: {
      fillColor: [242, 140, 56],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 8,
    },
    alternateRowStyles: { fillColor: [255, 248, 244] },
    columnStyles: {
      1: { cellWidth: 110 }, // URL – wider
      2: { cellWidth: 90 },  // Description
    },
    margin: { left: 40, right: 40 },
    didDrawPage: (data) => {
      // Footer on every page
      const pageCount = doc.internal.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(180, 180, 180);
      doc.text(
        `LinkNest Export  ·  Page ${data.pageNumber} of ${pageCount}`,
        40,
        doc.internal.pageSize.getHeight() - 20
      );
    },
  });

  doc.save(stampedName('linknest_links', 'pdf'));
}
