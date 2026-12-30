const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");

const app = express();
const PORT = process.env.PORT || 10000;

const ALLOWED_ORIGINS = [
  "https://betx4.github.io",
  "http://localhost:3000",
  "http://127.0.0.1:5500"
];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true
  })
);
app.use(express.json());

if (!admin.apps.length) {
  let credential;
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    credential = admin.credential.cert(serviceAccount);
  } else {
    credential = admin.credential.applicationDefault();
  }
  admin.initializeApp({
    credential,
    databaseURL: process.env.FIREBASE_DATABASE_URL
  });
}

const db = admin.database();

async function attachUser(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    const idToken = authHeader.slice(7).trim();
    try {
      req.user = await admin.auth().verifyIdToken(idToken);
    } catch (err) {
      req.user = null;
    }
  }
  next();
}
app.use(attachUser);

app.get("/", (req, res) => {
  res.json({ ok: true, service: "betx-backend", timestamp: Date.now() });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "online" });
});

const createFootballXRouter = require("./routes/footballX");
app.use("/api/football-x", createFootballXRouter(db));

app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use((err, req, res, next) => {
  console.error("Server error:", err.message);
  res.status(500).json({ error: err.message || "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`BetX backend running on port ${PORT}`);
});
