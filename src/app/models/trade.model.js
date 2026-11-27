import mongoose from "mongoose";

const tradeSchema = new mongoose.Schema(
  {
    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    eventId: {
      type: String,
      required: true,
      index: true,
    },
    eventSlug: {
      type: String,
      default: "",
    },
    eventTitle: {
      type: String,
      default: "",
    },
    marketId: {
      type: String,
      required: true,
    },
    marketName: {
      type: String,
      required: true,
    },
    tokenId: {
      type: String,
      required: true,
      index: true,
    },
    side: {
      type: String,
      required: true,
    },
    shares: {
      type: Number,
      required: true,
      min: 0,
    },
    entryPrice: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    cost: {
      type: Number,
      required: true,
      min: 0,
    },
    closePrice: {
      type: Number,
      default: null,
    },
    payout: {
      type: Number,
      default: 0,
    },
    pnl: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["OPEN", "CLOSED", "SETTLED_WIN", "SETTLED_LOSS"],
      default: "OPEN",
      index: true,
    },
    closedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

export const Trade =
  mongoose.models.Trade || mongoose.model("Trade", tradeSchema);
