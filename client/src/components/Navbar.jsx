import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Gavel,
  Bell,
  PlusCircle,
  LayoutDashboard,
  Search,
  Home,
  Shield,
  LogOut,
  User as UserIcon,
  Menu,
  X,
  CheckCheck,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../utils/format';

export default function Navbar() {
  const { user, stats, setStats, logout } = useAuth();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleNotifDropdown = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next && user) {
      setLoadingNotifs(true);
      try {
        const { data } = await api.get('/notifications');
        setRecentNotifs((data.notifications || []).slice(0, 6));
        setStats((prev) => (prev ? { ...prev, unreadNotifications: data.unreadCount } : prev));
      } catch (_err) {
        // ignore
      } finally {
        setLoadingNotifs(false);
      }
    }
  };

  const handleMarkRead = async (id) => {
    try {
      const { data } = await api.put(`/notifications/${id}/read`);
      setRecentNotifs((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      setStats((prev) => (prev ? { ...prev, unreadNotifications: data.unreadCount } : prev));
    } catch (_err) {}
  };

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setRecentNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setStats((prev) => (prev ? { ...prev, unreadNotifications: 0 } : prev));
    } catch (_err) {}
  };

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand" onClick={() => setMobileOpen(false)}>
          <span className="brand-icon">
            <Gavel size={20} />
          </span>
          <span>AuctionHub</span>
        </Link>

        <nav className="nav-links">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Home size={15} />
            Home
          </NavLink>
          <NavLink to="/auctions" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Search size={15} />
            Explore Auctions
          </NavLink>

          {user && (
            <>
              <NavLink to="/create-auction" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <PlusCircle size={15} />
                Create Auction
              </NavLink>
              <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <LayoutDashboard size={15} />
                My Dashboard
              </NavLink>
              {user.role === 'admin' && (
                <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  <Shield size={15} />
                  Admin
                </NavLink>
              )}
            </>
          )}
        </nav>

        <div className="nav-actions">
          {user ? (
            <>
              <div ref={dropdownRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={toggleNotifDropdown}
                  className="btn btn-secondary btn-sm"
                  style={{ position: 'relative', padding: '8px 10px' }}
                  title="Notifications"
                >
                  <Bell size={17} />
                  {stats?.unreadNotifications > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -5,
                        right: -5,
                        background: 'var(--danger)',
                        color: '#fff',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        borderRadius: 999,
                        minWidth: 18,
                        height: 18,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0 4px',
                      }}
                    >
                      {stats.unreadNotifications > 9 ? '9+' : stats.unreadNotifications}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    className="card"
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: 'calc(100% + 10px)',
                      width: 340,
                      maxWidth: '90vw',
                      zIndex: 80,
                      boxShadow: 'var(--shadow-lg)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        padding: '12px 14px',
                        borderBottom: '1px solid var(--border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        background: 'var(--surface-alt)',
                      }}
                    >
                      <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Notifications</span>
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--primary)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <CheckCheck size={14} />
                        Mark all read
                      </button>
                    </div>

                    <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                      {loadingNotifs ? (
                        <div style={{ padding: 16, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                          Loading notifications...
                        </div>
                      ) : recentNotifs.length === 0 ? (
                        <div style={{ padding: 20, textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                          You&apos;re all caught up!
                        </div>
                      ) : (
                        recentNotifs.map((n) => (
                          <div
                            key={n._id}
                            style={{
                              padding: '10px 14px',
                              borderBottom: '1px solid var(--border)',
                              background: n.isRead ? '#fff' : 'var(--primary-soft)',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                              <Link
                                to={n.link || '/notifications'}
                                onClick={() => {
                                  if (!n.isRead) handleMarkRead(n._id);
                                  setNotifOpen(false);
                                }}
                                style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--text)' }}
                              >
                                {n.title}
                              </Link>
                              {!n.isRead && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkRead(n._id)}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: 'var(--primary)',
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    flexShrink: 0,
                                  }}
                                >
                                  Read
                                </button>
                              )}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                              {n.message}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 4 }}>
                              {formatDateTime(n.createdAt)}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <Link
                      to="/notifications"
                      onClick={() => setNotifOpen(false)}
                      style={{
                        display: 'block',
                        textAlign: 'center',
                        padding: '10px',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        color: 'var(--primary)',
                        background: 'var(--surface-alt)',
                      }}
                    >
                      View all notifications →
                    </Link>
                  </div>
                )}
              </div>

              <Link to="/profile" className="btn btn-secondary btn-sm">
                <UserIcon size={15} />
                <span className="hidden sm:inline">{user.name.split(' ')[0]}</span>
              </Link>

              <button type="button" onClick={handleLogout} className="btn btn-ghost btn-sm" title="Logout">
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary btn-sm">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Register
              </Link>
            </>
          )}

          <button
            type="button"
            className="btn btn-ghost btn-sm md:hidden"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          style={{
            borderTop: '1px solid var(--border)',
            background: '#fff',
            padding: '12px 20px',
            display: 'grid',
            gap: 6,
          }}
        >
          <Link to="/" className="nav-link" onClick={() => setMobileOpen(false)}>
            Home
          </Link>
          <Link to="/auctions" className="nav-link" onClick={() => setMobileOpen(false)}>
            Explore Auctions
          </Link>
          {user && (
            <>
              <Link to="/create-auction" className="nav-link" onClick={() => setMobileOpen(false)}>
                Create Auction
              </Link>
              <Link to="/dashboard" className="nav-link" onClick={() => setMobileOpen(false)}>
                My Dashboard
              </Link>
              <Link to="/notifications" className="nav-link" onClick={() => setMobileOpen(false)}>
                Notifications
              </Link>
              <Link to="/profile" className="nav-link" onClick={() => setMobileOpen(false)}>
                Profile
              </Link>
              {user.role === 'admin' && (
                <Link to="/admin" className="nav-link" onClick={() => setMobileOpen(false)}>
                  Admin Panel
                </Link>
              )}
            </>
          )}
        </div>
      )}
    </header>
  );
}
