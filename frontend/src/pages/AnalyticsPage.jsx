import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Activity, BarChart3, CalendarDays, Download, ExternalLink, Link2,
  LoaderCircle, MousePointerClick, Percent, QrCode, RefreshCw, TrendingDown, TrendingUp,
} from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import Card from '../components/Card';
import Button from '../components/Button';
import { analyticsApi } from '../services/api';
import { createAnalyticsPdf, exportAnalyticsCsv } from '../utils/exportAnalytics';

const CHART_COLOURS = ['#F28C38', '#E94B4B', '#F6BE45', '#328A69', '#44759E', '#8A6CA8'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const PAGE_SIZE = 20;

function EmptyChart({ children = 'No click data for this date range.' }) {
  return <div className="analytics-empty">{children}</div>;
}

function BreakdownCard({ title, items = [], chart = 'pie', note }) {
  const meaningfulItems = items.filter((item) => item.clicks > 0);
  return (
    <Card title={title} subtitle={note} className="analytics-card">
      {!meaningfulItems.length ? <EmptyChart /> : (
        <div className="analytics-chart-small">
          <ResponsiveContainer width="100%" height="100%">
            {chart === 'bar' ? (
              <BarChart data={meaningfulItems} margin={{ top: 8, right: 12, left: -18, bottom: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#666' }} angle={-20} textAnchor="end" interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#777' }} />
                <Tooltip />
                <Bar dataKey="clicks" fill="#F28C38" radius={[4, 4, 0, 0]} maxBarSize={38} />
              </BarChart>
            ) : (
              <PieChart>
                <Pie data={meaningfulItems} dataKey="clicks" nameKey="label" innerRadius={45} outerRadius={76} paddingAngle={2}>
                  {meaningfulItems.map((item, index) => <Cell key={item.label} fill={CHART_COLOURS[index % CHART_COLOURS.length]} />)}
                </Pie>
                <Tooltip formatter={(value, name) => [value, name]} />
                <Legend verticalAlign="bottom" height={34} wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

function StatTile({ label, value, hint, icon: Icon, tone }) {
  return (
    <div className={`analytics-stat ${tone || ''}`}>
      <div className="analytics-stat-heading"><span>{label}</span><Icon size={17} aria-hidden="true" /></div>
      <strong>{value}</strong>
      <small>{hint}</small>
    </div>
  );
}

function comparisonText(comparison) {
  if (!comparison) return 'Comparison unavailable for all time.';
  if (comparison.direction === 'new') return 'Up from no clicks in the previous period.';
  if (comparison.direction === 'unchanged') return 'No change from the previous period.';
  return `${Math.abs(comparison.changePercent)}% ${comparison.direction} than the previous period.`;
}

export default function AnalyticsPage() {
  const [rangeKey, setRangeKey] = useState('7d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [linkPage, setLinkPage] = useState(1);
  const [detailPage, setDetailPage] = useState(1);
  const [selectedLinkId, setSelectedLinkId] = useState('');
  const [data, setData] = useState(null);
  const [linkData, setLinkData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [linkLoading, setLinkLoading] = useState(false);
  const [exporting, setExporting] = useState('');
  const [error, setError] = useState('');
  const [linkError, setLinkError] = useState('');
  const lastReturnRefresh = useRef(0);

  const getRangeParams = useCallback(() => {
    if (rangeKey !== 'custom') return { range: rangeKey };
    if (!startDate || !endDate || startDate > endDate) return null;
    return { range: 'custom', startDate, endDate };
  }, [rangeKey, startDate, endDate]);

  const fetchAnalytics = useCallback(async () => {
    const rangeParams = getRangeParams();
    if (!rangeParams) {
      setLoading(false);
      if (rangeKey === 'custom' && startDate && endDate && startDate > endDate) setError('Start date must be on or before end date.');
      else if (rangeKey === 'custom' && (!startDate || !endDate)) setError('Choose both a start and end date.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      setData(await analyticsApi.getSummary({ ...rangeParams, page: linkPage, limit: PAGE_SIZE }));
    } catch (requestError) {
      setError(requestError.message || 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [getRangeParams, linkPage, rangeKey, startDate, endDate]);

  useEffect(() => { fetchAnalytics(); }, [fetchAnalytics]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastReturnRefresh.current < 750) return;
      lastReturnRefresh.current = now;
      fetchAnalytics();
    };
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [fetchAnalytics]);

  const fetchLinkAnalytics = useCallback(async () => {
    const rangeParams = getRangeParams();
    if (!selectedLinkId || !rangeParams) {
      setLinkData(null);
      setLinkLoading(false);
      return;
    }
    setLinkLoading(true);
    setLinkError('');
    try {
      setLinkData(await analyticsApi.getLinkAnalytics(selectedLinkId, { ...rangeParams, page: detailPage, limit: 20 }));
    } catch (requestError) {
      setLinkError(requestError.message || 'Unable to load this link’s analytics.');
      setLinkData(null);
    } finally {
      setLinkLoading(false);
    }
  }, [detailPage, getRangeParams, selectedLinkId]);

  useEffect(() => { fetchLinkAnalytics(); }, [fetchLinkAnalytics]);

  const currentReportMatchesRange = data?.range?.key === rangeKey
    && (rangeKey !== 'custom' || (data.range.startDate === startDate && data.range.endDate === endDate));

  const handleExport = async (format) => {
    if (!data || !currentReportMatchesRange) return;
    setExporting(format);
    setError('');
    try {
      const totalPages = data.pagination?.totalPages || 1;
      let exportData = data;
      if (totalPages > 1) {
        const rangeParams = getRangeParams();
        const pages = await Promise.all(Array.from({ length: totalPages }, (_, index) => analyticsApi.getSummary({
          ...rangeParams,
          page: index + 1,
          limit: PAGE_SIZE,
        })));
        exportData = { ...data, linkPerformance: pages.flatMap((page) => page.linkPerformance || []) };
      }
      if (format === 'csv') exportAnalyticsCsv(exportData);
      else {
        const pdf = await createAnalyticsPdf(exportData);
        pdf.save(`linknest-analytics-${rangeKey}-${new Date().toISOString().slice(0, 10)}.pdf`);
      }
    } catch (exportError) {
      setError(exportError.message || `Could not create the ${format.toUpperCase()} report.`);
    } finally {
      setExporting('');
    }
  };

  const handleRangeChange = (event) => {
    setRangeKey(event.target.value);
    setLinkPage(1);
    setDetailPage(1);
    setError('');
  };
  const summary = data?.summary || {};
  const clicksInRange = summary.clicksInRange || 0;
  const linkOptions = data?.linkPerformance || [];
  const exportDisabled = !data || !currentReportMatchesRange || loading || Boolean(exporting);

  return (
    <div className="analytics-page">
      <div className="page-header analytics-page-header">
        <div><h2 className="page-heading">Analytics</h2><p className="page-description">Click activity and audience insights from recorded redirect visits.</p></div>
        <div className="analytics-header-actions">
          <Button variant="secondary" onClick={() => handleExport('csv')} disabled={exportDisabled}>{exporting === 'csv' ? <LoaderCircle size={15} className="analytics-spinner" /> : <Download size={15} />}CSV</Button>
          <Button variant="secondary" onClick={() => handleExport('pdf')} disabled={exportDisabled}>{exporting === 'pdf' ? <LoaderCircle size={15} className="analytics-spinner" /> : <Download size={15} />}PDF</Button>
          <Button variant="secondary" onClick={fetchAnalytics} disabled={loading}><RefreshCw size={15} />{loading ? 'Loading…' : 'Refresh'}</Button>
        </div>
      </div>

      <section className="analytics-filter-bar" aria-label="Analytics filters">
        <label><CalendarDays size={16} aria-hidden="true" /><select className="filter-select" value={rangeKey} onChange={handleRangeChange} aria-label="Date range"><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="custom">Custom range</option><option value="all">All time</option></select></label>
        {rangeKey === 'custom' && <div className="analytics-custom-dates"><label>From <input type="date" value={startDate} max={endDate || new Date().toISOString().slice(0, 10)} onChange={(event) => { setStartDate(event.target.value); setLinkPage(1); setDetailPage(1); }} /></label><label>To <input type="date" value={endDate} min={startDate || undefined} max={new Date().toISOString().slice(0, 10)} onChange={(event) => { setEndDate(event.target.value); setLinkPage(1); setDetailPage(1); }} /></label></div>}
        <span className="analytics-timezone">All date boundaries use UTC.</span>
      </section>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {loading && !data ? <div className="analytics-loading" role="status"><LoaderCircle size={20} className="analytics-spinner" />Loading click analytics…</div> : data && (
        <>
          <div className="analytics-stats-grid">
            <StatTile label="All-time clicks" value={summary.totalClicks ?? 0} hint="Recorded visits" icon={MousePointerClick} tone="orange" />
            <StatTile label="Selected range" value={summary.clicksInRange ?? 0} hint={data.range?.label || 'Selected dates'} icon={Activity} tone="coral" />
            <StatTile label="Clicks today" value={summary.clicksToday ?? 0} hint="UTC calendar day" icon={CalendarDays} tone="yellow" />
            <StatTile label="Active short links" value={summary.activeShortUrls ?? 0} hint="Currently available" icon={Link2} tone="green" />
            <StatTile label="Average daily clicks" value={summary.averageDailyClicks ?? 0} hint="Selected range" icon={BarChart3} tone="coral" />
            <StatTile label="Unique visitors" value="Not measured" hint="No visitor identifier stored" icon={Activity} tone="neutral" />
          </div>

          <div className="analytics-comparison-row"><div className="analytics-comparison-icon">{data.comparison?.direction === 'down' ? <TrendingDown size={18} /> : <TrendingUp size={18} />}</div><div><strong>Period comparison</strong><span>{comparisonText(data.comparison)}</span></div><div className="analytics-comparison-value">{data.comparison?.changePercent == null ? '—' : `${data.comparison.changePercent > 0 ? '+' : ''}${data.comparison.changePercent}%`}</div></div>

          <div className="analytics-chart-grid analytics-chart-grid-main">
            <Card title="Daily click trend" subtitle={data.range?.label || 'Selected range'} className="analytics-card analytics-card-wide">
              {!data.clicksPerDay?.length || !clicksInRange ? <EmptyChart /> : <div className="analytics-chart-large"><ResponsiveContainer width="100%" height="100%"><LineChart data={data.clicksPerDay} margin={{ top: 10, right: 14, left: -14, bottom: 2 }}><CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11, fill: '#777' }} axisLine={{ stroke: '#E8E8E8' }} tickLine={false} minTickGap={20} /><YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#777' }} axisLine={false} tickLine={false} /><Tooltip formatter={(value) => [`${value} clicks`, 'Visits']} /><Line type="monotone" dataKey="clicks" stroke="#F28C38" strokeWidth={3} dot={{ r: 3, fill: '#E94B4B' }} activeDot={{ r: 5 }} /></LineChart></ResponsiveContainer></div>}
            </Card>
            <Card title="QR vs direct" subtitle="Recorded visits in the selected range" className="analytics-card">
              <div className="analytics-qr-summary"><div><QrCode size={17} /><strong>{summary.qrClicks || 0}</strong><span>QR · {summary.qrClickPercentage || 0}%</span></div><div><MousePointerClick size={17} /><strong>{summary.directClicks || 0}</strong><span>Direct · {summary.directClickPercentage || 0}%</span></div><div><Percent size={17} /><strong>{summary.unknownClicks || 0}</strong><span>Unknown · {summary.unknownClickPercentage || 0}%</span></div></div>
              {clicksInRange ? <div className="analytics-chart-small"><ResponsiveContainer width="100%" height="100%"><LineChart data={data.qrDirectClicksPerDay || []} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" vertical={false} /><XAxis dataKey="date" tick={{ fontSize: 9, fill: '#666' }} interval="preserveStartEnd" /><YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#777' }} /><Tooltip /><Legend wrapperStyle={{ fontSize: 10 }} /><Line type="monotone" dataKey="qrClicks" name="QR" stroke="#E94B4B" strokeWidth={2} dot={{ r: 2 }} /><Line type="monotone" dataKey="directClicks" name="Direct" stroke="#F28C38" strokeWidth={2} dot={{ r: 2 }} /><Line type="monotone" dataKey="unknownClicks" name="Unknown" stroke="#777777" strokeWidth={2} dot={{ r: 2 }} /></LineChart></ResponsiveContainer></div> : <EmptyChart />}
            </Card>
          </div>

          <div className="analytics-chart-grid">
            <Card title="Clicks by weekday" subtitle="UTC day of week" className="analytics-card">{clicksInRange ? <div className="analytics-chart-small"><ResponsiveContainer width="100%" height="100%"><BarChart data={WEEKDAYS.map((label) => ({ label: label.slice(0, 3), clicks: data.weekdayDistribution?.find((item) => item.label === label)?.clicks || 0 }))} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 10, fill: '#666' }} /><YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#777' }} /><Tooltip /><Bar dataKey="clicks" fill="#F6BE45" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyChart />}</Card>
            <Card title="Clicks by hour" subtitle="UTC hour of day" className="analytics-card">{clicksInRange ? <div className="analytics-chart-small"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.hourlyDistribution || []} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" vertical={false} /><XAxis dataKey="hour" tick={{ fontSize: 9, fill: '#666' }} interval={2} /><YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#777' }} /><Tooltip labelFormatter={(hour) => `${String(hour).padStart(2, '0')}:00 UTC`} /><Bar dataKey="clicks" fill="#E94B4B" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyChart />}</Card>
            <BreakdownCard title="Traffic source" note="QR attribution is retained; unknown stays unknown." items={data.trafficSourceBreakdown} />
          </div>

          <div className="analytics-chart-grid"><BreakdownCard title="Device type" items={data.deviceBreakdown} /><BreakdownCard title="Browsers" chart="bar" items={data.browserBreakdown} /><BreakdownCard title="Operating systems" chart="bar" items={data.operatingSystemBreakdown} /></div>
          <div className="analytics-chart-grid analytics-chart-grid-geo"><BreakdownCard title="Clicks by country" chart="bar" items={data.countryBreakdown} note="No geolocation provider is configured; visits are Unknown." /><BreakdownCard title="Clicks by city" chart="bar" items={(data.cityBreakdown || []).map((item) => ({ label: `${item.city} · ${item.country}`, clicks: item.clicks }))} note="Location is not inferred from IP addresses." /></div>

          <Card title="Individual link performance" subtitle="Select a link for its detailed period breakdown." className="analytics-card analytics-link-performance">
            <div className="analytics-link-controls"><label htmlFor="analytics-link-select">Short link</label><select id="analytics-link-select" className="filter-select" value={selectedLinkId} onChange={(event) => { setSelectedLinkId(event.target.value); setDetailPage(1); }}><option value="">Select a short link</option>{linkOptions.map((item) => <option key={item._id} value={item._id}>{item.title || item.shortCode}</option>)}</select><span>{data.pagination?.totalItems || 0} links · page {data.pagination?.page || 1} of {Math.max(data.pagination?.totalPages || 1, 1)}</span></div>
            {linkError && <div className="alert alert-error" role="alert">{linkError}</div>}
            {linkLoading ? <div className="analytics-loading"><LoaderCircle size={18} className="analytics-spinner" />Loading link details…</div> : linkData ? (
              <div className="analytics-link-detail">
                <div className="analytics-link-heading"><div><strong>{linkData.link.title || linkData.link.shortCode}</strong><a href={linkData.link.shortLink} target="_blank" rel="noopener noreferrer">{linkData.link.shortLink}<ExternalLink size={12} /></a><span>{linkData.link.originalUrl}</span></div><div className="analytics-link-kpis"><span><strong>{linkData.link.clicksInRange}</strong> selected</span><span><strong>{linkData.link.totalClicks}</strong> all time</span><span><strong>{linkData.summary.qrClicks}</strong> QR</span><span><strong>{linkData.summary.directClicks}</strong> direct</span><span>Last visit <strong>{linkData.link.lastClickAt ? new Date(linkData.link.lastClickAt).toLocaleString() : 'Never'}</strong></span></div></div>
                <div className="analytics-chart-grid analytics-link-breakdowns"><BreakdownCard title="Link devices" items={linkData.deviceBreakdown} /><BreakdownCard title="Link traffic sources" items={linkData.trafficSourceBreakdown} /><BreakdownCard title="Link geography" chart="bar" items={linkData.countryBreakdown} note="Unknown when no provider data exists." /></div>
                <div className="analytics-click-list"><h3>Recent visits</h3>{!linkData.clicks?.length ? <EmptyChart /> : linkData.clicks.map((click) => <div className="analytics-click-row" key={click._id}><span>{new Date(click.clickedAt).toLocaleString()}</span><span>{click.device} · {click.browser} · {click.operatingSystem}</span><span>{click.trafficSource === 'qr' || click.source === 'qr' ? 'QR' : click.trafficSource}</span></div>)}<div className="analytics-pagination"><Button variant="secondary" size="sm" disabled={detailPage <= 1 || linkLoading} onClick={() => setDetailPage((page) => page - 1)}>Previous visits</Button><small>Page {linkData.pagination.page} of {Math.max(linkData.pagination.totalPages, 1)} · {linkData.pagination.totalItems} matching visits</small><Button variant="secondary" size="sm" disabled={detailPage >= linkData.pagination.totalPages || linkLoading} onClick={() => setDetailPage((page) => page + 1)}>Next visits</Button></div></div>
              </div>
            ) : <EmptyChart>{linkOptions.length ? 'Select a short link to inspect its performance.' : 'No shortened links available on this page.'}</EmptyChart>}
            {data.pagination?.totalPages > 1 && <div className="analytics-pagination"><Button variant="secondary" size="sm" disabled={linkPage <= 1 || loading} onClick={() => setLinkPage((page) => page - 1)}>Previous links</Button><span>Page {linkPage} of {data.pagination.totalPages}</span><Button variant="secondary" size="sm" disabled={linkPage >= data.pagination.totalPages || loading} onClick={() => setLinkPage((page) => page + 1)}>Next links</Button></div>}
          </Card>
        </>
      )}
    </div>
  );
}
