"use strict";
// server/src/server.ts
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// 1. Load Environment Variables IMMEDIATELY
require("dotenv/config");
const app_1 = __importDefault(require("./app"));
const prisma_1 = require("./utils/prisma");
const PORT = process.env.PORT || 5000;
// --- AUTO-SEEDER FUNCTION ---
// Ensures your "Recent Activity" widget always has data to show
async function seedInitialActivities() {
    try {
        const count = await prisma_1.prisma.activity.count();
        if (count === 0) {
            console.log('🌱 Activity log is empty. Seeding initial data...');
            await prisma_1.prisma.activity.createMany({
                data: [
                    { action: 'System Update', message: 'System initialized successfully.' },
                    { action: 'Welcome', message: 'Welcome to IMS Pro Dashboard.' },
                    { action: 'Setup', message: 'Default Administrator account active.' },
                ],
            });
            console.log('✅ Initial activities seeded.');
        }
    }
    catch (error) {
        console.warn('⚠️ Auto-seed skipped (Database not ready or already seeded).');
    }
}
async function startServer() {
    try {
        console.log('🔌 Connecting to Database at:', process.env.DATABASE_URL ? 'URL Found' : 'URL NOT FOUND');
        await prisma_1.prisma.$connect();
        console.log('✅ Database connected successfully');
        await seedInitialActivities();
        app_1.default.listen(PORT, () => {
            console.log(`🚀 Server running on http://localhost:${PORT}`);
        });
    }
    catch (error) {
        console.error('❌ Failed to start server:', error);
        await prisma_1.prisma.$disconnect();
        process.exit(1);
    }
}
// Run listen() only outside Vercel serverless environment
if (!process.env.VERCEL) {
    startServer();
}
// Required for Vercel Serverless Functions (@vercel/node)
exports.default = app_1.default;
