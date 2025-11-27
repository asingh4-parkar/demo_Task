const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        // Access the environment variable using the correct name: MONGO_URI
        const conn = await mongoose.connect(process.env.MONGO_URI, {});
        
        console.log(`MongoDB Connected: ${conn.connection.host}`);
    } catch (err) {
        console.error("Error connecting to mongoDB", err.message);
        process.exit(1); // Exit with a failure code
    }
};

module.exports = connectDB;