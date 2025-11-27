const Task = require("../models/Task");
const User = require("../models/User"); 

// Helper function for authorization checks
const checkTaskOwnershipOrAdmin = (task, reqUser) => {
    return reqUser.role === 'admin' || task.assignedTo.some(id => id.equals(reqUser._id));
};

// @desc Get all tasks
// ... (getTasks function remains the same as previous compiled version) ...
const getTasks = async (req, res) => {
    try {
        const { status } = req.query; 
        let filter = {}; 
        if (status) { filter.status = status; }
        let tasks;
        const authFilter = req.user.role === "admin" ? {} : { assignedTo: req.user._id };
        tasks = await Task.find({ ...filter, ...authFilter })
            .populate("assignedTo", "name email profileImageUrl")
            .populate("createdBy", "name email profileImageUrl");
        tasks = await Promise.all(tasks.map(async (task) => {
            const completedCount = task.todoChecklist.filter((item) => item.completed).length;
            return { ...task._doc, completedTodoCount: completedCount };
        }));
        const allTasks = await Task.countDocuments(authFilter);
        const pendingTasks = await Task.countDocuments({ ...authFilter, status: "Pending" });
        const inProgressTasks = await Task.countDocuments({ ...authFilter, status: "In Progress" });
        const completedTasks = await Task.countDocuments({ ...authFilter, status: "Completed" });
        res.status(200).json({ tasks, statusSummary: { all: allTasks, pendingTasks, inProgressTasks, completedTasks, }, });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc Get task by ID
// ... (getTaskById function remains the same as previous compiled version) ...
const getTaskById = async (req, res) => {
    try {
        const task = await Task.findById(req.params.id)
            .populate('assignedTo', 'name email profileImageUrl')
            .populate('createdBy', 'name email profileImageUrl');
        if (!task) { return res.status(404).json({ message: "Task not found" }); }
        if (!checkTaskOwnershipOrAdmin(task, req.user)) { return res.status(403).json({ message: "Not authorized to view this task" }); }
        res.status(200).json(task);
    } catch (error) {
        console.error(error);
        if (error.name === 'CastError') { return res.status(400).json({ message: "Invalid Task ID format" }); }
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc Create a new task (Admin only)
// ... (createTask function remains the same as previous compiled version) ...
const createTask = async (req, res) => {
    try {
        const { title, description, priority, dueDate, assignedTo, attachments, todoChecklist } = req.body;
        if (!Array.isArray(assignedTo)) { return res.status(400).json({ message: "assignedTo must be an array of user IDs" }); }
        const task = await Task.create({ title, description, priority, dueDate, assignedTo, createdBy: req.user._id, todoChecklist, attachments });
        const populatedTask = await task.populate('createdBy', 'name email profileImageUrl');
        res.status(201).json(populatedTask);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc Update task details
// ... (updateTask function remains the same as previous compiled version) ...
const updateTask = async (req, res) => {
    try {
        const task = await Task.findById(req.params.id);
        if (!task) { return res.status(404).json({ message: "Task not found" }); }
        if (!checkTaskOwnershipOrAdmin(task, req.user)) { return res.status(403).json({ message: "Not authorized to update this task" }); }
        task.title = req.body.title || task.title;
        task.description = req.body.description || task.description;
        task.priority = req.body.priority || task.priority;
        task.dueDate = req.body.dueDate || task.dueDate;
        task.todoChecklist = req.body.todoChecklist || task.todoChecklist;
        task.attachments = req.body.attachments || task.attachments;
        if (req.body.assignedTo) {
            if (!Array.isArray(req.body.assignedTo)) { return res.status(400).json({ message: "assignedTo must be an array of user IDs" }); }
            task.assignedTo = req.body.assignedTo;
        }
        const updatedTask = await task.save();
        const populatedTask = await updatedTask.populate('assignedTo', 'name email profileImageUrl').populate('createdBy', 'name email profileImageUrl');
        res.status(200).json(populatedTask);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc Delete a task (Admin only)
// ... (deleteTask function remains the same as previous compiled version) ...
const deleteTask = async (req, res) => {
    try {
        const task = await Task.findById(req.params.id);
        if (!task) { return res.status(404).json({ message: "Task not found" }); }
        await Task.deleteOne({ _id: req.params.id });
        res.json({ message: "Task removed successfully", id: req.params.id });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc Update task status
// ... (updateTaskStatus function remains the same as previous compiled version) ...
const updateTaskStatus = async (req, res) => {
    try {
        const task = await Task.findById(req.params.id);
        if (!task) return res.status(404).json({ message: "Task not found" });
        const isAssigned = task.assignedTo.some((userId) => userId.toString() === req.user._id.toString());
        if (!isAssigned && req.user.role !== "admin") { return res.status(403).json({ message: "Not authorized" }); }
        task.status = req.body.status || task.status;
        if (task.status === "Completed") { task.todoChecklist.forEach((item) => (item.completed = true)); }
        const updatedTask = await task.save();
        res.json({ message: "Task status updated", task: updatedTask });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc Update task checklist
// ... (updateTaskChecklist function remains the same as previous compiled version) ...
const updateTaskChecklist = async (req, res) => {
    try {
        const { todoChecklist } = req.body;
        const task = await Task.findById(req.params.id);
        if (!task) return res.status(404).json({ message: "Task not found" });
        if (!checkTaskOwnershipOrAdmin(task, req.user)) { return res.status(403).json({ message: "Not authorized to update checklist" }); }
        task.todoChecklist = todoChecklist;
        const completedCount = task.todoChecklist.filter((item) => item.completed).length;
        const totalItems = task.todoChecklist.length;
        task.progress = totalItems > 0 ? Math.round((completedCount / totalItems) * 100) : 0;
        if (task.progress === 100) { task.status = "Completed"; } else if (task.progress > 0) { task.status = "In Progress"; } else { task.status = "Pending"; }
        const updatedTask = await task.save();
        const populatedTask = await Task.findById(req.params.id).populate("assignedTo", "name email profileImageUrl").populate("createdBy", "name email profileImageUrl");
        res.json({ message: "Task checklist updated", task: populatedTask });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};


// @desc Dashboard Data (Admin only)
// ... (getDashboardData function remains the same as previous compiled version) ...
const getDashboardData = async (req, res) => {
    try {
        const totalTasks = await Task.countDocuments();
        const pendingTasks = await Task.countDocuments({ status: "Pending" });
        const completedTasks = await Task.countDocuments({ status: "Completed" });
        const overdueTasks = await Task.countDocuments({ status: { $ne: "Completed" }, dueDate: { $lt: new Date() }, });
        const taskStatuses = ["Pending", "In Progress", "Completed"];
        const taskDistributionRaw = await Task.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]);
        const taskDistribution = taskStatuses.reduce((acc, status) => {
            const formattedKey = status.replace(/\s+/g, ""); 
            acc[formattedKey] = taskDistributionRaw.find((item) => item._id === status)?.count || 0;
            return acc;
        }, {});
        taskDistribution["All"] = totalTasks; 
        const taskPriorities = ["Low", "Medium", "High"];
        const taskPriorityLevelsRaw = await Task.aggregate([{ $group: { _id: "$priority", count: { $sum: 1 } } }]);
        const taskPriorityLevels = taskPriorities.reduce((acc, priority) => {
            acc[priority] = taskPriorityLevelsRaw.find((item) => item._id === priority)?.count || 0;
            return acc;
        }, {});
        const recentTasks = await Task.find().sort({ createdAt: -1 }).limit(10).select("title status priority dueDate createdAt");
        res.status(200).json({
            statistics: { totalTasks, pendingTasks, completedTasks, overdueTasks, },
            charts: { taskDistribution, taskPriorityLevels, },
            recentTasks,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc User Dashboard Data
// @route GET /api/tasks/my-dashboard-data
// @access Private
const getUserDashboardData = async (req, res) => {
    try {
        const userId = req.user._id; // Only fetch data for the logged-in user

        // Fetch statistics for user-specific tasks
        const totalTasks = await Task.countDocuments({ assignedTo: userId });
        const pendingTasks = await Task.countDocuments({ assignedTo: userId, status: "Pending" });
        const completedTasks = await Task.countDocuments({ assignedTo: userId, status: "Completed" });
        const overdueTasks = await Task.countDocuments({
            assignedTo: userId,
            status: { $ne: "Completed" },
            dueDate: { $lt: new Date() },
        });

        // Task distribution by status
        const taskStatuses = ["Pending", "In Progress", "Completed"];
        const taskDistributionRaw = await Task.aggregate([
            { $match: { assignedTo: userId } }, // Filter by user ID first
            { $group: { _id: "$status", count: { $sum: 1 } } },
        ]);

        const taskDistribution = taskStatuses.reduce((acc, status) => {
            const formattedKey = status.replace(/\s+/g, ""); // Remove spaces (e.g., "In Progress" -> "InProgress")
            acc[formattedKey] = taskDistributionRaw.find((item) => item._id === status)?.count || 0;
            return acc;
        }, {});
        taskDistribution["All"] = totalTasks;

        // Task distribution by priority
        const taskPriorities = ["Low", "Medium", "High"];
        const taskPriorityLevelsRaw = await Task.aggregate([
             { $match: { assignedTo: userId } }, // Filter by user ID first
            { $group: { _id: "$priority", count: { $sum: 1 } } },
        ]);
        
        const taskPriorityLevels = taskPriorities.reduce((acc, priority) => {
            acc[priority] = taskPriorityLevelsRaw.find((item) => item._id === priority)?.count || 0;
            return acc;
        }, {});

        // Fetch recent tasks for the user
        const recentTasks = await Task.find({ assignedTo: userId })
            .sort({ createdAt: -1 })
            .limit(10)
            .select("title status priority dueDate createdAt");

        res.status(200).json({
            Statistics: { // Note: Capitalized 'Statistics' as provided in user snippet
                totalTasks,
                pendingTasks,
                completedTasks,
                overdueTasks,
            },
            charts: {
                taskDistribution,
                taskPriorityLevels,
            },
            recentTasks,
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};


module.exports = {
    getTasks,
    getTaskById,
    createTask,
    updateTask,
    deleteTask,
    updateTaskStatus,
    updateTaskChecklist, 
    getDashboardData,
    getUserDashboardData,
};
