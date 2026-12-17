const router = require('express').Router();
const { protect } = require('../middleware/auth');
const { getStats } = require('../controllers/statsController');

router.get('/', protect, getStats);

module.exports = router;