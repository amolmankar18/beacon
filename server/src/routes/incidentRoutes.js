const router = require('express').Router();
const { param } = require('express-validator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const c = require('../controllers/incidentController');

const idRule = param('id').isMongoId().withMessage('Invalid incident ID');

router.use(protect);
router.get('/', c.list);
router.get('/:id', idRule, validate, c.getOne);
router.patch('/:id/acknowledge', idRule, validate, c.acknowledge);
router.patch('/:id/resolve', idRule, validate, c.resolve);

module.exports = router;