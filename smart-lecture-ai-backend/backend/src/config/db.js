const mongoose = require('mongoose');

async function connectDB(uri) {
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, { 
      useNewUrlParser: true, 
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000, // Timeout after 5s instead of 30s
    });
    console.log('✅ MongoDB connected to:', uri.replace(/\/\/.*@/, '//***@')); // Hide credentials in logs
  } catch (error) {
    console.error('❌ MongoDB connection failed');
    console.error('   URI:', uri.replace(/\/\/.*@/, '//***@')); // Hide credentials
    throw error; // Re-throw to let server.js handle it
  }
}

module.exports = connectDB;
