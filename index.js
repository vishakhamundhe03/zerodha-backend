// backend/index.js
require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const cookieParser = require("cookie-parser");
const cors = require("cors");

// import routes
const userRoutes = require("./routes/UserRoutes");
const { HoldingsModel } = require("./models/HoldingsModel");
const { PositionsModel } = require("./models/PositionsModel");
const { OrdersModel } = require("./models/OrdersModel");

const app = express();
const PORT = process.env.PORT || 3002;
const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;

// ✅ Middleware setup (MUST be before routes)
app.use(express.json());
app.use(bodyParser.json());
app.use(cookieParser());
app.use(
  cors({
    origin: ["http://localhost:3001", "http://localhost:3000"], // frontend and dashboard
    credentials: true,
  })
);


// ✅ Routes
// Mount user routes under the requested path: /api/v1/users
app.use("/api/v1/users", userRoutes);

app.get("/allHoldings", async (req, res) => {
  try {
    const allHoldings = await HoldingsModel.find({});
    res.json(allHoldings);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch holdings" });
  }
});

app.get("/allPositions", async (req, res) => {
  try {
    const allPositions = await PositionsModel.find({});
    res.json(allPositions);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch positions" });
  }
});

app.post("/newOrder", async (req, res) => {
  try {
    const { name, qty, price, mode } = req.body;
    const newOrder = new OrdersModel({ name, qty, price, mode });
    await newOrder.save();
    res.json({ success: true, message: "Order saved!" });
  } catch (err) {
    res.status(500).json({ success: false, message: "Order creation failed" });
  }
});

// ✅ Connect to MongoDB and start server
if (!MONGO_URI) {
  console.warn("MONGODB_URI not set. Starting server without DB connection.");
  app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT} (no DB)`));
} else {
  mongoose
    .connect(MONGO_URI)
    .then(() => {
      console.log("✅ MongoDB connected");
      app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
    })
    .catch((err) => {
      console.error("❌ MongoDB connection failed:", err);
      // Start server even if DB fails to connect so frontend/dashboard can still run for local dev
      app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT} (no DB)`));
    });
}
