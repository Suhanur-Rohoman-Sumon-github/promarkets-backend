import mongoose from "mongoose";

const spinSchema = new mongoose.Schema(
  {
    day: { type: Number, required: true },
    amount: { type: Number, required: true },
    spunAt: { type: Number, required: true },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      trim: true,
      default: "",
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    firstName: {
      type: String,
      trim: true,
      default: "",
    },
    lastName: {
      type: String,
      trim: true,
      default: "",
    },
    address: {
      type: String,
      trim: true,
      default: "",
    },
    city: {
      type: String,
      trim: true,
      default: "",
    },
    state: {
      type: String,
      uppercase: true,
      trim: true,
      default: "",
    },
    zip: {
      type: String,
      trim: true,
      default: "",
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    ssn: {
      type: String,
      trim: true,
      default: "",
    },
    verificationStatus: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
    },
    cash: {
      type: Number,
      default: 0,
      min: 0,
    },
    portfolio: {
      type: Number,
      default: 0,
      min: 0,
    },
    hasFirstDeposit: {
      type: Boolean,
      default: false,
    },
    spins: {
      type: [spinSchema],
      default: [],
    },
  },
  { timestamps: true },
);

export const User = mongoose.models.User || mongoose.model("User", userSchema);
