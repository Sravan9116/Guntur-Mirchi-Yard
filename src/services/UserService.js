// Compatibility shim for Node.js 25+ where SlowBuffer was removed (needed by jsonwebtoken -> buffer-equal-constant-time)
const bufferModule = require('buffer');
if (!bufferModule.SlowBuffer) {
  bufferModule.SlowBuffer = bufferModule.Buffer;
}

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const userRepository = require('../repositories/UserRepository');

function createAppError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) {
    return process.env.JWT_SECRET.trim();
  }
  const nodeEnv = (process.env.NODE_ENV || '').trim().toLowerCase();
  if (nodeEnv !== 'production' && (userRepository.isUsingMockStore() || nodeEnv === 'test')) {
    return 'local-mock-jwt-secret-change-in-env';
  }
  throw createAppError('Server JWT_SECRET is not configured in environment variables.', 500);
}

const createUser = async (userData) => {
  const existingUser = await userRepository.getUserByUsername(userData.username);
  if (existingUser) {
    throw createAppError('Username already exists, please choose a different one', 409);
  }

  let userid = Math.floor(100000 + Math.random() * 900000);
  let userWithSameId = await userRepository.getUserByUserId(userid);
  while (userWithSameId) {
    userid = Math.floor(100000 + Math.random() * 900000);
    userWithSameId = await userRepository.getUserByUserId(userid);
  }

  const hashedPassword = await bcrypt.hash(userData.password, 10);
  const newUser = await userRepository.createUser({
    ...userData,
    userid,
    password: hashedPassword,
  });

  return newUser;
};

const loginUser = async (username, password) => {
  const user = await userRepository.getUserByUsername(username);
  if (!user) {
    throw createAppError('Invalid username or password', 401);
  }

  const storedHash = user.password;
  const isPasswordValid = await bcrypt.compare(password, storedHash);
  if (!isPasswordValid) {
    throw createAppError('Invalid username or password', 401);
  }

  const rawUser = user.dataValues ? { ...user.dataValues } : { ...user };
  delete rawUser.password;
  const userPayload = {
    ...rawUser,
    profilePic: rawUser.profile_pic || null,
  };

  const token = jwt.sign(
    {
      id: userPayload.id,
      userid: userPayload.userid,
      username: userPayload.username,
      profile_pic: userPayload.profile_pic || null,
    },
    getJwtSecret(),
    { expiresIn: '1h' }
  );

  return { user: userPayload, token };
};

const getUserById = async (userId) => {
  return userRepository.getUserById(userId);
};

const checkUser = async ({ userid, username, phone }) => {
  if (userid && phone) {
    return userRepository.findUserByUserIdAndPhone(userid, phone);
  }
  if (username && phone) {
    return userRepository.findUserByUsernameAndPhone(username, phone);
  }
  return null;
};

const resetPassword = async (username, newPassword) => {
  if (!username || !newPassword) {
    throw createAppError('Username and new password are required.', 400);
  }
  const existingUser = await userRepository.getUserByUsername(username);
  if (!existingUser) {
    throw createAppError('User not found', 404);
  }
  const hashedPassword = await bcrypt.hash(newPassword, 10);
  await userRepository.updateUserPasswordByUsername(username, hashedPassword);
  return { success: true };
};

const updateUserProfilePic = async (userId, imageUrl) => {
  const user = await userRepository.getUserById(userId);
  if (!user) {
    throw createAppError('User not found', 404);
  }
  await userRepository.updateUserProfilePic(userId, imageUrl);
  return { success: true, profile_pic: imageUrl };
};

module.exports = {
  createUser,
  loginUser,
  getUserById,
  checkUser,
  resetPassword,
  updateUserProfilePic,
};
