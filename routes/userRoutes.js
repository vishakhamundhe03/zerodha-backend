// backend/routes/UserRoutes.js
const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const UserModel = require("../models/UserModel");

const JWT_SECRET = process.env.JWT_SECRET_KEY || "dev_secret";

// In-memory fallback store for development when MongoDB is unavailable
const inMemoryUsers = new Map();
const usingInMemory = () => mongoose.connection && mongoose.connection.readyState !== 1;

// POST /register  -> mounted at /api/v1/users/register
router.post("/register", async (req, res) => {
  console.log("📥 Received register request:", req.body);
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ success: false, message: "All fields are required" });
    }
    if (usingInMemory()) {
      console.warn("⚠️ Using in-memory user store for register (no DB connection)");
      if (inMemoryUsers.has(email)) {
        return res.status(409).json({ success: false, message: "User already exists" });
      }
      const hashedPassword = await bcrypt.hash(password, 10);
      const user = { username, email, password: hashedPassword, _id: `mem_${Date.now()}` };
      inMemoryUsers.set(email, user);
  const token = jwt.sign({ id: user._id, email: user.email }, JWT_SECRET, { expiresIn: "1d" });
  console.log("✅ (mem) Registered user:", email);
  // set cookie even in in-memory mode
  res.cookie("token", token, { httpOnly: true, sameSite: "lax", maxAge: 24 * 60 * 60 * 1000 });
  return res.json({ success: true, message: "Register successful (dev)", token });
    }

    const existingUser = await UserModel.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ success: false, message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new UserModel({ username, email, password: hashedPassword });
    await newUser.save();

    // generate token
    const token = jwt.sign({ id: newUser._id, email: newUser.email }, JWT_SECRET, { expiresIn: "1d" });
    // Set cookie for cross-app authentication
    res.cookie("token", token, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 24 * 60 * 60 * 1000,
    });

    console.log("✅ Registered user:", newUser.email);
    res.json({ success: true, message: "Register successful", token });
  } catch (error) {
    console.error("❌ Register error:", error);
    res.status(500).json({ success: false, message: "Register failed", error: error.message });
  }
});

// POST /login -> mounted at /api/v1/users/login
router.post("/login", async (req, res) => {
  console.log("📥 Received login request:", req.body);
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: "All fields are required" });
    }

    if (usingInMemory()) {
      console.warn("⚠️ Using in-memory user store for login (no DB connection)");
      const user = inMemoryUsers.get(email);
      if (!user) return res.status(404).json({ success: false, message: "User not found" });
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) return res.status(401).json({ success: false, message: "Invalid credentials" });
  const token = jwt.sign({ id: user._id, email: user.email }, JWT_SECRET, { expiresIn: "1d" });
  console.log("✅ (mem) Login successful for:", email);
  res.cookie("token", token, { httpOnly: true, sameSite: "lax", maxAge: 24 * 60 * 60 * 1000 });
  return res.json({ success: true, message: "Login successful (dev)", token });
    }

    const user = await UserModel.findOne({ email });
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    const token = jwt.sign({ id: user._id, email: user.email }, JWT_SECRET, { expiresIn: "1d" });
    console.log("✅ Login successful for:", email);
    // Set cookie for cross-app authentication (dev-friendly). Cookie is httpOnly.
    res.cookie("token", token, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    });
    res.json({ success: true, message: "Login successful", token });
  } catch (error) {
    console.error("❌ Login error:", error);
    res.status(500).json({ success: false, message: "Login failed", error: error.message });
  }
});

// GET /me -> return authenticated user's info based on cookie or Authorization header
router.get("/me", async (req, res) => {
  try {
    let token = null;
    // prefer cookie
    if (req.cookies && req.cookies.token) token = req.cookies.token;
    // fallback to Authorization header
    if (!token && req.headers.authorization) {
      const parts = req.headers.authorization.split(" ");
      if (parts.length === 2 && parts[0] === "Bearer") token = parts[1];
    }
    if (!token) return res.status(401).json({ success: false, message: "Not authenticated" });

    const payload = jwt.verify(token, JWT_SECRET);
    const user = await UserModel.findById(payload.id).select("username email");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    res.json({ success: true, user: { id: user._id, username: user.username, email: user.email } });
  } catch (err) {
    console.error("❌ /me error:", err);
    res.status(401).json({ success: false, message: "Invalid token" });
  }
});

module.exports = router;