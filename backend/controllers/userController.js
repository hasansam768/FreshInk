const User = require('../models/User');

// Get all users (default top 10 for login switcher)
exports.getUsers = async (req, res) => {
  try {
    const limit = Number(req.query.limit) || 10;
    const users = await User.find().limit(limit).lean();
    res.json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get single user by user_id
exports.getUserById = async (req, res) => {
  try {
    const { user_id } = req.params;
    const user = await User.findOne({ user_id }).lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Login authentication
exports.loginUser = async (req, res) => {
  try {
    const { user_id } = req.body;
    if (!user_id) {
      return res.status(400).json({ success: false, message: 'user_id is required' });
    }

    let user = await User.findOne({ user_id }).lean();
    if (!user) {
      return res.status(404).json({
        success: false,
        message: `User '${user_id}' does not exist in the database.`,
      });
    }

    res.json({
      success: true,
      message: `Successfully authenticated as ${user.user_id}`,
      user,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Register a new user in MongoDB
exports.registerUser = async (req, res) => {
  try {
    const { user_id, age, reading_frequency, preferred_genre } = req.body;
    if (!user_id || !String(user_id).trim()) {
      return res.status(400).json({ success: false, message: 'user_id is required' });
    }

    const cleanId = String(user_id).trim();
    const existing = await User.findOne({ user_id: cleanId }).lean();
    if (existing) {
      return res.status(409).json({ success: false, message: `User '${cleanId}' already exists.` });
    }

    const newUser = await User.create({
      user_id: cleanId,
      age: Number(age) || 25,
      reading_frequency: reading_frequency === 'weekly' ? 'weekly' : 'daily',
      preferred_genre: preferred_genre || 'Fantasy',
    });

    res.status(201).json({
      success: true,
      message: `Account '${cleanId}' created successfully`,
      user: newUser,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update user profile preferences
exports.updateUserProfile = async (req, res) => {
  try {
    const { user_id } = req.params;
    const { age, reading_frequency, preferred_genre } = req.body;

    const updates = {};
    if (age !== undefined && !isNaN(Number(age))) updates.age = Number(age);
    if (reading_frequency === 'daily' || reading_frequency === 'weekly') {
      updates.reading_frequency = reading_frequency;
    }
    if (preferred_genre && String(preferred_genre).trim()) {
      updates.preferred_genre = String(preferred_genre).trim();
    }

    const updated = await User.findOneAndUpdate(
      { user_id },
      { $set: updates },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: updated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

