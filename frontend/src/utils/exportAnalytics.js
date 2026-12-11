function csvCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function rowsForReport(report) {
  const summary = report.summary || {};
  const rows = [
    ['LinkNest Analytics Report'],
    ['Generated at (UTC)', new Date().toISOString()],
    ['Date range', report.range?.label || 'Unknown'],
    [],
    ['Summary', 'Value'],
    ['All-time clicks', summary.totalClicks ?? 0],
    ['Clicks in selected range', summary.clicksInRange ?? 0],
    ['Clicks today (UTC)', summary.clicksToday ?? 0],
    ['Active short links', summary.activeShortUrls ?? 0],
    ['Average daily clicks', summary.averageDailyClicks ?? 0],
    ['Unique visitors', 'Not measured'],
    ['QR clicks in selected range', summary.qrClicks ?? 0],
    ['QR share', `${summary.qrClickPercentage ?? 0}%`],
    ['Direct clicks in selected range', summary.directClicks ?? 0],
    ['Direct share', `${summary.directClickPercentage ?? 0}%`],
    ['Unknown-source clicks in selected range', summary.unknownClicks ?? 0],
    ['Unknown-source share', `${summary.unknownClickPercentage ?? 0}%`],
    [],
    ['Daily trends', 'Clicks'],
    ...(report.clicksPerDay || []).map((item) => [item.date, item.clicks]),
    [],
    ['Device breakdown', 'Clicks'],
    ...(report.deviceBreakdown || []).map((item) => [item.label, item.clicks]),
    [],
    ['Browser breakdown', 'Clicks'],
    ...(report.browserBreakdown || []).map((item) => [item.label, item.clicks]),
    [],
    ['Operating system breakdown', 'Clicks'],
    ...(report.operatingSystemBreakdown || []).map((item) => [item.label, item.clicks]),
    [],
    ['Traffic source breakdown', 'Clicks'],
    ...(report.trafficSourceBreakdown || []).map((item) => [item.label, item.clicks]),
    [],
    ['Country', 'City', 'Clicks'],
    ...(report.cityBreakdown || []).map((item) => [item.country || 'Unknown', item.city || 'Unknown', item.clicks]),
    [],
    ['Link performance', 'Short URL', 'Original URL', 'Clicks in selected range', 'All-time clicks', 'Last click (UTC)'],
    ...(report.linkPerformance || []).map((item) => [
      item.title || item.shortCode,
      item.shortLink,
      item.originalUrl,
      item.clicksInRange ?? item.totalClicks ?? 0,
      item.allTimeClicks ?? item.totalClicks ?? 0,
      item.lastClickAt ? new Date(item.lastClickAt).toISOString() : 'Never',
    ]),
  ];
  return rows;
}

export function buildAnalyticsCsv(report) {
  return rowsForReport(report).map((row) => row.map(csvCell).join(',')).join('\r\n');
}

function createFilename(report, extension) {
  const range = String(report.range?.key || 'analytics').replace(/[^a-z0-9_-]/gi, '-');
  return `linknest-analytics-${range}-${new Date().toISOString().slice(0, 10)}.${extension}`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAnalyticsCsv(report) {
  const csv = `\uFEFF${buildAnalyticsCsv(report)}`;
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), createFilename(report, 'csv'));
}

export async function createAnalyticsPdf(report) {
  const jsPdfModule = await import('jspdf');
  const autoTableModule = await import('jspdf-autotable');
  const jsPDF = jsPdfModule.jsPDF || jsPdfModule.default?.jsPDF || jsPdfModule.default;
  const autoTable = autoTableModule.default || autoTableModule.autoTable;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const generatedAt = new Date().toISOString().replace('T', ' ').slice(0, 19);
  doc.setFontSize(18);
  doc.setTextColor(242, 140, 56);
  doc.text('LinkNest Analytics Report', 40, 42);
  doc.setFontSize(10);
  doc.setTextColor(90, 90, 90);
  doc.text(`Generated ${generatedAt} UTC · ${report.range?.label || 'Unknown range'}`, 40, 60);

  autoTable(doc, {
    startY: 76,
    head: [['Metric', 'Value']],
    body: [
      ['All-time clicks', report.summary?.totalClicks ?? 0],
      ['Clicks in selected range', report.summary?.clicksInRange ?? 0],
      ['Clicks today (UTC)', report.summary?.clicksToday ?? 0],
      ['Active short links', report.summary?.activeShortUrls ?? 0],
      ['Average daily clicks', report.summary?.averageDailyClicks ?? 0],
      ['Unique visitors', 'Not measured'],
      ['QR clicks', report.summary?.qrClicks ?? 0],
      ['Direct clicks', report.summary?.directClicks ?? 0],
      ['Unknown-source clicks', report.summary?.unknownClicks ?? 0],
    ],
    theme: 'grid',
    headStyles: { fillColor: [242, 140, 56] },
    margin: { left: 40, right: 40 },
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 18,
    head: [['Daily clicks', 'Count']],
    body: (report.clicksPerDay || []).map((item) => [item.date, item.clicks]),
    theme: 'grid',
    headStyles: { fillColor: [233, 75, 75] },
    margin: { left: 40, right: 40 },
  });

  const breakdowns = [
    ['Devices', report.deviceBreakdown],
    ['Browsers', report.browserBreakdown],
    ['Operating systems', report.operatingSystemBreakdown],
    ['Traffic sources', report.trafficSourceBreakdown],
    ['Countries', report.countryBreakdown],
    ['Cities', (report.cityBreakdown || []).map((item) => ({
      label: `${item.city || 'Unknown'} · ${item.country || 'Unknown'}`,
      clicks: item.clicks,
    }))],
  ];
  for (const [title, items = []] of breakdowns) {
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 16,
      head: [[title, 'Clicks']],
      body: items.map((item) => [item.label || 'Unknown', item.clicks]),
      theme: 'grid',
      headStyles: { fillColor: [246, 190, 69], textColor: [41, 41, 41] },
      margin: { left: 40, right: 40 },
    });
  }

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 16,
    head: [['Link', 'Short URL', 'Destination', 'Range clicks', 'All-time', 'Last click UTC']],
    body: (report.linkPerformance || []).map((item) => [
      item.title || item.shortCode,
      item.shortLink,
      item.originalUrl,
      item.clicksInRange ?? item.totalClicks ?? 0,
      item.allTimeClicks ?? item.totalClicks ?? 0,
      item.lastClickAt ? new Date(item.lastClickAt).toISOString() : 'Never',
    ]),
    theme: 'grid',
    styles: { fontSize: 7, overflow: 'linebreak' },
    headStyles: { fillColor: [242, 140, 56] },
    margin: { left: 40, right: 40 },
  });

  return doc;
}

export async function exportAnalyticsPdf(report) {
  const doc = await createAnalyticsPdf(report);
  doc.save(createFilename(report, 'pdf'));
}
