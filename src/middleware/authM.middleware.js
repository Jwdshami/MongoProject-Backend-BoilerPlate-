import jwt from 'jsonwebtoken';
import User from '../models/user.model.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const verifyJwt = asyncHandler(async (req, res, next) => {
  const authtoken = req.cookies?.accessToken || req.headers.authorization?.replace('Bearer ', '');

  if (!authtoken) {
    throw new ApiError(401, 'Access token is missing');
  }

  try {
    const decoded = jwt.verify(authtoken, process.env.JWT_SECRET);

    const user = await User.findById(decoded._id).select('-password -refreshToken');

    if (!user) {
      throw new ApiError(401, 'User not found');
    }

    req.user = user;
    next();
  } catch (err) {
    throw new ApiError(401, err.message || 'Invalid or expired access token');
  }
});
