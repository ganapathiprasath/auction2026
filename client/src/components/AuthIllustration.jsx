import { Gavel, ShieldCheck, Zap, Users } from 'lucide-react';

export default function AuthIllustration({ badge = 'Unified Single Account', title, subtitle }) {
  return (
    <div
      style={{
        background: 'linear-gradient(145deg, #0f172a 0%, #1e3a8a 58%, #4f46e5 100%)',
        color: '#fff',
        padding: '42px 36px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 28,
      }}
    >
      <div>
        <span
          className="badge"
          style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', marginBottom: 14 }}
        >
          {badge}
        </span>
        <h2 style={{ fontSize: '1.85rem', fontWeight: 800, lineHeight: 1.2, marginBottom: 10 }}>
          {title}
        </h2>
        <p style={{ color: '#dbeafe', fontSize: '0.95rem', lineHeight: 1.6 }}>{subtitle}</p>
      </div>

      {/* Crisp Vector Illustration */}
      <div style={{ display: 'flex', justifyContent: 'center', padding: '10px 0' }}>
        <svg viewBox="0 0 360 220" width="100%" style={{ maxWidth: 320 }} fill="none">
          <rect x="20" y="24" width="320" height="172" rx="18" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.22)" />
          <rect x="40" y="46" width="130" height="84" rx="12" fill="rgba(255,255,255,0.16)" />
          <circle cx="105" cy="88" r="24" fill="#60a5fa" fillOpacity="0.4" />
          <path d="M94 96L116 74M116 74H100M116 74V90" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="188" y="48" width="128" height="14" rx="7" fill="rgba(255,255,255,0.85)" />
          <rect x="188" y="72" width="96" height="10" rx="5" fill="rgba(219,234,254,0.65)" />
          <rect x="188" y="96" width="112" height="32" rx="8" fill="#22c55e" />
          <text x="244" y="117" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700" fontFamily="Inter, sans-serif">
            LIVE BIDDING
          </text>
          <rect x="40" y="148" width="276" height="28" rx="8" fill="rgba(15,23,42,0.35)" />
          <circle cx="58" cy="162" r="6" fill="#4ade80" />
          <rect x="74" y="157" width="150" height="10" rx="5" fill="rgba(255,255,255,0.75)" />
          <rect x="248" y="156" width="54" height="12" rx="6" fill="#facc15" />
        </svg>
      </div>

      <div style={{ display: 'grid', gap: 12, fontSize: '0.86rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#e0e7ff' }}>
          <Users size={17} color="#93c5fd" />
          <span>One account for both buying &amp; selling</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#e0e7ff' }}>
          <Zap size={17} color="#fde047" />
          <span>Real-time Socket.IO bid updates &amp; outbid alerts</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#e0e7ff' }}>
          <ShieldCheck size={17} color="#86efac" />
          <span>Atomic server-side bid validation &amp; auto-close</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#e0e7ff' }}>
          <Gavel size={17} color="#c4b5fd" />
          <span>Self-bidding prevention &amp; transparent history</span>
        </div>
      </div>
    </div>
  );
}
