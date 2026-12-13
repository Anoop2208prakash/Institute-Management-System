"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logActivity = void 0;
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
// Reusable function to log any action
const logActivity = async (action, message) => {
    try {
        await prisma.activity.create({
            data: {
                action,
                message,
                // createdAt is automatic in schema
            },
        });
        console.log(`[LOG]: ${action} - ${message}`);
    }
    catch (error) {
        console.error("Failed to save activity log:", error);
    }
};
exports.logActivity = logActivity;
