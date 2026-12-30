const fs = require('fs');
const cloudinary = require('../cloudinary');
const userService = require('../services/UserService');
const userRepository = require('../repositories/UserRepository');
const { validateCreateUser } = require('../schema/userSchema');

function withMockMetadata(res, payload) {
  if (userRepository.isUsingMockStore()) {
    res.setHeader('X-DB-Mode', 'mock');
    res.setHeader('X-Mock-Auth', 'true');
    return {
      ...payload,
      isMock: true,
      mockWarning: 'Mock in-memory authentication/database active (not persistent, not production-ready).',
    };
  }
  res.setHeader('X-DB-Mode', 'supabase');
  return { ...payload, isMock: false };
}

const createUser = async (req, res) => {
  try {
    const userData = req.body || {};

    if (!userData.username || !userData.password || !userData.email || !userData.phone) {
      return res.status(400).json({ success: false, message: 'All fields are required.' });
    }

    const validation = validateCreateUser(userData);
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: validation.errors.join(' ') });
    }

    const newUser = await userService.createUser(userData);
    return res.status(201).json(
      withMockMetadata(res, {
        success: true,
        message: 'User registered successfully',
        data: newUser,
      })
    );
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      success: false,
      message: status < 500 ? error.message : 'Error creating user',
    });
  }
};

const loginUser = async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (!username || !password) {
      return res
        .status(400)
        .json({ success: false, message: 'Username and password are required.' });
    }

    const { token, user } = await userService.loginUser(username, password);
    return res.status(200).json(
      withMockMetadata(res, {
        success: true,
        message: 'Login successful',
        token,
        user,
      })
    );
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      success: false,
      message: error.message || 'Server error: Unable to login user',
    });
  }
};

const getUserById = async (req, res) => {
  try {
    const userId = Number(req.params.id);
    if (Number.isNaN(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }

    const user = await userService.getUserById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.status(200).json(withMockMetadata(res, { success: true, data: user }));
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Server error: Unable to fetch user',
    });
  }
};

const checkUser = async (req, res) => {
  try {
    const { userid, username, phone } = req.body || {};
    if ((!userid && !username) || !phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number and either userid or username are required.',
      });
    }

    const user = await userService.checkUser({ userid, username, phone });
    if (user) {
      return res.status(200).json(withMockMetadata(res, { success: true, user }));
    }
    return res.status(404).json(withMockMetadata(res, { success: false, message: 'User details not found.' }));
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { username, newPassword } = req.body || {};
    if (!username || !newPassword) {
      return res
        .status(400)
        .json({ success: false, message: 'Username and new password are required.' });
    }

    await userService.resetPassword(username, newPassword);
    return res.status(200).json(
      withMockMetadata(res, {
        success: true,
        message: 'Password reset successfully.',
      })
    );
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Server error resetting password.',
    });
  }
};

const updateProfilePicture = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const filePath = req.file.path;
    if (!fs.existsSync(filePath)) {
      return res.status(400).json({ success: false, message: 'File not found' });
    }

    const userId = req.user ? req.user.id : req.body.userId;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'User ID is missing' });
    }

    const result = await cloudinary.uploader.upload(filePath, {
      folder: 'profile_pictures',
    });

    await userService.updateUserProfilePic(userId, result.secure_url);
    return res.json({ success: true, profile_pic: result.secure_url });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Upload failed' });
  }
};

module.exports = {
  createUser,
  loginUser,
  getUserById,
  checkUser,
  resetPassword,
  updateProfilePicture,
};
