"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const client_1 = require("@prisma/client");
const router = express_1.default.Router();
const prisma = new client_1.PrismaClient();
// GET /api/activity
router.get('/', async (req, res) => {
    try {
        const activities = await prisma.activity.findMany({
            take: 10, // Fetch top 10
            orderBy: { createdAt: 'desc' } // Newest first
        });
        res.json(activities);
    }
    catch (error) {
        console.error("Activity API Error:", error);
        res.status(500).json({ error: 'Failed to fetch activities' });
    }
});
exports.default = router;
