const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
require("dotenv").config();

const donorRoutes = require("./routes/donorRoutes");
const bloodRoutes = require("./routes/bloodRoutes");
const authRoutes = require("./routes/authRoutes");
const requestRoutes = require("./routes/requestRoutes");
const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: ["http://localhost:5173", "http://127.0.0.1:5500"],
        methods: ["GET", "POST", "PUT", "DELETE"]
    }
});

app.use(cors({
    origin: ["http://localhost:5173", "http://127.0.0.1:5500"]
}));
app.use(express.json());

// Attach Socket.IO to every request
app.use((req, res, next) => {
    req.io = io;
    next();
});

app.get("/", (req, res) => {
    res.send("BloodConnect Backend is Running!");
});

app.get("/api/test", (req, res) => {
    res.json({ success: true, message: "BloodConnect API is working successfully!" });
});

app.use("/api/donors", donorRoutes);
app.use("/api/blood", bloodRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/requests", requestRoutes);
io.on("connection", (socket) => {
    console.log("User connected:", socket.id);
    socket.on("disconnect", () => {
        console.log("User disconnected:", socket.id);
    });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});