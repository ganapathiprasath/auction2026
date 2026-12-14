import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import api, { API_BASE_URL } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((title, message, type = 'info') => {
    const id = Date.now();
    setToast({ id, title, message, type });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 4800);
  }, []);

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem('auctionhub_token');
    if (!token) {
      setUser(null);
      setStats(null);
      setRecentActivity([]);
      setLoading(false);
      return null;
    }

    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setStats(data.stats);
      setRecentActivity(data.recentActivity || []);
      return data.user;
    } catch (_err) {
      localStorage.removeItem('auctionhub_token');
      setUser(null);
      setStats(null);
      setRecentActivity([]);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    const token = localStorage.getItem('auctionhub_token');
    const socketTarget = import.meta.env.VITE_SOCKET_URL || API_BASE_URL || '/';
    const newSocket = io(socketTarget, {
      auth: token ? { token } : {},
      transports: ['websocket', 'polling'],
    });

    newSocket.on('notification:new', (notif) => {
      setStats((prev) =>
        prev ? { ...prev, unreadNotifications: (prev.unreadNotifications || 0) + 1 } : prev
      );
      const tone =
        notif.type === 'outbid' || notif.type === 'ending_soon'
          ? 'warning'
          : notif.type === 'auction_won' || notif.type === 'highest_bidder'
          ? 'success'
          : 'info';
      showToast(notif.title, notif.message, tone);
    });

    setSocket(newSocket);
    return () => {
      newSocket.disconnect();
    };
  }, [user?.id, showToast]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('auctionhub_token', data.token);
    setUser(data.user);
    await refreshMe();
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('auctionhub_token', data.token);
    setUser(data.user);
    await refreshMe();
    return data;
  };

  const logout = () => {
    localStorage.removeItem('auctionhub_token');
    setUser(null);
    setStats(null);
    setRecentActivity([]);
  };

  const toggleWatchlist = async (auctionId) => {
    if (!user) return false;
    const { data } = await api.post(`/auctions/${auctionId}/watchlist`);
    setUser((prev) => (prev ? { ...prev, watchlist: data.watchlist } : prev));
    showToast(
      data.inWatchlist ? 'Added to Watchlist' : 'Removed from Watchlist',
      data.inWatchlist ? 'You can monitor this auction from your Watchlist.' : 'Item removed from saved auctions.',
      'info'
    );
    return data.inWatchlist;
  };

  const isWatchlisted = (auctionId) => {
    if (!user?.watchlist) return false;
    return user.watchlist.some((id) => (id?._id || id) === auctionId);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        stats,
        setStats,
        recentActivity,
        loading,
        socket,
        login,
        register,
        logout,
        refreshMe,
        toggleWatchlist,
        isWatchlisted,
        showToast,
      }}
    >
      {children}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 78,
            right: 24,
            zIndex: 200,
            maxWidth: 370,
            background: '#0f172a',
            color: '#fff',
            padding: '14px 18px',
            borderRadius: 12,
            boxShadow: '0 14px 30px rgba(15, 23, 42, 0.25)',
            borderLeft: `4px solid ${
              toast.type === 'warning'
                ? '#f59e0b'
                : toast.type === 'success'
                ? '#16a34a'
                : '#3b82f6'
            }`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{toast.title}</div>
            <button
              type="button"
              onClick={() => setToast(null)}
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                fontSize: '0.85rem',
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ fontSize: '0.84rem', color: '#cbd5e1', marginTop: 4 }}>{toast.message}</div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
