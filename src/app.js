import express from "express";
import cors from "cors";
import router from "./app/routes/route.js";
import notFoundRoute from "./app/middleware/notFoundRoute.js";
import handleGlobalError from "./app/middleware/globalErrorHandler.js";
import cookieParser from "cookie-parser";

const app = express();

// parser
app.use(express.json());
app.use(cookieParser());

// CORS configuration
const allowedOrigins = [
  "http://localhost:5173",
  "https://www.ssnmax.store",
  "https://ssnmax.store",
  "https://promarket-pink.vercel.app",
  "https://www.promarkets.us",
  "https://promarkets.us",
];

const corsOptions = {
  origin: allowedOrigins,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));

app.use("/api/v1", router);

app.get("/", (req, res) => {
  res.send("server is building");
});

// handle 404 route & global error
app.use(notFoundRoute);
app.use(handleGlobalError);

export default app;
