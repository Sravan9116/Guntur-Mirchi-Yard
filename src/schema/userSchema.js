const validateCreateUser = (payload) => {
  const errors = [];
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['Request payload must be an object.'] };
  }

  const { username, password, email, phone, phone_code, user_type } = payload;

  if (!username || typeof username !== 'string' || username.trim().length === 0 || username.length > 50) {
    errors.push('Username is required and must be at most 50 characters.');
  }
  if (!password || typeof password !== 'string' || password.length === 0) {
    errors.push('Password is required.');
  }
  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) {
    errors.push('Valid Email Address is required (max 100 characters).');
  }
  if (!phone || typeof phone !== 'string' || phone.trim().length === 0 || phone.length > 15) {
    errors.push('Phone Number is required and must be at most 15 characters.');
  }
  if (phone_code !== undefined && phone_code !== null && String(phone_code).length > 10) {
    errors.push('Phone Code must be at most 10 characters.');
  }
  if (user_type !== undefined && user_type !== null && String(user_type).length > 20) {
    errors.push('User Type must be at most 20 characters.');
  }

  return { valid: errors.length === 0, errors };
};

const CreateUserSchema = { validate: validateCreateUser };
const UserSchema = { validate: validateCreateUser };

module.exports = { CreateUserSchema, UserSchema, validateCreateUser };
