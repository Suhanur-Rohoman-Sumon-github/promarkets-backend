import admin from "firebase-admin";
import mongoose from "mongoose";

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  });
}

export async function authGuard(req, res, next) {
  const header = req.headers.authorization || "";
  const idToken = header.startsWith("Bearer ") ? header.slice(7).trim() : null;

  if (!idToken || idToken === "undefined" || idToken === "null") {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  let decoded;
  try {
    decoded = await admin.auth().verifyIdToken(idToken);
  } catch (err) {
    console.error("verifyIdToken failed:", err.code, err.message);
    return res.status(401).json({
      success: false,
      message: "Invalid Firebase token",
    });
  }

  try {
    const User = mongoose.models.User;
    if (!User) {
      throw new Error("User model is not registered on mongoose");
    }

    const user = await User.findOne({
      email: String(decoded.email || "")
        .toLowerCase()
        .trim(),
    }).lean();

    if (!user) {
      return res
        .status(401)
        .json({ success: false, message: "User not found" });
    }

    req.authUser = user;
    next();
  } catch (err) {
    console.error("authGuard DB lookup failed:", err);
    return res
      .status(500)
      .json({ success: false, message: "Server auth lookup error" });
  }
}
