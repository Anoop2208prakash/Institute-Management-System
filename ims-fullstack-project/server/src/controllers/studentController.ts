// server/src/controllers/studentController.ts

import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';

import {
  ensureAcademicBatch,
  getCurrentAcademicYear,
  calculateAcademicStatus
} from '../services/batchService';

// ------------------------------------------
// ACADEMIC VALIDATION HELPERS
// ------------------------------------------

const isValidObjectId = (
  id: unknown
): id is string => {
  return (
    typeof id === 'string' &&
    /^[a-fA-F0-9]{24}$/.test(id)
  );
};

const parseAdmissionYear = (
  value: unknown
): number | null => {

  if (
    typeof value !== 'number' &&
    typeof value !== 'string'
  ) {
    return null;
  }

  if (
    typeof value === 'string' &&
    !value.trim()
  ) {
    return null;
  }

  const year = Number(value);

  return (
    Number.isInteger(year) &&
    year >= 1900 &&
    year <= 2100
  ) ? year : null;
};

const parseBoolean = (
  value: unknown
): boolean => {
  return value === true || value === 'true';
};

const isPrismaError = (
  error: unknown,
  code: string
): boolean => {

  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === code
  );
};

// ------------------------------------------
// ACADEMIC BATCH INCLUDE CONFIGURATION
// ------------------------------------------

const academicBatchInclude = {

  semesters: {
    orderBy: {
      semesterNumber: 'asc'
    },

    select: {
      id: true,
      name: true,
      semesterNumber: true,
      startDate: true,
      endDate: true,
      status: true
    }
  }

} satisfies Prisma.BatchInclude;

type AcademicBatch =
  Prisma.BatchGetPayload<{
    include: typeof academicBatchInclude;
  }>;

// ------------------------------------------
// FORMAT STUDENT ACADEMIC DETAILS
// ------------------------------------------

const formatAcademicDetails = (
  batch: AcademicBatch | null,
  admissionYear: number | null,
  classId: string,
  referenceDate: Date = new Date()
) => {

  // Existing students without a batch
  // must be assigned through migration.

  if (!batch || batch.classId !== classId) {

    return {
      batchId: null,
      batchName: null,
      admissionYear: admissionYear ?? null,
      completionYear: null,
      durationYears: null,
      totalSemesters: null,
      currentSemesterId: null,
      currentSemesterNumber: null,
      currentSemester: null,
      academicStatus: 'NOT_ASSIGNED',
      isCoursePeriodCompleted: false,
      requiresBatchAssignment: true
    };
  }

  const academicStatus =
    calculateAcademicStatus(
      batch.startDate,
      batch.endDate,
      referenceDate
    );

  const semesters = batch.semesters.map(
    semester => ({

      ...semester,

      status:
        semester.startDate &&
        semester.endDate

          ? calculateAcademicStatus(
              semester.startDate,
              semester.endDate,
              referenceDate
            )

          : 'NOT_SCHEDULED'
    })
  );

  const currentSemester =
    academicStatus === 'ACTIVE'

      ? semesters.find(
          semester =>
            semester.status === 'ACTIVE'
        ) || null

      : null;

  return {

    batchId: batch.id,

    batchName: batch.name,

    admissionYear: batch.admissionYear,

    completionYear:
      batch.admissionYear +
      batch.durationYears,

    durationYears:
      batch.durationYears,

    totalSemesters:
      batch.totalSemesters,

    currentSemesterId:
      currentSemester?.id ?? null,

    currentSemesterNumber:
      currentSemester?.semesterNumber ?? null,

    currentSemester,

    academicStatus,

    isCoursePeriodCompleted:
      academicStatus === 'COMPLETED',

    requiresBatchAssignment: false
  };
};

// ------------------------------------------
// 1. REGISTER STUDENT
// Admin / Super Admin only
// ------------------------------------------

export const registerStudent = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {

  try {

    const {
      fullName,
      email,
      password,
      phone,
      dob,
      gender,
      address,
      bloodGroup,
      admissionNo,
      classId,
      needsHostel,

      // Academic admission fields
      batchId,
      admissionYear,
      admissionDate

    } = req.body;

    // --------------------------------------
    // ROLE AUTHORIZATION CHECK
    // --------------------------------------

    const userRole = req.user?.role
      ?.trim()
      .toUpperCase()
      .replace(/_/g, ' ');

    if (
      userRole !== 'SUPER ADMIN' &&
      userRole !== 'ADMINISTRATOR' &&
      userRole !== 'ADMIN'
    ) {

      res.status(403).json({
        message:
          'Access Denied: Only Super Admins or Administrators can admit students'
      });

      return;
    }

    // --------------------------------------
    // CLOUDINARY PROFILE IMAGE
    // --------------------------------------

    const profileImage =
      req.file ? req.file.path : null;

    // --------------------------------------
    // REQUIRED FIELD VALIDATION
    // --------------------------------------

    if (
      typeof email !== 'string' ||
      !email.trim() ||
      typeof password !== 'string' ||
      !password.trim() ||
      typeof fullName !== 'string' ||
      !fullName.trim() ||
      typeof admissionNo !== 'string' ||
      !admissionNo.trim()
    ) {

      res.status(400).json({
        message: 'Missing required fields'
      });

      return;
    }

    // A valid academic program is required.
    // Do not automatically create Grade 1
    // or assign an unrelated program.

    if (!isValidObjectId(classId)) {

      res.status(400).json({
        message:
          'Please select a valid academic program'
      });

      return;
    }

    const normalizedEmail =
      email.trim().toLowerCase();

    const normalizedAdmissionNo =
      admissionNo.trim();

    const normalizedName =
      fullName.trim();

    // --------------------------------------
    // CHECK EXISTING USER
    // --------------------------------------

    const existingUser =
      await prisma.user.findUnique({
        where: {
          email: normalizedEmail
        }
      });

    if (existingUser) {

      res.status(400).json({
        message: 'Email already exists'
      });

      return;
    }

    // --------------------------------------
    // CHECK EXISTING ADMISSION NUMBER
    // --------------------------------------

    const existingStudent =
      await prisma.student.findFirst({
        where: {
          admissionNo: normalizedAdmissionNo
        }
      });

    if (existingStudent) {

      res.status(400).json({
        message:
          'Admission number already exists'
      });

      return;
    }

    // --------------------------------------
    // VALIDATE STUDENT ROLE
    // --------------------------------------

    const studentRole =
      await prisma.role.findUnique({
        where: {
          name: 'student'
        }
      });

    if (!studentRole) {

      res.status(500).json({
        message:
          'System Error: Student role not defined'
      });

      return;
    }

    // --------------------------------------
    // VALIDATE ACADEMIC PROGRAM
    // --------------------------------------

    const program =
      await prisma.class.findUnique({
        where: {
          id: classId
        }
      });

    if (!program) {

      res.status(404).json({
        message: 'Academic program not found'
      });

      return;
    }

    // --------------------------------------
    // VALIDATE ADMISSION DATE
    // --------------------------------------

    const finalAdmissionDate =
      admissionDate

        ? new Date(admissionDate)

        : new Date();

    if (
      Number.isNaN(
        finalAdmissionDate.getTime()
      )
    ) {

      res.status(400).json({
        message: 'Invalid admission date'
      });

      return;
    }

    // --------------------------------------
    // VALIDATE BIRTH DATE
    // --------------------------------------

    const birthDate =
      dob ? new Date(dob) : new Date();

    if (
      Number.isNaN(birthDate.getTime())
    ) {

      res.status(400).json({
        message: 'Invalid date of birth'
      });

      return;
    }

    // --------------------------------------
    // RESOLVE ADMISSION YEAR
    // --------------------------------------

    let finalAdmissionYear =
      getCurrentAcademicYear(
        finalAdmissionDate
      );

    const hasExplicitAdmissionYear =
      admissionYear !== undefined &&
      admissionYear !== null &&
      admissionYear !== '';

    if (hasExplicitAdmissionYear) {

      const parsedYear =
        parseAdmissionYear(
          admissionYear
        );

      if (parsedYear === null) {

        res.status(400).json({
          message: 'Invalid admission year'
        });

        return;
      }

      finalAdmissionYear = parsedYear;
    }

    // --------------------------------------
    // RESOLVE SELECTED ACADEMIC BATCH
    // --------------------------------------

    let finalBatchId: string;

    const hasSelectedBatch =
      batchId !== undefined &&
      batchId !== null &&
      batchId !== '';

    if (hasSelectedBatch) {

      if (!isValidObjectId(batchId)) {

        res.status(400).json({
          message: 'Invalid academic batch ID'
        });

        return;
      }

      const selectedBatch =
        await prisma.batch.findUnique({
          where: {
            id: batchId
          }
        });

      if (!selectedBatch) {

        res.status(404).json({
          message: 'Academic batch not found'
        });

        return;
      }

      // Ensure the batch belongs to the
      // selected permanent academic program.

      if (
        selectedBatch.classId !== classId
      ) {

        res.status(400).json({
          message:
            'Selected academic batch does not belong to the selected program'
        });

        return;
      }

      if (
        hasExplicitAdmissionYear &&
        selectedBatch.admissionYear !==
          finalAdmissionYear
      ) {

        res.status(400).json({
          message:
            'Admission year does not match the selected academic batch'
        });

        return;
      }

      finalAdmissionYear =
        selectedBatch.admissionYear;

      finalBatchId =
        selectedBatch.id;

    } else {

      // ------------------------------------
      // AUTOMATIC ACADEMIC BATCH GENERATION
      // ------------------------------------

      const existingBatch =
        await prisma.batch.findUnique({
          where: {
            classId_admissionYear: {
              classId,
              admissionYear:
                finalAdmissionYear
            }
          }
        });

      // Existing batches retain their
      // original duration configuration.

      if (!existingBatch) {

        const duration =
          program.durationYears;

        if (
          typeof duration !== 'number' ||
          !Number.isInteger(duration) ||
          duration < 1 ||
          duration > 10
        ) {

          res.status(400).json({
            message:
              'Please configure the program course duration before admitting students'
          });

          return;
        }

        if (
          program.academicStartYear != null &&
          finalAdmissionYear <
            program.academicStartYear
        ) {

          res.status(400).json({
            message:
              'Admission year cannot be before the program starting year'
          });

          return;
        }
      }

      // Creates the batch if missing and
      // automatically generates its semesters.

      const batchResult =
        await ensureAcademicBatch(
          classId,
          finalAdmissionYear
        );

      finalBatchId =
        batchResult.batchId;
    }

    // --------------------------------------
    // ENSURE COMPLETE BATCH SCHEDULE
    // --------------------------------------

    // Also repairs missing semesters when
    // an existing batch is selected.

    if (hasSelectedBatch) {

      await ensureAcademicBatch(
        classId,
        finalAdmissionYear
      );
    }

    const academicBatch =
      await prisma.batch.findUnique({
        where: {
          id: finalBatchId
        },

        include: academicBatchInclude
      });

    if (!academicBatch) {

      res.status(500).json({
        message:
          'Unable to initialize academic batch'
      });

      return;
    }

    // --------------------------------------
    // PASSWORD HASHING
    // --------------------------------------

    const hashedPassword =
      await bcrypt.hash(
        password,
        10
      );

    const hostelRequired =
      parseBoolean(needsHostel);

    // --------------------------------------
    // CREATE USER AND STUDENT TRANSACTION
    // --------------------------------------

    const result =
      await prisma.$transaction(
        async (tx) => {

          const newUser =
            await tx.user.create({

              data: {
                email: normalizedEmail,

                password: hashedPassword,

                roleId: studentRole.id,

                // Full Cloudinary URL
                avatar: profileImage,

                isActive: true
              }
            });

          const newStudent =
            await tx.student.create({

              data: {

                userId: newUser.id,

                fullName: normalizedName,

                admissionNo:
                  normalizedAdmissionNo,

                dob: birthDate,

                gender: gender || 'MALE',

                address,

                phone,

                bloodGroup,

                // Permanent academic program
                classId,

                // Academic batch assignment
                batchId: finalBatchId,

                admissionYear:
                  finalAdmissionYear,

                admissionDate:
                  finalAdmissionDate,

                needsHostel:
                  hostelRequired
              }
            });

          // --------------------------------
          // LOG ACTIVITY
          // --------------------------------

          await tx.activity.create({

            data: {

              action: 'CREATE',

              message:
                `Admitted student: ${normalizedName} ` +
                `(${normalizedAdmissionNo}) - ` +
                `${program.name}, ` +
                `Batch ${finalAdmissionYear}`
            }
          });

          return newStudent;
        }
      );

    const academicDetails =
      formatAcademicDetails(
        academicBatch,
        finalAdmissionYear,
        classId
      );

    // --------------------------------------
    // SUCCESS RESPONSE
    // --------------------------------------

    res.status(201).json({

      message:
        'Student admitted successfully',

      // Preserve existing frontend ID.
      studentId: result.userId,

      // Actual Student model ID.
      studentRecordId: result.id,

      classId,

      programName: program.name,

      admissionDate:
        finalAdmissionDate,

      ...academicDetails
    });

  } catch (error) {

    console.error(
      'Admission Error:',
      error
    );

    if (isPrismaError(error, 'P2002')) {

      res.status(409).json({
        message:
          'Email or admission number already exists'
      });

      return;
    }

    res.status(500).json({
      message: 'Internal Server Error'
    });
  }
};

// ------------------------------------------
// 2. GET ALL STUDENTS
// Admin Directory
// ------------------------------------------

export const getStudents = async (
  req: Request,
  res: Response
) => {

  try {

    const {
      classId,
      batchId,
      admissionYear,
      semesterNumber,
      academicStatus,
      search
    } = req.query;

    const where: Prisma.StudentWhereInput = {};

    // --------------------------------------
    // FILTER BY PROGRAM
    // --------------------------------------

    if (classId !== undefined) {

      if (!isValidObjectId(classId)) {

        return res.status(400).json({
          message: 'Invalid program ID'
        });
      }

      where.classId = classId;
    }

    // --------------------------------------
    // FILTER BY ACADEMIC BATCH
    // --------------------------------------

    if (batchId !== undefined) {

      if (!isValidObjectId(batchId)) {

        return res.status(400).json({
          message: 'Invalid academic batch ID'
        });
      }

      where.batchId = batchId;
    }

    // --------------------------------------
    // FILTER BY ADMISSION YEAR
    // --------------------------------------

    if (admissionYear !== undefined) {

      const year =
        parseAdmissionYear(
          admissionYear
        );

      if (year === null) {

        return res.status(400).json({
          message: 'Invalid admission year'
        });
      }

      where.admissionYear = year;
    }

    // --------------------------------------
    // SEARCH STUDENTS
    // --------------------------------------

    if (
      typeof search === 'string' &&
      search.trim()
    ) {

      const searchTerm = search.trim();

      where.OR = [

        {
          fullName: {
            contains: searchTerm,
            mode: 'insensitive'
          }
        },

        {
          admissionNo: {
            contains: searchTerm,
            mode: 'insensitive'
          }
        },

        {
          phone: {
            contains: searchTerm
          }
        },

        {
          user: {
            is: {
              email: {
                contains: searchTerm,
                mode: 'insensitive'
              }
            }
          }
        }
      ];
    }

    // --------------------------------------
    // VALIDATE SEMESTER FILTER
    // --------------------------------------

    let requestedSemesterNumber:
      number | null = null;

    if (semesterNumber !== undefined) {

      if (
        typeof semesterNumber !== 'string'
      ) {

        return res.status(400).json({
          message: 'Invalid semester number'
        });
      }

      const number =
        Number(semesterNumber);

      if (
        !Number.isInteger(number) ||
        number < 1 ||
        number > 20
      ) {

        return res.status(400).json({
          message: 'Invalid semester number'
        });
      }

      requestedSemesterNumber = number;
    }

    // --------------------------------------
    // VALIDATE ACADEMIC STATUS FILTER
    // --------------------------------------

    if (
      academicStatus !== undefined &&
      academicStatus !== 'UPCOMING' &&
      academicStatus !== 'ACTIVE' &&
      academicStatus !== 'COMPLETED' &&
      academicStatus !== 'NOT_ASSIGNED'
    ) {

      return res.status(400).json({
        message: 'Invalid academic status'
      });
    }

    // --------------------------------------
    // FETCH STUDENTS
    // --------------------------------------

    const students =
      await prisma.student.findMany({

        where,

        include: {

          user: {
            select: {
              email: true,
              avatar: true,
              isActive: true
            }
          },

          class: true,

          batch: {
            include: academicBatchInclude
          }
        },

        orderBy: {
          admissionNo: 'asc'
        }
      });

    const referenceDate = new Date();

    // --------------------------------------
    // FORMAT STUDENT DIRECTORY
    // --------------------------------------

    const formatted =
      students.map(student => ({

        // Existing frontend fields
        id: student.userId,

        studentId: student.id,

        admissionNo:
          student.admissionNo,

        name: student.fullName,

        email: student.user.email,

        class:
          student.class?.name ||
          'Unassigned',

        classId: student.classId,

        phone: student.phone,

        avatar: student.user.avatar,

        gender: student.gender,

        needsHostel:
          student.needsHostel,

        isActive:
          student.user.isActive,

        // Academic information
        programName:
          student.class?.name ||
          'Unassigned',

        admissionDate:
          student.admissionDate ?? null,

        ...formatAcademicDetails(
          student.batch,
          student.admissionYear ?? null,
          student.classId,
          referenceDate
        )
      }));

    // --------------------------------------
    // APPLY CALCULATED ACADEMIC FILTERS
    // --------------------------------------

    const filteredStudents =
      formatted.filter(student => {

        if (
          requestedSemesterNumber !== null &&
          student.currentSemesterNumber !==
            requestedSemesterNumber
        ) {

          return false;
        }

        if (
          academicStatus !== undefined &&
          student.academicStatus !==
            academicStatus
        ) {

          return false;
        }

        return true;
      });

    // Preserve existing array response.

    return res.json(
      filteredStudents
    );

  } catch (error) {

    console.error(
      'Fetch Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to fetch students'
    });
  }
};

// ------------------------------------------
// 3. UPDATE STUDENT
// Admin
// ------------------------------------------

export const updateStudent = async (
  req: Request,
  res: Response
) => {

  try {

    const { id } = req.params;

    const {
      name,
      phone,
      gender,
      classId,
      needsHostel,
      batchId,
      admissionYear
    } = req.body;

    if (!isValidObjectId(id)) {

      return res.status(400).json({
        message: 'Invalid student ID'
      });
    }

    const student =
      await prisma.student.findUnique({

        where: {
          userId: id
        },

        include: {
          batch: true
        }
      });

    if (!student) {

      return res.status(404).json({
        message: 'Student not found'
      });
    }

    // --------------------------------------
    // RESOLVE TARGET PROGRAM
    // --------------------------------------

    let finalClassId =
      student.classId;

    if (classId !== undefined) {

      if (!isValidObjectId(classId)) {

        return res.status(400).json({
          message: 'Invalid program ID'
        });
      }

      const program =
        await prisma.class.findUnique({
          where: {
            id: classId
          }
        });

      if (!program) {

        return res.status(404).json({
          message:
            'Academic program not found'
        });
      }

      finalClassId = classId;
    }

    // --------------------------------------
    // PROTECT EXISTING ACADEMIC HISTORY
    // --------------------------------------

    if (
      student.batchId &&
      finalClassId !== student.classId
    ) {

      return res.status(409).json({
        message:
          'Students assigned to an academic batch cannot change programs through a normal profile update. Use a dedicated academic transfer process.'
      });
    }

    if (
      student.batchId &&
      batchId !== undefined &&
      batchId !== student.batchId
    ) {

      return res.status(409).json({
        message:
          'The existing academic batch cannot be changed through a normal student update'
      });
    }

    // --------------------------------------
    // VALIDATE ADMISSION YEAR
    // --------------------------------------

    let finalAdmissionYear =
      student.batch?.admissionYear ??
      student.admissionYear ??
      null;

    const hasExplicitAdmissionYear =
      admissionYear !== undefined &&
      admissionYear !== null &&
      admissionYear !== '';

    if (hasExplicitAdmissionYear) {

      const year =
        parseAdmissionYear(
          admissionYear
        );

      if (year === null) {

        return res.status(400).json({
          message: 'Invalid admission year'
        });
      }

      if (
        finalAdmissionYear !== null &&
        finalAdmissionYear !== year
      ) {

        return res.status(409).json({
          message:
            'The existing admission year cannot be changed through a normal student update'
        });
      }

      finalAdmissionYear = year;
    }

    let finalBatchId =
      student.batchId ?? null;

    // --------------------------------------
    // ASSIGN LEGACY STUDENT TO BATCH
    // --------------------------------------

    if (!student.batchId) {

      const hasSelectedBatch =
        batchId !== undefined &&
        batchId !== null &&
        batchId !== '';

      if (hasSelectedBatch) {

        if (!isValidObjectId(batchId)) {

          return res.status(400).json({
            message:
              'Invalid academic batch ID'
          });
        }

        const selectedBatch =
          await prisma.batch.findUnique({
            where: {
              id: batchId
            }
          });

        if (!selectedBatch) {

          return res.status(404).json({
            message:
              'Academic batch not found'
          });
        }

        if (
          selectedBatch.classId !==
            finalClassId
        ) {

          return res.status(400).json({
            message:
              'Selected batch does not belong to the selected program'
          });
        }

        if (
          finalAdmissionYear !== null &&
          finalAdmissionYear !==
            selectedBatch.admissionYear
        ) {

          return res.status(400).json({
            message:
              'Selected batch does not match the student admission year'
          });
        }

        finalAdmissionYear =
          selectedBatch.admissionYear;

        finalBatchId =
          selectedBatch.id;

        await ensureAcademicBatch(
          finalClassId,
          finalAdmissionYear
        );

      } else if (hasExplicitAdmissionYear) {

        // Only assign a legacy student
        // when the actual year is provided.

        const program =
          await prisma.class.findUnique({
            where: {
              id: finalClassId
            }
          });

        if (!program) {

          return res.status(404).json({
            message: 'Program not found'
          });
        }

        const year = finalAdmissionYear!;

        const existingBatch =
          await prisma.batch.findUnique({
            where: {
              classId_admissionYear: {
                classId: finalClassId,
                admissionYear: year
              }
            }
          });

        if (!existingBatch) {

          const duration =
            program.durationYears;

          if (
            typeof duration !== 'number' ||
            !Number.isInteger(duration) ||
            duration < 1 ||
            duration > 10
          ) {

            return res.status(400).json({
              message:
                'Please configure the program course duration first'
            });
          }

          if (
            program.academicStartYear != null &&
            year < program.academicStartYear
          ) {

            return res.status(400).json({
              message:
                'Admission year cannot be before the program starting year'
            });
          }
        }

        const batchResult =
          await ensureAcademicBatch(
            finalClassId,
            year
          );

        finalBatchId =
          batchResult.batchId;
      }
    }

    // --------------------------------------
    // VALIDATE STUDENT NAME
    // --------------------------------------

    if (
      name !== undefined &&
      (
        typeof name !== 'string' ||
        !name.trim()
      )
    ) {

      return res.status(400).json({
        message: 'Invalid student name'
      });
    }

    // --------------------------------------
    // PREPARE UPDATE DATA
    // --------------------------------------

    const updateData:
      Prisma.StudentUncheckedUpdateInput = {

        classId: finalClassId,

        ...(name !== undefined
          ? { fullName: name.trim() }
          : {}),

        ...(phone !== undefined
          ? { phone }
          : {}),

        ...(gender !== undefined
          ? { gender }
          : {}),

        ...(needsHostel !== undefined
          ? {
              needsHostel:
                parseBoolean(needsHostel)
            }
          : {}),

        ...(finalBatchId !== null
          ? {
              batchId: finalBatchId
            }
          : {}),

        ...(finalAdmissionYear !== null
          ? {
              admissionYear:
                finalAdmissionYear
            }
          : {})
      };

    // --------------------------------------
    // UPDATE STUDENT RECORD
    // --------------------------------------

    // Conditional update protects against
    // concurrent academic batch changes.

    const updateResult =
      await prisma.student.updateMany({

        where: {

          id: student.id,

          classId: student.classId,

          ...(student.batchId

            ? {
                batchId: student.batchId
              }

            : {
                OR: [
                  { batchId: null },
                  {
                    batchId: {
                      isSet: false
                    }
                  }
                ]
              })
        },

        data: updateData
      });

    if (updateResult.count === 0) {

      return res.status(409).json({
        message:
          'Student academic information changed. Please refresh and try again.'
      });
    }

    const updatedStudent =
      await prisma.student.findUnique({

        where: {
          id: student.id
        },

        include: {

          class: true,

          batch: {
            include: academicBatchInclude
          }
        }
      });

    if (!updatedStudent) {

      return res.status(404).json({
        message: 'Student not found'
      });
    }

    return res.json({

      message:
        'Student record updated successfully',

      studentId:
        updatedStudent.userId,

      studentRecordId:
        updatedStudent.id,

      classId:
        updatedStudent.classId,

      programName:
        updatedStudent.class?.name ||
        'Unassigned',

      ...formatAcademicDetails(
        updatedStudent.batch,
        updatedStudent.admissionYear ?? null,
        updatedStudent.classId
      )
    });

  } catch (error) {

    console.error(
      'Update Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to update student'
    });
  }
};

// ------------------------------------------
// 4. DELETE STUDENT
// Admin
// ------------------------------------------

export const deleteStudent = async (
  req: Request,
  res: Response
) => {

  try {

    const { id } = req.params;

    if (!isValidObjectId(id)) {

      return res.status(400).json({
        message: 'Invalid student ID'
      });
    }

    const existingStudent =
      await prisma.student.findUnique({
        where: {
          userId: id
        }
      });

    if (!existingStudent) {

      return res.status(404).json({
        message: 'Student not found'
      });
    }

    await prisma.$transaction(
      async (tx) => {

        const student =
          await tx.student.findUnique({
            where: {
              userId: id
            }
          });

        // Preserve existing user deletion
        // and Prisma relation behavior.

        await tx.user.delete({
          where: {
            id
          }
        });

        await tx.activity.create({

          data: {

            action: 'DELETE',

            message:
              `Removed student record for: ` +
              `${student?.fullName || id}`
          }
        });
      }
    );

    // Academic batches and semesters
    // are not deleted with a student.

    return res.json({
      message:
        'Student record deleted successfully'
    });

  } catch (error) {

    console.error(
      'Delete Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to delete student'
    });
  }
};

// ==========================================
// STUDENT PORTAL API
// SELF-SERVICE
// ==========================================

// ------------------------------------------
// 5. GET MY ACADEMIC DETAILS
// ------------------------------------------

export const getMyAcademicDetails = async (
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

    const student =
      await prisma.student.findUnique({

        where: {
          userId
        },

        include: {

          class: true,

          user: {
            select: {
              avatar: true,
              email: true
            }
          },

          batch: {
            include: academicBatchInclude
          }
        }
      });

    if (!student) {

      return res.status(404).json({
        message: 'Student profile not found'
      });
    }

    const referenceDate = new Date();

    const academicDetails =
      formatAcademicDetails(
        student.batch,
        student.admissionYear ?? null,
        student.classId,
        referenceDate
      );

    const semesters =
      student.batch &&
      student.batch.classId === student.classId

        ? student.batch.semesters.map(
            semester => ({

              ...semester,

              status:
                semester.startDate &&
                semester.endDate

                  ? calculateAcademicStatus(
                      semester.startDate,
                      semester.endDate,
                      referenceDate
                    )

                  : 'NOT_SCHEDULED'
            })
          )

        : [];

    return res.json({

      studentId: student.id,

      userId: student.userId,

      name: student.fullName,

      admissionNo:
        student.admissionNo,

      email: student.user.email,

      avatar: student.user.avatar,

      classId: student.classId,

      programName:
        student.class?.name ||
        'Unassigned',

      admissionDate:
        student.admissionDate ?? null,

      ...academicDetails,

      semesters
    });

  } catch (error) {

    console.error(
      'Academic Details Error:',
      error
    );

    return res.status(500).json({
      message:
        'Failed to fetch academic details'
    });
  }
};

// ------------------------------------------
// 6. GET MY SUBJECTS
// ------------------------------------------

export const getMySubjects = async (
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

    const student =
      await prisma.student.findUnique({

        where: {
          userId
        },

        include: {
          batch: {
            include: academicBatchInclude
          }
        }
      });

    if (!student) {

      return res.status(404).json({
        message: 'Student profile not found'
      });
    }

    const academicDetails =
      formatAcademicDetails(
        student.batch,
        student.admissionYear ?? null,
        student.classId
      );

    // --------------------------------------
    // BATCH-SPECIFIC SUBJECT FILTER
    // --------------------------------------

    const where: Prisma.SubjectWhereInput = {

      classId: student.classId
    };

    if (
      academicDetails.currentSemesterId
    ) {

      // Show subjects assigned to the
      // student's current batch semester.
      //
      // Also include general program
      // subjects without a semester.

      where.OR = [

        {
          semesterId:
            academicDetails.currentSemesterId
        },

        {
          semesterId: null
        },

        {
          semesterId: {
            isSet: false
          }
        }
      ];

    } else {

      // Upcoming, completed or unassigned
      // students only receive general
      // program subjects.

      where.OR = [

        {
          semesterId: null
        },

        {
          semesterId: {
            isSet: false
          }
        }
      ];
    }

    const subjects =
      await prisma.subject.findMany({

        where,

        include: {
          teacher: true,
          semester: true
        }
      });

    return res.json(

      subjects.map(subject => ({

        id: subject.id,

        name: subject.name,

        code: subject.code,

        teacher:
          subject.teacher?.fullName ||
          'TBA',

        semester:
          subject.semester?.name ||
          'General',

        semesterId:
          subject.semesterId ?? null,

        semesterNumber:
          subject.semester?.semesterNumber ??
          null,

        batchId:
          subject.semester?.batchId ??
          null
      }))
    );

  } catch (error) {

    console.error(
      'My Subjects Error:',
      error
    );

    return res.status(500).json({
      error: 'Failed to fetch subjects'
    });
  }
};

// ------------------------------------------
// 7. GET MY ATTENDANCE
// ------------------------------------------

export const getMyAttendance = async (
  req: AuthRequest,
  res: Response
) => {

  try {

    const userId = req.user?.id;

    const {
      subjectId,
      semesterId
    } = req.query;

    if (!userId) {

      return res.status(401).json({
        message: 'Unauthorized'
      });
    }

    const student =
      await prisma.student.findUnique({
        where: {
          userId
        }
      });

    if (!student) {

      return res.status(404).json({
        message: 'Student profile not found'
      });
    }

    // Preserve historical attendance.

    const whereClause:
      Prisma.AttendanceWhereInput = {

        studentId: student.id
      };

    if (subjectId !== undefined) {

      if (!isValidObjectId(subjectId)) {

        return res.status(400).json({
          message: 'Invalid subject ID'
        });
      }

      whereClause.subjectId =
        subjectId;
    }

    // Optional semester filtering
    // through the subject relationship.

    if (semesterId !== undefined) {

      if (!isValidObjectId(semesterId)) {

        return res.status(400).json({
          message: 'Invalid semester ID'
        });
      }

      whereClause.subject = {

        is: {
          semesterId
        }
      };
    }

    const attendance =
      await prisma.attendance.findMany({

        where: whereClause,

        orderBy: {
          date: 'desc'
        },

        include: {
          subject: true
        }
      });

    const total =
      attendance.length;

    const present =
      attendance.filter(
        record =>
          record.status === 'PRESENT'
      ).length;

    return res.json({

      stats: {

        total,

        present,

        percentage:
          total > 0

            ? (
                (present / total) * 100
              ).toFixed(1)

            : 0
      },

      history: attendance
    });

  } catch (error) {

    console.error(
      'My Attendance Error:',
      error
    );

    return res.status(500).json({
      error: 'Failed to fetch attendance'
    });
  }
};

// ------------------------------------------
// 8. GET MY RESULTS
// ------------------------------------------

export const getMyResults = async (
  req: AuthRequest,
  res: Response
) => {

  try {

    const userId = req.user?.id;

    const { semesterId } = req.query;

    if (!userId) {

      return res.status(401).json({
        message: 'Unauthorized'
      });
    }

    const student =
      await prisma.student.findUnique({
        where: {
          userId
        }
      });

    if (!student) {

      return res.status(404).json({
        message: 'Student profile not found'
      });
    }

    // Preserve all historical results.

    const where: Prisma.ResultWhereInput = {

      studentId: student.id
    };

    if (semesterId !== undefined) {

      if (!isValidObjectId(semesterId)) {

        return res.status(400).json({
          message: 'Invalid semester ID'
        });
      }

      where.exam = {

        is: {
          semesterId
        }
      };
    }

    const results =
      await prisma.result.findMany({

        where,

        include: {

          exam: {

            include: {

              subject: true,

              semester: true
            }
          }
        },

        orderBy: {

          exam: {
            date: 'desc'
          }
        }
      });

    return res.json(

      results.map(result => ({

        id: result.id,

        examName:
          result.exam?.name ||
          'Exam',

        subject:
          result.exam?.subject?.name ||
          'N/A',

        semester:
          result.exam?.semester?.name ||
          'N/A',

        semesterId:
          result.exam?.semesterId ??
          null,

        semesterNumber:
          result.exam?.semester?.semesterNumber ??
          null,

        batchId:
          result.exam?.semester?.batchId ??
          null,

        date:
          result.exam?.date,

        marks:
          result.marksObtained,

        total:
          result.totalMarks,

        grade:
          result.totalMarks > 0

            ? (
                (
                  result.marksObtained /
                  result.totalMarks
                ) * 100 >= 40

                  ? 'PASS'

                  : 'FAIL'
              )

            : 'N/A'
      }))
    );

  } catch (error) {

    console.error(
      'My Results Error:',
      error
    );

    return res.status(500).json({
      error: 'Failed to fetch results'
    });
  }
};

// ------------------------------------------
// 9. GET MY INVOICES
// ------------------------------------------

export const getMyInvoices = async (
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

    const student =
      await prisma.student.findUnique({
        where: {
          userId
        }
      });

    if (!student) {

      return res.status(404).json({
        message: 'Student profile not found'
      });
    }

    // Preserve all existing fee records.

    const fees =
      await prisma.feeRecord.findMany({

        where: {
          studentId: student.id
        },

        orderBy: {
          dueDate: 'desc'
        }
      });

    return res.json(fees);

  } catch (error) {

    console.error(
      'My Invoices Error:',
      error
    );

    return res.status(500).json({
      error: 'Failed to fetch fees'
    });
  }
};

// ------------------------------------------
// 10. GET ADMIT CARD
// ------------------------------------------

export const getAdmitCard = async (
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

    const student =
      await prisma.student.findUnique({

        where: {
          userId
        },

        include: {

          class: true,

          user: {
            select: {
              avatar: true
            }
          },

          batch: {
            include: academicBatchInclude
          }
        }
      });

    if (!student) {

      return res.status(404).json({
        message: 'Student not found'
      });
    }

    const referenceDate = new Date();

    const academicDetails =
      formatAcademicDetails(
        student.batch,
        student.admissionYear ?? null,
        student.classId,
        referenceDate
      );

    // --------------------------------------
    // STUDENT ADMIT CARD INFORMATION
    // --------------------------------------

    const studentDetails = {

      name: student.fullName,

      admissionNo:
        student.admissionNo,

      class:
        student.class?.name ||
        'Unassigned',

      section:
        student.class?.description ||
        'N/A',

      avatar:
        student.user?.avatar ||
        null,

      ...academicDetails
    };

    // Students without an active semester
    // must not receive another batch's exams.

    if (
      !academicDetails.currentSemesterId
    ) {

      return res.json({

        student: studentDetails,

        exams: [],

        message:
          'No active academic semester found'
      });
    }

    // --------------------------------------
    // FETCH CURRENT SEMESTER EXAMS
    // --------------------------------------

    const exams =
      await prisma.exam.findMany({

        where: {

          classId: student.classId,

          semesterId:
            academicDetails.currentSemesterId,

          date: {
            gte: referenceDate
          }
        },

        include: {

          subject: true,

          semester: true
        },

        orderBy: {
          date: 'asc'
        }
      });

    return res.json({

      student: studentDetails,

      exams: exams.map(exam => ({

        id: exam.id,

        subject:
          exam.subject?.name ||
          'Unknown',

        code:
          exam.subject?.code ||
          'N/A',

        date:
          exam.date,

        semester:
          exam.semester?.name ||
          'N/A',

        semesterId:
          exam.semesterId ??
          null,

        semesterNumber:
          exam.semester?.semesterNumber ??
          null,

        batchId:
          exam.semester?.batchId ??
          null,

        examName:
          exam.name
      }))
    });

  } catch (error) {

    console.error(
      'Admit Card Error:',
      error
    );

    return res.status(500).json({
      error:
        'Failed to fetch admit card data'
    });
  }
};