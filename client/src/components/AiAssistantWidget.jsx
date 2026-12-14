import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Send, X, Bot } from 'lucide-react';
import api from '../api/client';
import { formatINR } from '../utils/format';

const STARTER_PROMPTS = [
  'Find laptops or mobiles live now',
  'How does reserve price work?',
  'How do I sell an item on AuctionHub?',
];

export default function AiAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [providerLabel, setProviderLabel] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hi! I am AuctionHub AI. Ask me to find live auctions, compare prices, or explain bidding rules.',
      matchedAuctions: [],
    },
  ]);

  const sendMessage = async (textOverride) => {
    const query = (textOverride ?? input).trim();
    if (!query || loading) return;

    const userMsg = { role: 'user', content: query };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textOverride) setInput('');
    setLoading(true);

    try {
      const { data } = await api.post('/ai/chat', {
        message: query,
        history: nextHistory.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      });
      setProviderLabel(data.aiPowered ? `${data.provider.toUpperCase()} AI` : 'Smart Assistant');
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply,
          matchedAuctions: data.matchedAuctions || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err.response?.data?.message || 'Unable to reach AuctionHub AI right now.',
          matchedAuctions: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn btn-primary"
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 90,
            borderRadius: 999,
            padding: '12px 18px',
            boxShadow: '0 12px 28px rgba(37, 99, 235, 0.35)',
          }}
        >
          <Sparkles size={17} />
          Ask AuctionHub AI
        </button>
      )}

      {open && (
        <div
          className="card"
          style={{
            position: 'fixed',
            bottom: 20,
            right: 20,
            width: 370,
            maxWidth: 'calc(100vw - 24px)',
            height: 500,
            maxHeight: 'calc(100vh - 90px)',
            zIndex: 95,
            display: 'flex',
            flexDirection: 'column',
            boxShadow: 'var(--shadow-lg)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              background: 'linear-gradient(135deg, #1e3a8a, #4f46e5)',
              color: '#fff',
              padding: '12px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bot size={19} />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>AuctionHub AI Concierge</div>
                <div style={{ fontSize: '0.7rem', color: '#dbeafe' }}>
                  {providerLabel || 'Powered by AI API'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{
                background: 'rgba(255,255,255,0.16)',
                border: 'none',
                color: '#fff',
                borderRadius: 8,
                width: 28,
                height: 28,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
              aria-label="Close AI Assistant"
            >
              <X size={16} />
            </button>
          </div>

          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              background: 'var(--bg)',
            }}
          >
            {messages.map((m, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                }}
              >
                <div
                  style={{
                    padding: '9px 12px',
                    borderRadius: 12,
                    fontSize: '0.85rem',
                    lineHeight: 1.45,
                    background: m.role === 'user' ? 'var(--primary)' : '#fff',
                    color: m.role === 'user' ? '#fff' : 'var(--text)',
                    border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                    whiteSpace: 'pre-line',
                  }}
                >
                  {m.content}
                </div>

                {m.matchedAuctions && m.matchedAuctions.length > 0 && (
                  <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
                    {m.matchedAuctions.map((a) => (
                      <Link
                        key={a._id}
                        to={`/auctions/${a._id}`}
                        onClick={() => setOpen(false)}
                        style={{
                          background: '#fff',
                          border: '1px solid var(--border)',
                          borderRadius: 10,
                          padding: '8px 10px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: '0.78rem',
                        }}
                      >
                        <span style={{ fontWeight: 600, color: 'var(--primary)' }}>{a.title}</span>
                        <span className="mono" style={{ fontWeight: 700, flexShrink: 0 }}>
                          {formatINR(a.bidCount > 0 ? a.currentBid : a.startingPrice)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Thinking...
              </div>
            )}
          </div>

          {messages.length <= 2 && (
            <div
              style={{
                padding: '6px 12px',
                display: 'flex',
                gap: 6,
                flexWrap: 'wrap',
                borderTop: '1px solid var(--border)',
                background: '#fff',
              }}
            >
              {STARTER_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendMessage(p)}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.72rem', padding: '4px 9px', borderRadius: 999 }}
                >
                  {p}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            style={{
              padding: 10,
              borderTop: '1px solid var(--border)',
              background: '#fff',
              display: 'flex',
              gap: 8,
            }}
          >
            <input
              className="form-control"
              style={{ padding: '8px 11px', fontSize: '0.85rem' }}
              placeholder="Ask about auctions or rules..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={loading || !input.trim()}>
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
