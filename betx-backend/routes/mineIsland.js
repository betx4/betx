const express = require('express');
const crypto = require('crypto');
const { MULTIPLIERS, createServerSeed, hashSeed, rollStepOutcome } = require('../games/mineIslandRng');

function roundMoney(v) {
  return Number(Number(v || 0).toFixed(2));
}

function createMineIslandRouter(db) {
  const router = express.Router();
  const rounds = new Map();

  router.post('/start', async (req, res) => {
    try {
      const uid = String(req.body?.user || '').trim().toLowerCase();
      const stake = roundMoney(req.body?.bet || 10);
      const clientSeed = String(req.body?.clientSeed || 'client');
      if (!uid || stake <= 0) return res.status(400).json({ error: 'Invalid user or stake' });

      const roundId = crypto.randomUUID();
      const serverSeed = createServerSeed();
      const commitHash = hashSeed(serverSeed);

      const acctRef = db.ref(`betx/accounts/${uid}`);
      const tx = await acctRef.transaction((cur) => {
        if (!cur || typeof cur !== 'object') return undefined;
        const bal = Number(cur.balance || 0);
        if (!Number.isFinite(bal) || bal < stake) return undefined;
        return {
          ...cur,
          balance: roundMoney(bal - stake),
          wagered: roundMoney(Number(cur.wagered || 0) + stake),
          updatedAt: Date.now()
        };
      });

      if (!tx.committed) return res.status(400).json({ error: 'Insufficient balance' });

      rounds.set(roundId, {
        roundId,
        uid,
        stake,
        remainingStake: stake,
        collectedSoFar: 0,
        usedHalfCollect: false,
        stepIndex: 0,
        status: 'ACTIVE',
        serverSeed,
        clientSeed,
        nonce: Date.now()
      });

      res.json({ roundId, commitHash, multipliers: MULTIPLIERS, balance: tx.snapshot.val()?.balance });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Start failed' });
    }
  });

  router.post('/jump', (req, res) => {
    const r = rounds.get(req.body?.roundId);
    if (!r || r.status !== 'ACTIVE') return res.status(400).json({ error: 'Round not active' });

    const outcome = rollStepOutcome({
      serverSeed: r.serverSeed,
      clientSeed: r.clientSeed,
      nonce: r.nonce,
      stepIndex: r.stepIndex
    });

    if (outcome.busted) {
      r.status = 'BUSTED';
      return res.json({ busted: true, serverSeed: r.serverSeed, collectedSoFar: r.collectedSoFar });
    }

    r.stepIndex += 1;
    const currentPrize = roundMoney(r.remainingStake * outcome.multiplier);
    res.json({
      busted: false,
      stepIndex: r.stepIndex,
      multiplier: outcome.multiplier,
      currentPrize,
      canHalfCollect: !r.usedHalfCollect && r.stepIndex >= 1
    });
  });

  router.post('/collect-half', async (req, res) => {
    const r = rounds.get(req.body?.roundId);
    if (!r || r.status !== 'ACTIVE' || r.usedHalfCollect || r.stepIndex < 1) {
      return res.status(400).json({ error: 'Half collect unavailable' });
    }

    const mult = MULTIPLIERS[Math.min(r.stepIndex - 1, MULTIPLIERS.length - 1)];
    const totalPrize = roundMoney(r.remainingStake * mult);
    const halfCredit = roundMoney(totalPrize * 0.5);

    const acctRef = db.ref(`betx/accounts/${r.uid}`);
    const tx = await acctRef.transaction((cur) => {
      if (!cur || typeof cur !== 'object') return undefined;
      return {
        ...cur,
        balance: roundMoney(Number(cur.balance || 0) + halfCredit),
        updatedAt: Date.now()
      };
    });

    r.usedHalfCollect = true;
    r.collectedSoFar = roundMoney(r.collectedSoFar + halfCredit);
    r.remainingStake = roundMoney(r.remainingStake * 0.5);

    res.json({
      ok: true,
      credited: halfCredit,
      collectedSoFar: r.collectedSoFar,
      remainingStake: r.remainingStake,
      balance: tx.snapshot.val()?.balance
    });
  });

  router.post('/collect', async (req, res) => {
    const r = rounds.get(req.body?.roundId);
    if (!r || r.status !== 'ACTIVE') return res.status(400).json({ error: 'Round not active' });

    const mult = r.stepIndex > 0 ? MULTIPLIERS[Math.min(r.stepIndex - 1, MULTIPLIERS.length - 1)] : 1;
    const payout = roundMoney(r.remainingStake * mult);

    const acctRef = db.ref(`betx/accounts/${r.uid}`);
    const tx = await acctRef.transaction((cur) => {
      if (!cur || typeof cur !== 'object') return undefined;
      return {
        ...cur,
        balance: roundMoney(Number(cur.balance || 0) + payout),
        updatedAt: Date.now()
      };
    });

    r.status = 'COLLECTED';
    res.json({
      ok: true,
      payout,
      totalCollected: roundMoney(r.collectedSoFar + payout),
      serverSeed: r.serverSeed,
      balance: tx.snapshot.val()?.balance
    });
  });

  return router;
}

module.exports = createMineIslandRouter;
