const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request too large' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON' });
  }
  if (err.name === 'HttpError') {
    return res.status(err.status).json({ message: err.message });
  }
  console.error(err);
  const status = err.statusCode || 500;
  // Never send internal error details to the client.
  res.status(status).json({ message: status === 500 ? 'Server error' : err.message });
};

export default errorHandler;
