/* BetX Backend — Mine Island Provably Fair HMAC-SHA256 RNG */
const crypto = require("crypto");

const MULTIPLIERS = [1.1, 1.2, 1.5, 2, 3, 5, 10, 20, 50, 100];
const HOUSE_EDGE = 0.04; // 96% RTP target

function generateRoundSeeds() {
  const serverSeed = crypto.randomBytes(32).toString("hex");
  const serverSeedHash = crypto.createHash("sha256").update(serverSeed).digest("hex");
  return { serverSeed, serverSeedHash };
}

/**
 * Determines whether jumping from (step - 1) -> step is safe using HMAC-SHA256.
 * Returns { safe: boolean, roll: number, threshold: number, multiplier: number }
 */
function evaluateJump(serverSeed, clientSeed, nonce, step) {
  const idx = step - 1;
  if (idx < 0 || idx >= MULTIPLIERS.length) {
    throw new Error("Invalid step index");
  }

  const prevMult = idx === 0 ? 1 : MULTIPLIERS[idx - 1];
  const nextMult = MULTIPLIERS[idx];
  const threshold = Math.min(0.95, (prevMult / nextMult) * (1 - HOUSE_EDGE));

  const hmac = crypto
    .createHmac("sha256", serverSeed)
    .update(`${clientSeed}:${nonce}:${step}`)
    .digest("hex");

  // Convert first 8 hex chars to float in [0, 1)
  const intVal = parseInt(hmac.slice(0, 8), 16);
  const roll = intVal / 0x100000000;

  return {
    safe: roll < threshold,
    roll,
    threshold,
    multiplier: nextMult,
  };
}

module.exports = {
  MULTIPLIERS,
  generateRoundSeeds,
  evaluateJump,
};
