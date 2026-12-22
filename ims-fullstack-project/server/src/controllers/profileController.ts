import { Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';

// ------------------------------------------
// 1. GET PROFILE (View)
// ------------------------------------------
export const getMyProfile = async (
    req: AuthRequest,
    res: Response
) => {
    try {
        const userId = req.user?.id;

        if (!userId) {
            return res.status(401).json({
                message: 'Unauthorized'
            });
        }

        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: {
                role: true,
                teacherProfile: true,
                studentProfile: true,
                adminProfile: true
            }
        });

        if (!user) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        const profileData = {
            id: user.id,
            email: user.email,
            role: user.role.name,
            roleDisplay: user.role.displayName,
            avatar: user.avatar,
            name: '',
            sID: '',
            details: {
                phone: '',
                bloodGroup: '',
                joinDate: user.createdAt
            }
        };

        // --- TEACHER PROFILE ---
        if (user.teacherProfile) {
            profileData.name =
                user.teacherProfile.fullName;

            profileData.sID =
                user.teacherProfile.id
                    .slice(-8)
                    .toUpperCase();

            profileData.details = {
                phone: user.teacherProfile.phone || '',
                bloodGroup:
                    user.teacherProfile.bloodGroup || '',
                joinDate:
                    user.teacherProfile.joiningDate ||
                    user.createdAt
            };
        }

        // --- STUDENT PROFILE ---
        else if (user.studentProfile) {
            profileData.name =
                user.studentProfile.fullName;

            profileData.sID =
                user.studentProfile.admissionNo;

            profileData.details = {
                phone: user.studentProfile.phone || '',
                bloodGroup:
                    user.studentProfile.bloodGroup || '',
                joinDate: user.createdAt
            };
        }

        // --- ADMIN / SUPER ADMIN / WARDEN ---
        else if (user.adminProfile) {
            profileData.name =
                user.adminProfile.fullName;

            profileData.sID =
                `ADM-${user.adminProfile.id.slice(-5)}`;

            profileData.details = {
                phone: user.adminProfile.phone || '',
                bloodGroup:
                    user.adminProfile.bloodGroup || '',
                joinDate: user.createdAt
            };
        }

        // --- FALLBACK PROFILE ---
        else {
            profileData.name =
                user.email.split('@')[0];

            profileData.sID =
                user.id.slice(-8).toUpperCase();
        }

        return res.status(200).json(profileData);

    } catch (error) {
        console.error('Profile Fetch Error:', error);

        return res.status(500).json({
            message: 'Failed to fetch profile details'
        });
    }
};

// Backward compatibility
export const getProfile = getMyProfile;

// ------------------------------------------
// 2. UPDATE PROFILE (Edit)
// ------------------------------------------
export const updateMyProfile = async (
    req: AuthRequest,
    res: Response
) => {
    try {
        const userId = req.user?.id;

        // --- AUTHENTICATION VALIDATION ---
        if (!userId) {
            return res.status(401).json({
                message: 'Unauthorized'
            });
        }

        const {
            fullName,
            phone,
            password,
            bloodGroup
        } = req.body || {};

        // --- VALIDATE FULL NAME ---
        if (
            fullName !== undefined &&
            (
                typeof fullName !== 'string' ||
                !fullName.trim()
            )
        ) {
            return res.status(400).json({
                message: 'Full name is required'
            });
        }

        // --- VALIDATE PHONE ---
        if (
            phone !== undefined &&
            typeof phone !== 'string'
        ) {
            return res.status(400).json({
                message: 'Invalid phone number'
            });
        }

        // --- VALIDATE BLOOD GROUP ---
        const validBloodGroups = [
            '',
            'A+',
            'A-',
            'B+',
            'B-',
            'O+',
            'O-',
            'AB+',
            'AB-'
        ];

        if (
            bloodGroup !== undefined &&
            (
                typeof bloodGroup !== 'string' ||
                !validBloodGroups.includes(bloodGroup)
            )
        ) {
            return res.status(400).json({
                message: 'Invalid blood group'
            });
        }

        // --- VALIDATE PASSWORD ---
        if (password !== undefined) {
            if (typeof password !== 'string') {
                return res.status(400).json({
                    message: 'Invalid password'
                });
            }

            if (
                password !== '' &&
                (
                    password.trim().length < 6 ||
                    Buffer.byteLength(password, 'utf8') > 72
                )
            ) {
                return res.status(400).json({
                    message:
                        'Password must contain at least 6 characters and must not exceed 72 bytes'
                });
            }
        }

        // --- CHECK USER EXISTS ---
        const existingUser = await prisma.user.findUnique({
            where: { id: userId },
            include: {
                role: true,
                teacherProfile: true,
                studentProfile: true,
                adminProfile: true
            }
        });

        if (!existingUser) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        // --- CLOUDINARY AVATAR ---
        // Cloudinary storage provides the URL in req.file.path
        const avatarUrl = req.file?.path;

        // --- CORE USER UPDATES ---
        const userUpdates: {
            avatar?: string;
            password?: string;
        } = {};

        if (avatarUrl) {
            userUpdates.avatar = avatarUrl;
        }

        // Update password only when provided
        if (
            typeof password === 'string' &&
            password.trim() !== ''
        ) {
            userUpdates.password = await bcrypt.hash(
                password,
                10
            );
        }

        // --- ROLE PROFILE UPDATES ---
        const profileUpdates: {
            fullName?: string;
            phone?: string;
            bloodGroup?: string;
        } = {};

        if (typeof fullName === 'string') {
            profileUpdates.fullName = fullName.trim();
        }

        if (typeof phone === 'string') {
            profileUpdates.phone = phone.trim();
        }

        if (typeof bloodGroup === 'string') {
            profileUpdates.bloodGroup = bloodGroup;
        }

        const hasUserUpdates =
            Object.keys(userUpdates).length > 0;

        const hasProfileUpdates =
            Object.keys(profileUpdates).length > 0;

        // --- CHECK PROFILE EXISTS ---
        if (
            hasProfileUpdates &&
            !existingUser.teacherProfile &&
            !existingUser.studentProfile &&
            !existingUser.adminProfile
        ) {
            return res.status(404).json({
                message: 'Associated profile record not found'
            });
        }

        // --- NO CHANGES ---
        if (!hasUserUpdates && !hasProfileUpdates) {
            return res.status(200).json({
                message: 'No changes to update'
            });
        }

        // --- DATABASE TRANSACTION ---
        await prisma.$transaction(async (tx) => {

            // A. UPDATE CORE USER
            if (hasUserUpdates) {
                await tx.user.update({
                    where: {
                        id: userId
                    },
                    data: userUpdates
                });
            }

            // B. UPDATE ASSOCIATED PROFILE
            if (hasProfileUpdates) {

                // --- TEACHER ---
                if (existingUser.teacherProfile) {
                    await tx.teacher.update({
                        where: {
                            userId
                        },
                        data: profileUpdates
                    });
                }

                // --- STUDENT ---
                else if (existingUser.studentProfile) {
                    await tx.student.update({
                        where: {
                            userId
                        },
                        data: profileUpdates
                    });
                }

                // --- ADMIN / SUPER ADMIN / WARDEN ---
                else if (existingUser.adminProfile) {
                    await tx.admin.update({
                        where: {
                            userId
                        },
                        data: profileUpdates
                    });
                }
            }
        });

        // --- SUCCESS RESPONSE ---
        return res.status(200).json({
            message: 'Profile updated successfully',
            success: true,
            ...(avatarUrl ? { avatar: avatarUrl } : {})
        });

    } catch (error) {
        console.error('Update Profile Error:', error);

        const prismaError = error as {
            code?: string;
            message?: string;
        };

        // Record not found
        if (prismaError.code === 'P2025') {
            return res.status(404).json({
                message: 'Profile record not found'
            });
        }

        // Unique constraint violation
        if (prismaError.code === 'P2002') {
            return res.status(409).json({
                message: 'Profile information already exists'
            });
        }

        // Transaction conflict
        if (prismaError.code === 'P2034') {
            return res.status(409).json({
                message: 'Update conflict. Please try again.'
            });
        }

        return res.status(500).json({
            message: 'Failed to update profile'
        });
    }
};

// Backward compatibility
export const updateProfile = updateMyProfile;