const crypto = require('crypto');

const MULTIPLIERS = [1.1, 1.2, 1.5, 2, 3, 5, 10, 20, 50, 100];

function createServerSeed() {
  return crypto.randomBytes(32).toString('hex');
}

function hashSeed(seed) {
  return crypto.createHash('sha256').update(String(seed)).digest('hex');
}

function stepCrashProb(stepIndex) {
  const base = [0.06, 0.08, 0.11, 0.14, 0.18, 0.22, 0.27, 0.32, 0.38, 0.45];
  return base[Math.min(stepIndex, base.length - 1)];
}

function rollStepOutcome({ serverSeed, clientSeed, nonce, stepIndex, secret }) {
  const key = secret || process.env.MINE_ISLAND_HMAC_SECRET || 'dev-only-secret';
  const msg = `${serverSeed}:${clientSeed}:${nonce}:${stepIndex}`;
  const digest = crypto.createHmac('sha256', key).update(msg).digest('hex');
  const roll = parseInt(digest.slice(0, 8), 16) / 0xffffffff;
  const bustChance = stepCrashProb(stepIndex);
  const busted = roll < bustChance;
  const multiplier = MULTIPLIERS[Math.min(stepIndex, MULTIPLIERS.length - 1)];
  return { busted, multiplier, roll, digest };
}

module.exports = {
  MULTIPLIERS,
  createServerSeed,
  hashSeed,
  rollStepOutcome
};
