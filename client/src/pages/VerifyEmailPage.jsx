import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function VerifyEmailPage() {
  const { token } = useParams();
  const { refreshMe } = useAuth();
  const [status, setStatus] = useState('verifying');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Missing verification token.');
      return;
    }

    api
      .get(`/auth/verify-email/${token}`)
      .then((res) => {
        setStatus('success');
        setMessage(res.data.message || 'Your email has been verified!');
        refreshMe();
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.response?.data?.message || 'Invalid or expired verification link.');
      });
  }, [token, refreshMe]);

  return (
    <div className="container page-wrapper" style={{ maxWidth: 520 }}>
      <div className="card card-body" style={{ textAlign: 'center', padding: 36 }}>
        {status === 'verifying' && <p style={{ color: 'var(--text-muted)' }}>{message}</p>}

        {status === 'success' && (
          <>
            <CheckCircle2 size={44} color="var(--success)" style={{ margin: '0 auto 12px' }} />
            <h1 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: 8 }}>Email Verified</h1>
            <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>{message}</p>
            <Link to="/dashboard" className="btn btn-primary">
              Go to Dashboard
            </Link>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle size={44} color="var(--danger)" style={{ margin: '0 auto 12px' }} />
            <h1 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: 8 }}>Verification Failed</h1>
            <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>{message}</p>
            <Link to="/profile" className="btn btn-secondary">
              Go to Profile
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
