import { Link } from 'react-router-dom';
import { Heart, MapPin, Gavel, User as UserIcon } from 'lucide-react';
import CountdownTimer from './CountdownTimer';
import { formatINR, getImageUrl } from '../utils/format';
import { useAuth } from '../context/AuthContext';

export function getDisplayStatus(auction) {
  if (auction.status === 'upcoming') return { label: 'Upcoming', badge: 'badge-upcoming' };
  if (auction.status === 'active') return { label: 'Live', badge: 'badge-live' };
  if (auction.status === 'cancelled') return { label: 'Cancelled', badge: 'badge-cancelled' };
  if (auction.status === 'completed') {
    if (auction.outcome === 'sold') return { label: 'Sold', badge: 'badge-sold' };
    if (auction.outcome === 'no_bids' || auction.outcome === 'reserve_not_met') {
      return { label: 'Unsold', badge: 'badge-unsold' };
    }
    return { label: 'Ended', badge: 'badge-ended' };
  }
  return { label: auction.status, badge: 'badge-completed' };
}

export default function AuctionCard({ auction }) {
  const { user, toggleWatchlist, isWatchlisted } = useAuth();
  const saved = isWatchlisted(auction._id);

  const hasBids = auction.bidCount > 0;
  const highestBid = hasBids ? auction.currentBid : 0;
  const statusMeta = getDisplayStatus(auction);

  const handleWatchlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleWatchlist(auction._id);
  };

  return (
    <Link to={`/auctions/${auction._id}`} className="auction-card">
      <div className="auction-card-media">
        <img src={getImageUrl(auction.images?.[0])} alt={auction.title} loading="lazy" />
        <div className="auction-card-top-badges">
          <span className={`badge ${statusMeta.badge}`}>{statusMeta.label}</span>
          {user && (
            <button
              type="button"
              className={`watchlist-btn ${saved ? 'saved' : ''}`}
              onClick={handleWatchlist}
              title={saved ? 'Remove from watchlist' : 'Save to watchlist'}
            >
              <Heart size={16} fill={saved ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      </div>

      <div className="auction-card-body">
        <div className="auction-card-meta">
          <span style={{ fontWeight: 600, color: 'var(--primary)' }}>
            {auction.category?.name || 'General'}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <MapPin size={12} />
            {auction.location}
          </span>
        </div>

        <h3 className="auction-card-title">{auction.title}</h3>

        <div className="auction-card-meta">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <UserIcon size={12} />
            {auction.seller?.name || 'Seller'}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Gavel size={13} />
            {auction.bidCount} {auction.bidCount === 1 ? 'bid' : 'bids'}
          </span>
        </div>

        <div style={{ paddingTop: 2 }}>
          <CountdownTimer
            endDate={auction.endDate}
            startDate={auction.startDate}
            status={auction.status}
            compact
          />
        </div>

        <div className="auction-card-price-row">
          <div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
              Start: <span className="mono">{formatINR(auction.startingPrice)}</span>
            </div>
            <div className="mono" style={{ fontSize: '1.12rem', fontWeight: 800, color: hasBids ? 'var(--success)' : 'var(--text)' }}>
              {hasBids ? formatINR(highestBid) : formatINR(auction.startingPrice)}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              {hasBids ? 'Highest Bid' : 'No Bids Yet'}
            </div>
          </div>
          <span className="btn btn-primary btn-sm">View Auction</span>
        </div>
      </div>
    </Link>
  );
}
