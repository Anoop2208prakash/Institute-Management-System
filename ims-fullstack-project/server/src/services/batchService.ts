// server/src/services/batchService.ts

import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';

// --------------------------------------
// TYPES & INTERFACES
// --------------------------------------

export type AcademicStatus =
  | 'UPCOMING'
  | 'ACTIVE'
  | 'COMPLETED';

interface AcademicDates {
  startDate: Date;
  endDate: Date;
}

interface SemesterSchedule extends AcademicDates {
  semesterNumber: number;
  name: string;
  status: AcademicStatus;
}

interface BatchGenerationResult {
  classId: string;
  programName: string;
  batchId: string;
  admissionYear: number;
  totalSemesters: number;
  status: AcademicStatus;
}

// --------------------------------------
// ACADEMIC CONFIGURATION
// --------------------------------------

const ACADEMIC_START_MONTH = 7; // August
const SEMESTER_DURATION_MONTHS = 6;
const SEMESTERS_PER_YEAR = 2;

const MIN_COURSE_DURATION = 1;
const MAX_COURSE_DURATION = 10;

const MIN_ADMISSION_YEAR = 1900;
const MAX_ADMISSION_YEAR = 2100;

const IST_OFFSET = 330 * 60 * 1000;

// --------------------------------------
// VALIDATION HELPERS
// --------------------------------------

const isValidObjectId = (
  id: string
): boolean => {
  return /^[a-fA-F0-9]{24}$/.test(id);
};

const isValidDuration = (
  duration: unknown
): duration is number => {
  return (
    typeof duration === 'number' &&
    Number.isInteger(duration) &&
    duration >= MIN_COURSE_DURATION &&
    duration <= MAX_COURSE_DURATION
  );
};

const isValidAdmissionYear = (
  year: unknown
): year is number => {
  return (
    typeof year === 'number' &&
    Number.isInteger(year) &&
    year >= MIN_ADMISSION_YEAR &&
    year <= MAX_ADMISSION_YEAR
  );
};

// --------------------------------------
// CURRENT INDIAN ACADEMIC DATE
// --------------------------------------

export const getCurrentAcademicDate = (
  date: Date = new Date()
): Date => {
  const indiaTime = new Date(
    date.getTime() + IST_OFFSET
  );

  return new Date(
    Date.UTC(
      indiaTime.getUTCFullYear(),
      indiaTime.getUTCMonth(),
      indiaTime.getUTCDate()
    )
  );
};

// --------------------------------------
// CURRENT ACADEMIC YEAR
// --------------------------------------

// August 2026 - July 2027 = Academic Year 2026
// August 2027 - July 2028 = Academic Year 2027

export const getCurrentAcademicYear = (
  date: Date = new Date()
): number => {
  const academicDate =
    getCurrentAcademicDate(date);

  const year =
    academicDate.getUTCFullYear();

  const month =
    academicDate.getUTCMonth();

  return month >= ACADEMIC_START_MONTH
    ? year
    : year - 1;
};

// --------------------------------------
// CALCULATE ACADEMIC STATUS
// --------------------------------------

export const calculateAcademicStatus = (
  startDate: Date,
  endDate: Date,
  referenceDate: Date = new Date()
): AcademicStatus => {

  const today =
    getCurrentAcademicDate(referenceDate);

  if (today.getTime() < startDate.getTime()) {
    return 'UPCOMING';
  }

  if (today.getTime() > endDate.getTime()) {
    return 'COMPLETED';
  }

  return 'ACTIVE';
};

// --------------------------------------
// CALCULATE BATCH DATES
// --------------------------------------

export const calculateBatchDates = (
  admissionYear: number,
  durationYears: number
): AcademicDates => {

  if (!isValidAdmissionYear(admissionYear)) {
    throw new Error('Invalid admission year');
  }

  if (!isValidDuration(durationYears)) {
    throw new Error('Invalid course duration');
  }

  const startDate = new Date(
    Date.UTC(
      admissionYear,
      ACADEMIC_START_MONTH,
      1
    )
  );

  const endDate = new Date(
    Date.UTC(
      admissionYear + durationYears,
      ACADEMIC_START_MONTH,
      0
    )
  );

  return {
    startDate,
    endDate
  };
};

// --------------------------------------
// CALCULATE SEMESTER DATES
// --------------------------------------

export const calculateSemesterDates = (
  admissionYear: number,
  semesterNumber: number
): AcademicDates => {

  if (!isValidAdmissionYear(admissionYear)) {
    throw new Error('Invalid admission year');
  }

  if (
    !Number.isInteger(semesterNumber) ||
    semesterNumber < 1 ||
    semesterNumber >
      MAX_COURSE_DURATION * SEMESTERS_PER_YEAR
  ) {
    throw new Error('Invalid semester number');
  }

  const monthOffset =
    (semesterNumber - 1) *
    SEMESTER_DURATION_MONTHS;

  const startDate = new Date(
    Date.UTC(
      admissionYear,
      ACADEMIC_START_MONTH + monthOffset,
      1
    )
  );

  const endDate = new Date(
    Date.UTC(
      admissionYear,
      ACADEMIC_START_MONTH +
        monthOffset +
        SEMESTER_DURATION_MONTHS,
      0
    )
  );

  return {
    startDate,
    endDate
  };
};

// --------------------------------------
// GENERATE COMPLETE SEMESTER SCHEDULE
// --------------------------------------

export const generateSemesterSchedule = (
  admissionYear: number,
  durationYears: number,
  referenceDate: Date = new Date()
): SemesterSchedule[] => {

  if (!isValidDuration(durationYears)) {
    throw new Error('Invalid course duration');
  }

  const totalSemesters =
    durationYears * SEMESTERS_PER_YEAR;

  return Array.from(
    { length: totalSemesters },
    (_, index) => {

      const semesterNumber = index + 1;

      const {
        startDate,
        endDate
      } = calculateSemesterDates(
        admissionYear,
        semesterNumber
      );

      return {
        semesterNumber,

        name: `Semester ${semesterNumber}`,

        startDate,

        endDate,

        status: calculateAcademicStatus(
          startDate,
          endDate,
          referenceDate
        )
      };
    }
  );
};

// --------------------------------------
// GENERATE DETERMINISTIC MONGODB OBJECT ID
// --------------------------------------

// MongoDB guarantees uniqueness of _id.
//
// Using a deterministic ID ensures that concurrent
// requests cannot generate two new semesters for
// the same batch and semester number.
//
// Existing semester IDs are never replaced.

const generateSemesterObjectId = (
  batchId: string,
  semesterNumber: number
): string => {

  return createHash('sha256')
    .update(
      `academic-semester:${batchId}:${semesterNumber}`
    )
    .digest('hex')
    .substring(0, 24);
};

// --------------------------------------
// CHECK DUPLICATE KEY ERROR
// --------------------------------------

const isDuplicateKeyError = (
  error: unknown
): boolean => {

  return (
    error instanceof
      Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
};

// --------------------------------------
// ENSURE BATCH SEMESTERS EXIST
// --------------------------------------

export const ensureBatchSemesters = async (
  batchId: string
) => {

  if (!isValidObjectId(batchId)) {
    throw new Error('Invalid batch ID');
  }

  const batch = await prisma.batch.findUnique({
    where: {
      id: batchId
    }
  });

  if (!batch) {
    throw new Error('Academic batch not found');
  }

  const schedule = generateSemesterSchedule(
    batch.admissionYear,
    batch.durationYears
  );

  const existingSemesters =
    await prisma.semester.findMany({
      where: {
        batchId: batch.id
      }
    });

  const existingNumbers = new Set<number>();

  // Validate existing batch records before generation.

  for (const semester of existingSemesters) {

    const number = semester.semesterNumber;

    if (
      typeof number !== 'number' ||
      !Number.isInteger(number) ||
      number < 1 ||
      number > schedule.length
    ) {
      throw new Error(
        `Invalid semester record in batch ${batch.name}`
      );
    }

    if (existingNumbers.has(number)) {
      throw new Error(
        `Duplicate Semester ${number} found in ${batch.name}`
      );
    }

    if (semester.classId !== batch.classId) {
      throw new Error(
        `Semester program does not match batch ${batch.name}`
      );
    }

    existingNumbers.add(number);
  }

  // Create missing semesters and update statuses.

  for (const semester of schedule) {

    const existingSemester =
      existingSemesters.find(
        item =>
          item.semesterNumber ===
          semester.semesterNumber
      );

    if (existingSemester) {

      const startDate =
        existingSemester.startDate ??
        semester.startDate;

      const endDate =
        existingSemester.endDate ??
        semester.endDate;

      const status = calculateAcademicStatus(
        startDate,
        endDate
      );

      // Preserve existing dates and relationships.
      // Only fill missing dates and refresh status.

      if (
        !existingSemester.startDate ||
        !existingSemester.endDate ||
        existingSemester.status !== status
      ) {

        await prisma.semester.update({
          where: {
            id: existingSemester.id
          },

          data: {
            startDate,
            endDate,
            status
          }
        });
      }

      continue;
    }

    const semesterId =
      generateSemesterObjectId(
        batch.id,
        semester.semesterNumber
      );

    const generationKey =
      `${batch.id}:${semester.semesterNumber}`;

    try {

      await prisma.semester.create({
        data: {
          id: semesterId,

          name: semester.name,

          semesterNumber:
            semester.semesterNumber,

          startDate: semester.startDate,

          endDate: semester.endDate,

          status: semester.status,

          classId: batch.classId,

          batchId: batch.id,

          generationKey
        }
      });

    } catch (error) {

      if (!isDuplicateKeyError(error)) {
        throw error;
      }

      // Another request may have created the
      // same semester concurrently.

      const concurrentSemester =
        await prisma.semester.findUnique({
          where: {
            id: semesterId
          }
        });

      if (
        !concurrentSemester ||
        concurrentSemester.batchId !== batch.id ||
        concurrentSemester.classId !== batch.classId ||
        concurrentSemester.semesterNumber !==
          semester.semesterNumber
      ) {
        throw error;
      }
    }
  }

  return prisma.semester.findMany({
    where: {
      batchId: batch.id
    },

    orderBy: {
      semesterNumber: 'asc'
    }
  });
};

// --------------------------------------
// CREATE OR GET ACADEMIC BATCH
// --------------------------------------

export const ensureAcademicBatch = async (
  classId: string,
  admissionYear: number
): Promise<BatchGenerationResult> => {

  if (!isValidObjectId(classId)) {
    throw new Error('Invalid program ID');
  }

  if (!isValidAdmissionYear(admissionYear)) {
    throw new Error('Invalid admission year');
  }

  const program = await prisma.class.findUnique({
    where: {
      id: classId
    }
  });

  if (!program) {
    throw new Error('Program not found');
  }

  // First check whether the batch already exists.
  // Existing batches retain their original duration.

  let batch = await prisma.batch.findUnique({
    where: {
      classId_admissionYear: {
        classId,
        admissionYear
      }
    }
  });

  if (!batch) {

    if (!isValidDuration(program.durationYears)) {
      throw new Error(
        `Please configure the course duration for ${program.name}`
      );
    }

    if (
      program.academicStartYear &&
      admissionYear < program.academicStartYear
    ) {
      throw new Error(
        'Admission year cannot be before the program starting year'
      );
    }

    const durationYears =
      program.durationYears;

    const totalSemesters =
      durationYears * SEMESTERS_PER_YEAR;

    const {
      startDate,
      endDate
    } = calculateBatchDates(
      admissionYear,
      durationYears
    );

    const batchName =
      `${program.name} ${admissionYear}-` +
      `${admissionYear + durationYears}`;

    const status = calculateAcademicStatus(
      startDate,
      endDate
    );

    try {

      batch = await prisma.batch.create({
        data: {
          name: batchName,

          admissionYear,

          durationYears,

          totalSemesters,

          startDate,

          endDate,

          status,

          classId
        }
      });

    } catch (error) {

      if (!isDuplicateKeyError(error)) {
        throw error;
      }

      // Another request may have already
      // generated this academic batch.

      batch = await prisma.batch.findUnique({
        where: {
          classId_admissionYear: {
            classId,
            admissionYear
          }
        }
      });

      if (!batch) {
        throw error;
      }
    }
  }

  if (!batch) {
    throw new Error(
      'Failed to initialize academic batch'
    );
  }

  // Automatically refresh batch status.

  const updatedStatus =
    calculateAcademicStatus(
      batch.startDate,
      batch.endDate
    );

  if (batch.status !== updatedStatus) {

    batch = await prisma.batch.update({
      where: {
        id: batch.id
      },

      data: {
        status: updatedStatus
      }
    });
  }

  // Automatically generate all missing semesters.

  await ensureBatchSemesters(batch.id);

  return {
    classId: program.id,

    programName: program.name,

    batchId: batch.id,

    admissionYear: batch.admissionYear,

    totalSemesters: batch.totalSemesters,

    status: updatedStatus
  };
};

// --------------------------------------
// GENERATE CURRENT YEAR BATCH FOR A PROGRAM
// --------------------------------------

export const ensureCurrentAcademicBatch = async (
  classId: string
) => {

  const academicYear =
    getCurrentAcademicYear();

  return ensureAcademicBatch(
    classId,
    academicYear
  );
};

// --------------------------------------
// GENERATE UPCOMING ADMISSION BATCH
// --------------------------------------

// Allows advance admissions before August.

export const ensureUpcomingAcademicBatch = async (
  classId: string
) => {

  const upcomingYear =
    getCurrentAcademicYear() + 1;

  return ensureAcademicBatch(
    classId,
    upcomingYear
  );
};

// --------------------------------------
// REFRESH ALL ACADEMIC STATUSES
// --------------------------------------

export const refreshAcademicStatuses = async () => {

  const today =
    getCurrentAcademicDate();

  // --------------------------------------
  // UPDATE BATCH STATUSES
  // --------------------------------------

  const [
    upcomingBatches,
    activeBatches,
    completedBatches
  ] = await Promise.all([

    prisma.batch.updateMany({
      where: {
        startDate: {
          gt: today
        },

        status: {
          not: 'UPCOMING'
        }
      },

      data: {
        status: 'UPCOMING'
      }
    }),

    prisma.batch.updateMany({
      where: {
        startDate: {
          lte: today
        },

        endDate: {
          gte: today
        },

        status: {
          not: 'ACTIVE'
        }
      },

      data: {
        status: 'ACTIVE'
      }
    }),

    prisma.batch.updateMany({
      where: {
        endDate: {
          lt: today
        },

        status: {
          not: 'COMPLETED'
        }
      },

      data: {
        status: 'COMPLETED'
      }
    })
  ]);

  // --------------------------------------
  // UPDATE SEMESTER STATUSES
  // --------------------------------------

  const [
    upcomingSemesters,
    activeSemesters,
    completedSemesters
  ] = await Promise.all([

    prisma.semester.updateMany({
      where: {
        batchId: {
          not: null
        },

        startDate: {
          gt: today
        },

        endDate: {
          not: null
        },

        status: {
          not: 'UPCOMING'
        }
      },

      data: {
        status: 'UPCOMING'
      }
    }),

    prisma.semester.updateMany({
      where: {
        batchId: {
          not: null
        },

        startDate: {
          lte: today
        },

        endDate: {
          gte: today
        },

        status: {
          not: 'ACTIVE'
        }
      },

      data: {
        status: 'ACTIVE'
      }
    }),

    prisma.semester.updateMany({
      where: {
        batchId: {
          not: null
        },

        startDate: {
          not: null
        },

        endDate: {
          lt: today
        },

        status: {
          not: 'COMPLETED'
        }
      },

      data: {
        status: 'COMPLETED'
      }
    })
  ]);

  return {
    batchesUpdated:
      upcomingBatches.count +
      activeBatches.count +
      completedBatches.count,

    semestersUpdated:
      upcomingSemesters.count +
      activeSemesters.count +
      completedSemesters.count
  };
};

// --------------------------------------
// GET CURRENT SEMESTER FOR A BATCH
// --------------------------------------

export const getCurrentBatchSemester = async (
  batchId: string
) => {

  if (!isValidObjectId(batchId)) {
    throw new Error('Invalid batch ID');
  }

  const batch = await prisma.batch.findUnique({
    where: {
      id: batchId
    },

    include: {
      class: true
    }
  });

  if (!batch) {
    throw new Error('Academic batch not found');
  }

  const batchStatus =
    calculateAcademicStatus(
      batch.startDate,
      batch.endDate
    );

  const semesters =
    await ensureBatchSemesters(batch.id);

  const currentSemester =
    semesters.find(semester => {

      if (
        !semester.startDate ||
        !semester.endDate
      ) {
        return false;
      }

      return calculateAcademicStatus(
        semester.startDate,
        semester.endDate
      ) === 'ACTIVE';

    }) || null;

  return {
    batchId: batch.id,

    batchName: batch.name,

    programId: batch.classId,

    programName: batch.class.name,

    admissionYear: batch.admissionYear,

    durationYears: batch.durationYears,

    totalSemesters: batch.totalSemesters,

    status: batchStatus,

    currentSemesterNumber:
      currentSemester?.semesterNumber ?? null,

    currentSemester,

    isCoursePeriodCompleted:
      batchStatus === 'COMPLETED'
  };
};

// --------------------------------------
// GET STUDENT CURRENT SEMESTER
// --------------------------------------

export const getStudentCurrentSemester = async (
  studentId: string
) => {

  if (!isValidObjectId(studentId)) {
    throw new Error('Invalid student ID');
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
      }
    }
  });

  if (!student) {
    throw new Error('Student not found');
  }

  if (!student.batchId) {

    return {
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
    };
  }

  const academicDetails =
    await getCurrentBatchSemester(
      student.batchId
    );

  if (
    academicDetails.programId !== student.classId
  ) {
    throw new Error(
      'Student program does not match assigned batch'
    );
  }

  return {
    studentId: student.id,

    studentName: student.fullName,

    admissionNo: student.admissionNo,

    ...academicDetails
  };
};

// --------------------------------------
// AUTOMATIC STUDENT BATCH ASSIGNMENT
// --------------------------------------

export const assignStudentToBatch = async (
  studentId: string,
  admissionYear: number
) => {

  if (!isValidObjectId(studentId)) {
    throw new Error('Invalid student ID');
  }

  if (!isValidAdmissionYear(admissionYear)) {
    throw new Error('Invalid admission year');
  }

  const student = await prisma.student.findUnique({
    where: {
      id: studentId
    },

    select: {
      id: true,
      classId: true,
      batchId: true,
      admissionYear: true
    }
  });

  if (!student) {
    throw new Error('Student not found');
  }

  const batch = await ensureAcademicBatch(
    student.classId,
    admissionYear
  );

  // Prevent accidental reassignment of an
  // existing student to a different batch.

  if (
    student.batchId &&
    student.batchId !== batch.batchId
  ) {
    throw new Error(
      'Student is already assigned to another academic batch'
    );
  }

  // Conditional update prevents concurrent
  // requests from assigning different batches.

  const updated = await prisma.student.updateMany({
    where: {
      id: student.id,

      classId: student.classId,

      OR: [
        {
          batchId: null
        },
        {
          batchId: {
            isSet: false
          }
        },
        {
          batchId: batch.batchId
        }
      ]
    },

    data: {
      batchId: batch.batchId,

      admissionYear
    }
  });

  if (updated.count === 0) {
    throw new Error(
      'Student batch assignment changed. Please try again.'
    );
  }

  return prisma.student.findUnique({
    where: {
      id: student.id
    },

    include: {
      class: true,
      batch: true
    }
  });
};

// --------------------------------------
// AUTOMATIC YEARLY BATCH SYNCHRONIZATION
// --------------------------------------

export const syncAcademicBatches = async () => {

  const currentAcademicYear =
    getCurrentAcademicYear();

  const programs = await prisma.class.findMany({
    where: {
      autoCreateBatches: true
    },

    select: {
      id: true,
      name: true,
      durationYears: true,
      academicStartYear: true
    }
  });

  const generatedBatches:
    BatchGenerationResult[] = [];

  const skippedPrograms: {
    classId: string;
    programName: string;
    reason: string;
  }[] = [];

  const errors: {
    classId: string;
    programName: string;
    admissionYear: number;
    message: string;
  }[] = [];

  for (const program of programs) {

    if (!isValidDuration(program.durationYears)) {

      skippedPrograms.push({
        classId: program.id,

        programName: program.name,

        reason: 'Course duration not configured'
      });

      continue;
    }

    if (
      program.academicStartYear &&
      program.academicStartYear >
        currentAcademicYear
    ) {

      skippedPrograms.push({
        classId: program.id,

        programName: program.name,

        reason: 'Program has not started yet'
      });

      continue;
    }

    // Generate missing yearly batches from the
    // configured program start year.
    //
    // If no start year is configured, generate
    // only the current academic year's batch.

    const firstAcademicYear =
      isValidAdmissionYear(
        program.academicStartYear
      )
        ? program.academicStartYear
        : currentAcademicYear;

    for (
      let year = firstAcademicYear;
      year <= currentAcademicYear;
      year++
    ) {

      try {

        const batch =
          await ensureAcademicBatch(
            program.id,
            year
          );

        generatedBatches.push(batch);

      } catch (error) {

        errors.push({
          classId: program.id,

          programName: program.name,

          admissionYear: year,

          message:
            error instanceof Error
              ? error.message
              : 'Failed to synchronize batch'
        });

        console.error(
          `Academic batch sync failed: ` +
          `${program.name} - ${year}`,
          error
        );
      }
    }
  }

  const statusUpdates =
    await refreshAcademicStatuses();

  return {
    academicYear: currentAcademicYear,

    totalPrograms: programs.length,

    synchronizedBatches:
      generatedBatches.length,

    batches: generatedBatches,

    skippedPrograms,

    errors,

    ...statusUpdates
  };
};

// --------------------------------------
// ACADEMIC SYNCHRONIZATION LOCK
// --------------------------------------

// Prevent multiple synchronization processes
// from running simultaneously in the same
// Node.js server process.

let activeSync:
  ReturnType<typeof syncAcademicBatches> |
  null = null;

export const runAcademicSync = async () => {

  if (activeSync) {
    return activeSync;
  }

  activeSync = syncAcademicBatches();

  try {

    return await activeSync;

  } finally {

    activeSync = null;
  }
};

// --------------------------------------
// AUTOMATIC BACKGROUND SCHEDULER
// --------------------------------------

let scheduler:
  ReturnType<typeof setInterval> |
  null = null;

export const startAcademicScheduler = (
  intervalMinutes: number = 60
): void => {

  if (scheduler) {
    return;
  }

  if (
    !Number.isFinite(intervalMinutes) ||
    intervalMinutes < 1
  ) {
    throw new Error(
      'Invalid academic scheduler interval'
    );
  }

  const executeSync = async () => {

    try {

      const result = await runAcademicSync();

      console.log(
        '[Academic Scheduler] Synchronization completed',
        {
          academicYear: result.academicYear,

          synchronizedBatches:
            result.synchronizedBatches,

          batchesUpdated:
            result.batchesUpdated,

          semestersUpdated:
            result.semestersUpdated,

          errors: result.errors.length
        }
      );

    } catch (error) {

      console.error(
        '[Academic Scheduler] Synchronization failed',
        error
      );
    }
  };

  // Run immediately when the server starts.

  void executeSync();

  // Continue checking at the configured interval.

  scheduler = setInterval(
    () => {
      void executeSync();
    },

    intervalMinutes * 60 * 1000
  );

  // Allow the Node.js process to exit normally.

  scheduler.unref();

  console.log(
    `[Academic Scheduler] Started. ` +
    `Checking every ${intervalMinutes} minutes.`
  );
};

// --------------------------------------
// STOP BACKGROUND SCHEDULER
// --------------------------------------

export const stopAcademicScheduler = (): void => {

  if (!scheduler) {
    return;
  }

  clearInterval(scheduler);

  scheduler = null;

  console.log(
    '[Academic Scheduler] Stopped'
  );
};