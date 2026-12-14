const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');

const isTestEnv = process.env.NODE_ENV === 'test' || process.argv.includes('--test');

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTestEnv ? 10000 : 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests from this IP, please try again shortly.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTestEnv ? 10000 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts, please wait 15 minutes.' },
});

const bidLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTestEnv ? 10000 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Bidding rate limit exceeded. Please slow down.' },
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTestEnv ? 10000 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'AI request rate limit exceeded. Please wait a minute.' },
});

function getAllowedOrigins() {
  const raw = process.env.CLIENT_URL || 'http://localhost:5173';
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

function isOriginAllowed(origin) {
  if (!origin) return true; // allow server-to-server / Postman / curl / health checks
  const allowed = getAllowedOrigins();
  const normalized = origin.replace(/\/$/, '');
  if (allowed.includes('*') || allowed.includes(normalized)) return true;
  // Allow Vercel preview deployments when ALLOW_VERCEL_PREVIEWS=true
  if (process.env.ALLOW_VERCEL_PREVIEWS === 'true' && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized)) {
    return true;
  }
  return false;
}

function applySecurityMiddleware(app) {
  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(mongoSanitize());
  app.use('/api', apiLimiter);
}

module.exports = {
  applySecurityMiddleware,
  authLimiter,
  bidLimiter,
  aiLimiter,
  getAllowedOrigins,
  isOriginAllowed,
};
