const router = require('express').Router();
const { param, body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const c = require('../controllers/incidentController');

const idRule = param('id').isMongoId().withMessage('Invalid incident ID');

router.use(protect);
router.get('/', c.list);
router.get('/:id', idRule, validate, c.getOne);
router.patch('/:id/acknowledge', idRule, validate, c.acknowledge);
router.patch('/:id/resolve', idRule, validate, c.resolve);

router.put(
  '/:id/postmortem',
  idRule,
  [
    body('summary').optional().isString().isLength({ max: 2000 }).withMessage('summary max 2000 chars'),
    body('rootCause').optional().isString().isLength({ max: 2000 }).withMessage('rootCause max 2000 chars'),
    body('actionItems').optional().isArray({ max: 10 }).withMessage('actionItems must be an array (max 10)'),
    body('actionItems.*').isString().trim().notEmpty().isLength({ max: 200 })
      .withMessage('Each action item must be 1-200 characters'),
  ],
  validate,
  c.updatePostMortem
);

module.exports = router;