import asyncHandler from '../utils/asyncHandler.js';
import ApiResponse from '../utils/ApiResponse.js';
import User from '../models/user.model.js';
import bcrypt from 'bcrypt';
import ApiError from '../utils/ApiError.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../utils/Cloudinary.js';
import jwt from 'jsonwebtoken';
import e from 'express';

const generateAccessTokenAndRefreshToken = async (userid) => {
  const user = await User.findById(userid);
  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();
  user.refreshToken = refreshToken;
  await user.save();
  return { accessToken, refreshToken };
};

const loginUser = asyncHandler(async (req, res) => {
  const { username, email, password } = req.body;
  if (!username && !email) {
    throw new ApiError(400, 'Username or email is required');
  }
  if (!password) {
    throw new ApiError(400, 'Password is required');
  }

  const user = await User.findOne({
    $or: [{ email }, { username }],
  });
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid password');
  }

  const tokens = await generateAccessTokenAndRefreshToken(user._id);
  const loggedInUser = await user.findById(user._id).select('-password -refreshToken');

  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    // sameSite: 'strict',
    // maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  };

  return res
    .status(200)
    .cookie('refreshToken', tokens.refreshToken, options)
    .cookie('accessToken', tokens.accessToken, options)
    .json(
      new ApiResponse(
        200,
        { user: loggedInUser, accessToken: tokens.accessToken, refreshToken: tokens.refreshToken },
        'User logged in successfully'
      )
    );
});

const registerUser = asyncHandler(async (req, res) => {
  console.log(req.body, 'at the controller of the register user ');
  console.log('FILES:', req.files);
  const { fullName, username, email, password } = req.body;

  // Check all fields
  if (![fullName, username, email, password].every(Boolean)) {
    throw new ApiError(400, 'All fields are required');
  }

  // Check if user already exists — fixed $or syntax
  const existingUser = await User.findOne({
    $or: [{ email }, { username }],
  });
  if (existingUser) {
    throw new ApiError(409, 'User with email or username already exists');
  }

  // Get files safely
  const avatarFile = req.files?.['avatar']?.[0] ?? null;
  const coverImageFile = req.files?.['coverImage']?.[0] ?? null;

  // Avatar is required
  if (!avatarFile) {
    throw new ApiError(400, 'Avatar is required');
  }

  // Upload to cloudinary
  const avatarUrl = await uploadToCloudinary(avatarFile.path, 'avatars');
  if (!avatarUrl) {
    throw new ApiError(500, 'Failed to upload avatar');
  }

  let coverImageUrl = null;
  if (coverImageFile) {
    coverImageUrl = await uploadToCloudinary(coverImageFile.path, 'coverImages');
  }

  // Hash the password
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  // Create and save user
  try {
    const user = await User.create({
      fullName,
      username: username.toLowerCase(),
      email,
      password: hashedPassword,
      avatar: avatarUrl,
      coverImage: coverImageUrl || '',
    });

    // Fetch saved user without sensitive fields
    const savedUser = await User.findById(user._id).select('-password -refreshToken');

    if (!savedUser) {
      throw new ApiError(500, 'Failed to register user');
    }

    res.status(201).json(new ApiResponse(201, savedUser, 'User registered successfully'));
  } catch (error) {
    console.error('Error registering user:', error);
    // Clean up uploaded images if user creation fails
    if (avatarUrl) {
      const publicId = avatarUrl.split('/').slice(-1)[0].split('.')[0];
      await deleteFromCloudinary(publicId);
    }
    if (coverImageUrl) {
      const publicId = coverImageUrl.split('/').slice(-1)[0].split('.')[0];
      await deleteFromCloudinary(publicId);
    }
    throw new ApiError(500, 'Failed to register user');
  }
});

const refereshAccessToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.cookies || req.body; // Support both cookie and body

  if (!refreshToken) {
    throw new ApiError(401, 'Refresh token is required');
  }

  const user = await User.findOne({ refreshToken });
  if (!user) {
    throw new ApiError(403, 'Invalid refresh token');
  }
  try {
    const decodedToken = jwt.verify(refreshToken, process.env.jwtRefreshSecret);
    const user = await User.findById(decodedToken._id);

    if (!user || user.refreshToken !== refreshToken) {
      throw new ApiError(403, 'Invalid refresh token');
    }

    const options = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      // sameSite: 'strict',
      // maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    };

    const { accessToken, refreshToken: newRefreshToken } = await generateAccessTokenAndRefreshToken(
      user._id
    );

    res
      .status(200)
      .cookie('refreshToken', newRefreshToken, options)
      .cookie('accessToken', accessToken, options)
      .json(
        new ApiResponse(
          200,
          { accessToken: tokens.accessToken, refreshToken: newRefreshToken },
          'Access token refreshed successfully'
        )
      );
  } catch (err) {
    user.refreshToken = null;
    await user.save();
    throw new ApiError(403, 'Invalid or expired refresh token');
  }
});

const logoutUser = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, { refreshToken: undefined }, { new: true });

  const options = {
    httpOnly: true,

    secure: process.env.NODE_ENV === 'production',
    // sameSite: 'strict',
    // maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  };
  return res
    .status(200)
    .clearCookie('refreshToken', options)
    .clearCookie('accessToken', options)
    .json(new ApiResponse(200, null, 'User logged out successfully'));
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    throw new ApiError(400, 'Current password and new password are required');
  }

  const user = await User.findById(req.user._id);

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(401, 'Current password is incorrect');
  }
  await user.changePassword(newPassword);

  res.status(200).json(new ApiResponse(200, null, 'Password changed successfully'));
});
const getCurrentUser = asyncHandler(async (req, res) => {
  return res.status(200).json(new ApiResponse(200, req.user, 'Current user fetched successfully'));
});

const updateAccountDetails = asyncHandler(async (req, res) => {
  const { fullName, username, email } = req.body;
  if (!fullName && !username && !email) {
    throw new ApiError(400, 'At least one field (fullName, username, email) is required to update');
  }
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { fullName, username, email },
    { new: true }
  ).select('-password -refreshToken');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  res.status(200).json(new ApiResponse(200, user, 'Account details updated successfully'));
});

const updateUserAvatar = asyncHandler(async (req, res) => {
  const avatarFile = req.files?.['avatar']?.[0] ?? null;
  if (!avatarFile) {
    throw new ApiError(400, 'Avatar file is required');
  }

  const avatarUrl = await uploadToCloudinary(avatarFile.path, 'avatars');

  if (!avatarUrl) {
    throw new ApiError(500, 'Failed to upload avatar');
  }
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { avatar: avatarUrl },
    { new: true }
  ).select('-password -refreshToken');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  res.status(200).json(new ApiResponse(200, user, 'Avatar updated successfully'));
});
const updateCoverImage = asyncHandler(async (req, res) => {
  const coverImageFile = req.files?.['coverImage']?.[0] ?? null;
  if (!coverImageFile) {
    throw new ApiError(400, 'Cover image file is required');
  }

  const coverImageUrl = await uploadToCloudinary(coverImageFile.path, 'coverImages');

  if (!coverImageUrl) {
    throw new ApiError(500, 'Failed to upload cover image');
  }
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { coverImage: coverImageUrl },
    { new: true }
  ).select('-password -refreshToken');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  res.status(200).json(new ApiResponse(200, user, 'Cover image updated successfully'));
});

const getUserChannelProfile = asyncHandler(async (req, res) => {
  if (!req.params.username) {
    throw new ApiError(400, 'Username parameter is required');
  }
  const channel=await User.aggregate([
    { $match: { username: req.params.username } },
    { 
      $lookup: {
        from: 'subscriptions',
        localField: '_id',
        foreignField: 'channel',
        as: 'subscribers'
      },
      $lookup: {
        from: 'subscriptions',
        localField: '_id',
        foreignField: 'subscriber',
        as: 'subscribedT o '
      }
    },
    {
       $addFields: {
        subscribersCount: { $size: '$subscribers' },
        channelSubscribedTo : { $size: '$subscribedTo' },
        isSubscribed: {
          $cond: {
            if: { $in: [req.user._id, '$subscribers.subscriber'] }, 
            then: true,
            else: false
       }
      }
    }
  },
 
    {
      $project: {
        fullName: 1,
        username: 1,
        avatar: 1,
        coverImage: 1,
        email: 1,
        subscribersCount: 1,
        channelSubscribedTo: 1,
        isSubscribed: 1
      }
    }
  ]);
  if (!channel || channel.length === 0) {
    throw new ApiError(404, 'Channel not found');
  }
  res.status(200).json(new ApiResponse(200, channel[0], 'Channel profile fetched successfully')); 

});

const getWatchHistory = asyncHandler(async (req, res) => {

  const user =await User.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(req.user._id) } },
    {
      $lookup: {
        from: 'videos',
        localField: 'watchHistory',
        foreignField: '_id',
        as: 'watchHistoryDetails',
        pipeline: [
  
          {
            $lookup: {
              from: 'users',
              localField: 'users',
              foreignField: '_id',
              as: 'owner',
              pipeline: [{ $project: { username: 1, avatar: 1 ,fullName:1} }]
            },
          $addFields: {
            owner: { $first: '$owner' }
          },
        }
         
        ]
      }
    },
    

    
]);

return res.status(200).json(new ApiResponse(200, user[0].watchHistoryDetails, 'Watch history fetched successfully'));

});



export { registerUser, loginUser, refereshAccessToken, logoutUser, changePassword, getCurrentUser, updateAccountDetails, updateUserAvatar, updateCoverImage, getUserChannelProfile, getWatchHistory };
