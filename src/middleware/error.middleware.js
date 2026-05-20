import mongoose from 'mongoose';

import ApiError from '../utils/ApiError.js';
import e from 'express';

const errorHandler = (err, req, res, next) => {
  let error = err;

  // Handle Mongoose validation errors

  if (err instanceof ApiError) {
    const statusCode = error.statusCode || error instanceof mongoose.Error ? 400 : 500;

    const message = error.message || 'Server Error';
    error = new ApiError(statusCode, message, error.errors || []);
  }

 

  // Handle Mongoose duplicate key errors
  if (error.code === 11000) {
    const field = Object.keys(error.keyValue)[0];
    error = new ApiError(400, `Duplicate field value: ${field}`);
  }

  // Handle Mongoose cast errors
  if (error instanceof ApiError && error.name === 'CastError') {
    error = new ApiError(400, `Invalid ${error.path}: ${error.value}`);
  }

 const response = { 
    ...error,
    message: error.message || 'Server Error',
    ...(process.env.NODE_ENV === 'development' ?{ stack: error.stack }:{}),
  };

  if (error.errors && error.errors.length > 0) {
    response.errors = error.errors;
  }

  res.status(error.statusCode || 500).json(response);   
};

export default errorHandler;
