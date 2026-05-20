import mongoose from "mongoose";
 import { DB_NAME } from "../constants.js";
    import dotenv from "dotenv";


    const ConnectDB = async () => {
        try {
            dotenv.config("path=./.env");   
            const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017";
            await mongoose.connect(`${MONGO_URI}/${DB_NAME}`);

            console.log(`\n Connected to MongoDB at ${MONGO_URI}/${DB_NAME}`);
           
        } catch (error) {
            console.error("Error connecting to MongoDB:", error);
            process.exit(1);
        }
    }

    export default ConnectDB; 