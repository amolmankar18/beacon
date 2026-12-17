const router = require('express').Router();
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const apiKey = require('../middleware/apiKey');
const { receive } = require('../controllers/alertController');

router.post(
  '/',
  apiKey,
  [
    body('service').trim().notEmpty().withMessage('service is required'),
    body('title').trim().notEmpty().isLength({ max: 120 }).withMessage('title is required (max 120 chars)'),
    body('severity').optional().isIn(['P0', 'P1', 'P2', 'P3']).withMessage('severity must be P0-P3'),
    body('message').optional().isString().isLength({ max: 300 }),
  ],
  validate,
  receive
);

module.exports = router;