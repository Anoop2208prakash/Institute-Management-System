// server/src/controllers/semesterController.ts

import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';

import {
  ensureAcademicBatch,
  ensureBatchSemesters,
  getCurrentAcademicYear,
  getCurrentAcademicDate,
  calculateAcademicStatus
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

const isValidAdmissionYear = (
  year: number | null
): year is number => {
  return (
    year !== null &&
    year >= 1900 &&
    year <= 2100
  );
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
// SEMESTER QUERY CONFIGURATION
// --------------------------------------

const semesterInclude = {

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

  batch: {
    select: {
      id: true,
      name: true,
      classId: true,
      admissionYear: true,
      durationYears: true,
      totalSemesters: true,
      startDate: true,
      endDate: true,
      status: true
    }
  },

  _count: {
    select: {
      subjects: true,
      exams: true
    }
  }

} satisfies Prisma.SemesterInclude;

type SemesterWithRelations =
  Prisma.SemesterGetPayload<{
    include: typeof semesterInclude;
  }>;

// --------------------------------------
// EXTRACT SEMESTER NUMBER
// --------------------------------------

const extractSemesterNumber = (
  name: string
): number | null => {

  const match = name.match(
    /^\s*semester\s*[-:]?\s*(\d+)\s*$/i
  );

  if (!match) {
    return null;
  }

  const number = Number(match[1]);

  return Number.isSafeInteger(number) &&
    number > 0

    ? number

    : null;
};

// --------------------------------------
// FORMAT SEMESTER RESPONSE
// --------------------------------------

const formatSemester = (
  semester: SemesterWithRelations,
  referenceDate: Date = new Date()
) => {

  const semesterNumber =
    semester.semesterNumber ??
    extractSemesterNumber(semester.name);

  const hasValidDates =
    semester.startDate !== null &&
    semester.endDate !== null &&
    semester.startDate.getTime() <=
      semester.endDate.getTime();

  const status =
    hasValidDates &&
    semester.startDate &&
    semester.endDate

      ? calculateAcademicStatus(
          semester.startDate,
          semester.endDate,
          referenceDate
        )

      : 'NOT_SCHEDULED';

  const batch = semester.batch;

  const isLegacySemester =
    !semester.batchId;

  const hasInvalidBatch =
    Boolean(
      semester.batchId &&
      (
        !batch ||
        batch.classId !== semester.classId
      )
    );

  const durationYears =
    batch?.durationYears ??
    semester.class.durationYears ??
    null;

  const totalSemesters =
    batch?.totalSemesters ??
    (
      typeof durationYears === 'number' &&
      durationYears > 0

        ? durationYears * 2

        : null
    );

  const batchStatus =
    batch

      ? calculateAcademicStatus(
          batch.startDate,
          batch.endDate,
          referenceDate
        )

      : null;

  return {

    id: semester.id,

    name: semester.name,

    semesterNumber,

    startDate: semester.startDate,

    endDate: semester.endDate,

    status,

    // --------------------------------------
    // PROGRAM DETAILS
    // --------------------------------------

    classId: semester.classId,

    programId: semester.classId,

    programName: semester.class.name,

    class: semester.class,

    durationYears,

    totalSemesters,

    academicStartYear:
      batch?.admissionYear ??
      semester.class.academicStartYear ??
      null,

    // --------------------------------------
    // BATCH DETAILS
    // --------------------------------------

    batchId: semester.batchId ?? null,

    batchName: batch?.name ?? null,

    admissionYear:
      batch?.admissionYear ?? null,

    batchStartDate:
      batch?.startDate ?? null,

    batchEndDate:
      batch?.endDate ?? null,

    batchStatus,

    batch: batch

      ? {
          ...batch,
          status: batchStatus
        }

      : null,

    // --------------------------------------
    // ACADEMIC FLAGS
    // --------------------------------------

    isCurrentSemester:
      status === 'ACTIVE' &&
      !isLegacySemester &&
      !hasInvalidBatch &&
      batchStatus === 'ACTIVE',

    isCompleted:
      status === 'COMPLETED',

    isUpcoming:
      status === 'UPCOMING',

    isLegacySemester,

    hasInvalidBatch,

    isAutomaticallyGenerated:
      Boolean(semester.generationKey),

    requiresMigration:
      isLegacySemester ||
      hasInvalidBatch,

    // --------------------------------------
    // RELATED RECORDS
    // --------------------------------------

    subjectCount:
      semester._count.subjects,

    examCount:
      semester._count.exams,

    _count: semester._count,

    createdAt: semester.createdAt,

    updatedAt: semester.updatedAt
  };
};

// --------------------------------------
// GET ALL SEMESTERS
// GET /api/semesters
// --------------------------------------

// Supported filters:
//
// /api/semesters?classId=PROGRAM_ID
// /api/semesters?batchId=BATCH_ID
// /api/semesters?admissionYear=2026
// /api/semesters?status=ACTIVE
// /api/semesters?semesterNumber=1
// /api/semesters?includeLegacy=false

export const getSemesters = async (
  req: Request,
  res: Response
) => {

  try {

    const {
      classId,
      batchId,
      admissionYear,
      status,
      semesterNumber,
      includeLegacy
    } = req.query;

    const where: Prisma.SemesterWhereInput = {};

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
    // FILTER BY BATCH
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
        parseInteger(admissionYear);

      if (!isValidAdmissionYear(year)) {

        return res.status(400).json({
          message: 'Invalid admission year'
        });
      }

      const matchingBatches =
        await prisma.batch.findMany({
          where: {
            admissionYear: year,

            ...(typeof classId === 'string'
              ? { classId }
              : {}),

            ...(typeof batchId === 'string'
              ? { id: batchId }
              : {})
          },

          select: {
            id: true
          }
        });

      where.batchId = {
        in: matchingBatches.map(
          batch => batch.id
        )
      };
    }

    // --------------------------------------
    // FILTER BY SEMESTER NUMBER
    // --------------------------------------

    if (semesterNumber !== undefined) {

      const number =
        parseInteger(semesterNumber);

      if (
        number === null ||
        number < 1 ||
        number > 20
      ) {

        return res.status(400).json({
          message: 'Invalid semester number'
        });
      }

      where.semesterNumber = number;
    }

    // --------------------------------------
    // FILTER BY ACADEMIC STATUS
    // --------------------------------------

    if (status !== undefined) {

      if (!isValidStatus(status)) {

        return res.status(400).json({
          message: 'Invalid semester status'
        });
      }

      switch (status) {

        case 'UPCOMING':

          where.startDate = {
            gt: today
          };

          where.endDate = {
            not: null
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

          where.startDate = {
            not: null
          };

          where.endDate = {
            lt: today
          };

          break;
      }
    }

    // --------------------------------------
    // EXCLUDE LEGACY SEMESTERS
    // --------------------------------------

    if (
      includeLegacy !== undefined &&
      includeLegacy !== 'true' &&
      includeLegacy !== 'false'
    ) {

      return res.status(400).json({
        message:
          'includeLegacy must be true or false'
      });
    }

    if (includeLegacy === 'false') {

      where.AND = [
        {
          batchId: {
            not: null,
            isSet: true
          }
        }
      ];
    }

    // --------------------------------------
    // FETCH SEMESTERS
    // --------------------------------------

    const semesters =
      await prisma.semester.findMany({
        where,

        include: semesterInclude,

        orderBy: [
          {
            semesterNumber: 'asc'
          },
          {
            startDate: 'asc'
          }
        ]
      });

    const formattedSemesters =
      semesters.map(
        semester =>
          formatSemester(
            semester,
            referenceDate
          )
      );

    // Remove inconsistent dates from
    // status-filtered responses.

    const filteredSemesters =
      status !== undefined

        ? formattedSemesters.filter(
            semester =>
              semester.status === status
          )

        : formattedSemesters;

    // --------------------------------------
    // SORT BY PROGRAM, BATCH AND SEMESTER
    // --------------------------------------

    filteredSemesters.sort((a, b) => {

      const programComparison =
        a.programName.localeCompare(
          b.programName
        );

      if (programComparison !== 0) {
        return programComparison;
      }

      const batchComparison =
        (b.admissionYear ?? 0) -
        (a.admissionYear ?? 0);

      if (batchComparison !== 0) {
        return batchComparison;
      }

      return (
        (a.semesterNumber ?? 0) -
        (b.semesterNumber ?? 0)
      );
    });

    // Return an array to preserve existing
    // SemesterManager API compatibility.

    return res.status(200).json(
      filteredSemesters
    );

  } catch (error) {

    console.error(
      'Get Semesters Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to fetch semesters'
    });
  }
};

// --------------------------------------
// GET SINGLE SEMESTER
// GET /api/semesters/:id
// --------------------------------------

export const getSemesterById = async (
  req: Request,
  res: Response
) => {

  try {

    const { id } = req.params;

    if (!isValidObjectId(id)) {

      return res.status(400).json({
        message: 'Invalid semester ID'
      });
    }

    const semester =
      await prisma.semester.findUnique({
        where: {
          id
        },

        include: semesterInclude
      });

    if (!semester) {

      return res.status(404).json({
        message: 'Semester not found'
      });
    }

    return res.status(200).json(
      formatSemester(semester)
    );

  } catch (error) {

    console.error(
      'Get Semester Error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to fetch semester'
    });
  }
};

// --------------------------------------
// CREATE OR INITIALIZE SEMESTER
// POST /api/semesters
// --------------------------------------

// Individual semesters are no longer
// manually created with arbitrary dates.
//
// All semesters are generated according
// to their batch admission year and
// course duration.
//
// Supported request bodies:
//
// {
//   classId: "...",
//   admissionYear: 2027
// }
//
// OR:
//
// {
//   batchId: "...",
//   semesterNumber: 1
// }

export const createSemester = async (
  req: Request,
  res: Response
) => {

  try {

    const {
      name,
      classId,
      batchId,
      admissionYear,
      semesterNumber,
      startDate,
      endDate
    } = req.body;

    // --------------------------------------
    // PROTECT AUTOMATIC SEMESTER DATES
    // --------------------------------------

    if (
      startDate !== undefined ||
      endDate !== undefined
    ) {

      return res.status(400).json({
        message:
          'Semester dates are generated automatically based on the academic batch'
      });
    }

    // --------------------------------------
    // VALIDATE PROVIDED IDS
    // --------------------------------------

    if (
      classId !== undefined &&
      !isValidObjectId(classId)
    ) {

      return res.status(400).json({
        message: 'Invalid program ID'
      });
    }

    if (
      batchId !== undefined &&
      !isValidObjectId(batchId)
    ) {

      return res.status(400).json({
        message: 'Invalid academic batch ID'
      });
    }

    if (!classId && !batchId) {

      return res.status(400).json({
        message:
          'Program ID or academic batch ID is required'
      });
    }

    // --------------------------------------
    // VALIDATE SEMESTER NUMBER
    // --------------------------------------

    let requestedSemesterNumber:
      number | null = null;

    if (semesterNumber !== undefined) {

      requestedSemesterNumber =
        parseInteger(semesterNumber);

      if (
        requestedSemesterNumber === null ||
        requestedSemesterNumber < 1 ||
        requestedSemesterNumber > 20
      ) {

        return res.status(400).json({
          message: 'Invalid semester number'
        });
      }
    }

    // Support existing frontend requests
    // containing a semester name.

    if (name !== undefined) {

      if (
        typeof name !== 'string' ||
        !name.trim()
      ) {

        return res.status(400).json({
          message: 'Invalid semester name'
        });
      }

      const numberFromName =
        extractSemesterNumber(name);

      if (
        numberFromName === null ||
        numberFromName > 20
      ) {

        return res.status(400).json({
          message:
            'Semester name must follow the format Semester 1, Semester 2, etc.'
        });
      }

      if (
        requestedSemesterNumber !== null &&
        requestedSemesterNumber !==
          numberFromName
      ) {

        return res.status(400).json({
          message:
            'Semester name and semester number do not match'
        });
      }

      requestedSemesterNumber =
        numberFromName;
    }

    // --------------------------------------
    // VALIDATE ADMISSION YEAR
    // --------------------------------------

    let requestedAdmissionYear:
      number | null = null;

    if (admissionYear !== undefined) {

      requestedAdmissionYear =
        parseInteger(admissionYear);

      if (
        !isValidAdmissionYear(
          requestedAdmissionYear
        )
      ) {

        return res.status(400).json({
          message: 'Invalid admission year'
        });
      }
    }

    // --------------------------------------
    // RESOLVE ACADEMIC BATCH
    // --------------------------------------

    let resolvedBatchId: string;

    if (isValidObjectId(batchId)) {

      const batch =
        await prisma.batch.findUnique({
          where: {
            id: batchId
          }
        });

      if (!batch) {

        return res.status(404).json({
          message: 'Academic batch not found'
        });
      }

      if (
        classId !== undefined &&
        batch.classId !== classId
      ) {

        return res.status(400).json({
          message:
            'Selected batch does not belong to the selected program'
        });
      }

      if (
        requestedAdmissionYear !== null &&
        batch.admissionYear !==
          requestedAdmissionYear
      ) {

        return res.status(400).json({
          message:
            'Admission year does not match the selected academic batch'
        });
      }

      if (
        requestedSemesterNumber !== null &&
        requestedSemesterNumber >
          batch.totalSemesters
      ) {

        return res.status(400).json({
          message:
            `This batch supports only ${batch.totalSemesters} semesters`
        });
      }

      resolvedBatchId = batch.id;

    } else {

      // --------------------------------------
      // RESOLVE PROGRAM
      // --------------------------------------

      if (!isValidObjectId(classId)) {

        return res.status(400).json({
          message: 'Valid program ID is required'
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
          message: 'Program not found'
        });
      }

      // Require an explicit batch year
      // when the program has multiple batches.
      //
      // This prevents generating or modifying
      // the wrong academic cohort.

      let year = requestedAdmissionYear;

      if (year === null) {

        const existingBatches =
          await prisma.batch.findMany({
            where: {
              classId
            },

            select: {
              admissionYear: true
            },

            take: 2
          });

        if (existingBatches.length > 1) {

          return res.status(400).json({
            message:
              'This program has multiple academic batches. Please select a batch or admission year.'
          });
        }

        year =
          existingBatches[0]?.admissionYear ??
          Math.max(
            getCurrentAcademicYear(),
            program.academicStartYear ??
              getCurrentAcademicYear()
          );
      }

      if (!isValidAdmissionYear(year)) {

        return res.status(400).json({
          message: 'Invalid admission year'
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

      let maximumSemesters: number;

      if (existingBatch) {

        // Preserve the existing batch's
        // original course duration.

        maximumSemesters =
          existingBatch.totalSemesters;

      } else {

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
          program.academicStartYear !== null &&
          year < program.academicStartYear
        ) {

          return res.status(400).json({
            message:
              'Admission year cannot be before the program starting year'
          });
        }

        maximumSemesters =
          duration * 2;
      }

      if (
        requestedSemesterNumber !== null &&
        requestedSemesterNumber >
          maximumSemesters
      ) {

        return res.status(400).json({
          message:
            `This academic batch supports only ${maximumSemesters} semesters`
        });
      }

      // Create the academic batch if missing.
      // The service also generates its semesters.

      const batchResult =
        await ensureAcademicBatch(
          classId,
          year
        );

      resolvedBatchId =
        batchResult.batchId;
    }

    // --------------------------------------
    // GENERATE OR REPAIR ALL SEMESTERS
    // --------------------------------------

    // This operation is idempotent.
    // Existing semester records are preserved.

    await ensureBatchSemesters(
      resolvedBatchId
    );

    const batch =
      await prisma.batch.findUnique({
        where: {
          id: resolvedBatchId
        },

        include: {
          class: {
            select: {
              id: true,
              name: true
            }
          }
        }
      });

    if (!batch) {

      return res.status(404).json({
        message: 'Academic batch not found'
      });
    }

    // --------------------------------------
    // FETCH GENERATED SEMESTERS
    // --------------------------------------

    const semesters =
      await prisma.semester.findMany({
        where: {
          batchId: resolvedBatchId
        },

        include: semesterInclude,

        orderBy: {
          semesterNumber: 'asc'
        }
      });

    const referenceDate = new Date();

    const formattedSemesters =
      semesters.map(
        semester =>
          formatSemester(
            semester,
            referenceDate
          )
      );

    const currentSemester =
      formattedSemesters.find(
        semester =>
          semester.isCurrentSemester
      ) || null;

    // --------------------------------------
    // RETURN REQUESTED SEMESTER
    // --------------------------------------

    if (requestedSemesterNumber !== null) {

      const selectedSemester =
        formattedSemesters.find(
          semester =>
            semester.semesterNumber ===
            requestedSemesterNumber
        );

      if (!selectedSemester) {

        return res.status(500).json({
          message:
            'Requested semester could not be initialized'
        });
      }

      return res.status(200).json({

        ...selectedSemester,

        message:
          'Semester initialized successfully',

        batchSemesters:
          formattedSemesters
      });
    }

    // --------------------------------------
    // RETURN COMPLETE BATCH SCHEDULE
    // --------------------------------------

    return res.status(200).json({

      message:
        'Academic batch semesters initialized successfully',

      batchId: batch.id,

      batchName: batch.name,

      classId: batch.classId,

      programName: batch.class.name,

      admissionYear: batch.admissionYear,

      durationYears: batch.durationYears,

      totalSemesters: batch.totalSemesters,

      startDate: batch.startDate,

      endDate: batch.endDate,

      status: calculateAcademicStatus(
        batch.startDate,
        batch.endDate,
        referenceDate
      ),

      currentSemesterNumber:
        currentSemester?.semesterNumber ??
        null,

      currentSemester,

      semesters: formattedSemesters
    });

  } catch (error) {

    console.error(
      'Initialize Semester Error:',
      error
    );

    return res.status(500).json({
      message:
        'Failed to initialize academic semesters'
    });
  }
};

// --------------------------------------
// GET SEMESTERS BY BATCH
// GET /api/semesters/batch/:batchId
// --------------------------------------

export const getSemestersByBatch = async (
  req: Request,
  res: Response
) => {

  try {

    const { batchId } = req.params;

    if (!isValidObjectId(batchId)) {

      return res.status(400).json({
        message: 'Invalid academic batch ID'
      });
    }

    const batch =
      await prisma.batch.findUnique({
        where: {
          id: batchId
        },

        include: {
          class: {
            select: {
              id: true,
              name: true
            }
          }
        }
      });

    if (!batch) {

      return res.status(404).json({
        message: 'Academic batch not found'
      });
    }

    const semesters =
      await prisma.semester.findMany({
        where: {
          batchId
        },

        include: semesterInclude,

        orderBy: {
          semesterNumber: 'asc'
        }
      });

    const referenceDate = new Date();

    const formattedSemesters =
      semesters.map(
        semester =>
          formatSemester(
            semester,
            referenceDate
          )
      );

    const currentSemester =
      formattedSemesters.find(
        semester =>
          semester.isCurrentSemester
      ) || null;

    return res.status(200).json({

      batchId: batch.id,

      batchName: batch.name,

      classId: batch.classId,

      programName: batch.class.name,

      admissionYear: batch.admissionYear,

      durationYears: batch.durationYears,

      totalSemesters: batch.totalSemesters,

      createdSemesters:
        formattedSemesters.length,

      completedSemesters:
        formattedSemesters.filter(
          semester =>
            semester.status === 'COMPLETED'
        ).length,

      status: calculateAcademicStatus(
        batch.startDate,
        batch.endDate,
        referenceDate
      ),

      currentSemesterNumber:
        currentSemester?.semesterNumber ??
        null,

      currentSemester,

      semesters: formattedSemesters
    });

  } catch (error) {

    console.error(
      'Get Batch Semesters Error:',
      error
    );

    return res.status(500).json({
      message:
        'Failed to fetch batch semesters'
    });
  }
};

// --------------------------------------
// GET ACTIVE SEMESTERS
// GET /api/semesters/active
// --------------------------------------

export const getActiveSemesters = async (
  req: Request,
  res: Response
) => {

  try {

    const { classId, batchId } = req.query;

    const referenceDate = new Date();

    const today =
      getCurrentAcademicDate(referenceDate);

    const where: Prisma.SemesterWhereInput = {

      batchId: {
        not: null,
        isSet: true
      },

      startDate: {
        lte: today
      },

      endDate: {
        gte: today
      }
    };

    if (classId !== undefined) {

      if (!isValidObjectId(classId)) {

        return res.status(400).json({
          message: 'Invalid program ID'
        });
      }

      where.classId = classId;
    }

    if (batchId !== undefined) {

      if (!isValidObjectId(batchId)) {

        return res.status(400).json({
          message: 'Invalid academic batch ID'
        });
      }

      where.batchId = batchId;
    }

    const semesters =
      await prisma.semester.findMany({
        where,

        include: semesterInclude,

        orderBy: {
          semesterNumber: 'asc'
        }
      });

    const activeSemesters =
      semesters
        .map(
          semester =>
            formatSemester(
              semester,
              referenceDate
            )
        )
        .filter(
          semester =>
            semester.isCurrentSemester
        );

    return res.status(200).json(
      activeSemesters
    );

  } catch (error) {

    console.error(
      'Get Active Semesters Error:',
      error
    );

    return res.status(500).json({
      message:
        'Failed to fetch active semesters'
    });
  }
};

// --------------------------------------
// DELETE SEMESTER
// DELETE /api/semesters/:id
// --------------------------------------

export const deleteSemester = async (
  req: Request,
  res: Response
) => {

  try {

    const { id } = req.params;

    if (!isValidObjectId(id)) {

      return res.status(400).json({
        message: 'Invalid semester ID'
      });
    }

    const semester =
      await prisma.semester.findUnique({
        where: {
          id
        },

        include: {
          _count: {
            select: {
              subjects: true,
              exams: true
            }
          }
        }
      });

    if (!semester) {

      return res.status(404).json({
        message: 'Semester not found'
      });
    }

    // --------------------------------------
    // PROTECT BATCH SEMESTERS
    // --------------------------------------

    // Automatically generated semesters
    // cannot be manually deleted.
    //
    // Otherwise the academic scheduler
    // would recreate the missing semester.

    if (
      semester.batchId ||
      semester.generationKey
    ) {

      const message =
        'Academic batch semesters cannot be deleted individually. They are managed automatically by the academic schedule.';

      return res.status(409).json({
        message,
        error: message
      });
    }

    // --------------------------------------
    // PROTECT RELATED ACADEMIC RECORDS
    // --------------------------------------

    const linkedRecords: string[] = [];

    if (semester._count.subjects > 0) {

      linkedRecords.push(
        `${semester._count.subjects} subjects`
      );
    }

    if (semester._count.exams > 0) {

      linkedRecords.push(
        `${semester._count.exams} exams`
      );
    }

    if (linkedRecords.length > 0) {

      const message =
        `Cannot delete ${semester.name}. ` +
        `This semester contains ${linkedRecords.join(', ')}.`;

      return res.status(409).json({

        message,

        error: message,

        linkedRecords
      });
    }

    // --------------------------------------
    // PROTECT HISTORICAL SEMESTERS
    // --------------------------------------

    // Scheduled legacy semesters should
    // be migrated rather than deleted.

    if (
      semester.startDate ||
      semester.endDate
    ) {

      const message =
        'Scheduled legacy semesters must be migrated to their correct academic batch before removal.';

      return res.status(409).json({
        message,
        error: message
      });
    }

    // --------------------------------------
    // DELETE EMPTY UNSCHEDULED LEGACY RECORD
    // --------------------------------------

    await prisma.semester.delete({
      where: {
        id
      }
    });

    return res.status(200).json({
      message: 'Semester deleted successfully'
    });

  } catch (error) {

    console.error(
      'Delete Semester Error:',
      error
    );

    return res.status(500).json({

      message: 'Failed to delete semester',

      error: 'Failed to delete semester'
    });
  }
};