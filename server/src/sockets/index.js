const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../middleware/auth');
const { isOriginAllowed } = require('../middleware/security');

let ioInstance = null;

function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by Socket.IO CORS'));
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  ioInstance.on('connection', (socket) => {
    const token = socket.handshake.auth?.token;
    if (token) {
      try {
        const decoded = jwt.verify(token, getJwtSecret());
        socket.join(`user:${decoded.id}`);
      } catch (_err) {
        // Anonymous socket still allowed for public auction room updates
      }
    }

    socket.on('join:auction', (auctionId) => {
      if (auctionId) socket.join(`auction:${auctionId}`);
    });

    socket.on('leave:auction', (auctionId) => {
      if (auctionId) socket.leave(`auction:${auctionId}`);
    });
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

function emitToUser(userId, event, payload) {
  if (ioInstance && userId) {
    ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
  }
}

function emitToAuction(auctionId, event, payload) {
  if (ioInstance && auctionId) {
    ioInstance.to(`auction:${auctionId.toString()}`).emit(event, payload);
  }
}

function emitGlobal(event, payload) {
  if (ioInstance) {
    ioInstance.emit(event, payload);
  }
}

module.exports = {
  initSocket,
  getIO,
  emitToUser,
  emitToAuction,
  emitGlobal,
};
