require("dotenv").config();
const express = require("express");
const cors = require("cors");
const http = require("http");
const connectDB = require("./config/db");

const authRoutes = require("./routes/auth");
const householdRoutes = require("./routes/household");
const inviteRoutes = require("./routes/invite");
const choreRoutes = require("./routes/chore"); // Optional if chores exist

const app = express();

// -----------------------------------------
// Middleware
// -----------------------------------------
app.use(cors());
app.use(express.json());

// -----------------------------------------
// Database
// -----------------------------------------
connectDB();

// -----------------------------------------
// Routes
// -----------------------------------------
app.use("/api/auth", authRoutes);
app.use("/api/household", householdRoutes);
app.use("/api/invite", inviteRoutes);

// Add only if you have a chores route:
app.use("/api/chores", choreRoutes);

// Root route (optional)
app.get("/", (req, res) => {
  res.send("Cohome API is running...");
});

// -----------------------------------------
// Optional: Socket.IO for real-time updates
// -----------------------------------------
const server = http.createServer(app);
const { Server } = require("socket.io");

const io = new Server(server, {
  cors: {
    origin: "*", // You can specify your frontend URL
    methods: ["GET", "POST"],
  },
});

// Track connected users
io.on("connection", (socket) => {
  console.log("⚡ User connected:", socket.id);

  // Join a household room
  socket.on("joinHousehold", (householdId) => {
    socket.join(householdId);
    console.log(`Socket ${socket.id} joined household ${householdId}`);
  });

  // Broadcast household updates
  socket.on("householdUpdated", (householdId) => {
    io.to(householdId).emit("refreshHousehold");
  });

  // Broadcast new chore
  socket.on("newChore", (householdId, chore) => {
    io.to(householdId).emit("choreAdded", chore);
  });

  // Disconnect
  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

// -----------------------------------------
// Start Server
// -----------------------------------------
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
