// middleware/auth.js
const jwt = require('jsonwebtoken');
const User = require('../models/User'); // Only if you need user data from DB

const auth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authorization token required' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // If you need the full user from DB:
    req.user = await User.findById(decoded.id).select('-password');

    // Or if you just need the decoded token:
    // req.user = decoded;

    next();
  } catch (error) {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
};

module.exports = auth;
