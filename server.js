const dotenv = require('dotenv');
// Load environment variables as early as possible
dotenv.config(); 

console.log('ENV Loaded:', process.env.MONGO_URI); // Now this should show the actual URI

const express = require('express');
const cors = require('cors');
const path = require('path');
const connectDB = require("./config/db"); // Import the function

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const taskRoutes = require("./routes/taskRoutes");
const reportRoutes = require('./routes/reportRoutes')

const app = express();

// middlewares
app.use(
    cors({
        origin: process.env.CLIENT_URL || "*",
        methods: ["GET","POST","PUT","DELETE"],
        allowedHeaders: ["Content-Type" , "Authorization"],
    })
);

app.use(express.json());

// Connect database
// This function must be called after the environment variables are loaded.
connectDB();

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/reports", reportRoutes);

// SERVER
const PORT = process.env.PORT || 5000;
app.listen(PORT,() => console.log(`Server Started on port ${PORT}`));