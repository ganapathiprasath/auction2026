import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { getTimeRemaining } from '../utils/format';

export default function CountdownTimer({ endDate, startDate, status, compact = false, detailed = false }) {
  const target = status === 'upcoming' && startDate ? startDate : endDate;
  const [time, setTime] = useState(() => getTimeRemaining(target));

  useEffect(() => {
    setTime(getTimeRemaining(target));
    const timer = setInterval(() => {
      setTime(getTimeRemaining(target));
    }, 1000);
    return () => clearInterval(timer);
  }, [target]);

  if (status === 'completed' || status === 'cancelled') {
    return (
      <span className="mono" style={{ fontSize: compact ? '0.78rem' : '0.88rem', color: 'var(--text-muted)' }}>
        {status === 'cancelled' ? 'Cancelled' : 'Ended'}
      </span>
    );
  }

  const isUrgent = status === 'active' && time.totalMs > 0 && time.totalMs < 3600 * 1000;

  if (detailed) {
    const boxes = [
      { label: 'Days', value: time.days },
      { label: 'Hours', value: time.hours },
      { label: 'Mins', value: time.minutes },
      { label: 'Secs', value: time.seconds },
    ];
    return (
      <div>
        <div style={{ fontSize: '0.74rem', fontWeight: 600, color: isUrgent ? 'var(--danger)' : 'var(--text-muted)', marginBottom: 6 }}>
          {status === 'upcoming' ? 'Auction Starts In' : 'Time Remaining'}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {boxes.map((b) => (
            <div
              key={b.label}
              style={{
                background: isUrgent ? 'var(--danger-soft)' : '#fff',
                border: `1px solid ${isUrgent ? '#fecaca' : 'var(--border)'}`,
                borderRadius: 10,
                padding: '8px 6px',
                textAlign: 'center',
              }}
            >
              <div
                className="mono"
                style={{
                  fontSize: '1.15rem',
                  fontWeight: 800,
                  color: isUrgent ? 'var(--danger)' : 'var(--text)',
                }}
              >
                {String(b.value).padStart(2, '0')}
              </div>
              <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                {b.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <span
      className="mono"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        fontSize: compact ? '0.78rem' : '0.9rem',
        fontWeight: 600,
        color: isUrgent ? 'var(--danger)' : status === 'upcoming' ? '#4338ca' : 'var(--text)',
      }}
    >
      <Clock size={compact ? 13 : 15} />
      {status === 'upcoming' ? `Starts in ${time.text}` : time.text}
    </span>
  );
}
