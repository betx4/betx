const crypto = require("crypto");

const MAX_MULT = 100.0;
const HOUSE_EDGE = 0.04;

function generateServerSeed() {
  return crypto.randomBytes(32).toString("hex");
}

function hashServerSeed(serverSeed) {
  return crypto.createHash("sha256").update(serverSeed).digest("hex");
}

function computeCrashMultiplier(serverSeed, clientSeed, nonce) {
  const hmac = crypto
    .createHmac("sha256", serverSeed)
    .update(`${clientSeed}:${nonce}`)
    .digest("hex");

  const hex52 = hmac.slice(0, 13);
  const intVal = parseInt(hex52, 16);
  const max52 = Math.pow(2, 52);
  const r = intVal / max52;

  if (r < HOUSE_EDGE) return 1.0;

  const raw = (1 - HOUSE_EDGE) / (1 - r);
  return Math.min(MAX_MULT, Math.max(1.01, Math.floor(raw * 100) / 100));
}

module.exports = {
  MAX_MULT,
  generateServerSeed,
  hashServerSeed,
  computeCrashMultiplier
};
