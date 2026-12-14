import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Search,
  Sparkles,
  Flame,
  Clock,
  Gavel,
  UserPlus,
  PlusCircle,
  Trophy,
  Star,
} from 'lucide-react';
import api from '../api/client';
import AuctionCard from '../components/AuctionCard';
import { SkeletonGrid } from '../components/SkeletonCard';
import { useAuth } from '../context/AuthContext';

export default function HomePage() {
  const { user, socket } = useAuth();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [featured, setFeatured] = useState([]);
  const [newlyListed, setNewlyListed] = useState([]);
  const [endingSoon, setEndingSoon] = useState([]);
  const [trending, setTrending] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const reqs = [
      api.get('/auctions?status=active&sort=featured&limit=4'),
      api.get('/auctions?status=active&sort=newest&limit=4'),
      api.get('/auctions?status=active&sort=endingSoon&limit=4'),
      api.get('/auctions?status=active&sort=trending&limit=4'),
      api.get('/categories'),
      user ? api.get('/auctions/recommendations') : Promise.resolve({ data: { auctions: [] } }),
    ];

    Promise.all(reqs)
      .then(([featRes, newRes, endRes, trendRes, catRes, recRes]) => {
        setFeatured(featRes.data.auctions || []);
        setNewlyListed(newRes.data.auctions || []);
        setEndingSoon(endRes.data.auctions || []);
        setTrending(trendRes.data.auctions || []);
        setCategories(catRes.data.categories || []);
        setRecommended(recRes.data.auctions || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    if (!socket) return;

    const onCreated = (auction) => {
      if (auction?.status === 'active') {
        setNewlyListed((prev) => {
          if (prev.some((a) => a._id === auction._id)) return prev;
          return [auction, ...prev].slice(0, 4);
        });
      }
    };

    const onBidUpdate = (update) => {
      const applyUpdate = (list) =>
        list.map((a) =>
          a._id === update.auctionId
            ? {
                ...a,
                currentBid: update.currentBid,
                bidCount: update.bidCount,
                highestBidder: update.highestBidder,
                endDate: update.endDate,
              }
            : a
        );
      setFeatured(applyUpdate);
      setNewlyListed(applyUpdate);
      setEndingSoon(applyUpdate);
      setTrending(applyUpdate);
      setRecommended(applyUpdate);
    };

    const onStatusChanged = (change) => {
      const updateStatus = (list) =>
        list.map((a) =>
          a._id === change.auctionId
            ? { ...a, status: change.status, ...(change.outcome ? { outcome: change.outcome } : {}) }
            : a
        );
      setFeatured(updateStatus);
      setNewlyListed(updateStatus);
      setEndingSoon(updateStatus);
      setTrending(updateStatus);
      setRecommended(updateStatus);
    };

    socket.on('auction:created', onCreated);
    socket.on('auction:bidUpdate', onBidUpdate);
    socket.on('auction:statusChanged', onStatusChanged);
    return () => {
      socket.off('auction:created', onCreated);
      socket.off('auction:bidUpdate', onBidUpdate);
      socket.off('auction:statusChanged', onStatusChanged);
    };
  }, [socket]);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/auctions?q=${encodeURIComponent(q)}` : '/auctions');
  };

  const howItWorks = [
    {
      step: '1',
      title: 'Register an account',
      desc: 'Sign up once with a unified account to both list items and bid across the marketplace.',
      icon: UserPlus,
    },
    {
      step: '2',
      title: 'Create or discover products',
      desc: 'Publish auctions with photos & schedules, or explore trending and personalized categories.',
      icon: PlusCircle,
    },
    {
      step: '3',
      title: 'Place real-time bids',
      desc: 'Compete live with instant Socket.IO bid feeds, outbid notifications, and countdown timers.',
      icon: Gavel,
    },
    {
      step: '4',
      title: 'Win the auction',
      desc: 'Automatic server-side closing selects the highest valid bidder and initiates checkout.',
      icon: Trophy,
    },
  ];

  const renderSection = (title, subtitle, icon, auctions, linkTo, linkLabel) => {
    const Icon = icon;
    return (
      <section style={{ marginBottom: 42 }}>
        <div className="section-header">
          <div>
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Icon size={22} color="var(--primary)" />
              {title}
            </h2>
            <p className="section-subtitle">{subtitle}</p>
          </div>
          <Link to={linkTo} className="btn btn-secondary btn-sm">
            {linkLabel} →
          </Link>
        </div>

        {loading ? (
          <SkeletonGrid count={4} />
        ) : auctions.length === 0 ? (
          <div className="card card-body" style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 32 }}>
            No auctions in this section yet.{' '}
            <Link to="/create-auction" style={{ color: 'var(--primary)', fontWeight: 600 }}>
              Create an auction
            </Link>
          </div>
        ) : (
          <div className="grid-auctions">
            {auctions.map((auction) => (
              <AuctionCard key={auction._id} auction={auction} />
            ))}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="container page-wrapper">
      {/* Hero Section */}
      <section className="hero">
        <div>
          <span
            className="badge"
            style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', marginBottom: 14 }}
          >
            Live Real-Time Online Auction Marketplace
          </span>
          <h1 style={{ fontSize: '2.7rem', fontWeight: 800, lineHeight: 1.12, marginBottom: 14 }}>
            Discover. Bid. Win.
          </h1>
          <p style={{ color: '#dbeafe', fontSize: '1.03rem', marginBottom: 22, maxWidth: 560 }}>
            Buy and sell verified products through competitive live auctions using one unified account
            — powered by instant Socket.IO bidding and automatic server-side settlement.
          </p>

          <form
            onSubmit={handleHeroSearch}
            style={{
              display: 'flex',
              gap: 8,
              background: '#fff',
              padding: 6,
              borderRadius: 12,
              maxWidth: 540,
              marginBottom: 20,
              boxShadow: '0 10px 25px rgba(15, 23, 42, 0.25)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, paddingLeft: 10 }}>
              <Search size={18} color="#64748b" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search laptops, watches, mobiles, vehicles..."
                style={{
                  border: 'none',
                  outline: 'none',
                  width: '100%',
                  fontSize: '0.94rem',
                  color: '#0f172a',
                  background: 'transparent',
                }}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" style={{ padding: '10px 18px' }}>
              Search
            </button>
          </form>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/auctions" className="btn" style={{ background: '#fff', color: '#1e3a8a' }}>
              Explore Auctions
              <ArrowRight size={17} />
            </Link>
            <Link
              to={user ? '/create-auction' : '/register'}
              className="btn"
              style={{
                background: 'rgba(255,255,255,0.14)',
                color: '#fff',
                borderColor: 'rgba(255,255,255,0.32)',
              }}
            >
              <PlusCircle size={17} />
              Create Auction
            </Link>
          </div>
        </div>

        <div
          style={{
            background: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.2)',
            borderRadius: 16,
            padding: 24,
            display: 'grid',
            gap: 14,
          }}
        >
          <div style={{ fontWeight: 700, fontSize: '1.05rem', color: '#fff' }}>
            Why AuctionHub?
          </div>
          <div style={{ fontSize: '0.88rem', color: '#dbeafe' }}>
            • <strong>Single Account:</strong> Switch freely between selling &amp; bidding.
          </div>
          <div style={{ fontSize: '0.88rem', color: '#dbeafe' }}>
            • <strong>Concurrency-Safe Bidding:</strong> Atomic server-side validation.
          </div>
          <div style={{ fontSize: '0.88rem', color: '#dbeafe' }}>
            • <strong>Real-Time Alerts:</strong> Instant outbid, ending-soon &amp; win updates.
          </div>
          <div style={{ fontSize: '0.88rem', color: '#dbeafe' }}>
            • <strong>Fair Enforcement:</strong> Self-bidding blocked &amp; verified escrow flow.
          </div>
        </div>
      </section>

      {/* E. Categories */}
      {categories.length > 0 && (
        <section style={{ marginBottom: 40 }}>
          <div className="section-header" style={{ marginBottom: 14 }}>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>Browse by Category</h2>
            <Link to="/auctions" style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.9rem' }}>
              Explore all categories →
            </Link>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {categories.map((cat) => (
              <Link
                key={cat._id}
                to={`/auctions?category=${cat.slug}`}
                className="btn btn-secondary btn-sm"
                style={{ borderRadius: 999 }}
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Personalized Recommendations for Logged-In Users */}
      {user &&
        recommended.length > 0 &&
        renderSection(
          'Recommended For You',
          'Tailored to your interests and recently viewed categories',
          Sparkles,
          recommended,
          '/auctions',
          'See More'
        )}

      {/* A. Featured Auctions */}
      {renderSection(
        'Featured Auctions',
        'Popular high-interest auctions curated across the marketplace',
        Star,
        featured,
        '/auctions?sort=featured',
        'View Featured'
      )}

      {/* B. Newly Listed Auctions */}
      {renderSection(
        'Newly Listed Auctions',
        'Freshly published items updating live as sellers list them',
        Sparkles,
        newlyListed,
        '/auctions?sort=newest',
        'See Newly Listed'
      )}

      {/* C. Ending Soon */}
      {renderSection(
        'Ending Soon',
        'Active auctions approaching their final countdown deadline',
        Clock,
        endingSoon,
        '/auctions?sort=endingSoon',
        'See Ending Soon'
      )}

      {/* D. Trending Auctions */}
      {renderSection(
        'Trending Auctions',
        'Listings with the highest bidding activity right now',
        Flame,
        trending,
        '/auctions?sort=mostBids',
        'See Trending'
      )}

      {/* F. How It Works */}
      <section className="card card-body" style={{ padding: '32px 28px', marginTop: 12 }}>
        <div style={{ textAlign: 'center', marginBottom: 26 }}>
          <h2 className="section-title">How It Works</h2>
          <p className="section-subtitle">
            Start selling or winning auctions in four simple steps
          </p>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 18,
          }}
        >
          {howItWorks.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                style={{
                  background: 'var(--surface-alt)',
                  borderRadius: 14,
                  padding: 20,
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <span
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      background: 'var(--primary-soft)',
                      color: 'var(--primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon size={20} />
                  </span>
                  <span className="mono" style={{ fontWeight: 800, color: 'var(--text-muted)' }}>
                    0{item.step}
                  </span>
                </div>
                <h3 style={{ fontWeight: 700, fontSize: '1.02rem', marginBottom: 6 }}>{item.title}</h3>
                <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
