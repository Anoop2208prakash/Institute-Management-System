// server/src/app.ts

import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';

// Import Routes
import roleRoutes from './routes/roleRoutes';
import authRoutes from './routes/authRoutes';
import staffRoutes from './routes/staffRoutes';
import profileRoutes from './routes/profileRoutes';
import studentRoutes from './routes/studentRoutes';
import classRoutes from './routes/classRoutes';
import batchRoutes from './routes/batchRoutes';
import subjectRoutes from './routes/subjectRoutes';
import semesterRoutes from './routes/semesterRoutes';
import examRoutes from './routes/examRoutes';
import inventoryRoutes from './routes/inventoryRoutes';
import orderRoutes from './routes/orderRoutes';
import announcementRoutes from './routes/announcementRoutes';
import teacherRoutes from './routes/teacherRoutes';
import attendanceRoutes from './routes/attendanceRoutes';
import markRoutes from './routes/markRoutes';
import onlineExamRoutes from './routes/onlineExamRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import inquiryRoutes from './routes/inquiryRoutes';
import libraryRoutes from './routes/libraryRoutes';
import activityRoutes from './routes/activityRoutes';
import hostelRoutes from './routes/hostelRoutes';
import communicationRoutes from './routes/communicationRoutes';
import logRoutes from './routes/logRoutes';

dotenv.config();

const app: Application = express();

// --- MIDDLEWARES ---

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const allowedOrigins = [
  'http://localhost:5173',
  'https://institute-management-system-beta.vercel.app',
  ...(process.env.CLIENT_URL
    ? process.env.CLIENT_URL
        .split(',')
        .map((url) => url.trim().replace(/\/$/, ''))
    : []),
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);

      const normalizedOrigin = origin.replace(/\/$/, '');

      if (
        allowedOrigins.includes(normalizedOrigin) ||
        normalizedOrigin.endsWith('.vercel.app')
      ) {
        return callback(null, true);
      }

      return callback(
        new Error(`Not allowed by CORS: ${origin}`)
      );
    },

    credentials: true,

    methods: [
      'GET',
      'POST',
      'PUT',
      'DELETE',
      'PATCH',
      'OPTIONS'
    ],

    allowedHeaders: [
      'Content-Type',
      'Authorization'
    ],
  })
);

// --- STATIC FILES ---

app.use(
  '/uploads',
  express.static(
    path.join(__dirname, '../uploads')
  )
);

// --- REGISTER ROUTES ---

app.use('/api/roles', roleRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/classes', classRoutes);

// Academic Batch Routes
app.use('/api/batches', batchRoutes);

app.use('/api/subjects', subjectRoutes);
app.use('/api/semesters', semesterRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/marks', markRoutes);
app.use('/api/online-exams', onlineExamRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/inquiries', inquiryRoutes);
app.use('/api/library', libraryRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/hostel', hostelRoutes);
app.use('/api/communication', communicationRoutes);
app.use('/api/logs', logRoutes);

// --- HEALTH CHECK ---

app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'success',
    message: 'Backend is active'
  });
});

// // JSON 404 for unmatched /api routes
// app.use('/api', (req: Request, res: Response) => {
//   res.status(404).json({
//     message: `Route not found: ${req.method} ${req.originalUrl}`,
//   });
// });

// // Global JSON Error Handler (prevents HTML error responses)
// app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
//   console.error('Unhandled Server Error:', err);
//   const status = err?.status || err?.statusCode || 500;
//   res.status(status).json({
//     message: err?.message || 'Internal Server Error',
//   });
// });

export default app;