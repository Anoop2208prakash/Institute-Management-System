"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma = new client_1.PrismaClient();
async function main() {
    console.log('🌱 Starting Database Seeding...');
    // ------------------------------------------
    // 1. SEED SYSTEM ROLES
    // ------------------------------------------
    const roles = [
        { name: 'super_admin', displayName: 'Super Admin' },
        { name: 'admin', displayName: 'Admin' },
        { name: 'teacher', displayName: 'Teacher' },
        { name: 'student', displayName: 'Student' },
        { name: 'administrator', displayName: 'Administrator' },
        { name: 'librarian', displayName: 'Librarian' },
    ];
    for (const role of roles) {
        const upsertedRole = await prisma.role.upsert({
            where: {
                name: role.name,
            },
            update: {},
            create: {
                name: role.name,
                displayName: role.displayName,
            },
        });
        console.log(`✅ Role ensured: ${upsertedRole.displayName}`);
    }
    // ------------------------------------------
    // 2. GET SUPER ADMIN ROLE
    // ------------------------------------------
    const superAdminRole = await prisma.role.findUnique({
        where: {
            name: 'super_admin',
        },
    });
    if (!superAdminRole) {
        throw new Error('Super Admin role not found.');
    }
    // ------------------------------------------
    // 3. SUPER ADMIN DETAILS
    // ------------------------------------------
    const superAdminData = {
        fullName: 'Super Admin',
        email: process.env.SUPER_ADMIN_EMAIL || 'superadmin@ims.com',
        password: process.env.SUPER_ADMIN_PASSWORD,
        phone: '9999999999',
        bloodGroup: 'O+',
    };
    if (!superAdminData.password) {
        throw new Error('SUPER_ADMIN_PASSWORD is missing in the .env file.');
    }
    // ------------------------------------------
    // 4. HASH SUPER ADMIN PASSWORD
    // ------------------------------------------
    const hashedPassword = await bcryptjs_1.default.hash(superAdminData.password, 12);
    // ------------------------------------------
    // 5. CREATE SUPER ADMIN USER AND PROFILE
    // ------------------------------------------
    const superAdmin = await prisma.$transaction(async (tx) => {
        // Check existing user
        const existingUser = await tx.user.findUnique({
            where: {
                email: superAdminData.email,
            },
        });
        if (existingUser &&
            existingUser.roleId !== superAdminRole.id) {
            throw new Error('This email is already assigned to another role.');
        }
        // Create user account
        const user = await tx.user.upsert({
            where: {
                email: superAdminData.email,
            },
            update: {},
            create: {
                email: superAdminData.email,
                password: hashedPassword,
                roleId: superAdminRole.id,
            },
        });
        // Create linked Admin profile
        await tx.admin.upsert({
            where: {
                userId: user.id,
            },
            update: {},
            create: {
                userId: user.id,
                fullName: superAdminData.fullName,
                phone: superAdminData.phone,
                bloodGroup: superAdminData.bloodGroup,
            },
        });
        return user;
    });
    // ------------------------------------------
    // 6. SEEDING SUCCESS
    // ------------------------------------------
    console.log('----------------------------------------');
    console.log('✅ Super Admin account ensured.');
    console.log(`👤 Name: ${superAdminData.fullName}`);
    console.log(`📧 Email: ${superAdmin.email}`);
    console.log(`🆔 User ID: ${superAdmin.id}`);
    console.log('🔐 Role: Super Admin');
    console.log('----------------------------------------');
    console.log('✨ Seeding completed successfully.');
}
// ------------------------------------------
// EXECUTE SEED
// ------------------------------------------
main()
    .catch((error) => {
    console.error('❌ Database Seeding Error:', error);
    process.exitCode = 1;
})
    .finally(async () => {
    await prisma.$disconnect();
});
