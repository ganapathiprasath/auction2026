import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, KeyRound, Star, CheckCircle2, Bell, Mail } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../utils/format';

const INTEREST_OPTIONS = [
  { slug: 'electronics', label: 'Electronics' },
  { slug: 'mobiles', label: 'Mobiles' },
  { slug: 'laptops', label: 'Laptops' },
  { slug: 'fashion', label: 'Fashion' },
  { slug: 'vehicles', label: 'Vehicles' },
  { slug: 'furniture', label: 'Furniture' },
  { slug: 'collectibles', label: 'Collectibles' },
  { slug: 'home-appliances', label: 'Home Appliances' },
  { slug: 'sports', label: 'Sports' },
  { slug: 'other', label: 'Other' },
];

export default function ProfilePage() {
  const { user, setUser, showToast } = useAuth();

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    location: user?.location || '',
    bio: user?.bio || '',
  });
  const [interests, setInterests] = useState(user?.interests || []);
  const [prefs, setPrefs] = useState(
    user?.notificationPreferences || {
      inAppBids: true,
      inAppNewAuctions: true,
      inAppReminders: true,
      emailOutbid: true,
      emailWin: true,
      emailAuctionUpdates: true,
    }
  );
  const [avatarFile, setAvatarFile] = useState(null);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [demoVerifyToken, setDemoVerifyToken] = useState('');

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  const toggleInterest = (slug) => {
    setInterests((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const togglePref = (key) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    try {
      const fd = new FormData();
      fd.append('name', form.name);
      fd.append('phone', form.phone);
      fd.append('location', form.location);
      fd.append('bio', form.bio);
      fd.append('interests', JSON.stringify(interests));
      fd.append('notificationPreferences', JSON.stringify(prefs));
      if (avatarFile) fd.append('profilePicture', avatarFile);

      const { data } = await api.put('/auth/profile', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUser(data.user);
      setProfileMsg('Profile and notification preferences saved.');
      showToast('Profile Saved', 'Your profile & preferences were updated.', 'success');
    } catch (err) {
      setProfileErr(err.response?.data?.message || 'Failed to update profile.');
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    try {
      const { data } = await api.put('/auth/change-password', pwForm);
      setPwMsg(data.message);
      setPwForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      setPwErr(err.response?.data?.message || 'Failed to change password.');
    }
  };

  const handleResendVerification = async () => {
    try {
      const { data } = await api.post('/auth/resend-verification');
      if (data.demoVerificationToken) {
        setDemoVerifyToken(data.demoVerificationToken);
      }
      showToast('Email Verification', data.message, 'info');
    } catch (err) {
      setProfileErr(err.response?.data?.message || 'Could not send verification email.');
    }
  };

  return (
    <div className="container page-wrapper" style={{ maxWidth: 960 }}>
      <div className="section-header">
        <div>
          <h1 className="section-title">Profile &amp; Preferences</h1>
          <p className="section-subtitle">
            Unified Account • Registered {formatDateTime(user?.createdAt)}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          {user?.isVerified ? (
            <span className="badge badge-active">
              <CheckCircle2 size={14} /> Verified Email
            </span>
          ) : (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleResendVerification}>
              <Mail size={14} /> Verify Email
            </button>
          )}
          <div className="card card-body" style={{ padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Star size={16} color="#f59e0b" fill="#f59e0b" />
            <strong>{user?.ratingCount > 0 ? user.ratingAvg : 'New'}</strong>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              ({user?.ratingCount || 0} reviews)
            </span>
          </div>
        </div>
      </div>

      {demoVerifyToken && (
        <div className="alert alert-info">
          Verification link ready:{' '}
          <Link to={`/verify-email/${demoVerifyToken}`} style={{ fontWeight: 700, textDecoration: 'underline' }}>
            Complete Email Verification
          </Link>
        </div>
      )}

      <div className="grid-2">
        <form className="card card-body" onSubmit={handleProfileSave}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 14 }}>Account Details</h2>
          {profileMsg && <div className="alert alert-success">{profileMsg}</div>}
          {profileErr && <div className="alert alert-error">{profileErr}</div>}

          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              className="form-control"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input className="form-control" value={user?.email || ''} disabled />
          </div>

          <div className="form-group">
            <label className="form-label">Mobile Number</label>
            <input
              className="form-control"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Location</label>
            <input
              className="form-control"
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Bio</label>
            <textarea
              className="form-control"
              rows={2}
              value={form.bio}
              onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Profile Picture</label>
            <input
              type="file"
              className="form-control"
              accept="image/*"
              onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Marketplace Interests (for personalized recommendations)</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {INTEREST_OPTIONS.map((opt) => {
                const active = interests.includes(opt.slug);
                return (
                  <button
                    key={opt.slug}
                    type="button"
                    onClick={() => toggleInterest(opt.slug)}
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ borderRadius: 999, padding: '4px 11px' }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-group" style={{ marginTop: 18 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Bell size={15} color="var(--primary)" />
              Notification Preferences
            </label>
            <div style={{ display: 'grid', gap: 8, background: 'var(--surface-alt)', padding: 12, borderRadius: 10 }}>
              {[
                { key: 'inAppBids', label: 'In-app bid & outbid alerts' },
                { key: 'inAppNewAuctions', label: 'In-app newly published matching auctions' },
                { key: 'inAppReminders', label: 'Starting soon & ending soon reminders' },
                { key: 'emailOutbid', label: 'Email when someone outbids me' },
                { key: 'emailWin', label: 'Email when I win an auction' },
                { key: 'emailAuctionUpdates', label: 'Email summaries when my listings end' },
              ].map((item) => (
                <label key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[item.key])}
                    onChange={() => togglePref(item.key)}
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </div>

          <button type="submit" className="btn btn-primary">
            <Save size={16} />
            Save Profile &amp; Preferences
          </button>
        </form>

        <form className="card card-body" onSubmit={handlePasswordChange} style={{ alignSelf: 'start' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 14 }}>Security &amp; Password</h2>
          {pwMsg && <div className="alert alert-success">{pwMsg}</div>}
          {pwErr && <div className="alert alert-error">{pwErr}</div>}

          <div className="form-group">
            <label className="form-label">Current Password</label>
            <input
              type="password"
              className="form-control"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">New Password</label>
            <input
              type="password"
              className="form-control"
              minLength={6}
              value={pwForm.newPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
              required
            />
          </div>

          <button type="submit" className="btn btn-secondary">
            <KeyRound size={16} />
            Change Password
          </button>
        </form>
      </div>
    </div>
  );
}
