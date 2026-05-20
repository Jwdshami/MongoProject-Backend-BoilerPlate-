import express from 'express';
import healthCheckRoute from './routes/healthCheckRoute.js';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import userRoutes from './routes/userRoutes.js';
import errorHandler from './middleware/error.middleware.js';

const app = express();
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
  })
);

//Common and needed middlewares 
app.use(express.json({limit: '16kb'}));
app.use(express.urlencoded({extended: true, limit: '16kb'}));
app.use(express.static('public'));
app.use(cookieParser());

// app.get('/healthCheck', (req, res) => {  
//   res.send('Hello World!');
// });


app.use("/api/v1/healthCheck", healthCheckRoute);
app.use("/api/v1/users", userRoutes);


app.use(errorHandler );

export default app;
