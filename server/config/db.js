const mongoose = require('mongoose');

const connectDB = async () => {
  const localURI = "mongodb://127.0.0.1:27017/twitter-clone";
  
  try {
    console.log("Attempting to connect to local MongoDB...");
    await mongoose.connect(localURI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log("✅ Successfully connected to MongoDB");
  } catch (error) {
    console.error("❌ Failed to connect to MongoDB:", error.message);
    process.exit(1); // Exit the process with failure
  }
};

module.exports = connectDB;