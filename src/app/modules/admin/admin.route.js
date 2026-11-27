import { Router } from "express";
import mongoose from "mongoose";
import { Deposit } from "../../models/deposit.model.js";
import { Withdraw } from "../../models/withdraw.model.js";
import { authGuard } from "../../middleware/authGuard.js";

const router = Router();

function getUserModel() {
  return (
    mongoose.models.User ||
    mongoose.model(
      "User",
      new mongoose.Schema(
        {
          username: String,
          email: String,
          firstName: String,
          lastName: String,
          address: String,
          city: String,
          state: String,
          zip: String,
          isVerified: Boolean,
          verificationStatus: String,
          cash: Number,
          portfolio: Number,
          hasFirstDeposit: Boolean,
        },
        { strict: false, timestamps: true },
      ),
    )
  );
}

// Optional protection: set ADMIN_KEY in .env to require x-admin-key header
router.use((req, res, next) => {
  const adminKey = process.env.ADMIN_KEY;
  if (adminKey && req.headers["x-admin-key"] !== adminKey) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized: invalid admin key",
    });
  }
  next();
});

// GET /api/v1/admin/overview
router.get("/overview", authGuard, async (req, res, next) => {
  try {
    const User = getUserModel();

    const [deposits, withdraws, users] = await Promise.all([
      Deposit.find().sort({ createdAt: -1 }).lean(),
      Withdraw.find().sort({ createdAt: -1 }).lean(),
      User.find().select("-ssn").sort({ createdAt: -1 }).lean(),
    ]);

    const finishedDeposits = deposits.filter(
      (d) => d.credited || d.status === "finished",
    );
    const totalDepositUsd = finishedDeposits.reduce(
      (sum, d) => sum + (Number(d.amountUsd) || 0),
      0,
    );
    const pendingDepositCount = deposits.filter(
      (d) => !d.credited && d.status !== "failed" && d.status !== "expired",
    ).length;

    const validWithdraws = withdraws.filter((w) => w.status !== "rejected");
    const totalWithdrawUsd = validWithdraws.reduce(
      (sum, w) => sum + (Number(w.amountUsd) || 0),
      0,
    );
    const pendingWithdrawCount = withdraws.filter(
      (w) => w.status === "pending" || w.status === "processing",
    ).length;

    const verifiedUsersCount = users.filter((u) => u.isVerified).length;

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalDepositUsd,
          totalDepositCount: deposits.length,
          pendingDepositCount,
          totalWithdrawUsd,
          totalWithdrawCount: withdraws.length,
          pendingWithdrawCount,
          totalUsers: users.length,
          verifiedUsersCount,
        },
        deposits,
        withdraws,
        users,
      },
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/admin/withdraw/:withdrawId
router.patch("/withdraw/:withdrawId", authGuard, async (req, res, next) => {
  try {
    const { status } = req.body || {};
    const allowed = ["pending", "processing", "completed", "rejected"];

    if (!allowed.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status value",
      });
    }

    const withdraw = await Withdraw.findOne({
      withdrawId: req.params.withdrawId,
    });

    if (!withdraw) {
      return res.status(404).json({
        success: false,
        message: "Withdraw request not found",
      });
    }

    const prevStatus = withdraw.status;
    withdraw.status = status;
    await withdraw.save();

    // Refund user's cash if transitioning to rejected from a non-rejected state
    if (status === "rejected" && prevStatus !== "rejected") {
      const User = getUserModel();
      await User.findOneAndUpdate(
        { email: String(withdraw.email).toLowerCase().trim() },
        { $inc: { cash: Number(withdraw.amountUsd) || 0 } },
      );
    }

    return res.status(200).json({
      success: true,
      message: `Withdraw marked as ${status}`,
      data: withdraw,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/admin/deposit/:orderId
router.patch("/deposit/:orderId", authGuard, async (req, res, next) => {
  try {
    const { action } = req.body || {}; // "credit" | "fail"
    const deposit = await Deposit.findOne({ orderId: req.params.orderId });

    if (!deposit) {
      return res.status(404).json({
        success: false,
        message: "Deposit request not found",
      });
    }

    if (action === "credit") {
      if (!deposit.credited) {
        const User = getUserModel();
        await User.findOneAndUpdate(
          { email: String(deposit.userId).toLowerCase().trim() },
          {
            $inc: { cash: Number(deposit.amountUsd) || 0 },
            $set: { hasFirstDeposit: true },
          },
        );
        deposit.credited = true;
      }
      deposit.status = "finished";
      await deposit.save();
    } else if (action === "fail") {
      deposit.status = "failed";
      await deposit.save();
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid action",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Deposit updated (${deposit.status})`,
      data: deposit,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/admin/users/:email
router.patch("/users/:email", authGuard, async (req, res, next) => {
  try {
    const { cash, isVerified } = req.body || {};
    const User = getUserModel();
    const update = {};

    if (cash !== undefined && Number.isFinite(Number(cash))) {
      update.cash = Math.max(0, Number(cash));
    }
    if (typeof isVerified === "boolean") {
      update.isVerified = isVerified;
      update.verificationStatus = isVerified ? "verified" : "pending";
    }

    const user = await User.findOneAndUpdate(
      { email: String(req.params.email).toLowerCase().trim() },
      { $set: update },
      { new: true },
    ).select("-ssn");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User updated",
      data: user,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
