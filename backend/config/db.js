const mongoose = require('mongoose');

let isConnected = false;

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/freshink';
  try {
    const conn = await mongoose.connect(uri, {
      dbName: 'freshink',
      serverSelectionTimeoutMS: 5000,
    });
    isConnected = true;
    console.log(`[FreshInk] MongoDB Connected: ${conn.connection.host} | Database: ${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.warn(`[FreshInk] MongoDB Connection Notice: Could not connect to MongoDB at ${uri}.`);
    console.warn(`[FreshInk] Please ensure MongoDB is running locally or provide a valid MONGODB_URI in backend/.env.`);
    console.warn(`[FreshInk] Error details: ${error.message}`);
    isConnected = false;
    return null;
  }
};

const getStatus = () => isConnected;

module.exports = { connectDB, getStatus };
