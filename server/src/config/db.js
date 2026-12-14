const mongoose = require('mongoose');

let memoryServer = null;

async function connectDB(uriOverride) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = uriOverride || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/auctionhub';

  if (process.env.USE_MEMORY_DB === 'true' && !uriOverride) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('[DB] Running with embedded MongoMemoryServer');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  });

  console.log(`[DB] Connected to MongoDB: ${uri.includes('mongodb.net') ? 'MongoDB Atlas' : uri}`);
  return mongoose.connection;
}

function getDbStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'unknown';
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB, getDbStatus };
