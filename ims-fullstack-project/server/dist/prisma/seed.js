"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/prisma/seed.ts
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    console.log('🌱 Starting Database Seeding...');
    const roles = [
        { name: 'super_admin', displayName: 'Super Admin' },
        { name: 'admin', displayName: 'Admin' },
        { name: 'teacher', displayName: 'Teacher' },
        { name: 'student', displayName: 'Student' }, // <--- ADDED THIS
        { name: 'administrator', displayName: 'Administrator' },
        { name: 'librarian', displayName: 'Librarian' },
    ];
    for (const role of roles) {
        const upsertedRole = await prisma.role.upsert({
            where: { name: role.name },
            update: {}, // If exists, do nothing
            create: {
                name: role.name,
                displayName: role.displayName,
            },
        });
        console.log(`✅ Role ensured: ${upsertedRole.displayName}`);
    }
    console.log('✨ Seeding completed.');
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
