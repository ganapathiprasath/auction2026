import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthIllustration from '../components/AuthIllustration';

const INTEREST_OPTIONS = [
  { slug: 'electronics', label: 'Electronics' },
  { slug: 'mobiles', label: 'Mobiles' },
  { slug: 'laptops', label: 'Laptops' },
  { slug: 'fashion', label: 'Fashion' },
  { slug: 'vehicles', label: 'Vehicles' },
  { slug: 'furniture', label: 'Furniture' },
  { slug: 'collectibles', label: 'Collectibles' },
  { slug: 'sports', label: 'Sports' },
];

export default function RegisterPage() {
  const { register, showToast } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    location: '',
    password: '',
    confirmPassword: '',
  });
  const [interests, setInterests] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const toggleInterest = (slug) => {
    setInterests((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await register({
        name: form.name,
        email: form.email,
        phone: form.phone,
        location: form.location,
        password: form.password,
        interests,
      });
      showToast('Welcome to AuctionHub!', data.message || 'Your unified account is ready.', 'success');
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container page-wrapper" style={{ maxWidth: 1080 }}>
      <div className="auth-split-grid">
        <AuthIllustration
          badge="Single Account • Buyer + Seller"
          title="Start Selling & Bidding in Seconds"
          subtitle="Create one account to launch product auctions, discover personalized deals, and participate in live real-time bidding."
        />

        <div style={{ padding: '36px 36px' }}>
          <div style={{ marginBottom: 20 }}>
            <h1 style={{ fontSize: '1.65rem', fontWeight: 800 }}>Create Your Account</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 4 }}>
              No separate buyer or seller registration required.
            </p>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input
                name="name"
                className="form-control"
                placeholder="e.g., Ganapathi Prasath"
                value={form.name}
                onChange={handleChange}
                required
              />
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Email Address *</label>
                <input
                  type="email"
                  name="email"
                  className="form-control"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Mobile Number *</label>
                <input
                  name="phone"
                  className="form-control"
                  placeholder="+91 9876543210"
                  value={form.phone}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">City / Location (Optional)</label>
              <input
                name="location"
                className="form-control"
                placeholder="e.g., Chennai, India"
                value={form.location}
                onChange={handleChange}
              />
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Password *</label>
                <input
                  type="password"
                  name="password"
                  className="form-control"
                  placeholder="Min 6 characters"
                  value={form.password}
                  onChange={handleChange}
                  minLength={6}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Confirm Password *</label>
                <input
                  type="password"
                  name="confirmPassword"
                  className="form-control"
                  placeholder="Re-enter password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  minLength={6}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Interests (Optional — for personalized auction discovery)</label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {INTEREST_OPTIONS.map((opt) => {
                  const selected = interests.includes(opt.slug);
                  return (
                    <button
                      key={opt.slug}
                      type="button"
                      onClick={() => toggleInterest(opt.slug)}
                      className={`btn btn-sm ${selected ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderRadius: 999, padding: '4px 12px' }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
              <UserPlus size={17} />
              {submitting ? 'Creating Account...' : 'Register Single Account'}
            </button>
          </form>

          <p style={{ marginTop: 18, textAlign: 'center', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Already registered?{' '}
            <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
