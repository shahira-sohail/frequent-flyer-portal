import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { app } from './app.js';

dotenv.config();

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/frequent_flyer_portal?replicaSet=rs0';

async function startServer() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('[Server] Successfully connected to MongoDB replica set.');

    app.listen(PORT, () => {
      console.log(`[Server] Frequent Flyer Portal API running on port ${PORT}`);
    });
  } catch (err) {
    console.error('[Server] Failed to connect to database:', err.message);
    process.exit(1);
  }
}

startServer();
