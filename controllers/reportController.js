const Task = require("../models/Task");
const User = require("../models/User");
const excelJS = require("exceljs");

// @desc Export all tasks as an Excel file
// @route GET /api/reports/export/tasks
// @access Private (Admin)
const exportTasksReport = async (req, res) => {
    try {
        // 1. Fetch data from MongoDB, populating the assigned users
        const tasks = await Task.find().populate("assignedTo", "name email");

        // 2. Create a new workbook and worksheet
        const workbook = new excelJS.Workbook();
        const worksheet = workbook.addWorksheet("Tasks Report");

        // 3. Define columns
        worksheet.columns = [
            { header: "Task ID", key: "_id", width: 25 },
            { header: "Title", key: "title", width: 30 },
            { header: "Description", key: "description", width: 50 },
            { header: "Priority", key: "priority", width: 15 },
            { header: "Status", key: "status", width: 20 },
            { header: "Due Date", key: "dueDate", width: 20 },
            { header: "Assigned To", key: "assignedToNames", width: 40 }, 
        ];

        // 4. Add data rows manually
        tasks.forEach((task) => {
            const assignedToNames = task.assignedTo
                .map((user) => `${user.name} (${user.email})`)
                .join(", ");

            worksheet.addRow({
                _id: task._id.toString(),
                title: task.title,
                description: task.description,
                priority: task.priority,
                status: task.status,
                dueDate: task.dueDate.toLocaleDateString(),
                assignedToNames: assignedToNames,
            });
        });

        // 5. Configure response headers
        res.header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.header("Content-Disposition", "attachment; filename=tasks_report.xlsx");

        // 6. Send the workbook buffer to the client
        await workbook.xlsx.write(res);
        res.status(200).end(); 

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error exporting tasks report", error: error.message });
    }
};

// @desc Export user-task report as an Excel file
// @route GET /api/reports/export/users
// @access Private (Admin)
const exportUsersReport = async (req, res) => {
    try {
        // 1. Fetch all users and tasks efficiently
        const users = await User.find().select("name email _id").lean();
        const userTasks = await Task.find().populate("assignedTo", "name email _id");

        // 2. Initialize a map to store user statistics
        const userTaskMap = {};
        users.forEach((user) => {
            userTaskMap[user._id] = {
                name: user.name,
                email: user.email,
                taskCount: 0,
                pendingTasks: 0,
                inProgressTasks: 0,
                completedTasks: 0,
            };
        });

        // 3. Iterate over tasks and update user statistics in the map
        userTasks.forEach((task) => {
            if (task.assignedTo && Array.isArray(task.assignedTo)) {
                task.assignedTo.forEach((assignedUser) => {
                    // Check if the user exists in our map
                    if (userTaskMap[assignedUser._id]) {
                        userTaskMap[assignedUser._id].taskCount += 1;
                        if (task.status === "Pending") {
                            userTaskMap[assignedUser._id].pendingTasks += 1;
                        } else if (task.status === "In Progress") {
                            userTaskMap[assignedUser._id].inProgressTasks += 1;
                        } else if (task.status === "Completed") {
                            userTaskMap[assignedUser._id].completedTasks += 1;
                        }
                    }
                });
            }
        });

        // 4. Create Workbook and Worksheet
        const workbook = new excelJS.Workbook();
        const worksheet = workbook.addWorksheet("User Task Report");

        // 5. Define columns
        worksheet.columns = [
            { header: "User Name", key: "name", width: 30 },
            { header: "Email", key: "email", width: 40 },
            { header: "Total Assigned Tasks", key: "taskCount", width: 25 },
            { header: "Pending Tasks", key: "pendingTasks", width: 20 },
            { header: "In Progress Tasks", key: "inProgressTasks", width: 20 },
            { header: "Completed Tasks", key: "completedTasks", width: 20 },
        ];

        // 6. Add data rows from the userTaskMap values
        Object.values(userTaskMap).forEach((userStats) => {
            worksheet.addRow(userStats);
        });

        // 7. Configure response headers
        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        res.setHeader(
            "Content-Disposition",
            'attachment; filename="users_report.xlsx"'
        );

        // 8. Send the workbook buffer to the client
        return workbook.xlsx.write(res).then(() => {
            res.status(200).end();
        });
        
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error exporting users report", error: error.message });
    }
};

module.exports = {
    exportTasksReport,
    exportUsersReport,
};
