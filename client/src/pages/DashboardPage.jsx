import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PlusCircle,
  Search,
  Gavel,
  Trophy,
  Package,
  Bell,
  CreditCard,
  Heart,
  User as UserIcon,
  TrendingUp,
  XCircle,
  MailWarning,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, formatINR } from '../utils/format';

export default function DashboardPage() {
  const { user, stats, recentActivity, refreshMe, showToast } = useAuth();
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [verifyDemoToken, setVerifyDemoToken] = useState('');

  useEffect(() => {
    refreshMe();
    Promise.all([api.get('/notifications'), api.get('/transactions')])
      .then(([notifRes, txRes]) => {
        setRecentNotifications((notifRes.data.notifications || []).slice(0, 5));
        setRecentTransactions((txRes.data.transactions || []).slice(0, 5));
      })
      .catch(() => {});
  }, [refreshMe]);

  const handleResendVerification = async () => {
    try {
      const { data } = await api.post('/auth/resend-verification');
      if (data.demoVerificationToken) {
        setVerifyDemoToken(data.demoVerificationToken);
      }
      showToast('Verification Email', data.message, 'info');
    } catch (err) {
      showToast('Error', err.response?.data?.message || 'Failed to resend verification email.', 'warning');
    }
  };

  const statCards = [
    {
      label: 'Total Auctions Created',
      value: stats?.totalAuctionsCreated ?? 0,
      icon: Package,
      color: '#2563eb',
      link: '/my-auctions',
    },
    {
      label: 'Active Auctions',
      value: stats?.activeAuctions ?? 0,
      icon: Gavel,
      color: '#0f766e',
      link: '/my-auctions',
    },
    {
      label: 'Total Bids Placed',
      value: stats?.totalBidsPlaced ?? 0,
      icon: Search,
      color: '#7c3aed',
      link: '/my-bids',
    },
    {
      label: 'Auctions Won',
      value: stats?.auctionsWon ?? 0,
      icon: Trophy,
      color: '#16a34a',
      link: '/won-auctions',
    },
    {
      label: 'Auctions Lost',
      value: stats?.auctionsLost ?? 0,
      icon: XCircle,
      color: '#dc2626',
      link: '/my-bids',
    },
    {
      label: 'Total Selling Value',
      value: formatINR(stats?.totalSellingValue ?? 0),
      icon: TrendingUp,
      color: '#d97706',
      link: '/transactions',
    },
  ];

  const chartData = [
    { name: 'Created', count: stats?.totalAuctionsCreated ?? 0 },
    { name: 'Active', count: stats?.activeAuctions ?? 0 },
    { name: 'Bids Placed', count: stats?.totalBidsPlaced ?? 0 },
    { name: 'Won', count: stats?.auctionsWon ?? 0 },
    { name: 'Lost', count: stats?.auctionsLost ?? 0 },
  ];

  const quickLinks = [
    { to: '/my-auctions', label: 'My Auctions', icon: Package, desc: 'Manage items you listed' },
    { to: '/my-bids', label: 'My Bids', icon: Gavel, desc: 'Track your active & past bids' },
    { to: '/won-auctions', label: 'Won Auctions', icon: Trophy, desc: 'Checkout & review sellers' },
    { to: '/watchlist', label: 'Watchlist', icon: Heart, desc: 'Saved favourite auctions' },
    { to: '/notifications', label: 'Notifications', icon: Bell, desc: 'Real-time bid & auction alerts' },
    { to: '/transactions', label: 'Transactions', icon: CreditCard, desc: 'Payments & order status' },
    { to: '/profile', label: 'Profile Settings', icon: UserIcon, desc: 'Interests & alert preferences' },
  ];

  return (
    <div className="container page-wrapper">
      <div className="section-header">
        <div>
          <span className="badge badge-primary" style={{ marginBottom: 6 }}>
            Unified Buyer &amp; Seller Dashboard
          </span>
          <h1 className="section-title">Welcome back, {user?.name}</h1>
          <p className="section-subtitle">
            Manage your listings, track active bids, and review wins from one account.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/auctions" className="btn btn-secondary">
            <Search size={16} />
            Explore Auctions
          </Link>
          <Link to="/create-auction" className="btn btn-primary">
            <PlusCircle size={16} />
            Create Auction
          </Link>
        </div>
      </div>

      {user && !user.isVerified && (
        <div className="alert alert-warning" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MailWarning size={18} />
            <span>
              Your email address (<strong>{user.email}</strong>) is not verified yet.
              {verifyDemoToken && (
                <>
                  {' '}
                  <Link to={`/verify-email/${verifyDemoToken}`} style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'underline' }}>
                    Click here to verify now
                  </Link>
                </>
              )}
            </span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleResendVerification}>
            Verify / Resend Email
          </button>
        </div>
      )}

      {stats?.pendingPayments > 0 && (
        <div className="alert alert-info" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <span>
            You have <strong>{stats.pendingPayments}</strong> won auction(s) awaiting checkout confirmation.
          </span>
          <Link to="/won-auctions" className="btn btn-primary btn-sm">
            Complete Payment
          </Link>
        </div>
      )}

      <div className="grid-stats" style={{ marginBottom: 28 }}>
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} to={card.link} className="card card-body" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  background: `${card.color}18`,
                  color: card.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Icon size={22} />
              </div>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{card.label}</div>
                <div className="mono" style={{ fontSize: '1.45rem', fontWeight: 800 }}>
                  {card.value}
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Analytics Chart + Recent Bid Activity */}
      <div className="grid-2" style={{ marginBottom: 28 }}>
        <div className="card card-body">
          <h2 style={{ fontSize: '1.08rem', fontWeight: 700, marginBottom: 14 }}>
            Account Activity Overview
          </h2>
          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card card-body">
          <div className="section-header" style={{ marginBottom: 12 }}>
            <h2 style={{ fontSize: '1.08rem', fontWeight: 700 }}>Recent Bidding Activity</h2>
            <Link to="/my-bids" style={{ fontSize: '0.84rem', color: 'var(--primary)', fontWeight: 600 }}>
              View all →
            </Link>
          </div>
          {recentActivity.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No recent bidding activity. Explore live auctions to place your first bid!
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {recentActivity.map((act) => (
                <Link
                  key={act._id}
                  to={`/auctions/${act.auctionId}`}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{act.auctionTitle}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {formatDateTime(act.createdAt)}
                    </div>
                  </div>
                  <span className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                    {formatINR(act.amount)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 14 }}>Dashboard Sections</h2>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: 14,
          marginBottom: 32,
        }}
      >
        {quickLinks.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.to} to={item.to} className="card card-body" style={{ padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                <Icon size={18} color="var(--primary)" />
                <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>{item.label}</span>
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{item.desc}</div>
            </Link>
          );
        })}
      </div>

      <div className="grid-2">
        <div className="card card-body">
          <div className="section-header" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bell size={18} color="var(--primary)" />
              Recent Notifications
            </h3>
            <Link to="/notifications" style={{ fontSize: '0.84rem', color: 'var(--primary)', fontWeight: 600 }}>
              View all →
            </Link>
          </div>
          {recentNotifications.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No notifications yet.</p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {recentNotifications.map((n) => (
                <Link
                  key={n._id}
                  to={n.link || '/notifications'}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: n.isRead ? 'var(--surface-alt)' : 'var(--primary-soft)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{n.title}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{n.message}</div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card card-body">
          <div className="section-header" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
              <CreditCard size={18} color="var(--accent)" />
              Recent Transactions
            </h3>
            <Link to="/transactions" style={{ fontSize: '0.84rem', color: 'var(--primary)', fontWeight: 600 }}>
              History →
            </Link>
          </div>
          {recentTransactions.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No completed auction transactions yet.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {recentTransactions.map((tx) => {
                const isBuyer = tx.buyer?._id === user?.id || tx.buyer?._id === user?._id;
                return (
                  <div
                    key={tx._id}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      background: 'var(--surface-alt)',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{tx.auction?.title}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Role: {isBuyer ? 'Buyer' : 'Seller'} • {formatDateTime(tx.createdAt)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="mono" style={{ fontWeight: 700 }}>{formatINR(tx.amount)}</div>
                      <span className="badge badge-primary" style={{ fontSize: '0.7rem' }}>{tx.status}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
