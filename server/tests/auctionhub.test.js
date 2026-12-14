const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { io: ClientIO } = require('socket.io-client');

const { createApp } = require('../src/app');
const { initSocket } = require('../src/sockets');
const { ensureDefaultCategoriesAndAdmin } = require('../src/utils/seedData');
const { processAuctionLifecycles } = require('../src/services/auctionLifecycle');
const Category = require('../src/models/Category');
const Auction = require('../src/models/Auction');
const Watchlist = require('../src/models/Watchlist');

let mongod;
let app;
let httpServer;
let serverUrl;

let ganapathiToken;
let ananyaToken;
let rohanToken;
let adminToken;
let ganapathiVerifyToken;

let electronicsCatId;
let laptopAuctionId;
let reserveAuctionId;
let upcomingAuctionId;
let unsoldAuctionId;

before(async () => {
  mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 30000 } });
  await mongoose.connect(mongod.getUri());
  await ensureDefaultCategoriesAndAdmin();
  app = createApp();
  httpServer = http.createServer(app);
  initSocket(httpServer);
  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => {
      const addr = httpServer.address();
      serverUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  const cat = await Category.findOne({ slug: 'electronics' });
  electronicsCatId = cat._id.toString();
});

after(async () => {
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('AuctionHub Full-Stack API & Real-Time Integration Tests', () => {
  it('registers unified single-account users, verifies email, and logs in admin', async () => {
    const res1 = await request(app).post('/api/auth/register').send({
      name: 'Ganapathi',
      email: 'ganapathi@test.com',
      phone: '+91 9876543210',
      password: 'Password123',
      location: 'Chennai',
      interests: ['electronics', 'laptops'],
    });
    assert.equal(res1.status, 201);
    assert.equal(res1.body.user.role, 'user');
    assert.equal(res1.body.user.isVerified, false);
    ganapathiToken = res1.body.token;
    ganapathiVerifyToken = res1.body.demoVerificationToken;

    const verifyRes = await request(app).get(`/api/auth/verify-email/${ganapathiVerifyToken}`);
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.user.isVerified, true);

    const res2 = await request(app).post('/api/auth/register').send({
      name: 'Ananya',
      email: 'ananya@test.com',
      phone: '+91 9876543211',
      password: 'Password123',
    });
    assert.equal(res2.status, 201);
    ananyaToken = res2.body.token;

    const res3 = await request(app).post('/api/auth/register').send({
      name: 'Rohan',
      email: 'rohan@test.com',
      phone: '+91 9876543212',
      password: 'Password123',
    });
    assert.equal(res3.status, 201);
    rohanToken = res3.body.token;

    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@auctionhub.com',
      password: 'Admin@123',
    });
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.body.user.role, 'admin');
    adminToken = adminRes.body.token;
  });

  it('supports forgot-password and reset-password flow', async () => {
    const forgot = await request(app).post('/api/auth/forgot-password').send({
      email: 'rohan@test.com',
    });
    assert.equal(forgot.status, 200);
    assert.ok(forgot.body.demoResetCode);

    const reset = await request(app).post('/api/auth/reset-password').send({
      email: 'rohan@test.com',
      resetCode: forgot.body.demoResetCode,
      newPassword: 'NewPassword123',
    });
    assert.equal(reset.status, 200);

    const loginNew = await request(app).post('/api/auth/login').send({
      email: 'rohan@test.com',
      password: 'NewPassword123',
    });
    assert.equal(loginNew.status, 200);
    rohanToken = loginNew.body.token;
  });

  it('allows same account to act as Seller (create auction) and Buyer (bid on another)', async () => {
    const now = Date.now();
    const createLaptop = await request(app)
      .post('/api/auctions')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({
        title: 'Dell Inspiron Laptop',
        description: 'Great condition laptop for college projects',
        category: electronicsCatId,
        startingPrice: 15000,
        minimumIncrement: 500,
        productCondition: 'Like New',
        shippingInformation: 'Insured courier included',
        startDate: new Date(now - 60_000).toISOString(),
        endDate: new Date(now + 3600_000).toISOString(),
        location: 'Chennai',
      });
    assert.equal(createLaptop.status, 201);
    assert.equal(createLaptop.body.auction.productCondition, 'Like New');
    assert.equal(createLaptop.body.auction.autoExtend, false);
    laptopAuctionId = createLaptop.body.auction._id;

    // Ananya creates an auction; Ganapathi bids on it using his SAME account
    const createPhone = await request(app)
      .post('/api/auctions')
      .set('Authorization', `Bearer ${ananyaToken}`)
      .send({
        title: 'Mobile Phone',
        description: 'Flagship Android smartphone',
        category: electronicsCatId,
        startingPrice: 10000,
        minimumIncrement: 500,
        startDate: new Date(now - 60_000).toISOString(),
        endDate: new Date(now + 3600_000).toISOString(),
        location: 'Bengaluru',
      });
    assert.equal(createPhone.status, 201);

    const ganapathiBid = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({ auctionId: createPhone.body.auction._id, amount: 10000 });
    assert.equal(ganapathiBid.status, 201);
  });

  it('prevents seller from bidding on own auction and enforces minimum increments', async () => {
    const selfBid = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({ auctionId: laptopAuctionId, amount: 15000 });
    assert.equal(selfBid.status, 400);
    assert.match(selfBid.body.message, /own auction/i);

    const lowBid = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${ananyaToken}`)
      .send({ auctionId: laptopAuctionId, amount: 14000 });
    assert.equal(lowBid.status, 400);

    const firstValid = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${ananyaToken}`)
      .send({ auctionId: laptopAuctionId, amount: 15000 });
    assert.equal(firstValid.status, 201);

    const lowInc = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${rohanToken}`)
      .send({ auctionId: laptopAuctionId, amount: 15200 });
    assert.equal(lowInc.status, 400);
  });

  it('broadcasts live Socket.IO bid updates and handles concurrent bids atomically', async () => {
    const socket = ClientIO(serverUrl, { transports: ['websocket'] });
    await new Promise((resolve) => socket.on('connect', resolve));
    socket.emit('join:auction', laptopAuctionId);

    const socketEventPromise = new Promise((resolve) => {
      socket.once('bid:placed', (payload) => resolve(payload));
    });

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/bids')
        .set('Authorization', `Bearer ${ananyaToken}`)
        .send({ auctionId: laptopAuctionId, amount: 16000 }),
      request(app)
        .post('/api/bids')
        .set('Authorization', `Bearer ${rohanToken}`)
        .send({ auctionId: laptopAuctionId, amount: 16000 }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [201, 409]);

    const liveEvent = await socketEventPromise;
    assert.equal(liveEvent.currentBid, 16000);
    socket.disconnect();

    const detail = await request(app).get(`/api/auctions/${laptopAuctionId}`);
    assert.equal(detail.body.auction.currentBid, 16000);
    assert.equal(detail.body.auction.bidCount, 2);
  });

  it('prevents editing or cancelling auction after bidding has begun', async () => {
    const editRes = await request(app)
      .put(`/api/auctions/${laptopAuctionId}`)
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({ title: 'Edited Title' });
    assert.equal(editRes.status, 400);

    const cancelRes = await request(app)
      .post(`/api/auctions/${laptopAuctionId}/cancel`)
      .set('Authorization', `Bearer ${ganapathiToken}`);
    assert.equal(cancelRes.status, 400);
  });

  it('activates upcoming auctions automatically and handles watchlist & notifications', async () => {
    const now = Date.now();
    const upRes = await request(app)
      .post('/api/auctions')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({
        title: 'Scheduled Mechanical Keyboard',
        description: 'Custom tactile switches mechanical keyboard',
        category: electronicsCatId,
        startingPrice: 3000,
        minimumIncrement: 200,
        startDate: new Date(now + 60_000).toISOString(),
        endDate: new Date(now + 7200_000).toISOString(),
        location: 'Chennai',
      });
    assert.equal(upRes.status, 201);
    assert.equal(upRes.body.auction.status, 'upcoming');
    upcomingAuctionId = upRes.body.auction._id;

    // Watchlist add & verify Watchlist collection
    const watchRes = await request(app)
      .post(`/api/auctions/${upcomingAuctionId}/watchlist`)
      .set('Authorization', `Bearer ${rohanToken}`);
    assert.equal(watchRes.status, 200);
    assert.equal(watchRes.body.inWatchlist, true);

    const wlCount = await Watchlist.countDocuments({ auctionId: upcomingAuctionId });
    assert.equal(wlCount, 1);

    // Move startDate into past and run scheduler processor
    await Auction.updateOne({ _id: upcomingAuctionId }, { $set: { startDate: new Date(now - 5000) } });
    await processAuctionLifecycles();

    const activated = await request(app).get(`/api/auctions/${upcomingAuctionId}`);
    assert.equal(activated.body.auction.status, 'active');

    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${rohanToken}`);
    assert.equal(notifRes.status, 200);
  });

  it('automatically selects winner, handles unsold auctions, respects reserve price, and manages simulated payments', async () => {
    const now = Date.now();
    const resAuction = await request(app)
      .post('/api/auctions')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({
        title: 'Vintage Camera',
        description: 'Classic film camera with 50mm lens',
        category: electronicsCatId,
        startingPrice: 5000,
        minimumIncrement: 500,
        reservePrice: 12000,
        startDate: new Date(now - 60_000).toISOString(),
        endDate: new Date(now + 60_000).toISOString(),
        location: 'Chennai',
      });
    assert.equal(resAuction.status, 201);
    reserveAuctionId = resAuction.body.auction._id;

    const noBidsAuction = await request(app)
      .post('/api/auctions')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({
        title: 'Unused Tripod',
        description: 'Lightweight aluminum camera tripod',
        category: electronicsCatId,
        startingPrice: 2000,
        minimumIncrement: 100,
        startDate: new Date(now - 60_000).toISOString(),
        endDate: new Date(now + 60_000).toISOString(),
        location: 'Chennai',
      });
    assert.equal(noBidsAuction.status, 201);
    unsoldAuctionId = noBidsAuction.body.auction._id;

    await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${rohanToken}`)
      .send({ auctionId: reserveAuctionId, amount: 6000 });

    await Auction.updateMany(
      { _id: { $in: [laptopAuctionId, reserveAuctionId, unsoldAuctionId] } },
      { $set: { endDate: new Date(Date.now() - 1000) } }
    );
    await processAuctionLifecycles();

    const reserveDetail = await request(app).get(`/api/auctions/${reserveAuctionId}`);
    assert.equal(reserveDetail.body.auction.status, 'completed');
    assert.equal(reserveDetail.body.auction.outcome, 'reserve_not_met');
    assert.equal(reserveDetail.body.auction.winner, null);

    const unsoldDetail = await request(app).get(`/api/auctions/${unsoldAuctionId}`);
    assert.equal(unsoldDetail.body.auction.status, 'completed');
    assert.equal(unsoldDetail.body.auction.outcome, 'no_bids');

    const laptopDetail = await request(app).get(`/api/auctions/${laptopAuctionId}`);
    assert.equal(laptopDetail.body.auction.status, 'completed');
    assert.equal(laptopDetail.body.auction.outcome, 'sold');
    assert.equal(laptopDetail.body.auction.winningBid, 16000);

    const winnerToken =
      laptopDetail.body.auction.winner.email === 'ananya@test.com' ? ananyaToken : rohanToken;

    const wonRes = await request(app)
      .get('/api/auctions/won')
      .set('Authorization', `Bearer ${winnerToken}`);
    assert.equal(wonRes.status, 200);
    assert.equal(wonRes.body.auctions.length, 1);
    const txId = wonRes.body.auctions[0].transaction._id;
    assert.equal(wonRes.body.auctions[0].transaction.status, 'Payment Pending');

    const okPay = await request(app)
      .post(`/api/transactions/${txId}/pay`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({
        paymentMethod: 'Simulated UPI',
        shippingAddress: '42 Anna Salai, Chennai',
        simulateFailure: false,
      });
    assert.equal(okPay.status, 200);
    assert.equal(okPay.body.transaction.status, 'Payment Completed');

    const confirmOrder = await request(app)
      .post(`/api/transactions/${txId}/confirm-order`)
      .set('Authorization', `Bearer ${ganapathiToken}`);
    assert.equal(confirmOrder.status, 200);
    assert.equal(confirmOrder.body.transaction.status, 'Order Completed');
  });

  it('supports admin management (users, categories, auto-extend, reports, overview)', async () => {
    const overview = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(overview.status, 200);
    assert.ok(overview.body.metrics.totalUsers >= 3);
    assert.ok(Array.isArray(overview.body.dailyActivity));

    const toggleExtend = await request(app)
      .patch(`/api/admin/auctions/${upcomingAuctionId}/auto-extend`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ autoExtend: true });
    assert.equal(toggleExtend.status, 200);
    assert.equal(toggleExtend.body.auction.autoExtend, true);

    const reportRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${ananyaToken}`)
      .send({
        auctionId: upcomingAuctionId,
        reason: 'Misleading Description',
        details: 'Testing admin report workflow',
      });
    assert.equal(reportRes.status, 201);

    const addCat = await request(app)
      .post('/api/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Musical Instruments', description: 'Guitars, keyboards, drums' });
    assert.equal(addCat.status, 201);
  });

  it('provides AI listing assistant, deal insights, and marketplace chat endpoints', async () => {
    const statusRes = await request(app).get('/api/ai/status');
    assert.equal(statusRes.status, 200);
    assert.equal(typeof statusRes.body.aiConfigured, 'boolean');

    const genRes = await request(app)
      .post('/api/ai/generate-listing')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({
        title: 'MacBook Pro M2 16GB',
        notes: '1 year old, mint condition with charger',
        condition: 'Like New',
      });
    assert.equal(genRes.status, 200);
    assert.ok(genRes.body.listing.description);
    assert.ok(genRes.body.listing.suggestedStartingPrice > 0);

    const insightsRes = await request(app).post(`/api/ai/auction-insights/${upcomingAuctionId}`);
    assert.equal(insightsRes.status, 200);
    assert.ok(insightsRes.body.insights.summary);
    assert.ok(insightsRes.body.insights.biddingTip);

    const chatRes = await request(app)
      .post('/api/ai/chat')
      .send({ message: 'Find me a mechanical keyboard or electronics auction' });
    assert.equal(chatRes.status, 200);
    assert.ok(chatRes.body.reply);
    assert.ok(Array.isArray(chatRes.body.matchedAuctions));
  });

  it('rejects unsafe image URLs and non-numeric pricing on auction creation', async () => {
    const now = Date.now();
    const badUrlRes = await request(app)
      .post('/api/auctions')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({
        title: 'Invalid URL Test Item',
        description: 'Testing image URL validation on backend',
        category: electronicsCatId,
        startingPrice: 1000,
        minimumIncrement: 100,
        startDate: new Date(now - 10_000).toISOString(),
        endDate: new Date(now + 3600_000).toISOString(),
        location: 'Chennai',
        imageUrls: ['javascript:alert(1)'],
      });
    assert.equal(badUrlRes.status, 400);

    const badPriceRes = await request(app)
      .post('/api/auctions')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({
        title: 'Invalid Price Test Item',
        description: 'Testing numeric pricing validation on backend',
        category: electronicsCatId,
        startingPrice: 'not-a-number',
        minimumIncrement: 100,
        startDate: new Date(now - 10_000).toISOString(),
        endDate: new Date(now + 3600_000).toISOString(),
        location: 'Chennai',
      });
    assert.equal(badPriceRes.status, 400);
  });
});
