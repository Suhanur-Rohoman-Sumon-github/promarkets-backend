import mongoose from "mongoose";

const depositSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true },
    invoiceId: { type: String, required: true },
    invoiceUrl: { type: String, default: null },
    paymentId: { type: String, default: null },
    userId: { type: String, required: true },
    amountUsd: { type: Number, required: true, min: 15 },
    status: { type: String, default: "waiting" },
    credited: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const Deposit = mongoose.model("Deposit", depositSchema);
