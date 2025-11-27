const multer = require('multer');

// Configure storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // Ensure 'uploads/' directory exists in your project root
        cb(null, 'uploads/'); 
    },
    filename: (req, file, cb) => {
        // FIX: Replaced ${Date.now() with proper backticks (``) for template literals
        cb(null, `${Date.now()}-${file.originalname}`);
    }, 
});

// File filter
const fileFilter = (req, file, cb) => {
    // FIX: Removed spaces in variable name 'allowed Types'
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg'];
    
    // FIX: Removed spaces in function call 'allowed Types.includes (file.mimetype)'
    if (allowedTypes.includes(file.mimetype)) {
        // FIX: Removed spaces in function call 'cb (null, true)'
        cb(null, true);
    } else {
        // FIX: Removed spaces in function call 'cb (new Error(...), false)'
        cb(new Error('Only .jpeg, .jpg and .png formats are allowed'), false);
    }
};

// Initialize multer upload middleware
const upload = multer({ 
    storage: storage, 
    fileFilter: fileFilter 
});

module.exports = upload;
