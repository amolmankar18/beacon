class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const notFound = (req, res, next) => next(new ApiError(404, `Route not found: ${req.originalUrl}`));

const errorHandler = (err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message || 'Server error';

  if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  }
  if (err.code === 11000) {
    status = 409;
    message = 'Duplicate value: that record already exists';
  }
  if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid ID format';
  }

  if (status === 500) console.error(err);
  res.status(status).json({ success: false, message });
};

module.exports = { ApiError, notFound, errorHandler };