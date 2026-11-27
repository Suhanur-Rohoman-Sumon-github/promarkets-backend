import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.join(process.cwd(), ".env") });

export default {
  port: Number(process.env.PORT) || 5000,
  database_url: process.env.DATABASE_URL,
  client_url: process.env.CLIENT_URL || "http://localhost:5173",
  server_url: process.env.SERVER_URL || "http://localhost:5000",
  nowpayments_base_url:
    process.env.NOWPAYMENTS_BASE_URL || "https://api.nowpayments.io/v1",
  nowpayments_api_key: process.env.NOWPAYMENTS_API_KEY || "",
  nowpayments_ipn_secret: process.env.NOWPAYMENTS_IPN_SECRET || "",
};
