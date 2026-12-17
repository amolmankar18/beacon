const router = require('express').Router();
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { protect } = require('../middleware/auth');

router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const users = await User.find().select('name email role').sort('name');
    res.json({ success: true, users });
  })
);

module.exports = router;
