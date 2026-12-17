const router = require('express').Router();
const { body, param } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');
const c = require('../controllers/serviceController');

const rules = [
  body('name').trim().notEmpty().withMessage('Service name is required'),
  body('ackTimeoutSec')
    .optional()
    .isInt({ min: 10, max: 3600 })
    .withMessage('ackTimeoutSec must be between 10 and 3600'),
  body('escalationPolicy')
    .isArray({ min: 1 })
    .withMessage('escalationPolicy must be a non-empty array of user IDs'),
  body('escalationPolicy.*').isMongoId().withMessage('Invalid user ID in escalationPolicy'),
];

const idRule = param('id').isMongoId().withMessage('Invalid service ID');

router.use(protect);

router.get('/', c.list);
router.get('/:id', idRule, validate, c.getOne);
router.post('/', authorize('admin'), rules, validate, c.create);
router.put('/:id', authorize('admin'), idRule, rules, validate, c.update);
router.delete('/:id', authorize('admin'), idRule, validate, c.remove);

module.exports = router;
