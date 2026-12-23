// server/src/server.ts

// 1. Load Environment Variables IMMEDIATELY
import 'dotenv/config';

import app from './app';
import { prisma } from './utils/prisma';
import { type Server } from 'http';

// Academic Batch Scheduler
import {
  startAcademicScheduler,
  stopAcademicScheduler
} from './services/batchService';

const PORT = process.env.PORT || 5000;

// Academic synchronization interval in minutes
const ACADEMIC_SYNC_INTERVAL = 60;

let server: Server | null = null;
let isShuttingDown = false;

// --------------------------------------
// AUTO-SEEDER FUNCTION
// --------------------------------------

// Ensures your "Recent Activity" widget
// always has data to show.

async function seedInitialActivities() {
  try {
    const count = await prisma.activity.count();

    if (count === 0) {
      console.log(
        '🌱 Activity log is empty. Seeding initial data...'
      );

      await prisma.activity.createMany({
        data: [
          {
            action: 'System Update',
            message: 'System initialized successfully.'
          },
          {
            action: 'Welcome',
            message: 'Welcome to IMS Pro Dashboard.'
          },
          {
            action: 'Setup',
            message: 'Default Administrator account active.'
          },
        ],
      });

      console.log(
        '✅ Initial activities seeded.'
      );
    }
  } catch (error) {
    console.warn(
      '⚠️ Auto-seed skipped (Database not ready or already seeded).'
    );
  }
}

// --------------------------------------
// START ACADEMIC AUTOMATION
// --------------------------------------

function initializeAcademicScheduler(): void {
  try {
    console.log(
      '📚 Initializing academic batch scheduler...'
    );

    // Automatically performs synchronization
    // immediately and every 60 minutes.
    //
    // Responsibilities:
    // 1. Generate missing academic batches.
    // 2. Generate missing semesters.
    // 3. Refresh batch statuses.
    // 4. Refresh semester statuses.
    // 5. Handle yearly academic progression.

    startAcademicScheduler(
      ACADEMIC_SYNC_INTERVAL
    );

    console.log(
      '✅ Academic scheduler initialized successfully'
    );

    console.log(
      `📅 Academic synchronization interval: ${ACADEMIC_SYNC_INTERVAL} minutes`
    );

  } catch (error) {
    // Academic scheduler failure should not
    // prevent the entire backend from starting.

    console.error(
      '⚠️ Failed to initialize academic scheduler:',
      error
    );
  }
}

// --------------------------------------
// GRACEFUL SERVER SHUTDOWN
// --------------------------------------

async function shutdownServer(
  signal: string
): Promise<void> {

  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  console.log(
    `\n🛑 Received ${signal}. Shutting down server...`
  );

  // Prevent the shutdown process from
  // hanging indefinitely.

  const forceShutdown = setTimeout(() => {
    console.error(
      '❌ Graceful shutdown timed out'
    );

    process.exit(1);
  }, 15000);

  forceShutdown.unref();

  try {
    // Stop future academic synchronization runs.

    stopAcademicScheduler();

    console.log(
      '✅ Academic scheduler stopped'
    );

    // Stop accepting new HTTP requests.

    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });
      });

      console.log(
        '✅ HTTP server closed'
      );
    }

    // Disconnect Prisma database connection.

    await prisma.$disconnect();

    console.log(
      '✅ Database disconnected successfully'
    );

    clearTimeout(forceShutdown);

    process.exit(0);

  } catch (error) {
    console.error(
      '❌ Error during server shutdown:',
      error
    );

    clearTimeout(forceShutdown);

    process.exit(1);
  }
}

// --------------------------------------
// START BACKEND SERVER
// --------------------------------------

async function startServer() {
  try {
    console.log(
      '🔌 Connecting to Database at:',
      process.env.DATABASE_URL
        ? 'URL Found'
        : 'URL NOT FOUND'
    );

    // 1. Connect to MongoDB using Prisma.

    await prisma.$connect();

    console.log(
      '✅ Database connected successfully'
    );

    // 2. Seed initial dashboard activities.

    await seedInitialActivities();

    // 3. Start Express HTTP server.

    server = app.listen(PORT, () => {
      console.log(
        `🚀 Server running on http://localhost:${PORT}`
      );

      // 4. Start automatic academic synchronization
      // after the HTTP server is ready.

      initializeAcademicScheduler();
    });

    // Handle asynchronous HTTP server errors.

    server.on('error', async (error) => {
      console.error(
        '❌ HTTP Server Error:',
        error
      );

      stopAcademicScheduler();

      try {
        await prisma.$disconnect();
      } catch (disconnectError) {
        console.error(
          '❌ Database disconnection error:',
          disconnectError
        );
      }

      process.exit(1);
    });

  } catch (error) {
    console.error(
      '❌ Failed to start server:',
      error
    );

    stopAcademicScheduler();

    try {
      await prisma.$disconnect();
    } catch (disconnectError) {
      console.error(
        '❌ Database disconnection error:',
        disconnectError
      );
    }

    process.exit(1);
  }
}

// --------------------------------------
// STANDARD NODE.JS SERVER ENVIRONMENT
// --------------------------------------

// Run listen() and the academic scheduler
// only outside Vercel serverless environment.

if (!process.env.VERCEL) {

  // Handle Ctrl+C and process termination.

  process.once('SIGINT', () => {
    void shutdownServer('SIGINT');
  });

  process.once('SIGTERM', () => {
    void shutdownServer('SIGTERM');
  });

  // Start backend server.

  void startServer();
}

// --------------------------------------
// VERCEL SERVERLESS ENVIRONMENT
// --------------------------------------

// Required for Vercel Serverless Functions
// (@vercel/node).
//
// Persistent background schedulers are not
// started in the serverless environment.
//
// Academic synchronization must be triggered
// through authenticated API requests or
// a separately configured scheduled job.

export default app;