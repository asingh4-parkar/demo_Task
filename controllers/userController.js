const Task = require("../models/Task");
const User = require("../models/User");
// const bcrypt = require("bcryptjs"); // Bcrypt is not needed in this specific file

// @desc Get all users (Admin only)
// @route GET /api/users/
// @access Private (Admin)
const getUsers = async (req, res) => {
    try {
        // Find all users with the role 'member' and exclude their passwords
        const users = await User.find({ role: 'member' }).select("-password");

        // Add task counts to each user
        const usersWithTaskCounts = await Promise.all(users.map(async (user) => {
            const pendingTasks = await Task.countDocuments({ assignedTo: user._id, status: "Pending" });
            const inProgressTasks = await Task.countDocuments({ assignedTo: user._id, status: "In Progress" });
            const completedTasks = await Task.countDocuments({ assignedTo: user._id, status: "Completed" });
            
            return {
                ...user._doc, // Include all existing user data provided by Mongoose
                pendingTasks,
                inProgressTasks,
                completedTasks,
            };
        }));
        
        res.json(usersWithTaskCounts);

    } catch (error) {
        console.error(error); // Log the error on the server side
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc Get user by ID
// @route GET /api/users/:id
// @access Private (Admin) - Access is restricted to admin via middleware
const getUserById = async (req, res) => {
    try {
        // Find user by ID from the URL parameters and exclude the password field
        const user = await User.findById(req.params.id).select("-password");

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        // Optional: Also return task counts for this specific user if needed
        const pendingTasks = await Task.countDocuments({ assignedTo: user._id, status: "Pending" });
        const inProgressTasks = await Task.countDocuments({ assignedTo: user._id, status: "In Progress" });
        const completedTasks = await Task.countDocuments({ assignedTo: user._id, status: "Completed" });

        res.json({
            ...user._doc,
            pendingTasks,
            inProgressTasks,
            completedTasks
        });

    } catch (error) {
        console.error(error);
        // Handle cases where the ID format is invalid (Mongoose CastError)
        if (error.name === 'CastError') {
            return res.status(400).json({ message: "Invalid User ID format" });
        }
        res.status(500).json({ message: "Server error", error: error.message });
    }
};


// @desc Delete a user (Admin only)
// @route DELETE /api/users/:id
// @access Private (Admin)


module.exports = { 
    getUsers, 
    getUserById
    // You may also export updateUserRole here when you write that function
};
