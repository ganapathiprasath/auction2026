export function AuctionCardSkeleton() {
  return (
    <div className="auction-card">
      <div className="skeleton" style={{ height: 196, borderRadius: 0 }} />
      <div className="auction-card-body">
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <div className="skeleton" style={{ width: 80, height: 14 }} />
          <div className="skeleton" style={{ width: 90, height: 14 }} />
        </div>
        <div className="skeleton" style={{ width: '90%', height: 20, marginTop: 4 }} />
        <div className="skeleton" style={{ width: '60%', height: 14 }} />
        <div className="auction-card-price-row">
          <div>
            <div className="skeleton" style={{ width: 70, height: 10, marginBottom: 6 }} />
            <div className="skeleton" style={{ width: 95, height: 22 }} />
          </div>
          <div className="skeleton" style={{ width: 96, height: 32 }} />
        </div>
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 4 }) {
  return (
    <div className="grid-auctions">
      {Array.from({ length: count }).map((_, idx) => (
        <AuctionCardSkeleton key={idx} />
      ))}
    </div>
  );
}
