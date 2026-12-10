require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { connectDB, getStatus } = require('./config/db');

const bookRoutes = require('./routes/books');
const recommendationRoutes = require('./routes/recommendations');
const analyticsRoutes = require('./routes/analytics');
const interactionRoutes = require('./routes/interactions');
const dataRoutes = require('./routes/data');
const userRoutes = require('./routes/users');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Static uploads directory for uploaded cover images
const uploadsDir = path.join(__dirname, 'uploads', 'covers');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'FreshInk Backend API',
    databaseConnected: getStatus(),
    version: '1.0.0',
    timestamp: new Date(),
  });
});

// API Routes
app.use('/api/books', bookRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/interactions', interactionRoutes);
app.use('/api/data', dataRoutes);
app.use('/api/users', userRoutes);

// Start Server and asynchronously connect DB
app.listen(PORT, async () => {
  console.log(`[FreshInk] Server running on http://localhost:${PORT}`);
  const conn = await connectDB();
  if (conn) {
    const Interaction = require('./models/Interaction');
    console.log(`[FreshInk] MongoDB Database: ${conn.connection.name}`);
    console.log(`[FreshInk] MongoDB Host: ${conn.connection.host}`);
    console.log(`[FreshInk] Interaction Collection: ${Interaction.collection.name}`);

    // Check Interaction schema & collection indexes for any legacy unique index
    try {
      const indexes = await Interaction.collection.getIndexes();
      console.log(`[FreshInk] Active Interaction Indexes:`, Object.keys(indexes));
      for (const [indexName, indexSpec] of Object.entries(indexes)) {
        if (indexSpec.unique && ((indexName.includes('user_id') && indexName.includes('book_id')) || indexName === 'user_id_1_book_id_1')) {
          console.log(`[FreshInk] Dropping legacy unique index: ${indexName}`);
          await Interaction.collection.dropIndex(indexName);
        }
      }
    } catch (e) {
      console.warn('[FreshInk] Index check notice:', e.message);
    }
  }
});

