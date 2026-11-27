import { Router } from "express";
import crypto from "crypto";
import config from "../../config/index.js";
import { Deposit } from "../../models/deposit.model.js";
import { User } from "../../models/user.model.js";
import { authGuard } from "../../middleware/authGuard.js";

const router = Router();
const MIN_DEPOSIT_USD = 15;

function sortObject(obj) {
  if (Array.isArray(obj)) return obj.map(sortObject);
  if (obj && typeof obj === "object") {
    return Object.keys(obj)
      .sort()
      .reduce((acc, key) => {
        acc[key] = sortObject(obj[key]);
        return acc;
      }, {});
  }
  return obj;
}

// POST /api/v1/deposit/create
router.post("/create", authGuard, async (req, res, next) => {
  try {
    const { amountUsd, userId } = req.body;
    const amount = Number(amountUsd);

    if (!Number.isFinite(amount) || amount < MIN_DEPOSIT_USD) {
      return res.status(400).json({
        success: false,
        message: "Minimum deposit is $15.00",
      });
    }

    if (!config.nowpayments_api_key) {
      return res.status(500).json({
        success: false,
        message: "NOWPAYMENTS_API_KEY is missing in .env",
      });
    }

    const orderId = `dep_${userId || "guest"}_${Date.now()}`;

    const response = await fetch(`${config.nowpayments_base_url}/invoice`, {
      method: "POST",
      headers: {
        "x-api-key": config.nowpayments_api_key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        price_amount: amount,
        price_currency: "usd",
        order_id: orderId,
        order_description: `Deposit $${amount.toFixed(2)} to Promarkets`,
        ipn_callback_url: `${config.server_url}/api/v1/deposit/ipn`,
        success_url: `${config.client_url}/payment-success?deposit=success&orderId=${orderId}`,
        cancel_url: `${config.client_url}/payment-cancelled?deposit=cancelled`,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        message: data.message || "Failed to create invoice",
      });
    }

    await Deposit.create({
      orderId,
      invoiceId: String(data.id),
      invoiceUrl: data.invoice_url,
      userId: userId || "guest",
      amountUsd: amount,
      status: "waiting",
    });

    return res.status(200).json({
      success: true,
      data: {
        orderId,
        invoiceId: String(data.id),
        invoiceUrl: data.invoice_url,
        amountUsd: amount,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/deposit/status/:orderId
router.get("/status/:orderId", authGuard, async (req, res, next) => {
  try {
    const order = await Deposit.findOne({ orderId: req.params.orderId });
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }
    return res.status(200).json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/deposit/ipn
router.post("/ipn", async (req, res, next) => {
  try {
    const receivedSig = req.headers["x-nowpayments-sig"];
    if (
      !receivedSig ||
      typeof receivedSig !== "string" ||
      !config.nowpayments_ipn_secret
    ) {
      return res.status(400).send("Missing signature or IPN secret");
    }

    const hmac = crypto.createHmac("sha512", config.nowpayments_ipn_secret);
    hmac.update(JSON.stringify(sortObject(req.body)));
    const expectedSig = hmac.digest("hex");

    const sigBuf = Buffer.from(receivedSig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");

    if (
      sigBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expectedBuf)
    ) {
      return res.status(403).send("Invalid IPN signature");
    }

    const { payment_id, payment_status, order_id } = req.body || {};

    if (!order_id) {
      return res.status(400).send("Missing order_id");
    }

    if (payment_status === "finished") {
      // Atomically mark credited: true so duplicate webhooks can never double-credit
      const creditedOrder = await Deposit.findOneAndUpdate(
        { orderId: order_id, credited: { $ne: true } },
        {
          $set: {
            status: payment_status,
            credited: true,
            ...(payment_id ? { paymentId: String(payment_id) } : {}),
          },
        },
        { new: true },
      );

      if (
        creditedOrder &&
        creditedOrder.userId &&
        creditedOrder.userId !== "guest"
      ) {
        const uid = String(creditedOrder.userId).trim();
        const userFilter = uid.includes("@")
          ? { email: uid.toLowerCase() }
          : mongoose.Types.ObjectId.isValid(uid)
            ? { _id: uid }
            : { userId: uid };

        await User.updateOne(userFilter, {
          $set: {
            isDeposit: true,
            hasFirstDeposit: true,
          },
          $inc: {
            cash: Number(creditedOrder.amountUsd),
          },
        });
      }
    } else {
      await Deposit.updateOne(
        { orderId: order_id },
        {
          $set: {
            status: payment_status,
            ...(payment_id ? { paymentId: String(payment_id) } : {}),
          },
        },
      );
    }

    return res.status(200).send("OK");
  } catch (err) {
    next(err);
  }
});

export default router;
