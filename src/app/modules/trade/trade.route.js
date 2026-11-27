import { Router } from "express";
import { Trade } from "../../models/trade.model.js";
import { User } from "../../models/user.model.js";
import { authGuard } from "../../middleware/authGuard.js";

const router = Router();

// GET /api/v1/trades/:email?status=OPEN&eventId=...
router.get("/:email", authGuard, async (req, res, next) => {
  try {
    const userEmail = String(req.params.email).toLowerCase().trim();
    const filter = { userEmail };

    if (req.query.status) {
      filter.status = String(req.query.status).toUpperCase();
    }
    if (req.query.eventId) {
      filter.eventId = String(req.query.eventId);
    }

    const trades = await Trade.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      data: trades,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/trades/buy
router.post("/buy", authGuard, async (req, res, next) => {
  try {
    const {
      email,
      eventId,
      eventSlug = "",
      eventTitle = "",
      marketId,
      marketName,
      tokenId,
      side,
      amountUsd,
      price,
    } = req.body || {};

    const userEmail = String(email || "")
      .toLowerCase()
      .trim();
    const amount = Number(amountUsd);
    const execPrice = Number(price);

    if (!userEmail || !eventId || !marketId || !tokenId || !side) {
      return res.status(400).json({
        success: false,
        message: "Missing required trade fields.",
      });
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than $0.",
      });
    }

    if (!Number.isFinite(execPrice) || execPrice <= 0 || execPrice >= 1) {
      return res.status(400).json({
        success: false,
        message: "Price must be between 0 and 1.",
      });
    }

    // Atomically verify & deduct cash so concurrent requests cannot double-spend
    const updatedUser = await User.findOneAndUpdate(
      { email: userEmail, cash: { $gte: amount } },
      { $inc: { cash: -amount } },
      { new: true },
    );

    if (!updatedUser) {
      return res.status(400).json({
        success: false,
        message: "User not found or insufficient cash balance.",
      });
    }

    const sharesBought = amount / execPrice;

    // Merge into existing OPEN position for the same market + side, or create a new one
    let trade = await Trade.findOne({
      userEmail,
      marketId,
      side,
      status: "OPEN",
    });

    if (trade) {
      const totalShares = trade.shares + sharesBought;
      const totalCost = trade.cost + amount;
      trade.shares = totalShares;
      trade.cost = Number(totalCost.toFixed(2));
      trade.entryPrice = Number((totalCost / totalShares).toFixed(4));
      await trade.save();
    } else {
      trade = await Trade.create({
        userEmail,
        eventId,
        eventSlug,
        eventTitle,
        marketId,
        marketName: marketName || side,
        tokenId,
        side,
        shares: sharesBought,
        entryPrice: execPrice,
        cost: Number(amount.toFixed(2)),
        status: "OPEN",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Buy order executed.",
      data: {
        trade,
        cash: Number(updatedUser.cash.toFixed(2)),
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/trades/sell (partial or full sell by USD amount)
router.post("/sell", authGuard, async (req, res, next) => {
  try {
    const { email, marketId, side, amountUsd, price } = req.body || {};

    const userEmail = String(email || "")
      .toLowerCase()
      .trim();
    const amount = Number(amountUsd);
    const execPrice = Number(price);

    if (!userEmail || !marketId || !side) {
      return res.status(400).json({
        success: false,
        message: "email, marketId, and side are required.",
      });
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than $0.",
      });
    }

    if (!Number.isFinite(execPrice) || execPrice <= 0 || execPrice > 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid sell price.",
      });
    }

    const trade = await Trade.findOne({
      userEmail,
      marketId,
      side,
      status: "OPEN",
    });

    if (!trade || trade.shares <= 0) {
      return res.status(404).json({
        success: false,
        message: "No open position found to sell.",
      });
    }

    const maxUsd = trade.shares * execPrice;
    if (amount > maxUsd + 0.01) {
      return res.status(400).json({
        success: false,
        message: `Max sellable value is $${maxUsd.toFixed(2)}.`,
      });
    }

    const sharesToSell = Math.min(trade.shares, amount / execPrice);
    const proceeds = Number((sharesToSell * execPrice).toFixed(2));
    const remainingShares = trade.shares - sharesToSell;

    if (remainingShares <= 0.0001) {
      trade.shares = 0;
      trade.status = "CLOSED";
      trade.closePrice = execPrice;
      trade.payout = proceeds;
      trade.pnl = Number((proceeds - trade.cost).toFixed(2));
      trade.closedAt = new Date();
    } else {
      const ratio = remainingShares / trade.shares;
      trade.shares = remainingShares;
      trade.cost = Number((trade.cost * ratio).toFixed(2));
    }

    await trade.save();

    const updatedUser = await User.findOneAndUpdate(
      { email: userEmail },
      { $inc: { cash: proceeds } },
      { new: true },
    );

    return res.status(200).json({
      success: true,
      message: "Sell order executed.",
      data: {
        trade,
        proceeds,
        cash: updatedUser ? Number(updatedUser.cash.toFixed(2)) : 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/trades/close (for the Close Position modal button)
router.post("/close", authGuard, async (req, res, next) => {
  try {
    const { email, tradeId, closePrice } = req.body || {};

    const userEmail = String(email || "")
      .toLowerCase()
      .trim();
    const execPrice = Number(closePrice);

    if (!userEmail || !tradeId) {
      return res.status(400).json({
        success: false,
        message: "email and tradeId are required.",
      });
    }

    if (!Number.isFinite(execPrice) || execPrice < 0 || execPrice > 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid closePrice.",
      });
    }

    // Atomic check-and-lock so double-clicking Close cannot double-credit cash
    const openTrade = await Trade.findOneAndUpdate(
      { _id: tradeId, userEmail, status: "OPEN" },
      { $set: { status: "CLOSED", closedAt: new Date() } },
      { new: false },
    );

    if (!openTrade) {
      return res.status(404).json({
        success: false,
        message: "Open trade not found or already closed.",
      });
    }

    const proceeds = Number((openTrade.shares * execPrice).toFixed(2));
    const pnl = Number((proceeds - openTrade.cost).toFixed(2));

    const closedTrade = await Trade.findByIdAndUpdate(
      openTrade._id,
      {
        $set: {
          closePrice: execPrice,
          payout: proceeds,
          pnl,
        },
      },
      { new: true },
    );

    const updatedUser = await User.findOneAndUpdate(
      { email: userEmail },
      { $inc: { cash: proceeds } },
      { new: true },
    );

    return res.status(200).json({
      success: true,
      message: `Position closed. +$${proceeds.toFixed(2)} added to cash.`,
      data: {
        trade: closedTrade,
        proceeds,
        cash: updatedUser ? Number(updatedUser.cash.toFixed(2)) : 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/trades/settle (auto-settle when market result arrives: result = 1 or 0)
router.post("/settle", authGuard, async (req, res, next) => {
  try {
    const { email, tokenId, result } = req.body || {};
    const outcomeResult = Number(result);

    if (!tokenId || (outcomeResult !== 0 && outcomeResult !== 1)) {
      return res.status(400).json({
        success: false,
        message: "tokenId and result (0 or 1) are required.",
      });
    }

    const query = { tokenId: String(tokenId), status: "OPEN" };
    if (email) {
      query.userEmail = String(email).toLowerCase().trim();
    }

    const openTrades = await Trade.find(query);
    let totalPayout = 0;
    let settledCount = 0;

    for (const t of openTrades) {
      const nextStatus = outcomeResult === 1 ? "SETTLED_WIN" : "SETTLED_LOSS";
      const payout = Number((t.shares * outcomeResult).toFixed(2));
      const pnl = Number((payout - t.cost).toFixed(2));

      const locked = await Trade.findOneAndUpdate(
        { _id: t._id, status: "OPEN" },
        {
          $set: {
            status: nextStatus,
            closePrice: outcomeResult,
            payout,
            pnl,
            closedAt: new Date(),
          },
        },
        { new: true },
      );

      if (locked) {
        settledCount += 1;
        totalPayout += payout;
        if (payout > 0) {
          await User.findOneAndUpdate(
            { email: locked.userEmail },
            { $inc: { cash: payout } },
          );
        }
      }
    }

    let updatedCash = null;
    if (email) {
      const user = await User.findOne({
        email: String(email).toLowerCase().trim(),
      });
      updatedCash = user ? Number(user.cash.toFixed(2)) : null;
    }

    return res.status(200).json({
      success: true,
      data: {
        settledCount,
        totalPayout: Number(totalPayout.toFixed(2)),
        cash: updatedCash,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
