const nodemailer = require('nodemailer');

let transporter = null;

function isMailerConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter() {
  if (transporter) return transporter;
  if (!isMailerConfigured()) return null;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false') === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return transporter;
}

function getClientUrl() {
  const raw = process.env.CLIENT_URL || 'http://localhost:5173';
  return raw.split(',')[0].trim().replace(/\/$/, '');
}

async function sendEmail({ to, subject, html, text }) {
  if (!to) return { sent: false, reason: 'Missing recipient' };
  const tx = getTransporter();
  if (!tx) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[Mailer:DevFallback] To: ${to} | Subject: ${subject}`);
    }
    return { sent: false, simulated: true };
  }

  try {
    const info = await tx.sendMail({
      from: process.env.SMTP_FROM || `"AuctionHub" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text: text || subject,
      html: html || `<p>${text || subject}</p>`,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.error('[Mailer] Send error:', err.message);
    return { sent: false, error: err.message };
  }
}

async function sendVerificationEmail(user, token) {
  const verifyUrl = `${getClientUrl()}/verify-email/${token}`;
  return sendEmail({
    to: user.email,
    subject: 'Verify your AuctionHub account',
    text: `Welcome to AuctionHub, ${user.name}! Verify your email here: ${verifyUrl}`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#0f172a;">Welcome to AuctionHub, ${user.name}!</h2>
        <p style="color:#475569;">Confirm your email address to activate full marketplace notifications and trust badge.</p>
        <p style="margin:24px 0;">
          <a href="${verifyUrl}" style="background:#2563eb;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600;">
            Verify Email Address
          </a>
        </p>
        <p style="font-size:12px;color:#64748b;">Or copy this link: ${verifyUrl}</p>
      </div>
    `,
  });
}

async function sendPasswordResetEmail(user, resetCode, rawToken) {
  const resetUrl = `${getClientUrl()}/reset-password/${rawToken}?email=${encodeURIComponent(user.email)}`;
  return sendEmail({
    to: user.email,
    subject: 'AuctionHub Password Reset',
    text: `Your AuctionHub password reset code is ${resetCode}. Or visit: ${resetUrl}`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#0f172a;">Password Reset Request</h2>
        <p style="color:#475569;">Use the 6-digit verification code below or click the reset button (valid for 15 minutes):</p>
        <div style="font-size:28px;font-weight:800;letter-spacing:4px;color:#2563eb;margin:16px 0;">${resetCode}</div>
        <p style="margin:20px 0;">
          <a href="${resetUrl}" style="background:#2563eb;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600;">
            Reset Password
          </a>
        </p>
      </div>
    `,
  });
}

async function sendOutbidEmail(user, auction, newAmount) {
  if (!user?.email || user.notificationPreferences?.emailOutbid === false) return;
  const url = `${getClientUrl()}/auctions/${auction._id}`;
  return sendEmail({
    to: user.email,
    subject: `You've been outbid on "${auction.title}"`,
    text: `Someone placed a bid of ₹${Number(newAmount).toLocaleString('en-IN')} on "${auction.title}". Bid again: ${url}`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#d97706;">You've been outbid!</h2>
        <p>Another bidder just placed <strong>₹${Number(newAmount).toLocaleString('en-IN')}</strong> on <strong>${auction.title}</strong>.</p>
        <p style="margin:20px 0;"><a href="${url}" style="background:#2563eb;color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Place Higher Bid</a></p>
      </div>
    `,
  });
}

async function sendAuctionWonEmail(user, auction, winningBid) {
  if (!user?.email || user.notificationPreferences?.emailWin === false) return;
  const url = `${getClientUrl()}/won-auctions`;
  return sendEmail({
    to: user.email,
    subject: `Congratulations! You won "${auction.title}"`,
    text: `You won "${auction.title}" with a final bid of ₹${Number(winningBid).toLocaleString('en-IN')}. View details: ${url}`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#16a34a;">Congratulations, ${user.name}!</h2>
        <p>You won <strong>${auction.title}</strong> with a winning bid of <strong>₹${Number(winningBid).toLocaleString('en-IN')}</strong>.</p>
        <p style="margin:20px 0;"><a href="${url}" style="background:#16a34a;color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:600;">View Won Auction</a></p>
      </div>
    `,
  });
}

module.exports = {
  isMailerConfigured,
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendOutbidEmail,
  sendAuctionWonEmail,
};
