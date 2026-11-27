import mongoose from "mongoose";

const withdrawSchema = new mongoose.Schema(
  {
    withdrawId: { type: String, required: true, unique: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    amountUsd: { type: Number, required: true, min: 30 },
    coin: { type: String, required: true },
    walletAddress: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["pending", "processing", "completed", "rejected"],
      default: "pending",
    },
  },
  { timestamps: true },
);

export const Withdraw =
  mongoose.models.Withdraw || mongoose.model("Withdraw", withdrawSchema);
