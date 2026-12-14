import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail } from 'lucide-react';
import api from '../api/client';
import AuthIllustration from '../components/AuthIllustration';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [demoCode, setDemoCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRequestCode = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setMessage(data.message);
      if (data.demoResetCode) {
        setDemoCode(data.demoResetCode);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to process request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container page-wrapper" style={{ maxWidth: 1000 }}>
      <div className="auth-split-grid">
        <AuthIllustration
          badge="Account Recovery"
          title="Forgot Your Password?"
          subtitle="Enter your registered email address and we will send you a secure 6-digit verification code and reset link."
        />

        <div style={{ padding: '42px 36px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: 6 }}>Forgot Password</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 20 }}>
            We&apos;ll email recovery instructions to your registered address.
          </p>

          {error && <div className="alert alert-error">{error}</div>}
          {message && <div className="alert alert-success">{message}</div>}

          {demoCode && (
            <div className="alert alert-info">
              SMTP Preview Reset Code: <strong className="mono">{demoCode}</strong>
            </div>
          )}

          <form onSubmit={handleRequestCode}>
            <div className="form-group">
              <label className="form-label">Registered Email Address</label>
              <input
                type="email"
                className="form-control"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
              <Mail size={16} />
              {submitting ? 'Sending...' : 'Send Reset Instructions'}
            </button>
          </form>

          {message && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: '100%', marginTop: 12 }}
              onClick={() => navigate(`/reset-password?email=${encodeURIComponent(email)}`)}
            >
              Continue to Reset Password Page →
            </button>
          )}

          <p style={{ marginTop: 20, textAlign: 'center', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Remembered your password?{' '}
            <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
