import { Router } from 'express';
import { registerUser, logoutUser, refereshAccessToken, changePassword, getCurrentUser, getUserChannelProfile, updateAccountDetails, getWatchHistory, updateUserAvatar, updateCoverImage } from '../controllers/userController.js';

import upload from '../middleware/multer.middleware.js';
import { verifyJwt } from '../middleware/authM.middleware.js';

const router = Router();

router.post(
  '/register',
  upload.fields([
    { name: 'avatar', maxCount: 1 },
    { name: 'coverImage', maxCount: 1 },
  ]),
  registerUser
);
router.route('/refresh').post(refereshAccessToken);
router.route('/logout').post(verifyJwt, logoutUser);
router.route('/changePassword').post(verifyJwt, changePassword);
router.route('/current-user').get(verifyJwt, getCurrentUser);
router.route('/c/:username').get(verifyJwt, getUserChannelProfile);
router.route('/watch-history').get(verifyJwt, getWatchHistory);
router.route('/update-Account').patch(verifyJwt,updateAccountDetails);
router.route('/update-Avatar').patch(verifyJwt,upload.single('avatar'),updateUserAvatar);
router.route('/update-CoverImage').patch(verifyJwt,upload.single('coverImage'),updateCoverImage );



export default router;
