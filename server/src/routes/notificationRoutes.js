const router = require('express').Router();
const { param } = require('express-validator');
const Notification = require('../models/Notification');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { protect } = require('../middleware/auth');
const { ApiError } = require('../middleware/error');

router.use(protect);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const notifications = await Notification.find({ user: req.user._id })
      .sort('-createdAt')
      .limit(50)
      .populate('incident', 'title severity status');
    res.json({ success: true, notifications });
  })
);

router.patch(
  '/:id/read',
  param('id').isMongoId().withMessage('Invalid notification ID'),
  validate,
  asyncHandler(async (req, res) => {
    const n = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { read: true },
      { new: true }
    );
    if (!n) throw new ApiError(404, 'Notification not found');
    res.json({ success: true, notification: n });
  })
);

module.exports = router;