const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// Generate JWT Token
const generateToken = (userId) =>{
    // Note: ensure process.env.JWT_SECRET is defined in your environment
    return jwt.sign({id: userId}, process.env.JWT_SECRET,{expiresIn: "7d"});
};

const registerUser = async (req, res) => {
    try {
        const { name, email, password, profileImageUrl, adminInvitationToken } = req.body;

        // Check if user exists
        const userExists = await User.findOne({ email });
        if (userExists) {
            return res.status(400).json({ message: "User Already Exists" });
        }

        let role = "member";

        if (
            adminInvitationToken && adminInvitationToken == process.env.ADMIN_INVITE_TOKEN
        ) {
            role = "admin";
        }

        // Hash the password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create new user
        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            profileImageUrl,
            role,
        });

        // Return user data with JWT
        res.status(201).json({
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            profileImageUrl: user.profileImageUrl,
            token: generateToken(user._id),
        });

    } catch (error) {
        console.error(error); 
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

const loginUser = async (req, res) => {
    try {
        // 1. Destructure email and password from the request body
        const { email, password } = req.body;

        // 2. Find the user by email in the database
        const user = await User.findOne({ email }); 
        
        // 3. If no user is found, return a 401 Unauthorized error
        if (!user) {
            return res.status(401).json({ message: "Invalid email or password" });
        }
        
        // 4. Compare the provided password with the hashed password in the database
        // This is an asynchronous operation using bcrypt
        const isMatch = await bcrypt.compare(password, user.password);
        
        // 5. If passwords don't match, return a 401 Unauthorized error
        if (!isMatch) {
            return res.status(401).json({ message: "Invalid email or password" });
        }
        
        // 6. If authentication succeeds, return user data and a new JWT token
        res.json({
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            profileImageUrl: user.profileImageUrl,
            token: generateToken(user._id), // Generate and attach the token
        });

    } catch (error) {
        // Handle any potential server errors during the process
        res.status(500).json({ message: "Server error", error: error.message });
    }
};


const getUserProfile = async (req, res) => {
    try {
         const user = await User.findById(req.user.id);
if (!user) {
return res.status(404).json({ message: "User not found" });
}
user.name = req.body.name || user.name;
user.email = req.body.email || user.email;
if (req.body.password) {
const salt = await bcrypt.genSalt (10);
user.password = await bcrypt.hash (req.body.password, salt);
}
const updatedUser = await user.save();
res.json({
_id: updatedUser._id,
name: updatedUser.name,
email: updatedUser.email,
role: updatedUser.role,
token: generateToken (updatedUser._id),
});
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

const updateUserProfile = async (req, res) => {
    try {
         // TODO: Implement update user profile logic here (requires authentication middleware)
         res.status(501).json({ message: "Update user profile logic not yet implemented" });
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

module.exports = { registerUser, loginUser, getUserProfile, updateUserProfile };
