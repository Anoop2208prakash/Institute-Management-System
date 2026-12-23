// server/src/controllers/batchController.ts

import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';

import {
  ensureAcademicBatch,
  ensureBatchSemesters,
  getCurrentAcademicYear,
  getCurrentAcademicDate,
  calculateAcademicStatus,
  getCurrentBatchSemester,
  getStudentCurrentSemester,
  assignStudentToBatch,
  runAcademicSync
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
    value.trim() === ''
  ) {
    return null;
  }

  const year = Number(value);

  if (
    !Number.isSafeInteger(year) ||
    year < 1900 ||
    year > 2100
  ) {
    return null;
  }

  return year;
};

const isValidStatus = (
  status: unknown
): status is 'UPCOMING' | 'ACTIVE' | 'COMPLETED' => {

  return (
    status === 'UPCOMING' ||
    status === 'ACTIVE' ||
    status === 'COMPLETED'
  );
};

// --------------------------------------
// BATCH QUERY CONFIGURATION
// --------------------------------------

const batchInclude = {

  class: {
    select: {
      id: true,
      name: true,
      description: true,
      durationYears: true,
      academicStartYear: true,
      autoCreateBatches: true
    }
  },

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
      status: true,
      classId: true,
      batchId: true,
      createdAt: true,
      updatedAt: true
    }
  },

  _count: {
    select: {
      students: true,
      semesters: true
    }
  }

} satisfies Prisma.BatchInclude;

type BatchWithRelations =
  Prisma.BatchGetPayload<{
    include: typeof batchInclude;
  }>;

// --------------------------------------
// FORMAT BATCH RESPONSE
// --------------------------------------

const formatBatch = (
  batch: BatchWithRelations,
  referenceDate: Date = new Date()
) => {

  const status = calculateAcademicStatus(
    batch.startDate,
    batch.endDate,
    referenceDate
  );

  const semesters = batch.semesters.map(
    semester => {

      const semesterStatus =
        semester.startDate &&
        semester.endDate &&
        semester.startDate.getTime() <=
          semester.endDate.getTime()

          ? calculateAcademicStatus(
              semester.startDate,
              semester.endDate,
              referenceDate
            )

          : 'NOT_SCHEDULED';

      return {
        ...semester,
        status: semesterStatus
      };
    }
  );

  // Find the current active semester.

  const currentSemester =
    semesters.find(
      semester =>
        semester.status === 'ACTIVE'
    ) || null;

  // Calculate semester statistics.

  const completedSemesters =
    semesters.filter(
      semester =>
        semester.status === 'COMPLETED'
    ).length;

  const activeSemesters =
    semesters.filter(
      semester =>
        semester.status === 'ACTIVE'
    ).length;

  const upcomingSemesters =
    semesters.filter(
      semester =>
        semester.status === 'UPCOMING'
    ).length;

  const progressPercentage =
    batch.totalSemesters > 0

      ? Math.min(
          100,
          Math.round(
            (
              completedSemesters /
              batch.totalSemesters
            ) * 100
          )
        )

      : 0;

  return {
    id: batch.id,

    name: batch.name,

    classId: batch.classId,

    programName: batch.class.name,

    program: batch.class,

    admissionYear: batch.admissionYear,

    completionYear:
      batch.admissionYear +
      batch.durationYears,

    durationYears: batch.durationYears,

    totalSemesters: batch.totalSemesters,

    startDate: batch.startDate,

    endDate: batch.endDate,

    status,

    studentCount: batch._count.students,

    createdSemesters: batch._count.semesters,

    completedSemesters,

    activeSemesters,

    upcomingSemesters,

    remainingSemesters: Math.max(
      0,
      batch.totalSemesters -
      completedSemesters
    ),

    progressPercentage,

    currentSemesterNumber:
      currentSemester?.semesterNumber ?? null,

    currentSemester,

    semesters,

    isCoursePeriodCompleted:
      status === 'COMPLETED',

    _count: batch._count,

    createdAt: batch.createdAt,

    updatedAt: batch.updatedAt
  };
};

// --------------------------------------
// GET ALL ACADEMIC BATCHES
// GET /api/batches
// --------------------------------------

// Supported filters:
//
// /api/batches?classId=PROGRAM_ID
// /api/batches?admissionYear=2026
// /api/batches?status=ACTIVE

export const getBatches = async (
  req: Request,
  res: Response
) => {

  try {

    const {
      classId,
      admissionYear,
      status
    } = req.query;

    const where: Prisma.BatchWhereInput = {};

    const referenceDate = new Date();

    const today =
      getCurrentAcademicDate(referenceDate);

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
    // FILTER BY ADMISSION YEAR
    // --------------------------------------

    if (admissionYear !== undefined) {

      const year =
        parseAdmissionYear(admissionYear);

      if (year === null) {

        return res.status(400).json({
          message: 'Invalid admission year'
        });
      }

      where.admissionYear = year;
    }

    // --------------------------------------
    // FILTER BY CURRENT ACADEMIC STATUS
    // --------------------------------------

    // Use dates rather than stored status
    // to avoid outdated status values.

    if (status !== undefined) {

      if (!isValidStatus(status)) {

        return res.status(400).json({
          message: 'Invalid academic batch status'
        });
      }

      switch (status) {

        case 'UPCOMING':

          where.startDate = {
            gt: today
          };

          break;

        case 'ACTIVE':

          where.startDate = {
            lte: today
          };

          where.endDate = {
            gte: today
          };

          break;

        case 'COMPLETED':

          where.endDate = {
            lt: today
          };

          break;
      }
    }

    // --------------------------------------
    // FETCH BATCHES
    // --------------------------------------

    const batches = await prisma.batch.findMany({
      where,

      include: batchInclude,

      orderBy: [
        {
          admissionYear: 'desc'
        },
        {
          name: 'asc'
        }
      ]
    });

    return res.status(200).json(
      batches.map(
        batch =>
          formatBatch(batch, referenceDate)
      )
    );

  } catch (error) {

    console.error(
      'Get Academic Batches Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to fetch academic batches'
    });
  }
};

// --------------------------------------
// GET SINGLE ACADEMIC BATCH
// GET /api/batches/:id
// --------------------------------------

export const getBatchById = async (
  req: Request,
  res: Response
) => {

  try {

    const { id } = req.params;

    if (!isValidObjectId(id)) {

      return res.status(400).json({
        message: 'Invalid batch ID'
      });
    }

    const batch = await prisma.batch.findUnique({
      where: {
        id
      },

      include: batchInclude
    });

    if (!batch) {

      return res.status(404).json({
        message: 'Academic batch not found'
      });
    }

    return res.status(200).json(
      formatBatch(batch)
    );

  } catch (error) {

    console.error(
      'Get Academic Batch Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to fetch academic batch'
    });
  }
};

// --------------------------------------
// GET BATCHES BY PROGRAM
// GET /api/batches/program/:classId
// --------------------------------------

export const getBatchesByProgram = async (
  req: Request,
  res: Response
) => {

  try {

    const { classId } = req.params;

    if (!isValidObjectId(classId)) {

      return res.status(400).json({
        message: 'Invalid program ID'
      });
    }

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

      return res.status(404).json({
        message: 'Program not found'
      });
    }

    const batches = await prisma.batch.findMany({
      where: {
        classId
      },

      include: batchInclude,

      orderBy: {
        admissionYear: 'desc'
      }
    });

    const referenceDate = new Date();

    const formattedBatches =
      batches.map(
        batch =>
          formatBatch(batch, referenceDate)
      );

    return res.status(200).json({

      program,

      currentAcademicYear:
        getCurrentAcademicYear(referenceDate),

      totalBatches:
        formattedBatches.length,

      activeBatches:
        formattedBatches.filter(
          batch => batch.status === 'ACTIVE'
        ).length,

      upcomingBatches:
        formattedBatches.filter(
          batch => batch.status === 'UPCOMING'
        ).length,

      completedBatches:
        formattedBatches.filter(
          batch => batch.status === 'COMPLETED'
        ).length,

      batches: formattedBatches
    });

  } catch (error) {

    console.error(
      'Get Program Batches Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to fetch program batches'
    });
  }
};

// --------------------------------------
// CREATE OR INITIALIZE ACADEMIC BATCH
// POST /api/batches
// --------------------------------------

// Normally batches are generated automatically.
//
// This endpoint supports:
// 1. Advance admissions
// 2. Missing historical batches
// 3. Manual initialization and recovery

export const createBatch = async (
  req: Request,
  res: Response
) => {

  try {

    const {
      classId,
      admissionYear
    } = req.body;

    if (!isValidObjectId(classId)) {

      return res.status(400).json({
        message: 'Valid program ID is required'
      });
    }

    const year =
      admissionYear === undefined

        ? getCurrentAcademicYear()

        : parseAdmissionYear(admissionYear);

    if (year === null) {

      return res.status(400).json({
        message: 'Invalid admission year'
      });
    }

    // --------------------------------------
    // VALIDATE PROGRAM
    // --------------------------------------

    const program = await prisma.class.findUnique({
      where: {
        id: classId
      }
    });

    if (!program) {

      return res.status(404).json({
        message: 'Program not found'
      });
    }

    const existingBatch =
      await prisma.batch.findUnique({
        where: {
          classId_admissionYear: {
            classId,
            admissionYear: year
          }
        }
      });

    if (!existingBatch) {

      if (
        typeof program.durationYears !== 'number' ||
        !Number.isInteger(program.durationYears) ||
        program.durationYears < 1 ||
        program.durationYears > 10
      ) {

        return res.status(400).json({
          message:
            'Please configure the program course duration first'
        });
      }

      if (
        program.academicStartYear &&
        year < program.academicStartYear
      ) {

        return res.status(400).json({
          message:
            'Admission year cannot be before the program starting year'
        });
      }
    }

    // --------------------------------------
    // INITIALIZE BATCH AND SEMESTERS
    // --------------------------------------

    const result = await ensureAcademicBatch(
      classId,
      year
    );

    const batch = await prisma.batch.findUnique({
      where: {
        id: result.batchId
      },

      include: batchInclude
    });

    if (!batch) {

      return res.status(500).json({
        message:
          'Batch initialized but could not be retrieved'
      });
    }

    return res.status(200).json({

      ...formatBatch(batch),

      message:
        'Academic batch and semesters initialized successfully'
    });

  } catch (error) {

    console.error(
      'Create Academic Batch Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to initialize academic batch'
    });
  }
};

// --------------------------------------
// GET BATCH SEMESTERS
// GET /api/batches/:id/semesters
// --------------------------------------

export const getBatchSemesters = async (
  req: Request,
  res: Response
) => {

  try {

    const { id } = req.params;

    if (!isValidObjectId(id)) {

      return res.status(400).json({
        message: 'Invalid batch ID'
      });
    }

    const batch = await prisma.batch.findUnique({
      where: {
        id
      },

      include: batchInclude
    });

    if (!batch) {

      return res.status(404).json({
        message: 'Academic batch not found'
      });
    }

    const formattedBatch =
      formatBatch(batch);

    return res.status(200).json({

      batchId: batch.id,

      batchName: batch.name,

      classId: batch.classId,

      programName: batch.class.name,

      admissionYear: batch.admissionYear,

      durationYears: batch.durationYears,

      totalSemesters: batch.totalSemesters,

      status: formattedBatch.status,

      currentSemesterNumber:
        formattedBatch.currentSemesterNumber,

      currentSemester:
        formattedBatch.currentSemester,

      semesters:
        formattedBatch.semesters
    });

  } catch (error) {

    console.error(
      'Get Batch Semesters Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to fetch batch semesters'
    });
  }
};

// --------------------------------------
// REPAIR MISSING BATCH SEMESTERS
// POST /api/batches/:id/semesters/sync
// --------------------------------------

export const syncBatchSemesters = async (
  req: Request,
  res: Response
) => {

  try {

    const { id } = req.params;

    if (!isValidObjectId(id)) {

      return res.status(400).json({
        message: 'Invalid batch ID'
      });
    }

    const batch = await prisma.batch.findUnique({
      where: {
        id
      },

      select: {
        id: true
      }
    });

    if (!batch) {

      return res.status(404).json({
        message: 'Academic batch not found'
      });
    }

    await ensureBatchSemesters(id);

    const updatedBatch =
      await prisma.batch.findUnique({
        where: {
          id
        },

        include: batchInclude
      });

    if (!updatedBatch) {

      return res.status(404).json({
        message: 'Academic batch not found'
      });
    }

    return res.status(200).json({

      ...formatBatch(updatedBatch),

      message:
        'Batch semesters synchronized successfully'
    });

  } catch (error) {

    console.error(
      'Sync Batch Semesters Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to synchronize batch semesters'
    });
  }
};

// --------------------------------------
// GET STUDENTS BY BATCH
// GET /api/batches/:id/students
// --------------------------------------

// Optional pagination and search:
//
// ?page=1&limit=20&search=studentName

export const getBatchStudents = async (
  req: Request,
  res: Response
) => {

  try {

    const { id } = req.params;

    if (!isValidObjectId(id)) {

      return res.status(400).json({
        message: 'Invalid batch ID'
      });
    }

    const batch = await prisma.batch.findUnique({
      where: {
        id
      },

      include: batchInclude
    });

    if (!batch) {

      return res.status(404).json({
        message: 'Academic batch not found'
      });
    }

    // --------------------------------------
    // PAGINATION
    // --------------------------------------

    const page = Number(
      req.query.page ?? 1
    );

    const limit = Number(
      req.query.limit ?? 20
    );

    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      !Number.isSafeInteger((page - 1) * limit)
    ) {

      return res.status(400).json({
        message: 'Invalid pagination parameters'
      });
    }

    const skip = (page - 1) * limit;

    // --------------------------------------
    // SEARCH FILTER
    // --------------------------------------

    const search =
      typeof req.query.search === 'string'

        ? req.query.search.trim()

        : '';

    const where: Prisma.StudentWhereInput = {

      batchId: batch.id,

      classId: batch.classId
    };

    if (search) {

      where.OR = [

        {
          fullName: {
            contains: search,
            mode: 'insensitive'
          }
        },

        {
          admissionNo: {
            contains: search,
            mode: 'insensitive'
          }
        }
      ];
    }

    // --------------------------------------
    // FETCH STUDENTS
    // --------------------------------------

    const [
      students,
      totalStudents
    ] = await Promise.all([

      prisma.student.findMany({
        where,

        skip,

        take: limit,

        orderBy: [
          {
            fullName: 'asc'
          },
          {
            id: 'asc'
          }
        ],

        select: {
          id: true,

          fullName: true,

          admissionNo: true,

          gender: true,

          admissionYear: true,

          admissionDate: true,

          classId: true,

          batchId: true,

          user: {
            select: {
              id: true,
              avatar: true,
              isActive: true
            }
          }
        }
      }),

      prisma.student.count({
        where
      })
    ]);

    const academicDetails =
      formatBatch(batch);

    const formattedStudents =
      students.map(student => ({

        id: student.id,

        studentId: student.id,

        userId: student.user.id,

        name: student.fullName,

        fullName: student.fullName,

        admissionNo: student.admissionNo,

        gender: student.gender,

        avatar: student.user.avatar,

        isActive: student.user.isActive,

        classId: student.classId,

        className: batch.class.name,

        batchId: student.batchId,

        batchName: batch.name,

        admissionYear:
          student.admissionYear ??
          batch.admissionYear,

        admissionDate:
          student.admissionDate,

        currentSemesterNumber:
          academicDetails.currentSemesterNumber,

        currentSemester:
          academicDetails.currentSemester,

        academicStatus:
          academicDetails.status,

        isCoursePeriodCompleted:
          academicDetails.isCoursePeriodCompleted
      }));

    return res.status(200).json({

      batchId: batch.id,

      batchName: batch.name,

      programName: batch.class.name,

      admissionYear: batch.admissionYear,

      currentSemesterNumber:
        academicDetails.currentSemesterNumber,

      students: formattedStudents,

      pagination: {
        page,

        limit,

        totalStudents,

        totalPages:
          Math.ceil(totalStudents / limit)
      }
    });

  } catch (error) {

    console.error(
      'Get Batch Students Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to fetch batch students'
    });
  }
};

// --------------------------------------
// GET CURRENT BATCH SEMESTER
// GET /api/batches/:id/current-semester
// --------------------------------------

export const getBatchCurrentSemester = async (
  req: Request,
  res: Response
) => {

  try {

    const { id } = req.params;

    if (!isValidObjectId(id)) {

      return res.status(400).json({
        message: 'Invalid batch ID'
      });
    }

    const batch = await prisma.batch.findUnique({
      where: {
        id
      },

      include: batchInclude
    });

    if (!batch) {

      return res.status(404).json({
        message: 'Academic batch not found'
      });
    }

    // Read-only response.
    // Missing semesters are repaired through
    // the synchronization endpoints.

    const academicDetails =
      formatBatch(batch);

    return res.status(200).json({

      batchId: batch.id,

      batchName: batch.name,

      programId: batch.classId,

      programName: batch.class.name,

      admissionYear: batch.admissionYear,

      durationYears: batch.durationYears,

      totalSemesters: batch.totalSemesters,

      status: academicDetails.status,

      currentSemesterNumber:
        academicDetails.currentSemesterNumber,

      currentSemester:
        academicDetails.currentSemester,

      isCoursePeriodCompleted:
        academicDetails.isCoursePeriodCompleted
    });

  } catch (error) {

    console.error(
      'Get Current Batch Semester Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to fetch current semester'
    });
  }
};

// --------------------------------------
// GET STUDENT ACADEMIC DETAILS
// GET /api/batches/student/:studentId/current-semester
// --------------------------------------

export const getStudentAcademicDetails = async (
  req: Request,
  res: Response
) => {

  try {

    const { studentId } = req.params;

    if (!isValidObjectId(studentId)) {

      return res.status(400).json({
        message: 'Invalid student ID'
      });
    }

    const student = await prisma.student.findUnique({
      where: {
        id: studentId
      },

      select: {
        id: true,

        fullName: true,

        admissionNo: true,

        admissionYear: true,

        classId: true,

        batchId: true,

        class: {
          select: {
            id: true,
            name: true
          }
        },

        batch: {
          include: batchInclude
        }
      }
    });

    if (!student) {

      return res.status(404).json({
        message: 'Student not found'
      });
    }

    // Existing student without a batch.

    if (!student.batchId) {

      return res.status(200).json({

        studentId: student.id,

        studentName: student.fullName,

        admissionNo: student.admissionNo,

        programId: student.classId,

        programName: student.class.name,

        admissionYear: student.admissionYear,

        batchId: null,

        currentSemesterNumber: null,

        currentSemester: null,

        status: 'NOT_ASSIGNED',

        isCoursePeriodCompleted: false
      });
    }

    if (
      !student.batch ||
      student.batch.classId !== student.classId
    ) {

      return res.status(409).json({
        message:
          'Student academic batch assignment is invalid'
      });
    }

    const academicDetails =
      formatBatch(student.batch);

    return res.status(200).json({

      studentId: student.id,

      studentName: student.fullName,

      admissionNo: student.admissionNo,

      programId: student.classId,

      programName: student.class.name,

      batchId: student.batch.id,

      batchName: student.batch.name,

      admissionYear:
        student.batch.admissionYear,

      durationYears:
        student.batch.durationYears,

      totalSemesters:
        student.batch.totalSemesters,

      currentSemesterNumber:
        academicDetails.currentSemesterNumber,

      currentSemester:
        academicDetails.currentSemester,

      status:
        academicDetails.status,

      isCoursePeriodCompleted:
        academicDetails.isCoursePeriodCompleted
    });

  } catch (error) {

    console.error(
      'Get Student Academic Details Error:',
      error
    );

    return res.status(500).json({
      message:
        'Failed to fetch student academic details'
    });
  }
};

// --------------------------------------
// ASSIGN EXISTING STUDENT TO BATCH
// POST /api/batches/student/:studentId/assign
// --------------------------------------

export const assignStudentBatch = async (
  req: Request,
  res: Response
) => {

  try {

    const { studentId } = req.params;

    const { admissionYear } = req.body;

    if (!isValidObjectId(studentId)) {

      return res.status(400).json({
        message: 'Invalid student ID'
      });
    }

    const year =
      parseAdmissionYear(admissionYear);

    // Admission year must be explicitly supplied.
    // Never assume the current year for old students.

    if (year === null) {

      return res.status(400).json({
        message: 'Valid admission year is required'
      });
    }

    const student = await prisma.student.findUnique({
      where: {
        id: studentId
      },

      select: {
        id: true,

        classId: true,

        batchId: true,

        admissionYear: true,

        batch: {
          select: {
            id: true,
            admissionYear: true,
            classId: true
          }
        },

        class: {
          select: {
            id: true,
            durationYears: true,
            academicStartYear: true
          }
        }
      }
    });

    if (!student) {

      return res.status(404).json({
        message: 'Student not found'
      });
    }

    // Prevent accidental changes to historical
    // student admission records.

    if (
      student.admissionYear !== null &&
      student.admissionYear !== year
    ) {

      return res.status(409).json({
        message:
          'Provided admission year does not match the existing student admission year'
      });
    }

    if (
      student.batchId &&
      (
        !student.batch ||
        student.batch.admissionYear !== year ||
        student.batch.classId !== student.classId
      )
    ) {

      return res.status(409).json({
        message:
          'Student is already assigned to another or invalid academic batch'
      });
    }

    const existingBatch =
      await prisma.batch.findUnique({
        where: {
          classId_admissionYear: {
            classId: student.classId,
            admissionYear: year
          }
        }
      });

    if (!existingBatch) {

      const duration =
        student.class.durationYears;

      if (
        typeof duration !== 'number' ||
        !Number.isInteger(duration) ||
        duration < 1 ||
        duration > 10
      ) {

        return res.status(400).json({
          message:
            'Please configure the student program duration first'
        });
      }

      if (
        student.class.academicStartYear &&
        year < student.class.academicStartYear
      ) {

        return res.status(400).json({
          message:
            'Admission year cannot be before the program starting year'
        });
      }
    }

    // --------------------------------------
    // ASSIGN STUDENT
    // --------------------------------------

    await assignStudentToBatch(
      studentId,
      year
    );

    const academicDetails =
      await getStudentCurrentSemester(
        studentId
      );

    return res.status(200).json({

      ...academicDetails,

      message:
        'Student assigned to academic batch successfully'
    });

  } catch (error) {

    console.error(
      'Assign Student Batch Error:',
      error
    );

    return res.status(500).json({
      message:
        'Failed to assign student to academic batch'
    });
  }
};

// --------------------------------------
// GET CURRENT ACADEMIC YEAR
// GET /api/batches/academic-year
// --------------------------------------

export const getAcademicYear = async (
  req: Request,
  res: Response
) => {

  try {

    const academicYear =
      getCurrentAcademicYear();

    const startDate = new Date(
      Date.UTC(
        academicYear,
        7,
        1
      )
    );

    const endDate = new Date(
      Date.UTC(
        academicYear + 1,
        7,
        0
      )
    );

    return res.status(200).json({

      academicYear,

      academicYearLabel:
        `${academicYear}-${academicYear + 1}`,

      nextAcademicYear:
        academicYear + 1,

      startDate,

      endDate,

      nextAcademicStartDate:
        new Date(
          Date.UTC(
            academicYear + 1,
            7,
            1
          )
        )
    });

  } catch (error) {

    console.error(
      'Get Academic Year Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to fetch academic year'
    });
  }
};

// --------------------------------------
// GET ACADEMIC BATCH STATISTICS
// GET /api/batches/stats
// --------------------------------------

export const getBatchStats = async (
  req: Request,
  res: Response
) => {

  try {

    const referenceDate = new Date();

    const today =
      getCurrentAcademicDate(referenceDate);

    const currentAcademicYear =
      getCurrentAcademicYear(referenceDate);

    const [
      totalPrograms,
      totalBatches,
      activeBatches,
      upcomingBatches,
      completedBatches,
      currentYearBatches,
      assignedStudents,
      unassignedStudents
    ] = await Promise.all([

      prisma.class.count(),

      prisma.batch.count(),

      prisma.batch.count({
        where: {
          startDate: {
            lte: today
          },

          endDate: {
            gte: today
          }
        }
      }),

      prisma.batch.count({
        where: {
          startDate: {
            gt: today
          }
        }
      }),

      prisma.batch.count({
        where: {
          endDate: {
            lt: today
          }
        }
      }),

      prisma.batch.count({
        where: {
          admissionYear:
            currentAcademicYear
        }
      }),

      prisma.student.count({
        where: {
          batchId: {
            not: null,
            isSet: true
          }
        }
      }),

      prisma.student.count({
        where: {
          OR: [
            {
              batchId: null
            },
            {
              batchId: {
                isSet: false
              }
            }
          ]
        }
      })
    ]);

    return res.status(200).json({

      currentAcademicYear,

      totalPrograms,

      totalBatches,

      activeBatches,

      upcomingBatches,

      completedBatches,

      currentYearBatches,

      assignedStudents,

      unassignedStudents
    });

  } catch (error) {

    console.error(
      'Get Batch Statistics Error:',
      error
    );

    return res.status(500).json({
      message:
        'Failed to fetch academic batch statistics'
    });
  }
};

// --------------------------------------
// SYNCHRONIZE ALL ACADEMIC BATCHES
// POST /api/batches/sync
// --------------------------------------

export const syncBatches = async (
  req: Request,
  res: Response
) => {

  try {

    const result =
      await runAcademicSync();

    const hasErrors =
      result.errors.length > 0;

    return res.status(200).json({

      success: !hasErrors,

      message: hasErrors

        ? 'Academic synchronization completed with some errors'

        : 'Academic batches synchronized successfully',

      ...result
    });

  } catch (error) {

    console.error(
      'Academic Batch Synchronization Error:',
      error
    );

    return res.status(500).json({
      message:
        'Failed to synchronize academic batches'
    });
  }
};