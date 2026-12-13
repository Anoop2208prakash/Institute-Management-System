"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.login = exports.register = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const prisma_1 = require("../utils/prisma");
const activityLogger_1 = require("../utils/activityLogger");
// ------------------------------------------
// 1. REGISTER (Signup)
// ------------------------------------------
const register = async (req, res) => {
    try {
        const { email, password, roleName, fullName } = req.body;
        // 1. Check if user already exists
        const existingUser = await prisma_1.prisma.user.findUnique({ where: { email } });
        if (existingUser) {
            res.status(400).json({ message: 'User already exists' });
            return;
        }
        // 2. Find the Role ID in MongoDB Atlas
        const role = await prisma_1.prisma.role.findUnique({ where: { name: roleName } });
        if (!role) {
            res.status(400).json({ message: 'Invalid role specified' });
            return;
        }
        // 3. Handle Cloudinary Image URL
        // FIXED: Capture the full URL from Cloudinary (req.file.path) 
        // instead of the local filename to fix image visibility
        const avatarUrl = req.file ? req.file.path : null;
        // 4. Hash Password
        const hashedPassword = await bcryptjs_1.default.hash(password, 10);
        // 5. Create User & Profile in a Transaction
        const newUser = await prisma_1.prisma.user.create({
            data: {
                email,
                password: hashedPassword,
                roleId: role.id,
                avatar: avatarUrl, // Will now store "https://res.cloudinary.com/..."
                adminProfile: roleName.toUpperCase() === 'ADMIN' ? {
                    create: { fullName }
                } : undefined,
            },
            include: { role: true }
        });
        await (0, activityLogger_1.logActivity)('User Registration', `New user ${email} registered as ${role.displayName}.`);
        res.status(201).json({
            message: 'User registered successfully',
            user: { id: newUser.id, email: newUser.email, avatar: newUser.avatar }
        });
    }
    catch (error) {
        console.error("Registration Error:", error);
        res.status(500).json({ message: 'Server Error during registration' });
    }
};
exports.register = register;
// ------------------------------------------
// 2. LOGIN
// ------------------------------------------
const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await prisma_1.prisma.user.findUnique({
            where: { email },
            include: { role: true }
        });
        if (!user) {
            res.status(400).json({ message: 'Invalid email or password' });
            return;
        }
        const isMatch = await bcryptjs_1.default.compare(password, user.password);
        if (!isMatch) {
            res.status(400).json({ message: 'Invalid email or password' });
            return;
        }
        // Generate JWT Token using Secret from .env
        const token = jsonwebtoken_1.default.sign({ id: user.id, role: user.role.name }, process.env.JWT_SECRET, { expiresIn: '1d' });
        await (0, activityLogger_1.logActivity)('User Login', `User ${user.email} logged in.`);
        res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                email: user.email,
                role: user.role.displayName,
                avatar: user.avatar
            }
        });
    }
    catch (error) {
        console.error("Login Error:", error);
        res.status(500).json({ message: 'Server Error' });
    }
};
exports.login = login;
