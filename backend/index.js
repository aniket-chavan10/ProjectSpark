const express = require('express');
const dotenv = require('dotenv');
const path = require('path');
const cors = require('cors');
const http = require('http'); 
const socketIo = require('socket.io');
const db = require('./dbconfigure'); 
const verifyToken = require('./middlewares/authMiddleware');

dotenv.config();

// the frontend dev servers; add more with CORS_ORIGINS=https://my.site,https://other.site in .env
const ALLOWED_ORIGINS = [
  'http://localhost:5173', 'http://localhost:5174', 'http://127.0.0.1:5173', 'http://127.0.0.1:5174',
  ...String(process.env.CORS_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean),
];

const app = express();
const server = http.createServer(app); // Define server before using it

const io = new socketIo.Server(server, {
  cors: {
    origin: ALLOWED_ORIGINS, // Allowed frontend origins
    methods: ["GET", "POST"],
    credentials: true,
  }
});

app.set("socketio", io); // Store io in app context for reuse

io.on("connection", (socket) => {
  console.log("New client connected:", socket.id);

  // Join a match room based on matchNo, with safety check
  socket.on("join_match", ({ matchNo }) => {
    if (!matchNo) {
      console.warn(`Client ${socket.id} sent invalid matchNo`);
      return;
    }
    socket.join(`match_${matchNo}`);
    console.log(`Client ${socket.id} joined match ${matchNo}`);
  });

  // Public pages join this room to hear when any match starts or finishes
  socket.on("join_live_lobby", () => {
    socket.join("live_lobby");
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
  });

  // Catch-all error handler for socket
  socket.on("error", (err) => {
    console.error(`Socket error from client ${socket.id}:`, err);
  });
});

// Middleware
app.use(cors({
  origin: ALLOWED_ORIGINS, 
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

app.use(express.json());
// Uploaded pictures (see middlewares/uploadMiddleware.js). Served with a cross-origin header so the frontend
// (another port) and the streaming overlay can show them.
const { UPLOAD_DIR } = require('./middlewares/uploadMiddleware');
app.use('/uploads', (req, res, next) => { res.set('Cross-Origin-Resource-Policy', 'cross-origin'); next(); },
  express.static(UPLOAD_DIR, { maxAge: '1h' }));

// Routes
const villageRoute = require('./routes/villageRoute');
app.use('/api/village', villageRoute);

const masterAdminRoute = require('./routes/masteradminRoute');
app.use('/api/master-admin', masterAdminRoute);

const adminRoute = require('./routes/adminRoute');
app.use('/api/admin', adminRoute);

const teamRoute = require('./routes/teamRoute');
app.use('/api/team', teamRoute);

// A team admin: own players, squads (playing XI + reserves)
const teamAdminRoute = require('./routes/teamAdminRoute');
app.use('/api/team-admin', teamAdminRoute);

const tournamentRoute = require('./routes/tournamentRoute');
app.use('/api/tournament', tournamentRoute);

const tournamentParticipantsRoutes = require('./routes/tournamentParticipantsRoutes');
app.use('/api/admin/tournament', tournamentParticipantsRoutes);

const mastertournamentRoute = require('./routes/tentativeTournamentScheduleRoutes');
app.use('/api/master/tournament', mastertournamentRoute);

const matchRoute = require('./routes/matchRoute');
app.use('/api/match', matchRoute);

const liveMatchRoutes = require("./routes/liveMatchRoute");
app.use("/api/live", liveMatchRoutes);

const ballEventRoutes = require("./routes/ballEventRoutes");
app.use("/api/ball", ballEventRoutes);

const liveScoreRoutes = require("./routes/liveScoreRoutes");
app.use("/api/live/score", liveScoreRoutes);

const inningsRoutes = require("./routes/inningsRoutes");
app.use("/api/inning", inningsRoutes);

// Public site (no login), the overlay desk and the association head's tools
const publicRoute = require("./routes/publicRoute");
app.use("/api/public", publicRoute);

const overlayRoute = require("./routes/overlayRoute");
app.use("/api/overlay", overlayRoute);

const associationRoute = require("./routes/associationRoute");
app.use("/api/association", associationRoute);

// Dynamic Open Graph previews for WhatsApp / Facebook / Telegram / X link sharing
const ogRoute = require("./routes/ogRoute");
app.use("/", ogRoute);

const { swaggerUi, specs } = require("./swaggerConfig");
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(specs));

// Root endpoint
app.get('/', (req, res) => {
  res.send('Welcome to the backend of Project Spark!');
});

// Global error handling middleware for Express (optional, but recommended)
app.use((err, req, res, next) => {
  console.error("Error:", err.stack);
  res.status(500).json({ message: "Internal server error" });
});

const monthlyCardService = require("./services/monthlyCardService");
const backupService = require("./services/backupService");

// Start the server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  monthlyCardService.startAutoScheduler();
  backupService.startAutoScheduler();
});

module.exports = { app, io };
