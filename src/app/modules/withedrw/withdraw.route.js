import { Router } from "express";
import mongoose from "mongoose";
import { Withdraw } from "../../models/withdraw.model.js";
import { authGuard } from "../../middleware/authGuard.js";

const router = Router();
const MIN_WITHDRAW_USD = 30;
const ALLOWED_COINS = new Set([
  "USDT_TRC20",
  "USDT_ERC20",
  "BTC",
  "ETH",
  "LTC",
  "SOL",
]);

function getUserModel() {
  return (
    mongoose.models.User ||
    mongoose.model(
      "User",
      new mongoose.Schema({ email: String, cash: Number }, { strict: false }),
    )
  );
}

// POST /api/v1/withdraw/create
router.post("/create", authGuard, async (req, res, next) => {
  try {
    const { email, amountUsd, coin, walletAddress } = req.body || {};
    const normalizedEmail = String(email || "")
      .toLowerCase()
      .trim();
    const amount = Number(amountUsd);
    const cleanCoin = String(coin || "")
      .trim()
      .toUpperCase();
    const cleanAddress = String(walletAddress || "").trim();

    if (!normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: "User email is required. Please log in.",
      });
    }

    if (!ALLOWED_COINS.has(cleanCoin)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid payout coin (ETH, BTC, USDT, etc.).",
      });
    }

    if (!cleanAddress || cleanAddress.length < 10) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid receiving wallet address.",
      });
    }

    if (!Number.isFinite(amount) || amount < MIN_WITHDRAW_USD) {
      return res.status(400).json({
        success: false,
        message: `Minimum withdraw is $${MIN_WITHDRAW_USD}.00`,
      });
    }

    const User = getUserModel();

    // Atomically check balance & deduct cash
    const updatedUser = await User.findOneAndUpdate(
      { email: normalizedEmail, cash: { $gte: amount } },
      { $inc: { cash: -amount } },
      { new: true },
    );

    if (!updatedUser) {
      const exists = await User.findOne({ email: normalizedEmail });
      return res.status(400).json({
        success: false,
        message: exists
          ? "Insufficient cash balance for this withdrawal."
          : "User account not found.",
      });
    }

    const withdrawId = `wd_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    const withdraw = await Withdraw.create({
      withdrawId,
      email: normalizedEmail,
      amountUsd: amount,
      coin: cleanCoin,
      walletAddress: cleanAddress,
      status: "pending",
    });

    return res.status(200).json({
      success: true,
      message: "Withdrawal request submitted successfully.",
      data: {
        withdraw,
        cash: updatedUser.cash,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/withdraw/user/:email
router.get("/user/:email", authGuard, async (req, res, next) => {
  try {
    const normalizedEmail = String(req.params.email || "")
      .toLowerCase()
      .trim();

    const list = await Withdraw.find({ email: normalizedEmail })
      .sort({ createdAt: -1 })
      .limit(20);

    return res.status(200).json({ success: true, data: list });
  } catch (err) {
    next(err);
  }
});

export default router;
