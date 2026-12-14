import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Gavel,
  Heart,
  MapPin,
  Flag,
  Edit3,
  XCircle,
  ShieldAlert,
  Trophy,
  Star,
  Clock,
  Truck,
  Tag,
  Users,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import CountdownTimer from '../components/CountdownTimer';
import AuctionCard, { getDisplayStatus } from '../components/AuctionCard';
import ConfirmModal from '../components/ConfirmModal';
import { formatDateTime, formatINR, getImageUrl } from '../utils/format';

export default function AuctionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, socket, toggleWatchlist, isWatchlisted, showToast } = useAuth();

  const [auction, setAuction] = useState(null);
  const [bids, setBids] = useState([]);
  const [relatedAuctions, setRelatedAuctions] = useState([]);
  const [sellerOtherAuctions, setSellerOtherAuctions] = useState([]);
  const [transaction, setTransaction] = useState(null);
  const [activeImg, setActiveImg] = useState(0);
  const [bidAmount, setBidAmount] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('Misleading Description');
  const [reportDetails, setReportDetails] = useState('');
  const [reportMsg, setReportMsg] = useState('');
  const [aiInsights, setAiInsights] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const fetchDetail = useCallback(async () => {
    try {
      const { data } = await api.get(`/auctions/${id}`);
      setAuction(data.auction);
      setBids(data.bids || []);
      setRelatedAuctions(data.relatedAuctions || []);
      setSellerOtherAuctions(data.sellerOtherAuctions || []);
      setTransaction(data.transaction || null);

      const nextMin =
        data.auction.bidCount === 0
          ? data.auction.startingPrice
          : data.auction.currentBid + data.auction.minimumIncrement;
      setBidAmount(String(nextMin));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load auction.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setActiveImg(0);
    setLoading(true);
    fetchDetail();
  }, [fetchDetail]);

  useEffect(() => {
    if (!socket || !id) return;
    socket.emit('join:auction', id);

    const onBidPlaced = (payload) => {
      if (payload.auctionId !== id) return;
      setAuction((prev) =>
        prev
          ? {
              ...prev,
              currentBid: payload.currentBid,
              bidCount: payload.bidCount,
              highestBidder: payload.highestBidder,
              endDate: payload.endDate,
            }
          : prev
      );
      if (payload.bid) {
        setBids((prev) => {
          if (prev.some((b) => b._id === payload.bid._id)) return prev;
          return [payload.bid, ...prev];
        });
      }
      setBidAmount((prevVal) => {
        const nextMin = payload.currentBid + (auction?.minimumIncrement || 100);
        return Number(prevVal) < nextMin ? String(nextMin) : prevVal;
      });
      if (payload.extended) {
        setSuccessMsg('Administrator-enabled anti-sniping: Auction extended by 2 minutes.');
      }
    };

    const onAuctionEnded = () => {
      fetchDetail();
    };

    socket.on('bid:placed', onBidPlaced);
    socket.on('auction:ended', onAuctionEnded);
    socket.on('auction:activated', fetchDetail);

    return () => {
      socket.emit('leave:auction', id);
      socket.off('bid:placed', onBidPlaced);
      socket.off('auction:ended', onAuctionEnded);
      socket.off('auction:activated', fetchDetail);
    };
  }, [socket, id, fetchDetail, auction?.minimumIncrement]);

  const handlePlaceBid = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const { data } = await api.post('/bids', {
        auctionId: auction._id,
        amount: Number(bidAmount),
      });
      setAuction((prev) => ({ ...prev, ...data.auction }));
      setBids((prev) => {
        if (prev.some((b) => b._id === data.bid._id)) return prev;
        return [data.bid, ...prev];
      });
      const nextMin = data.auction.currentBid + data.auction.minimumIncrement;
      setBidAmount(String(nextMin));
      const msg = data.extended
        ? `Bid of ${formatINR(data.bid.amount)} placed! Auction extended by 2 minutes.`
        : `Bid of ${formatINR(data.bid.amount)} placed! You are currently leading.`;
      setSuccessMsg(msg);
      showToast('Bid Placed', msg, 'success');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to place bid.');
      if (err.response?.data?.minRequired) {
        setBidAmount(String(err.response.data.minRequired));
      }
      fetchDetail();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelAuction = async () => {
    try {
      await api.post(`/auctions/${auction._id}/cancel`, { reason: 'Cancelled by seller' });
      setShowCancelConfirm(false);
      showToast('Auction Cancelled', 'Your listing has been cancelled.', 'info');
      fetchDetail();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel auction.');
      setShowCancelConfirm(false);
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/reports', {
        auctionId: auction._id,
        reason: reportReason,
        details: reportDetails,
      });
      setReportMsg(data.message);
      setReportDetails('');
      setTimeout(() => {
        setShowReportModal(false);
        setReportMsg('');
      }, 1500);
    } catch (err) {
      setReportMsg(err.response?.data?.message || 'Failed to submit report.');
    }
  };

  const handleLoadAiInsights = async () => {
    setAiLoading(true);
    try {
      const { data } = await api.post(`/ai/auction-insights/${auction._id}`);
      setAiInsights(data);
    } catch (err) {
      showToast('AI Insights', err.response?.data?.message || 'Unable to generate insights.', 'warning');
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="container page-wrapper">
        <div className="grid-2 auction-detail-grid">
          <div className="skeleton" style={{ height: 420 }} />
          <div className="skeleton" style={{ height: 420 }} />
        </div>
      </div>
    );
  }

  if (!auction) {
    return (
      <div className="container page-wrapper">
        <div className="alert alert-error">{error || 'Auction not found.'}</div>
      </div>
    );
  }

  const images = auction.images?.length > 0 ? auction.images : [''];
  const userId = user?.id || user?._id;
  const isSeller = user && auction.seller?._id === userId;
  const isLeading = user && auction.highestBidder && auction.highestBidder._id === userId;
  const isWinner = user && auction.winner && auction.winner._id === userId;

  const minNextBid =
    auction.bidCount === 0
      ? auction.startingPrice
      : auction.currentBid + auction.minimumIncrement;

  const saved = isWatchlisted(auction._id);
  const statusMeta = getDisplayStatus(auction);

  return (
    <div className="container page-wrapper">
      <div style={{ marginBottom: 16, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
        <Link to="/auctions" style={{ color: 'var(--primary)', fontWeight: 600 }}>
          ← Back to Explore Auctions
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {successMsg && <div className="alert alert-success">{successMsg}</div>}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 0.85fr)',
          gap: 26,
          alignItems: 'start',
        }}
        className="auction-detail-grid"
      >
        {/* Left Section: Gallery, Description, Condition, Shipping, Seller, Bid History */}
        <div>
          <div className="card" style={{ overflow: 'hidden', marginBottom: 20 }}>
            <div style={{ height: 410, background: '#e2e8f0', position: 'relative' }}>
              <img
                src={getImageUrl(images[activeImg])}
                alt={auction.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <span
                className={`badge ${statusMeta.badge}`}
                style={{ position: 'absolute', top: 14, left: 14, fontSize: '0.84rem' }}
              >
                {statusMeta.label}
              </span>
            </div>

            {images.length > 1 && (
              <div style={{ display: 'flex', gap: 10, padding: 12, overflowX: 'auto' }}>
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImg(idx)}
                    style={{
                      width: 74,
                      height: 58,
                      borderRadius: 8,
                      overflow: 'hidden',
                      border: idx === activeImg ? '2px solid var(--primary)' : '1px solid var(--border)',
                      cursor: 'pointer',
                      padding: 0,
                      background: 'none',
                    }}
                  >
                    <img
                      src={getImageUrl(img)}
                      alt={`Thumbnail ${idx + 1}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="card card-body" style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 10 }}>Product Description</h2>
            <p style={{ whiteSpace: 'pre-line', color: '#334155', marginBottom: 18 }}>
              {auction.description}
            </p>

            <div className="grid-2" style={{ marginBottom: 18 }}>
              <div style={{ background: 'var(--surface-alt)', padding: 14, borderRadius: 10 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Tag size={14} /> Product Condition
                </div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>{auction.productCondition || 'Good'}</div>
              </div>
              <div style={{ background: 'var(--surface-alt)', padding: 14, borderRadius: 10 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Truck size={14} /> Shipping Information
                </div>
                <div style={{ fontSize: '0.88rem', fontWeight: 500, marginTop: 4 }}>
                  {auction.shippingInformation || 'Standard insured shipping or local pickup.'}
                </div>
              </div>
            </div>

            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 6 }}>Terms &amp; Conditions</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              {auction.termsAndConditions || 'Standard AuctionHub terms apply.'}
            </p>
          </div>

          {/* Complete Bidding History (privacy-protected) */}
          <div className="card card-body">
            <div className="section-header" style={{ marginBottom: 12 }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                Bidding History ({auction.bidCount} bids)
              </h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Privacy-protected live feed
              </span>
            </div>

            {bids.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                No bids placed yet. Be the first bidder!
              </p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Bidder</th>
                      <th>Bid Amount</th>
                      <th>Placed At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bids.map((b, index) => {
                      const isMine = userId && b.bidder?._id === userId;
                      return (
                        <tr key={b._id}>
                          <td style={{ fontWeight: index === 0 ? 700 : 500 }}>
                            {isMine ? 'You' : b.bidder?.name || 'Bidder'}
                            {index === 0 && (
                              <span className="badge badge-active" style={{ marginLeft: 8 }}>
                                Highest
                              </span>
                            )}
                          </td>
                          <td className="mono" style={{ fontWeight: 700 }}>
                            {formatINR(b.amount)}
                          </td>
                          <td style={{ color: 'var(--text-muted)' }}>{formatDateTime(b.createdAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Section: Pricing, Bidders, Countdown, Bid Form, Seller */}
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="card card-body">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span className="badge badge-primary">{auction.category?.name}</span>
                <span className={`badge ${statusMeta.badge}`}>{statusMeta.label}</span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {user && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => toggleWatchlist(auction._id)}
                  >
                    <Heart size={15} fill={saved ? '#ef4444' : 'none'} color={saved ? '#ef4444' : 'currentColor'} />
                    {saved ? 'Saved' : 'Watchlist'}
                  </button>
                )}
                {user && !isSeller && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowReportModal(true)}
                    title="Report listing"
                  >
                    <Flag size={15} />
                  </button>
                )}
              </div>
            </div>

            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: 12, marginBottom: 8 }}>
              {auction.title}
            </h1>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 16 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <MapPin size={14} />
                {auction.location}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Users size={14} />
                {auction.uniqueBiddersCount ?? bids.length} bidders • {auction.bidCount} bids
              </span>
              {auction.autoExtend && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--accent)' }}>
                  <Clock size={14} /> Auto-extend enabled
                </span>
              )}
            </div>

            <div
              style={{
                background: 'var(--surface-alt)',
                borderRadius: 12,
                padding: 16,
                marginBottom: 16,
                display: 'grid',
                gap: 12,
              }}
            >
              <CountdownTimer
                endDate={auction.endDate}
                startDate={auction.startDate}
                status={auction.status}
                detailed
              />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, paddingTop: 6 }}>
                <div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Starting Price</div>
                  <div className="mono" style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                    {formatINR(auction.startingPrice)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Current Highest Bid</div>
                  <div
                    className="mono"
                    style={{
                      fontSize: '1.45rem',
                      fontWeight: 800,
                      color: auction.bidCount > 0 ? 'var(--success)' : 'var(--text)',
                    }}
                  >
                    {auction.bidCount > 0 ? formatINR(auction.currentBid) : 'No bids yet'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                <span>Min Increment: {formatINR(auction.minimumIncrement)}</span>
                <span>
                  Minimum Next Bid: <strong className="mono">{formatINR(minNextBid)}</strong>
                </span>
              </div>

              {auction.hasReserve && (
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: auction.reserveMet ? 'var(--success)' : 'var(--warning)' }}>
                  {auction.reserveMet ? 'Reserve price met' : 'Reserve price not yet met'}
                </div>
              )}

              {auction.highestBidder && (
                <div style={{ fontSize: '0.86rem' }}>
                  Current Leader: <strong>{isLeading ? 'You' : 'Active Bidder'}</strong>{' '}
                  {isLeading && <span className="badge badge-active">Leading!</span>}
                </div>
              )}
            </div>

            {/* Completed / Outcome Banner */}
            {auction.status === 'completed' && (
              <div className="alert alert-info">
                <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Trophy size={16} />
                  {auction.outcome === 'sold'
                    ? `Sold for ${formatINR(auction.winningBid)} (Winner: ${isWinner ? 'You!' : auction.winner?.name})`
                    : auction.outcome === 'reserve_not_met'
                    ? 'Ended — Unsold (Reserve Price Not Met)'
                    : 'Ended — Unsold (No Bids)'}
                </div>
                {isWinner && transaction && (
                  <div style={{ marginTop: 10 }}>
                    <Link to="/won-auctions" className="btn btn-primary btn-sm">
                      {transaction.status === 'Payment Pending'
                        ? 'Proceed to Checkout'
                        : `Transaction: ${transaction.status}`}
                    </Link>
                  </div>
                )}
              </div>
            )}

            {auction.status === 'upcoming' && (
              <div className="alert alert-info">
                This auction is <strong>Upcoming</strong> and will accept bids starting {formatDateTime(auction.startDate)}.
              </div>
            )}

            {auction.status === 'cancelled' && (
              <div className="alert alert-error">
                <ShieldAlert size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Auction Cancelled: {auction.cancellationReason || 'Cancelled'}
              </div>
            )}

            {/* Bidding Form */}
            {auction.status === 'active' && !isSeller && (
              <form onSubmit={handlePlaceBid}>
                <div className="form-group">
                  <label className="form-label">Your Bid Amount (₹)</label>
                  <input
                    type="number"
                    className="form-control mono"
                    min={minNextBid}
                    step={1}
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    required
                  />
                </div>

                <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                  {[0, auction.minimumIncrement, auction.minimumIncrement * 2].map((extra, i) => {
                    const quickVal = minNextBid + extra;
                    return (
                      <button
                        key={i}
                        type="button"
                        className="btn btn-secondary btn-sm mono"
                        onClick={() => setBidAmount(String(quickVal))}
                      >
                        {formatINR(quickVal)}
                      </button>
                    );
                  })}
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
                  <Gavel size={17} />
                  {submitting
                    ? 'Submitting Atomic Bid...'
                    : user
                    ? `Place Bid (${formatINR(bidAmount)})`
                    : 'Login to Place Bid'}
                </button>
              </form>
            )}

            {/* Seller Controls */}
            {isSeller && (
              <div className="alert alert-info" style={{ marginBottom: 0 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>You are the seller of this listing</div>
                <p style={{ fontSize: '0.84rem', marginBottom: 10 }}>
                  Self-bidding is disabled. You can edit or cancel only before bidding begins.
                </p>
                {auction.bidCount === 0 && ['upcoming', 'active'].includes(auction.status) && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <Link to={`/auctions/${auction._id}/edit`} className="btn btn-secondary btn-sm">
                      <Edit3 size={14} />
                      Edit Listing
                    </Link>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setShowCancelConfirm(true)}
                    >
                      <XCircle size={14} />
                      Cancel Auction
                    </button>
                  </div>
                )}
              </div>
            )}

            <div style={{ marginTop: 14, fontSize: '0.82rem', color: 'var(--text-muted)', display: 'grid', gap: 4 }}>
              <div>Start: {formatDateTime(auction.startDate)}</div>
              <div>End: {formatDateTime(auction.endDate)}</div>
            </div>
          </div>

          {/* Seller Card */}
          <div className="card card-body">
            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 10 }}>Seller Information</h3>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {auction.seller?.name}
                  {auction.seller?.isVerified && (
                    <span title="Verified Account">
                      <CheckCircle2 size={15} color="var(--primary)" />
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  {auction.seller?.location || auction.location}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700 }}>
                  <Star size={15} color="#f59e0b" fill="#f59e0b" />
                  {auction.seller?.ratingCount > 0 ? auction.seller.ratingAvg : 'New'}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {auction.seller?.ratingCount || 0} reviews
                </div>
              </div>
            </div>
          </div>

          {/* AI Deal Insights Card */}
          <div className="card card-body" style={{ borderColor: '#bfdbfe', background: '#f8faff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, color: '#1e3a8a' }}>
                <Sparkles size={16} color="var(--primary)" />
                AI Deal Insights
              </h3>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleLoadAiInsights}
                disabled={aiLoading}
              >
                {aiLoading ? 'Analyzing...' : aiInsights ? 'Refresh' : 'Analyze Deal'}
              </button>
            </div>

            {!aiInsights ? (
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Get instant AI-powered deal evaluation, key highlights, and smart bidding tips for this listing.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 8, fontSize: '0.85rem' }}>
                <div>
                  <span className="badge badge-primary">{aiInsights.insights?.dealRating}</span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginLeft: 8 }}>
                    {aiInsights.aiPowered ? `${aiInsights.provider.toUpperCase()} AI` : 'Smart Summary'}
                  </span>
                </div>
                <p style={{ color: '#334155' }}>{aiInsights.insights?.summary}</p>
                {Array.isArray(aiInsights.insights?.highlights) && (
                  <ul style={{ paddingLeft: 18, color: '#475569', display: 'grid', gap: 4 }}>
                    {aiInsights.insights.highlights.map((h, idx) => (
                      <li key={idx}>{h}</li>
                    ))}
                  </ul>
                )}
                <div style={{ background: '#eff6ff', padding: '8px 10px', borderRadius: 8, color: '#1e40af', fontWeight: 500 }}>
                  <strong>Tip:</strong> {aiInsights.insights?.biddingTip}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Seller's Other Products */}
      {sellerOtherAuctions.length > 0 && (
        <section style={{ marginTop: 44 }}>
          <div className="section-header">
            <div>
              <h2 className="section-title" style={{ fontSize: '1.35rem' }}>
                More from {auction.seller?.name}
              </h2>
              <p className="section-subtitle">Other active &amp; upcoming auctions by this seller</p>
            </div>
          </div>
          <div className="grid-auctions">
            {sellerOtherAuctions.map((item) => (
              <AuctionCard key={item._id} auction={item} />
            ))}
          </div>
        </section>
      )}

      {/* Related Auctions */}
      {relatedAuctions.length > 0 && (
        <section style={{ marginTop: 40 }}>
          <div className="section-header">
            <div>
              <h2 className="section-title" style={{ fontSize: '1.35rem' }}>Related Auctions</h2>
              <p className="section-subtitle">Similar listings in {auction.category?.name}</p>
            </div>
            <Link to={`/auctions?category=${auction.category?.slug}`} className="btn btn-secondary btn-sm">
              Browse Category →
            </Link>
          </div>
          <div className="grid-auctions">
            {relatedAuctions.map((item) => (
              <AuctionCard key={item._id} auction={item} />
            ))}
          </div>
        </section>
      )}

      {/* Cancel Confirmation Modal */}
      <ConfirmModal
        open={showCancelConfirm}
        title="Cancel Auction Listing"
        message="Are you sure you want to cancel this auction? This action cannot be undone."
        confirmLabel="Yes, Cancel Auction"
        onConfirm={handleCancelAuction}
        onCancel={() => setShowCancelConfirm(false)}
      />

      {/* Report Modal */}
      {showReportModal && (
        <div className="modal-backdrop">
          <div className="modal-panel card-body">
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 12 }}>Report Listing / Seller</h3>
            {reportMsg && <div className="alert alert-info">{reportMsg}</div>}
            <form onSubmit={handleSubmitReport}>
              <div className="form-group">
                <label className="form-label">Reason</label>
                <select
                  className="form-control"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                >
                  <option>Misleading Description</option>
                  <option>Counterfeit or Fake Item</option>
                  <option>Prohibited Item</option>
                  <option>Shill Bidding / Fraud</option>
                  <option>Abusive / Suspicious User</option>
                  <option>Inappropriate Content</option>
                  <option>Other</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Details</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowReportModal(false)}>
                  Close
                </button>
                <button type="submit" className="btn btn-danger">
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
