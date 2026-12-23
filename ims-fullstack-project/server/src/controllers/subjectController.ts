// server/src/controllers/subjectController.ts

import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';

// --------------------------------------
// HELPER FUNCTIONS
// --------------------------------------

const isValidObjectId = (id: unknown): id is string => {
  return (
    typeof id === 'string' &&
    /^[a-fA-F0-9]{24}$/.test(id)
  );
};

const getUniqueIds = (
  ids: (string | null | undefined)[]
): string[] => {
  return Array.from(
    new Set(ids.filter(isValidObjectId))
  );
};

// --------------------------------------
// GET ALL SUBJECTS
// --------------------------------------

export const getSubjects = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {

    const {
      classId,
      semesterId,
      batchId
    } = req.query;

    // Validate optional filters.

    if (
      classId !== undefined &&
      !isValidObjectId(classId)
    ) {
      res.status(400).json({
        message: 'Invalid program ID'
      });
      return;
    }

    if (
      semesterId !== undefined &&
      !isValidObjectId(semesterId)
    ) {
      res.status(400).json({
        message: 'Invalid semester ID'
      });
      return;
    }

    if (
      batchId !== undefined &&
      !isValidObjectId(batchId)
    ) {
      res.status(400).json({
        message: 'Invalid academic batch ID'
      });
      return;
    }

    const where: Prisma.SubjectWhereInput = {};

    if (typeof classId === 'string') {
      where.classId = classId;
    }

    if (typeof semesterId === 'string') {
      where.semesterId = semesterId;
    }

    // Filter subjects by academic batch.

    if (typeof batchId === 'string') {

      const batch = await prisma.batch.findUnique({
        where: {
          id: batchId
        },
        select: {
          id: true,
          classId: true
        }
      });

      if (!batch) {
        res.status(404).json({
          message: 'Academic batch not found'
        });
        return;
      }

      if (
        typeof classId === 'string' &&
        classId !== batch.classId
      ) {
        res.status(400).json({
          message: 'Academic batch does not belong to the selected program'
        });
        return;
      }

      where.classId = batch.classId;

      const batchSemesters = await prisma.semester.findMany({
        where: {
          batchId: batch.id,
          classId: batch.classId
        },
        select: {
          id: true
        }
      });

      const semesterIds = batchSemesters.map(
        semester => semester.id
      );

      if (typeof semesterId === 'string') {

        if (!semesterIds.includes(semesterId)) {
          res.status(400).json({
            message: 'Semester does not belong to the selected academic batch'
          });
          return;
        }

      } else {

        // Include batch-specific subjects and
        // general subjects belonging to the program.

        where.OR = [
          {
            semesterId: {
              in: semesterIds
            }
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
      }
    }

    // IMPORTANT:
    // Fetch subject scalar fields without required
    // relational includes to avoid inconsistent
    // query result errors from missing relationships.

    const subjects = await prisma.subject.findMany({
      where,

      select: {
        id: true,
        name: true,
        code: true,
        classId: true,
        teacherId: true,
        semesterId: true
      },

      orderBy: {
        name: 'asc'
      }
    });

    if (subjects.length === 0) {
      res.json([]);
      return;
    }

    // --------------------------------------
    // COLLECT RELATED RECORD IDS
    // --------------------------------------

    const classIds = getUniqueIds(
      subjects.map(subject => subject.classId)
    );

    const teacherIds = getUniqueIds(
      subjects.map(subject => subject.teacherId)
    );

    const semesterIds = getUniqueIds(
      subjects.map(subject => subject.semesterId)
    );

    // --------------------------------------
    // FETCH RELATED RECORDS SEPARATELY
    // --------------------------------------

    const [
      classes,
      teachers,
      semesters
    ] = await Promise.all([

      prisma.class.findMany({
        where: {
          id: {
            in: classIds
          }
        },

        select: {
          id: true,
          name: true
        }
      }),

      prisma.teacher.findMany({
        where: {
          id: {
            in: teacherIds
          }
        },

        select: {
          id: true,
          fullName: true,
          userId: true
        }
      }),

      prisma.semester.findMany({
        where: {
          id: {
            in: semesterIds
          }
        },

        select: {
          id: true,
          name: true,
          classId: true,
          batchId: true,
          semesterNumber: true,
          startDate: true,
          endDate: true,
          status: true
        }
      })

    ]);

    // --------------------------------------
    // FETCH TEACHER AVATARS AND BATCHES
    // --------------------------------------

    const teacherUserIds = getUniqueIds(
      teachers.map(teacher => teacher.userId)
    );

    const batchIds = getUniqueIds(
      semesters.map(semester => semester.batchId)
    );

    const [
      teacherUsers,
      academicBatches
    ] = await Promise.all([

      prisma.user.findMany({
        where: {
          id: {
            in: teacherUserIds
          }
        },

        select: {
          id: true,
          avatar: true
        }
      }),

      prisma.batch.findMany({
        where: {
          id: {
            in: batchIds
          }
        },

        select: {
          id: true,
          name: true,
          classId: true,
          admissionYear: true,
          durationYears: true
        }
      })

    ]);

    // --------------------------------------
    // CREATE LOOKUP MAPS
    // --------------------------------------

    const classMap = new Map(
      classes.map(item => [item.id, item])
    );

    const teacherMap = new Map(
      teachers.map(item => [item.id, item])
    );

    const semesterMap = new Map(
      semesters.map(item => [item.id, item])
    );

    const userMap = new Map(
      teacherUsers.map(item => [item.id, item])
    );

    const batchMap = new Map(
      academicBatches.map(item => [item.id, item])
    );

    // --------------------------------------
    // FORMAT SUBJECT RESPONSE
    // --------------------------------------

    const formatted = subjects.map(subject => {

      const program = classMap.get(
        subject.classId
      );

      const teacher = subject.teacherId

        ? teacherMap.get(subject.teacherId)

        : undefined;

      const teacherUser = teacher

        ? userMap.get(teacher.userId)

        : undefined;

      const semester = subject.semesterId

        ? semesterMap.get(subject.semesterId)

        : undefined;

      const batch = semester?.batchId

        ? batchMap.get(semester.batchId)

        : undefined;

      // Detect broken academic relationships.

      const hasMissingProgram = !program;

      const hasMissingTeacher = Boolean(
        subject.teacherId && !teacher
      );

      const hasMissingTeacherUser = Boolean(
        teacher && !teacherUser
      );

      const hasMissingSemester = Boolean(
        subject.semesterId && !semester
      );

      const hasInvalidSemesterProgram = Boolean(
        semester &&
        semester.classId !== subject.classId
      );

      const hasMissingBatch = Boolean(
        semester?.batchId && !batch
      );

      const hasInvalidBatchProgram = Boolean(
        batch &&
        batch.classId !== subject.classId
      );

      const requiresMigration =

        hasMissingProgram ||
        hasMissingTeacher ||
        hasMissingTeacherUser ||
        hasMissingSemester ||
        hasInvalidSemesterProgram ||
        hasMissingBatch ||
        hasInvalidBatchProgram ||
        Boolean(semester && !semester.batchId);

      if (
        hasMissingProgram ||
        hasMissingTeacher ||
        hasMissingTeacherUser ||
        hasMissingSemester ||
        hasInvalidSemesterProgram ||
        hasMissingBatch ||
        hasInvalidBatchProgram
      ) {

        console.warn(
          '[Subject Relationship Warning]',
          {
            subjectId: subject.id,
            subjectName: subject.name,
            classId: subject.classId,
            teacherId: subject.teacherId,
            semesterId: subject.semesterId,

            hasMissingProgram,
            hasMissingTeacher,
            hasMissingTeacherUser,
            hasMissingSemester,
            hasInvalidSemesterProgram,
            hasMissingBatch,
            hasInvalidBatchProgram
          }
        );
      }

      return {

        // Existing response fields.

        id: subject.id,

        name: subject.name,

        code: subject.code,

        classId: subject.classId,

        semesterId: subject.semesterId,

        className:
          program?.name || 'Unassigned',

        teacherName:
          teacher?.fullName || 'Unassigned',

        teacherAvatar:
          teacherUser?.avatar || null,

        semesterName:
          semester?.name ||
          (
            subject.semesterId

              ? 'Missing Semester'

              : 'General / All Semesters'
          ),

        // Additional academic batch fields.

        teacherId: subject.teacherId,

        teacherUserId: teacher?.userId || null,

        programId: subject.classId,

        programName:
          program?.name || 'Unassigned',

        batchId: semester?.batchId || null,

        batchName: batch?.name || null,

        admissionYear:
          batch?.admissionYear ?? null,

        completionYear: batch

          ? batch.admissionYear + batch.durationYears

          : null,

        semesterNumber:
          semester?.semesterNumber ?? null,

        semesterStartDate:
          semester?.startDate || null,

        semesterEndDate:
          semester?.endDate || null,

        semesterStatus:
          semester?.status || null,

        // Relationship validation flags.

        hasMissingProgram,

        hasMissingTeacher,

        hasMissingTeacherUser,

        hasMissingSemester,

        hasInvalidSemesterProgram,

        hasMissingBatch,

        hasInvalidBatchProgram,

        requiresMigration

      };
    });

    res.json(formatted);

  } catch (error) {

    console.error(
      'Get Subjects Error:',
      error
    );

    res.status(500).json({
      error: 'Failed to fetch subjects'
    });
  }
};

// --------------------------------------
// CREATE SUBJECT
// --------------------------------------

export const createSubject = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {

    const {
      name,
      code,
      classId,
      teacherId,
      semesterId,
      batchId
    } = req.body;

    const subjectName =
      typeof name === 'string'
        ? name.trim()
        : '';

    const subjectCode =
      typeof code === 'string'
        ? code.trim()
        : '';

    console.log(
      '📝 Creating Subject:',
      {
        name: subjectName,
        code: subjectCode,
        classId,
        teacherId,
        semesterId,
        batchId
      }
    );

    // --------------------------------------
    // VALIDATE REQUIRED FIELDS
    // --------------------------------------

    if (
      !subjectName ||
      !subjectCode ||
      !classId
    ) {

      res.status(400).json({
        message: 'Name, Code, and Class are required.'
      });

      return;
    }

    if (!isValidObjectId(classId)) {

      res.status(400).json({
        message: 'Invalid program ID'
      });

      return;
    }

    // --------------------------------------
    // VALIDATE PROGRAM
    // --------------------------------------

    const program = await prisma.class.findUnique({
      where: {
        id: classId
      },

      select: {
        id: true,
        name: true
      }
    });

    if (!program) {

      res.status(404).json({
        message: 'Selected program does not exist'
      });

      return;
    }

    // --------------------------------------
    // VALIDATE ACADEMIC BATCH
    // --------------------------------------

    let finalBatchId: string | null = null;

    if (batchId) {

      if (!isValidObjectId(batchId)) {

        res.status(400).json({
          message: 'Invalid academic batch ID'
        });

        return;
      }

      const batch = await prisma.batch.findUnique({
        where: {
          id: batchId
        },

        select: {
          id: true,
          classId: true
        }
      });

      if (!batch) {

        res.status(404).json({
          message: 'Academic batch not found'
        });

        return;
      }

      if (batch.classId !== classId) {

        res.status(400).json({
          message: 'Selected academic batch does not belong to this program'
        });

        return;
      }

      finalBatchId = batch.id;
    }

    // --------------------------------------
    // VALIDATE SEMESTER
    // --------------------------------------

    let finalSemesterId: string | null = null;

    if (semesterId) {

      if (!isValidObjectId(semesterId)) {

        res.status(400).json({
          message: 'Invalid semester ID'
        });

        return;
      }

      const semester = await prisma.semester.findUnique({
        where: {
          id: semesterId
        },

        select: {
          id: true,
          name: true,
          classId: true,
          batchId: true
        }
      });

      if (!semester) {

        res.status(404).json({
          message: 'Selected semester does not exist'
        });

        return;
      }

      // Semester must belong to the selected program.

      if (semester.classId !== classId) {

        res.status(400).json({
          message: 'Selected semester does not belong to this program'
        });

        return;
      }

      // Semester must belong to the selected batch.

      if (
        finalBatchId &&
        semester.batchId !== finalBatchId
      ) {

        res.status(400).json({
          message: 'Selected semester does not belong to this academic batch'
        });

        return;
      }

      // Validate the semester's academic batch.

      if (semester.batchId) {

        const semesterBatch =
          await prisma.batch.findUnique({
            where: {
              id: semester.batchId
            },

            select: {
              id: true,
              classId: true
            }
          });

        if (
          !semesterBatch ||
          semesterBatch.classId !== classId
        ) {

          res.status(400).json({
            message: 'Selected semester has an invalid academic batch relationship'
          });

          return;
        }

        finalBatchId = semesterBatch.id;
      }

      finalSemesterId = semester.id;
    }

    // A batch-specific subject must have a semester.
    // General subjects remain program-level subjects.

    if (
      finalBatchId &&
      !finalSemesterId
    ) {

      res.status(400).json({
        message: 'Please select a semester for the academic batch'
      });

      return;
    }

    // --------------------------------------
    // RESOLVE TEACHER PROFILE
    // --------------------------------------

    let finalTeacherId: string | null = null;

    if (teacherId) {

      if (!isValidObjectId(teacherId)) {

        res.status(400).json({
          message: 'Invalid teacher ID'
        });

        return;
      }

      // Support existing frontend User ID format.

      let teacherProfile =
        await prisma.teacher.findUnique({
          where: {
            userId: teacherId
          },

          select: {
            id: true,
            userId: true
          }
        });

      // Also support Teacher profile ID.

      if (!teacherProfile) {

        teacherProfile =
          await prisma.teacher.findUnique({
            where: {
              id: teacherId
            },

            select: {
              id: true,
              userId: true
            }
          });
      }

      if (!teacherProfile) {

        res.status(404).json({
          message: 'Selected teacher does not exist'
        });

        return;
      }

      const teacherUser =
        await prisma.user.findUnique({
          where: {
            id: teacherProfile.userId
          },

          select: {
            id: true
          }
        });

      if (!teacherUser) {

        res.status(400).json({
          message: 'Selected teacher has an invalid user relationship'
        });

        return;
      }

      finalTeacherId = teacherProfile.id;
    }

    // --------------------------------------
    // CREATE SUBJECT
    // --------------------------------------

    const newSubject = await prisma.subject.create({
      data: {

        name: subjectName,

        code: subjectCode,

        classId,

        teacherId: finalTeacherId,

        semesterId: finalSemesterId

      }
    });

    res.status(201).json({
      ...newSubject,
      batchId: finalBatchId
    });

  } catch (error) {

    console.error(
      '❌ Create Subject Error:',
      error
    );

    if (
      error instanceof Prisma.PrismaClientKnownRequestError
    ) {

      if (error.code === 'P2002') {

        res.status(409).json({
          message: 'A subject with the same unique details already exists'
        });

        return;
      }

      if (error.code === 'P2023') {

        res.status(400).json({
          message: 'Invalid database record ID'
        });

        return;
      }
    }

    res.status(500).json({
      error: 'Failed to create subject'
    });
  }
};

// --------------------------------------
// DELETE SUBJECT
// --------------------------------------

export const deleteSubject = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {

    const subjectId = req.params.id;

    if (!isValidObjectId(subjectId)) {

      res.status(400).json({
        message: 'Invalid subject ID'
      });

      return;
    }

    const subject = await prisma.subject.findUnique({
      where: {
        id: subjectId
      },

      select: {
        id: true,
        name: true
      }
    });

    if (!subject) {

      res.status(404).json({
        message: 'Subject not found'
      });

      return;
    }

    await prisma.subject.delete({
      where: {
        id: subjectId
      }
    });

    res.json({
      message: 'Subject deleted'
    });

  } catch (error) {

    console.error(
      'Delete Subject Error:',
      error
    );

    if (
      error instanceof Prisma.PrismaClientKnownRequestError
    ) {

      if (error.code === 'P2025') {

        res.status(404).json({
          message: 'Subject not found'
        });

        return;
      }

      if (
        error.code === 'P2003' ||
        error.code === 'P2014'
      ) {

        res.status(409).json({
          message: 'Cannot delete a subject with existing academic records'
        });

        return;
      }
    }

    res.status(500).json({
      error: 'Failed to delete subject'
    });
  }
};