import {v2 as cloudinary} from 'cloudinary';
import dotenv from 'dotenv';
import fs from "fs";

dotenv.config();

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadToCloudinary = async (filePath, folder) => {
    // Guard against bad paths
    if (!filePath || filePath.includes(' ')) {
        throw new Error(`Invalid file path: "${filePath}"`);
    }

    try {
        const result = await cloudinary.uploader.upload(filePath, {
            folder: folder,
            resource_type: 'auto',
        });
        fs.unlinkSync(filePath);
        return result.secure_url;
    } catch (error) {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        throw error;
    }
}

const deleteFromCloudinary = async (publicId) => {
    try {
        const result = await cloudinary.uploader.destroy(publicId);
        
    } catch (error) {
        console.error(`Failed to delete ${publicId} from Cloudinary:`, error);
    }
}

export { uploadToCloudinary, deleteFromCloudinary };    


