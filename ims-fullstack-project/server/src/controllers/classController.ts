// server/src/controllers/classController.ts

import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';

import {
  ensureAcademicBatch,
  getCurrentAcademicYear,
  calculateAcademicStatus,
  calculateBatchDates
} from '../services/batchService';

// --------------------------------------
// VALIDATION HELPERS
// --------------------------------------

const isValidObjectId = (
  id: unknown
): id is string => {
  return (
    typeof id === 'string' &&
    /^[a-fA-F0-9]{24}$/.test(id)
  );
};

const parseInteger = (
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
    value.trim() === ''
  ) {
    return null;
  }

  const number = Number(value);

  return Number.isSafeInteger(number)
    ? number
    : null;
};

const isValidDuration = (
  duration: number | null
): duration is number => {
  return (
    duration !== null &&
    duration >= 1 &&
    duration <= 10
  );
};

const isValidAcademicYear = (
  year: number | null
): year is number => {
  return (
    year !== null &&
    year >= 1900 &&
    year <= 2100
  );
};

const isDuplicateError = (
  error: unknown
): boolean => {
  return (
    error instanceof
      Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
};

// --------------------------------------
// PROGRAM QUERY CONFIGURATION
// --------------------------------------

const programInclude = {
  teacher: {
    include: {
      user: {
        select: {
          id: true,
          avatar: true
        }
      }
    }
  },

  batches: {
    orderBy: {
      admissionYear: 'desc'
    },

    include: {
      _count: {
        select: {
          students: true,
          semesters: true
        }
      },

      semesters: {
        select: {
          id: true,
          name: true,
          semesterNumber: true,
          startDate: true,
          endDate: true,
          status: true
        },

        orderBy: {
          semesterNumber: 'asc'
        }
      }
    }
  },

  _count: {
    select: {
      students: true,
      semesters: true,
      batches: true,
      subjects: true,
      exams: true
    }
  }
} satisfies Prisma.ClassInclude;

type ProgramWithRelations =
  Prisma.ClassGetPayload<{
    include: typeof programInclude;
  }>;

// --------------------------------------
// FORMAT PROGRAM RESPONSE
// --------------------------------------

const formatProgram = (
  program: ProgramWithRelations
) => {

  const currentAcademicYear =
    getCurrentAcademicYear();

  const durationYears =
    program.durationYears ?? null;

  const academicStartYear =
    program.academicStartYear ?? null;

  const isAcademicConfigured =
    isValidDuration(durationYears) &&
    isValidAcademicYear(academicStartYear);

  const totalSemesters =
    isValidDuration(durationYears)
      ? durationYears * 2
      : null;

  // --------------------------------------
  // FORMAT ACADEMIC BATCHES
  // --------------------------------------

  const batches = program.batches.map(batch => {

    const status = calculateAcademicStatus(
      batch.startDate,
      batch.endDate
    );

    const semesters = batch.semesters.map(
      semester => {

        const semesterStatus =
          semester.startDate &&
          semester.endDate

            ? calculateAcademicStatus(
                semester.startDate,
                semester.endDate
              )

            : 'NOT_SCHEDULED';

        return {
          ...semester,
          status: semesterStatus
        };
      }
    );

    const currentSemester =
      semesters.find(
        semester =>
          semester.status === 'ACTIVE'
      ) || null;

    return {
      id: batch.id,

      name: batch.name,

      classId: batch.classId,

      admissionYear: batch.admissionYear,

      durationYears: batch.durationYears,

      totalSemesters: batch.totalSemesters,

      startDate: batch.startDate,

      endDate: batch.endDate,

      status,

      studentCount:
        batch._count.students,

      createdSemesters:
        batch._count.semesters,

      currentSemesterNumber:
        currentSemester?.semesterNumber ?? null,

      currentSemester,

      semesters,

      _count: batch._count,

      createdAt: batch.createdAt,

      updatedAt: batch.updatedAt
    };
  });

  // --------------------------------------
  // BATCH STATISTICS
  // --------------------------------------

  const activeBatches = batches.filter(
    batch => batch.status === 'ACTIVE'
  );

  const upcomingBatches = batches.filter(
    batch => batch.status === 'UPCOMING'
  );

  const completedBatches = batches.filter(
    batch => batch.status === 'COMPLETED'
  );

  const currentBatch =
    batches.find(
      batch =>
        batch.admissionYear ===
        currentAcademicYear
    ) || null;

  // --------------------------------------
  // INITIAL COURSE SCHEDULE
  // --------------------------------------

  const initialCourseDates =
    isValidDuration(durationYears) &&
    isValidAcademicYear(academicStartYear)

      ? calculateBatchDates(
          academicStartYear,
          durationYears
        )

      : null;

  // --------------------------------------
  // FINAL RESPONSE
  // --------------------------------------

  return {
    id: program.id,

    name: program.name,

    description: program.description,

    durationYears,

    academicStartYear,

    totalSemesters,

    autoCreateBatches:
      program.autoCreateBatches,

    isAcademicConfigured,

    currentAcademicYear,

    // Retained for compatibility with
    // existing frontend components.

    courseStartDate:
      initialCourseDates?.startDate ?? null,

    courseEndDate:
      initialCourseDates?.endDate ?? null,

    teacherId: program.teacherId,

    teacher: program.teacher,

    totalStudents:
      program._count.students,

    totalBatches:
      program._count.batches,

    totalCreatedSemesters:
      program._count.semesters,

    activeBatchCount:
      activeBatches.length,

    upcomingBatchCount:
      upcomingBatches.length,

    completedBatchCount:
      completedBatches.length,

    currentBatch,

    batches,

    _count: program._count,

    createdAt: program.createdAt,

    updatedAt: program.updatedAt
  };
};

// --------------------------------------
// INITIALIZE PROGRAM ACADEMIC BATCHES
// --------------------------------------

const initializeProgramBatches = async (
  classId: string
) => {

  const program = await prisma.class.findUnique({
    where: {
      id: classId
    },

    select: {
      id: true,
      name: true,
      durationYears: true,
      academicStartYear: true,
      autoCreateBatches: true
    }
  });

  if (!program) {
    throw new Error('Program not found');
  }

  if (
    !isValidDuration(program.durationYears) ||
    !isValidAcademicYear(
      program.academicStartYear
    )
  ) {
    return [];
  }

  if (!program.autoCreateBatches) {
    return [];
  }

  const currentAcademicYear =
    getCurrentAcademicYear();

  const generatedBatches = [];

  // If the program starts in a future year,
  // initialize its first upcoming batch.

  if (
    program.academicStartYear >
    currentAcademicYear
  ) {

    const batch = await ensureAcademicBatch(
      program.id,
      program.academicStartYear
    );

    generatedBatches.push(batch);

    return generatedBatches;
  }

  // Generate missing academic batches from
  // the original program starting year.

  for (
    let year = program.academicStartYear;
    year <= currentAcademicYear;
    year++
  ) {

    const batch = await ensureAcademicBatch(
      program.id,
      year
    );

    generatedBatches.push(batch);
  }

  return generatedBatches;
};

// --------------------------------------
// GET ALL PROGRAMS
// GET /api/classes
// --------------------------------------

export const getClasses = async (
  req: Request,
  res: Response
) => {

  try {

    const programs = await prisma.class.findMany({
      include: programInclude,

      orderBy: {
        name: 'asc'
      }
    });

    const formattedPrograms =
      programs.map(formatProgram);

    return res.status(200).json(
      formattedPrograms
    );

  } catch (error) {

    console.error(
      'Get Programs Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to fetch programs'
    });
  }
};

// --------------------------------------
// CREATE PROGRAM
// POST /api/classes
// --------------------------------------

export const createClass = async (
  req: Request,
  res: Response
) => {

  try {

    const {
      name,
      description,
      durationYears,
      academicStartYear,
      autoCreateBatches
    } = req.body;

    // --------------------------------------
    // VALIDATE PROGRAM NAME
    // --------------------------------------

    if (
      typeof name !== 'string' ||
      !name.trim()
    ) {

      return res.status(400).json({
        message: 'Program name is required'
      });
    }

    const programName = name.trim();

    // --------------------------------------
    // VALIDATE DESCRIPTION
    // --------------------------------------

    if (
      description !== undefined &&
      description !== null &&
      typeof description !== 'string'
    ) {

      return res.status(400).json({
        message: 'Invalid program description'
      });
    }

    // --------------------------------------
    // VALIDATE COURSE DURATION
    // --------------------------------------

    const parsedDuration =
      parseInteger(durationYears);

    if (!isValidDuration(parsedDuration)) {

      return res.status(400).json({
        message:
          'Course duration must be between 1 and 10 years'
      });
    }

    // --------------------------------------
    // VALIDATE ACADEMIC START YEAR
    // --------------------------------------

    // Default to the current academic year
    // when no starting year is provided.

    const parsedAcademicYear =
      academicStartYear === undefined ||
      academicStartYear === null ||
      academicStartYear === ''

        ? getCurrentAcademicYear()

        : parseInteger(academicStartYear);

    if (
      !isValidAcademicYear(parsedAcademicYear)
    ) {

      return res.status(400).json({
        message:
          'Please provide a valid academic starting year'
      });
    }

    // --------------------------------------
    // VALIDATE AUTOMATIC BATCH CONFIGURATION
    // --------------------------------------

    if (
      autoCreateBatches !== undefined &&
      typeof autoCreateBatches !== 'boolean'
    ) {

      return res.status(400).json({
        message:
          'Automatic batch configuration must be a boolean'
      });
    }

    const shouldAutoCreateBatches =
      autoCreateBatches ?? true;

    // --------------------------------------
    // CHECK DUPLICATE PROGRAM
    // --------------------------------------

    const existingProgram =
      await prisma.class.findFirst({
        where: {
          name: {
            equals: programName,
            mode: 'insensitive'
          }
        }
      });

    if (existingProgram) {

      return res.status(409).json({
        message:
          `${existingProgram.name} already exists. ` +
          'New academic batches will use the existing program.'
      });
    }

    // --------------------------------------
    // CREATE PERMANENT PROGRAM
    // --------------------------------------

    const newProgram = await prisma.class.create({
      data: {
        name: programName,

        description:
          typeof description === 'string'
            ? description.trim() || null
            : null,

        durationYears: parsedDuration,

        academicStartYear:
          parsedAcademicYear,

        autoCreateBatches:
          shouldAutoCreateBatches
      }
    });

    // --------------------------------------
    // AUTOMATIC BATCH GENERATION
    // --------------------------------------

    let batchInitializationPending = false;

    if (shouldAutoCreateBatches) {

      try {

        await initializeProgramBatches(
          newProgram.id
        );

      } catch (batchError) {

        // The program has already been saved.
        // Do not return a misleading creation
        // failure or create another program.

        batchInitializationPending = true;

        console.error(
          'Program Batch Initialization Error:',
          batchError
        );
      }
    }

    // --------------------------------------
    // FETCH COMPLETE CREATED PROGRAM
    // --------------------------------------

    const createdProgram =
      await prisma.class.findUnique({
        where: {
          id: newProgram.id
        },

        include: programInclude
      });

    if (!createdProgram) {

      return res.status(201).json({
        ...newProgram,

        message: 'Program created successfully',

        batchInitializationPending
      });
    }

    return res.status(201).json({
      ...formatProgram(createdProgram),

      message: batchInitializationPending

        ? 'Program created. Academic batch initialization is pending.'

        : 'Program created successfully',

      batchInitializationPending
    });

  } catch (error) {

    console.error(
      'Create Program Error:',
      error
    );

    if (isDuplicateError(error)) {

      return res.status(409).json({
        message:
          'A program with this name already exists'
      });
    }

    return res.status(500).json({
      message: 'Failed to create program'
    });
  }
};

// --------------------------------------
// UPDATE PROGRAM
// PUT /api/classes/:id
// --------------------------------------

export const updateClass = async (
  req: Request,
  res: Response
) => {

  try {

    const { id } = req.params;

    if (!isValidObjectId(id)) {

      return res.status(400).json({
        message: 'Invalid program ID'
      });
    }

    const {
      name,
      description,
      durationYears,
      academicStartYear,
      autoCreateBatches,
      teacherId
    } = req.body;

    // --------------------------------------
    // FIND EXISTING PROGRAM
    // --------------------------------------

    const existingProgram =
      await prisma.class.findUnique({
        where: {
          id
        },

        include: {
          batches: {
            select: {
              id: true,
              admissionYear: true,
              durationYears: true
            }
          },

          semesters: {
            select: {
              id: true,
              name: true,
              semesterNumber: true,
              batchId: true
            }
          }
        }
      });

    if (!existingProgram) {

      return res.status(404).json({
        message: 'Program not found'
      });
    }

    const updateData:
      Prisma.ClassUncheckedUpdateInput = {};

    // --------------------------------------
    // UPDATE PROGRAM NAME
    // --------------------------------------

    if (name !== undefined) {

      if (
        typeof name !== 'string' ||
        !name.trim()
      ) {

        return res.status(400).json({
          message: 'Program name is required'
        });
      }

      const programName = name.trim();

      const duplicateProgram =
        await prisma.class.findFirst({
          where: {
            id: {
              not: id
            },

            name: {
              equals: programName,
              mode: 'insensitive'
            }
          }
        });

      if (duplicateProgram) {

        return res.status(409).json({
          message:
            'A program with this name already exists'
        });
      }

      updateData.name = programName;
    }

    // --------------------------------------
    // UPDATE DESCRIPTION
    // --------------------------------------

    if (description !== undefined) {

      if (
        description !== null &&
        typeof description !== 'string'
      ) {

        return res.status(400).json({
          message: 'Invalid program description'
        });
      }

      updateData.description =
        typeof description === 'string'

          ? description.trim() || null

          : null;
    }

    // --------------------------------------
    // UPDATE COURSE DURATION
    // --------------------------------------

    if (durationYears !== undefined) {

      const parsedDuration =
        parseInteger(durationYears);

      if (!isValidDuration(parsedDuration)) {

        return res.status(400).json({
          message:
            'Course duration must be between 1 and 10 years'
        });
      }

      // Validate unassigned legacy semesters.

      const legacySemesters =
        existingProgram.semesters.filter(
          semester => !semester.batchId
        );

      const highestLegacySemester =
        legacySemesters.reduce(
          (highest, semester) => {

            const match =
              semester.name.match(
                /\bsemester\s*[-:]?\s*(\d+)\b/i
              );

            const semesterNumber =
              semester.semesterNumber ??
              (match ? Number(match[1]) : 0);

            return Math.max(
              highest,
              semesterNumber
            );
          },

          0
        );

      if (
        highestLegacySemester >
        parsedDuration * 2
      ) {

        return res.status(400).json({
          message:
            'Course duration cannot be reduced below existing unassigned semester records'
        });
      }

      // Only the permanent program duration
      // changes. Existing batches retain
      // their original duration.

      updateData.durationYears =
        parsedDuration;
    }

    // --------------------------------------
    // UPDATE ACADEMIC START YEAR
    // --------------------------------------

    if (academicStartYear !== undefined) {

      const parsedAcademicYear =
        parseInteger(academicStartYear);

      if (
        !isValidAcademicYear(parsedAcademicYear)
      ) {

        return res.status(400).json({
          message:
            'Please provide a valid academic starting year'
        });
      }

      // Prevent invalidating existing batches.

      const earliestBatchYear =
        existingProgram.batches.length > 0

          ? Math.min(
              ...existingProgram.batches.map(
                batch => batch.admissionYear
              )
            )

          : null;

      if (
        earliestBatchYear !== null &&
        parsedAcademicYear > earliestBatchYear
      ) {

        return res.status(400).json({
          message:
            `Academic starting year cannot be later than the existing ${earliestBatchYear} batch`
        });
      }

      updateData.academicStartYear =
        parsedAcademicYear;
    }

    // --------------------------------------
    // UPDATE AUTOMATIC BATCH GENERATION
    // --------------------------------------

    if (autoCreateBatches !== undefined) {

      if (
        typeof autoCreateBatches !== 'boolean'
      ) {

        return res.status(400).json({
          message:
            'Automatic batch configuration must be a boolean'
        });
      }

      updateData.autoCreateBatches =
        autoCreateBatches;
    }

    // --------------------------------------
    // ASSIGN OR REMOVE CLASS TEACHER
    // --------------------------------------

    if (teacherId !== undefined) {

      if (
        teacherId === null ||
        teacherId === ''
      ) {

        updateData.teacherId = null;

      } else {

        if (!isValidObjectId(teacherId)) {

          return res.status(400).json({
            message: 'Invalid teacher ID'
          });
        }

        // Existing frontend sends the
        // teacher's User ID.
        //
        // Also accept a Teacher profile ID
        // for backward compatibility.

        const teacher =
          await prisma.teacher.findFirst({
            where: {
              OR: [
                {
                  userId: teacherId
                },
                {
                  id: teacherId
                }
              ]
            }
          });

        if (!teacher) {

          return res.status(404).json({
            message: 'Teacher not found'
          });
        }

        updateData.teacherId = teacher.id;
      }
    }

    // --------------------------------------
    // VALIDATE UPDATED CONFIGURATION
    // --------------------------------------

    const finalDuration =
      typeof updateData.durationYears === 'number'

        ? updateData.durationYears

        : existingProgram.durationYears;

    const finalAcademicYear =
      typeof updateData.academicStartYear === 'number'

        ? updateData.academicStartYear

        : existingProgram.academicStartYear;

    const academicConfigurationChanged =
      durationYears !== undefined ||
      academicStartYear !== undefined ||
      autoCreateBatches !== undefined;

    if (academicConfigurationChanged) {

      if (!isValidDuration(finalDuration)) {

        return res.status(400).json({
          message:
            'Please configure a valid course duration'
        });
      }

      if (
        !isValidAcademicYear(finalAcademicYear)
      ) {

        return res.status(400).json({
          message:
            'Please configure a valid academic starting year'
        });
      }
    }

    // --------------------------------------
    // UPDATE PROGRAM
    // --------------------------------------

    await prisma.class.update({
      where: {
        id
      },

      data: updateData
    });

    // --------------------------------------
    // INITIALIZE MISSING BATCHES
    // --------------------------------------

    let batchInitializationPending = false;

    if (academicConfigurationChanged) {

      try {

        await initializeProgramBatches(id);

      } catch (batchError) {

        batchInitializationPending = true;

        console.error(
          'Update Program Batch Initialization Error:',
          batchError
        );
      }
    }

    // --------------------------------------
    // FETCH UPDATED PROGRAM
    // --------------------------------------

    const updatedProgram =
      await prisma.class.findUnique({
        where: {
          id
        },

        include: programInclude
      });

    if (!updatedProgram) {

      return res.status(404).json({
        message: 'Updated program not found'
      });
    }

    return res.status(200).json({
      ...formatProgram(updatedProgram),

      message: batchInitializationPending

        ? 'Program updated. Academic batch initialization is pending.'

        : 'Program updated successfully',

      batchInitializationPending
    });

  } catch (error) {

    console.error(
      'Update Program Error:',
      error
    );

    if (isDuplicateError(error)) {

      return res.status(409).json({
        message:
          'A program with this name already exists'
      });
    }

    return res.status(500).json({
      message: 'Failed to update program'
    });
  }
};

// --------------------------------------
// DELETE PROGRAM
// DELETE /api/classes/:id
// --------------------------------------

export const deleteClass = async (
  req: Request,
  res: Response
) => {

  try {

    const { id } = req.params;

    if (!isValidObjectId(id)) {

      return res.status(400).json({
        message: 'Invalid program ID'
      });
    }

    // --------------------------------------
    // CHECK EXISTING PROGRAM
    // --------------------------------------

    const program =
      await prisma.class.findUnique({
        where: {
          id
        },

        include: {
          _count: {
            select: {
              students: true,
              batches: true,
              semesters: true,
              subjects: true,
              exams: true,
              attendance: true,
              onlineExams: true
            }
          }
        }
      });

    if (!program) {

      return res.status(404).json({
        message: 'Program not found'
      });
    }

    // --------------------------------------
    // PROTECT ACADEMIC RECORDS
    // --------------------------------------

    const linkedRecords = [];

    if (program._count.students > 0) {

      linkedRecords.push(
        `${program._count.students} students`
      );
    }

    if (program._count.batches > 0) {

      linkedRecords.push(
        `${program._count.batches} academic batches`
      );
    }

    if (program._count.semesters > 0) {

      linkedRecords.push(
        `${program._count.semesters} semesters`
      );
    }

    if (program._count.subjects > 0) {

      linkedRecords.push(
        `${program._count.subjects} subjects`
      );
    }

    if (program._count.exams > 0) {

      linkedRecords.push(
        `${program._count.exams} exams`
      );
    }

    if (program._count.attendance > 0) {

      linkedRecords.push(
        `${program._count.attendance} attendance records`
      );
    }

    if (program._count.onlineExams > 0) {

      linkedRecords.push(
        `${program._count.onlineExams} online exams`
      );
    }

    if (linkedRecords.length > 0) {

      const message =
        `Cannot delete ${program.name}. ` +
        `This program contains ${linkedRecords.join(', ')}.`;

      return res.status(409).json({
        message,

        // Retained for compatibility with
        // existing frontend error handling.

        error: message,

        linkedRecords
      });
    }

    // --------------------------------------
    // DELETE EMPTY PROGRAM
    // --------------------------------------

    await prisma.class.delete({
      where: {
        id
      }
    });

    return res.status(200).json({
      message: 'Program deleted successfully'
    });

  } catch (error) {

    console.error(
      'Delete Program Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to delete program',

      error: 'Failed to delete program'
    });
  }
};