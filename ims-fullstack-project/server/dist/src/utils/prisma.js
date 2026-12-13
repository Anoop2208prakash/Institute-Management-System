"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.prisma = void 0;
const client_1 = require("@prisma/client");
// 1. Add prisma to the global type definition
const globalForPrisma = global;
// 2. Use existing instance if available, or create new one
exports.prisma = globalForPrisma.prisma || new client_1.PrismaClient();
// 3. Save instance in development to prevent connection exhaustion
if (process.env.NODE_ENV !== 'production')
    globalForPrisma.prisma = exports.prisma;
