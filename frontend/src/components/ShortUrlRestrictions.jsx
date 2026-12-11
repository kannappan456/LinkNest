import { ChevronDown, LockKeyhole, MousePointerClick, Timer } from 'lucide-react';

export function toLocalDateTimeValue(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

export function toUtcExpiration(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export default function ShortUrlRestrictions({
  value,
  onChange,
  existingPasswordProtected = false,
  defaultOpen = false,
}) {
  const setField = (field, nextValue) => onChange({ ...value, [field]: nextValue });
  const now = new Date();
  const minimumDateTime = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);

  return (
    <details className="shorturl-advanced" open={defaultOpen || undefined}>
      <summary>
        <span className="shorturl-advanced-title">Advanced settings</span>
        <span className="shorturl-advanced-hint">Expiration, password and click limit</span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="shorturl-advanced-content">
        <div className="form-group">
          <label className="form-label" htmlFor="shorturl-expires-at">
            <Timer size={14} /> Expiration date and time
          </label>
          <input
            id="shorturl-expires-at"
            type="datetime-local"
            className="form-input"
            min={minimumDateTime}
            value={value.expiresAt}
            onChange={(event) => setField('expiresAt', event.target.value)}
          />
          <span className="shorturl-field-hint">Leave empty for a link that does not expire. Time is saved in UTC.</span>
        </div>

        <div className="shorturl-restriction-block">
          <label className="shorturl-toggle-row">
            <input
              type="checkbox"
              checked={value.passwordProtected}
              onChange={(event) => onChange({
                ...value,
                passwordProtected: event.target.checked,
                password: event.target.checked ? value.password : '',
              })}
            />
            <span className="shorturl-toggle-icon"><LockKeyhole size={15} /></span>
            <span>
              <strong>Password protection</strong>
              <small>Visitors must unlock the link before it redirects.</small>
            </span>
          </label>
          {value.passwordProtected && (
            <div className="form-group shorturl-password-field">
              <label className="form-label" htmlFor="shorturl-password">
                {existingPasswordProtected ? 'Set a new password' : 'Link password'}
              </label>
              <input
                id="shorturl-password"
                type="password"
                className="form-input"
                value={value.password}
                onChange={(event) => setField('password', event.target.value)}
                placeholder={existingPasswordProtected ? 'Leave blank to keep current password' : 'At least 8 characters'}
                minLength={existingPasswordProtected ? undefined : 8}
                maxLength={72}
                autoComplete="new-password"
                required={!existingPasswordProtected}
              />
              <span className="shorturl-field-hint">8–72 characters. Your password is stored as a one-way hash.</span>
            </div>
          )}
        </div>

        <div className="form-group shorturl-limit-field">
          <label className="form-label" htmlFor="shorturl-max-clicks">
            <MousePointerClick size={14} /> Maximum successful clicks
          </label>
          <input
            id="shorturl-max-clicks"
            type="number"
            className="form-input"
            min="1"
            step="1"
            inputMode="numeric"
            value={value.maxClicks}
            onChange={(event) => setField('maxClicks', event.target.value)}
            placeholder="No limit"
          />
          <div className="shorturl-limit-presets" aria-label="Common click limits">
            {[10, 50, 100, 500].map((limit) => (
              <button key={limit} type="button" onClick={() => setField('maxClicks', String(limit))}>
                {limit}
              </button>
            ))}
            {value.maxClicks && <button type="button" onClick={() => setField('maxClicks', '')}>Clear</button>}
          </div>
        </div>
      </div>
    </details>
  );
}