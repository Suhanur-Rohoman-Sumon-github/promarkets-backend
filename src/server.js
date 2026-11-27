import mongoose from "mongoose";
import app from "./app.js";
import config from "./app/config/index.js";

let server;

async function main() {
  try {
    await mongoose.connect(config.database_url);
    console.log("MongoDB connected successfully");

    server = app.listen(config.port, () => {
      console.log(`app is listening on port ${config.port}`);
    });
  } catch (error) {
    console.log("Failed to start server:", error);
  }
}

main();

process.on("unhandledRejection", (err) => {
  console.log("😈 unhandledRejection is detected, shutting down...", err);
  if (server) {
    server.close(() => {
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
});

process.on("uncaughtException", (err) => {
  console.log("😈 uncaughtException is detected, shutting down...", err);
  process.exit(1);
});
