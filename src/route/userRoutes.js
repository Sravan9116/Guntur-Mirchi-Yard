const express = require('express');
const router = express.Router();
const userController = require('../controllers/loginController');
const upload = require('../middlewares/upload');

// Supports both JSON and multipart registration payloads.
function optionalProfileUpload(req, res, next) {
  if (req.is('multipart/form-data')) {
    return upload.single('profilePicture')(req, res, next);
  }
  return next();
}

router.post('/register', optionalProfileUpload, userController.createUser);
router.post('/login', userController.loginUser);
router.post('/check-user', userController.checkUser);
router.post('/reset-password', userController.resetPassword);
router.post('/profile-pic', upload.single('profilePicture'), userController.updateProfilePicture);

router.post('/send-otp', (req, res) => {
  const { phone } = req.body || {};
  if (!phone) {
    return res.status(400).json({ success: false, message: 'Phone number required' });
  }
  const otp = Math.floor(100000 + Math.random() * 900000);
  // Safe local mock OTP generation (no external Twilio SMS call during local/mock runs).
  res.setHeader('X-Mock-OTP', 'true');
  return res.json({
    success: true,
    mock: true,
    isMock: true,
    productionReady: false,
    mockWarning: 'Simulated OTP only — no SMS sent via Twilio or carrier.',
    message: 'OTP generated locally (mock simulation; not real SMS).',
    otp,
  });
});

router.get('/:id', userController.getUserById);

module.exports = router;
