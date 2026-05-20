// likes

// id string pk
// comment ObjectId comments
// createdAt Date
// video ObjectId videos
// updatedAt Date
// likedBy ObjectId users
// tweet ObjectId tweets

import mongoose ,{Schema}from "mongoose";           

const likeSchema =new Schema({
    
    comment:{type:Schema.Types.ObjectId,ref:"Comment"},
    video:{type:Schema.Types.ObjectId,ref:"Video"},
    likedBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
    tweet:{type:Schema.Types.ObjectId,ref:"Tweet"}
}, { timestamps: true }
)
export const Like=mongoose.model ("Like",likeSchema)