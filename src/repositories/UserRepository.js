const User = require('../models/UserModel');

// Non-destructive in-memory store used only when DB_MODE=mock or DB is unconfigured.
const mockUsers = [];
let nextMockId = 1;

function stripPassword(record) {
  if (!record) return null;
  const raw = record.dataValues ? { ...record.dataValues } : { ...record };
  delete raw.password;
  return raw;
}

function isUsingMockStore() {
  return Boolean(User && User.isMockModel);
}

function resetMockUsers(seedUsers = []) {
  mockUsers.length = 0;
  nextMockId = 1;
  for (const user of seedUsers) {
    mockUsers.push({
      id: nextMockId++,
      profile_pic: null,
      phone_code: null,
      user_type: null,
      ...user,
    });
  }
}

const getUserByUserId = async (userid) => {
  const userIdNum = Number(userid);
  if (Number.isNaN(userIdNum)) {
    return null;
  }
  if (isUsingMockStore()) {
    return mockUsers.find((u) => Number(u.userid) === userIdNum) || null;
  }
  return User.findOne({ where: { userid: userIdNum } });
};

const createUser = async (userData) => {
  let userid = Number(userData.userid) || Math.floor(100000 + Math.random() * 900000);
  while (await getUserByUserId(userid)) {
    userid = Math.floor(100000 + Math.random() * 900000);
  }
  const payload = { ...userData, userid };

  if (isUsingMockStore()) {
    const created = {
      id: nextMockId++,
      profile_pic: null,
      phone_code: null,
      user_type: null,
      ...payload,
    };
    mockUsers.push(created);
    return stripPassword(created);
  }

  const user = await User.create(payload);
  return stripPassword(user);
};

const getUserById = async (userId) => {
  const numericId = Number(userId);
  if (Number.isNaN(numericId)) return null;

  if (isUsingMockStore()) {
    const found =
      mockUsers.find((u) => Number(u.id) === numericId) ||
      mockUsers.find((u) => Number(u.userid) === numericId) ||
      null;
    return stripPassword(found);
  }

  const user = await User.findOne({ where: { id: numericId } });
  return stripPassword(user);
};

const getUserByUsername = async (username) => {
  if (!username) return null;
  if (isUsingMockStore()) {
    return mockUsers.find((u) => u.username === username) || null;
  }
  return User.findOne({ where: { username } });
};

const findUserByUserIdAndPhone = async (userid, phone) => {
  const userIdNum = Number(userid);
  if (Number.isNaN(userIdNum) || !phone) return null;

  if (isUsingMockStore()) {
    const found = mockUsers.find(
      (u) => Number(u.userid) === userIdNum && String(u.phone) === String(phone)
    );
    return stripPassword(found);
  }

  const user = await User.findOne({ where: { userid: userIdNum, phone: String(phone) } });
  return stripPassword(user);
};

const findUserByUsernameAndPhone = async (username, phone) => {
  if (!username || !phone) return null;

  if (isUsingMockStore()) {
    const found = mockUsers.find(
      (u) => u.username === username && String(u.phone) === String(phone)
    );
    return stripPassword(found);
  }

  const user = await User.findOne({ where: { username, phone: String(phone) } });
  return stripPassword(user);
};

const updateUserPasswordByUsername = async (username, hashedPassword) => {
  if (!username) return false;
  if (isUsingMockStore()) {
    const found = mockUsers.find((u) => u.username === username);
    if (!found) return false;
    found.password = hashedPassword;
    return true;
  }
  const [updatedCount] = await User.update(
    { password: hashedPassword },
    { where: { username } }
  );
  return updatedCount > 0;
};

const updateUserProfilePic = async (userId, profilePicUrl) => {
  const numericId = Number(userId);
  if (Number.isNaN(numericId)) return false;
  if (isUsingMockStore()) {
    const found = mockUsers.find((u) => Number(u.id) === numericId);
    if (!found) return false;
    found.profile_pic = profilePicUrl;
    return true;
  }
  const [updatedCount] = await User.update(
    { profile_pic: profilePicUrl },
    { where: { id: numericId } }
  );
  return updatedCount > 0;
};

const getAllUsers = async () => {
  if (isUsingMockStore()) {
    return mockUsers.map((u) => ({ ...u }));
  }
  return User.findAll();
};

module.exports = {
  isUsingMockStore,
  resetMockUsers,
  createUser,
  getUserById,
  getUserByUsername,
  getUserByUserId,
  findUserByUserIdAndPhone,
  findUserByUsernameAndPhone,
  updateUserPasswordByUsername,
  updateUserProfilePic,
  getAllUsers,
};
