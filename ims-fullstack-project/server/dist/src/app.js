"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/app.ts
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
// Import Routes
const roleRoutes_1 = __importDefault(require("./routes/roleRoutes"));
const authRoutes_1 = __importDefault(require("./routes/authRoutes"));
const staffRoutes_1 = __importDefault(require("./routes/staffRoutes"));
const profileRoutes_1 = __importDefault(require("./routes/profileRoutes"));
const studentRoutes_1 = __importDefault(require("./routes/studentRoutes"));
const classRoutes_1 = __importDefault(require("./routes/classRoutes"));
const subjectRoutes_1 = __importDefault(require("./routes/subjectRoutes"));
const semesterRoutes_1 = __importDefault(require("./routes/semesterRoutes"));
const examRoutes_1 = __importDefault(require("./routes/examRoutes"));
const inventoryRoutes_1 = __importDefault(require("./routes/inventoryRoutes"));
const orderRoutes_1 = __importDefault(require("./routes/orderRoutes"));
const announcementRoutes_1 = __importDefault(require("./routes/announcementRoutes"));
const teacherRoutes_1 = __importDefault(require("./routes/teacherRoutes"));
const attendanceRoutes_1 = __importDefault(require("./routes/attendanceRoutes"));
const markRoutes_1 = __importDefault(require("./routes/markRoutes"));
const onlineExamRoutes_1 = __importDefault(require("./routes/onlineExamRoutes"));
const dashboardRoutes_1 = __importDefault(require("./routes/dashboardRoutes"));
const inquiryRoutes_1 = __importDefault(require("./routes/inquiryRoutes"));
const libraryRoutes_1 = __importDefault(require("./routes/libraryRoutes"));
const activityRoutes_1 = __importDefault(require("./routes/activityRoutes"));
const hostelRoutes_1 = __importDefault(require("./routes/hostelRoutes"));
const communicationRoutes_1 = __importDefault(require("./routes/communicationRoutes"));
const logRoutes_1 = __importDefault(require("./routes/logRoutes"));
dotenv_1.default.config();
const app = (0, express_1.default)();
// --- MIDDLEWARES ---
app.use(express_1.default.json());
app.use(express_1.default.urlencoded({ extended: true }));
const allowedOrigins = [
    'http://localhost:5173',
    'https://institute-management-system-beta.vercel.app',
    ...(process.env.CLIENT_URL
        ? process.env.CLIENT_URL.split(',').map((url) => url.trim().replace(/\/$/, ''))
        : []),
];
app.use((0, cors_1.default)({
    origin: (origin, callback) => {
        if (!origin)
            return callback(null, true);
        const normalizedOrigin = origin.replace(/\/$/, '');
        if (allowedOrigins.includes(normalizedOrigin) ||
            normalizedOrigin.endsWith('.vercel.app')) {
            return callback(null, true);
        }
        return callback(new Error(`Not allowed by CORS: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));
// Static Files
app.use('/uploads', express_1.default.static(path_1.default.join(__dirname, '../uploads')));
// --- REGISTER ROUTES ---
app.use('/api/roles', roleRoutes_1.default);
app.use('/api/auth', authRoutes_1.default);
app.use('/api/staff', staffRoutes_1.default);
app.use('/api/profile', profileRoutes_1.default);
app.use('/api/students', studentRoutes_1.default);
app.use('/api/classes', classRoutes_1.default);
app.use('/api/subjects', subjectRoutes_1.default);
app.use('/api/semesters', semesterRoutes_1.default);
app.use('/api/exams', examRoutes_1.default);
app.use('/api/inventory', inventoryRoutes_1.default);
app.use('/api/orders', orderRoutes_1.default);
app.use('/api/announcements', announcementRoutes_1.default);
app.use('/api/teacher', teacherRoutes_1.default);
app.use('/api/attendance', attendanceRoutes_1.default);
app.use('/api/marks', markRoutes_1.default);
app.use('/api/online-exams', onlineExamRoutes_1.default);
app.use('/api/dashboard', dashboardRoutes_1.default);
app.use('/api/inquiries', inquiryRoutes_1.default);
app.use('/api/library', libraryRoutes_1.default);
app.use('/api/activity', activityRoutes_1.default);
app.use('/api/hostel', hostelRoutes_1.default);
app.use('/api/communication', communicationRoutes_1.default);
app.use('/api/logs', logRoutes_1.default);
// Health Check
app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'success', message: 'Backend is active' });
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
exports.default = app;
