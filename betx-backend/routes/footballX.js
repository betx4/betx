const express = require("express");
const {
  MAX_MULT,
  generateServerSeed,
  hashServerSeed,
  computeCrashMultiplier
} = require("./footballXRng");

const BET_MIN = 0.1;
const BET_MAX = 100.0;

module.exports = function createFootballXRouter(db) {
  const router = express.Router();

  function getUid(req) {
    return (req.user && req.user.uid) || req.body.uid || "demo_user";
  }

  router.post("/bet", async (req, res) => {
    try {
      const uid = getUid(req);
      const amount = Number(req.body.amount);
      const playerIndex = Number.isInteger(req.body.playerIndex) ? req.body.playerIndex : 0;

      if (!Number.isFinite(amount) || amount < BET_MIN || amount > BET_MAX) {
        return res.status(400).json({ error: `Bet must be between ${BET_MIN} and ${BET_MAX}` });
      }

      const balRef = db.ref(`betx/accounts/${uid}/balance`);
      const txResult = await balRef.transaction((current) => {
        const bal = typeof current === "number" ? current : 20000;
        if (bal < amount) return;
        return +(bal - amount).toFixed(2);
      });

      if (!txResult.committed) {
        return res.status(400).json({ error: "Insufficient balance" });
      }

      const serverSeed = generateServerSeed();
      const serverSeedHash = hashServerSeed(serverSeed);
      const clientSeed = String(req.body.clientSeed || "betx-client");
      const nonce = Date.now();
      const crashAt = computeCrashMultiplier(serverSeed, clientSeed, nonce);

      const roundRef = db.ref("betx/footballX/rounds").push();
      const roundId = roundRef.key;

      await roundRef.set({
        roundId,
        uid,
        amount: +amount.toFixed(2),
        playerIndex,
        crashAt,
        serverSeed,
        serverSeedHash,
        clientSeed,
        nonce,
        status: "ACTIVE",
        createdAt: Date.now()
      });

      return res.json({
        roundId,
        balance: txResult.snapshot.val(),
        serverSeedHash,
        crashAt
      });
    } catch (err) {
      console.error("football-x /bet error:", err);
      return res.status(500).json({ error: "Server error starting round" });
    }
  });

  router.post("/cashout", async (req, res) => {
    try {
      const uid = getUid(req);
      const { roundId } = req.body;
      const requestedMult = Number(req.body.multiplier);

      if (!roundId || !Number.isFinite(requestedMult) || requestedMult < 1.0) {
        return res.status(400).json({ error: "Invalid cashout request" });
      }

      const roundRef = db.ref(`betx/footballX/rounds/${roundId}`);
      const snap = await roundRef.once("value");
      const round = snap.val();

      if (!round) return res.status(404).json({ error: "Round not found" });
      if (round.uid !== uid) return res.status(403).json({ error: "Forbidden" });
      if (round.status !== "ACTIVE") {
        return res.status(400).json({ error: `Round already ${round.status}` });
      }

      if (requestedMult > round.crashAt) {
        await roundRef.update({ status: "CRASHED", settledAt: Date.now(), payout: 0 });
        return res.status(400).json({
          error: "Crashed before cashout",
          crashAt: round.crashAt,
          serverSeed: round.serverSeed
        });
      }

      const finalMult = Math.min(MAX_MULT, +requestedMult.toFixed(2));
      const payout = +(round.amount * finalMult).toFixed(2);

      const balRef = db.ref(`betx/accounts/${uid}/balance`);
      const txResult = await balRef.transaction((current) => {
        const bal = typeof current === "number" ? current : 0;
        return +(bal + payout).toFixed(2);
      });

      await roundRef.update({
        status: "CASHED_OUT",
        cashoutMult: finalMult,
        payout,
        settledAt: Date.now()
      });

      await db.ref(`betx/footballX/history/${uid}`).push({
        roundId,
        amount: round.amount,
        multiplier: finalMult,
        payout,
        crashAt: round.crashAt,
        result: "win",
        timestamp: Date.now()
      });

      return res.json({
        roundId,
        multiplier: finalMult,
        payout,
        balance: txResult.snapshot.val(),
        serverSeed: round.serverSeed
      });
    } catch (err) {
      console.error("football-x /cashout error:", err);
      return res.status(500).json({ error: "Server error settling round" });
    }
  });

  return router;
};
