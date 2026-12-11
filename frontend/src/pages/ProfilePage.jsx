import { useState, useEffect } from 'react';
import { User, Mail, Lock, Calendar, Pencil, X, Check, KeyRound } from 'lucide-react';
import Card from '../components/Card';
import Button from '../components/Button';
import { useAuth } from '../hooks/useAuth';
import { userApi } from '../services/api';

/* ── Initials avatar ──────────────────────────────────────────── */
function InitialsAvatar({ name, size = 72 }) {
  const initials = name
    ? name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('')
    : '?';

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: 'linear-gradient(135deg, #F28C38 0%, #E94B4B 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 800,
        fontSize: size * 0.36,
        color: '#ffffff',
        flexShrink: 0,
        boxShadow: '0 4px 16px rgba(242,140,56,0.35)',
        letterSpacing: '-0.02em',
        userSelect: 'none',
      }}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

/* ── Inline field row ─────────────────────────────────────────── */
function ProfileField({ label, value, icon: Icon }) {
  return (
    <div className="profile-field-row">
      <div className="profile-field-label">
        {Icon && <Icon size={14} />}
        {label}
      </div>
      <div className="profile-field-value">{value}</div>
    </div>
  );
}

/* ── Main page ────────────────────────────────────────────────── */
export default function ProfilePage() {
  const { user, updateUser } = useAuth();

  /* ── Profile edit state ── */
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  /* ── Password change state ── */
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  /* Seed edit fields when user loads / when edit opens */
  useEffect(() => {
    if (user) {
      setEditName(user.name || '');
      setEditEmail(user.email || '');
    }
  }, [user]);

  const openEdit = () => {
    setEditName(user?.name || '');
    setEditEmail(user?.email || '');
    setProfileError('');
    setProfileSuccess('');
    setEditMode(true);
  };

  const cancelEdit = () => {
    setEditMode(false);
    setProfileError('');
  };

  /* ── Save profile ── */
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    const trimmedName = editName.trim();
    const trimmedEmail = editEmail.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setProfileError('Name must be at least 2 characters.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      setProfileError('Please enter a valid email address.');
      return;
    }

    setProfileSaving(true);
    try {
      const payload = {};
      if (trimmedName !== user.name) payload.name = trimmedName;
      if (trimmedEmail !== user.email) payload.email = trimmedEmail;

      if (Object.keys(payload).length === 0) {
        setEditMode(false);
        return;
      }

      const res = await userApi.updateProfile(payload);
      updateUser(res.user);
      setProfileSuccess('Profile updated successfully.');
      setEditMode(false);
    } catch (err) {
      setProfileError(err.message || 'Failed to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  /* ── Change password ── */
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwError('Please fill in all password fields.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwSaving(true);
    try {
      await userApi.changePassword({ currentPassword, newPassword, confirmPassword });
      setPwSuccess('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwError(err.message || 'Failed to change password.');
    } finally {
      setPwSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
        Loading profile…
      </div>
    );
  }

  const joinDate = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '—';

  return (
    <div>
      {/* Page header */}
      <div className="page-header">
        <div>
          <h2 className="page-heading">My Profile</h2>
          <p className="page-description">View and update your account details.</p>
        </div>
      </div>

      <div className="profile-layout">
        {/* ── LEFT: identity card ─────────────────────────────── */}
        <div className="profile-identity-col">
          <Card>
            <div className="profile-avatar-block">
              <InitialsAvatar name={user.name} size={80} />
              <div>
                <div className="profile-display-name">{user.name}</div>
                <div className="profile-display-email">{user.email}</div>
              </div>
            </div>

            <div className="profile-fields-list">
              <ProfileField label="Full name"  value={user.name}  icon={User} />
              <ProfileField label="Email"      value={user.email} icon={Mail} />
              <ProfileField label="Member since" value={joinDate} icon={Calendar} />
            </div>

            {!editMode && (
              <div style={{ marginTop: 20 }}>
                <Button onClick={openEdit}>
                  <Pencil size={15} />
                  Edit Profile
                </Button>
              </div>
            )}
          </Card>
        </div>

        {/* ── RIGHT: edit form + password ─────────────────────── */}
        <div className="profile-forms-col">

          {/* ── Edit profile card ── */}
          <Card
            title="Edit Profile"
            subtitle="Update your name or email address"
          >
            {profileSuccess && !editMode && (
              <div className="alert alert-success" style={{ marginBottom: 0 }}>
                {profileSuccess}
              </div>
            )}

            {editMode ? (
              <form onSubmit={handleSaveProfile}>
                {profileError && (
                  <div className="alert alert-error">{profileError}</div>
                )}

                <div className="form-group">
                  <label className="form-label" htmlFor="profile-name">Full name</label>
                  <input
                    id="profile-name"
                    type="text"
                    className="form-input"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    autoFocus
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="profile-email">Email address</label>
                  <input
                    id="profile-email"
                    type="email"
                    className="form-input"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                  />
                </div>

                <div className="modal-actions" style={{ padding: 0, border: 'none', marginTop: 8 }}>
                  <Button variant="secondary" type="button" onClick={cancelEdit} disabled={profileSaving}>
                    <X size={15} />
                    Cancel
                  </Button>
                  <Button type="submit" disabled={profileSaving}>
                    <Check size={15} />
                    {profileSaving ? 'Saving…' : 'Save Changes'}
                  </Button>
                </div>
              </form>
            ) : (
              <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                Click <strong>Edit Profile</strong> on the left to update your name or email.
              </p>
            )}
          </Card>

          {/* ── Change password card ── */}
          <Card
            title="Change Password"
            subtitle="Choose a strong password of at least 8 characters"
          >
            {pwError   && <div className="alert alert-error">{pwError}</div>}
            {pwSuccess && <div className="alert alert-success">{pwSuccess}</div>}

            <form onSubmit={handleChangePassword}>
              <div className="form-group">
                <label className="form-label" htmlFor="pw-current">Current password</label>
                <div className="input-wrapper">
                  <input
                    id="pw-current"
                    type={showCurrent ? 'text' : 'password'}
                    className="form-input"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Your current password"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="input-reveal-btn"
                    onClick={() => setShowCurrent((v) => !v)}
                    tabIndex={-1}
                    aria-label={showCurrent ? 'Hide' : 'Show'}
                  >
                    <KeyRound size={15} />
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="pw-new">New password</label>
                <div className="input-wrapper">
                  <input
                    id="pw-new"
                    type={showNew ? 'text' : 'password'}
                    className="form-input"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="input-reveal-btn"
                    onClick={() => setShowNew((v) => !v)}
                    tabIndex={-1}
                    aria-label={showNew ? 'Hide' : 'Show'}
                  >
                    <KeyRound size={15} />
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="pw-confirm">Confirm new password</label>
                <div className="input-wrapper">
                  <input
                    id="pw-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    className="form-input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="input-reveal-btn"
                    onClick={() => setShowConfirm((v) => !v)}
                    tabIndex={-1}
                    aria-label={showConfirm ? 'Hide' : 'Show'}
                  >
                    <KeyRound size={15} />
                  </button>
                </div>
              </div>

              <Button type="submit" disabled={pwSaving}>
                <Lock size={15} />
                {pwSaving ? 'Changing…' : 'Change Password'}
              </Button>
            </form>
          </Card>

        </div>
      </div>
    </div>
  );
}
