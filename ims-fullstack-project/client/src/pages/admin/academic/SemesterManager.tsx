// client/src/pages/admin/academic/SemesterManager.tsx

import React, { useState, useEffect, useCallback } from 'react';
import {
  FaCalendarAlt,
  FaPlus,
  FaTrash,
  FaSearch,
  FaClock,
  FaLayerGroup,
  FaArrowLeft,
  FaFolderOpen,
  FaSync
} from 'react-icons/fa';

import Skeleton from '@mui/material/Skeleton';
import FeedbackAlert from '../../../components/common/FeedbackAlert';
import { DeleteModal } from '../../../components/common/DeleteModal';
import { type AlertColor } from '@mui/material/Alert';
import './SemesterManager.scss';

import {
  CreateSemesterModal,
  type SemesterFormData
} from './CreateSemesterModal';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

// --- Interfaces ---

interface Semester {
  id: string;
  name: string;
  startDate?: string | null;
  endDate?: string | null;
  status: string;
  programName?: string;
  classId: string;

  batchId?: string | null;
  batchName?: string | null;
  admissionYear?: number | null;
  semesterNumber?: number | null;

  isAutomaticallyGenerated?: boolean;
  isLegacySemester?: boolean;
  requiresMigration?: boolean;

  subjectCount?: number;
  examCount?: number;

  _count?: {
    subjects?: number;
    exams?: number;
  };
}

interface AcademicBatch {
  id: string;
  name: string;
  classId: string;
  admissionYear: number;
  completionYear?: number;
  durationYears: number;
  totalSemesters: number;
  startDate: string;
  endDate: string;
  status: string;

  currentSemesterNumber?: number | null;
  studentCount?: number;

  _count?: {
    students?: number;
    semesters?: number;
  };
}

interface Program {
  id: string;
  name: string;
  description?: string | null;

  durationYears?: number | null;
  academicStartYear?: number | null;
  autoCreateBatches?: boolean;
  totalSemesters?: number;

  _count?: {
    semesters?: number;
    batches?: number;
  };
}

// --- Academic Date Helpers ---

const getAcademicDate = (): string => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());

  const year = parts.find(
    part => part.type === 'year'
  )?.value;

  const month = parts.find(
    part => part.type === 'month'
  )?.value;

  const day = parts.find(
    part => part.type === 'day'
  )?.value;

  return `${year}-${month}-${day}`;
};

const getAcademicStatus = (
  startDate?: string | null,
  endDate?: string | null
): string => {

  if (!startDate || !endDate) {
    return 'NOT_SCHEDULED';
  }

  const start = new Date(startDate);
  const end = new Date(endDate);

  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    start.getTime() > end.getTime()
  ) {
    return 'NOT_SCHEDULED';
  }

  const today = getAcademicDate();

  const startValue = start.toISOString().slice(0, 10);
  const endValue = end.toISOString().slice(0, 10);

  if (today < startValue) {
    return 'UPCOMING';
  }

  if (today > endValue) {
    return 'COMPLETED';
  }

  return 'ACTIVE';
};

const formatDate = (date?: string | null): string => {

  if (!date) {
    return 'N/A';
  }

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return 'N/A';
  }

  return parsedDate.toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  });
};

const getStatusColor = (status: string) => {

  switch (status) {

    case 'ACTIVE':
      return {
        bg: 'rgba(26, 127, 55, 0.15)',
        text: '#1a7f37'
      };

    case 'COMPLETED':
      return {
        bg: 'var(--bg-secondary-color)',
        text: 'var(--text-muted-color)'
      };

    case 'NOT_SCHEDULED':
      return {
        bg: 'rgba(245, 158, 11, 0.15)',
        text: '#d97706'
      };

    default:
      return {
        bg: 'rgba(9, 105, 218, 0.15)',
        text: 'var(--primary-color)'
      };
  }
};

const getSemesterNumber = (semester: Semester): number => {

  if (typeof semester.semesterNumber === 'number') {
    return semester.semesterNumber;
  }

  const match = semester.name.match(/\d+/);

  return match ? Number(match[0]) : 0;
};

const LEGACY_BATCH_ID = 'legacy';

// --- Main Component ---

const SemesterManager: React.FC = () => {

  // Data States
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [batches, setBatches] = useState<AcademicBatch[]>([]);

  // Navigation States
  const [selectedProgramId, setSelectedProgramId] =
    useState<string | null>(null);

  const [selectedBatchId, setSelectedBatchId] =
    useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Refresh calculated academic status periodically.
  const [, setAcademicClock] = useState(0);

  // Modal States
  const [isCreateModalOpen, setIsCreateModalOpen] =
    useState(false);

  const [deleteModal, setDeleteModal] = useState<{
    show: boolean;
    id: string;
    name: string;
  }>({
    show: false,
    id: '',
    name: ''
  });

  const [isCreating, setIsCreating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const [alertInfo, setAlertInfo] = useState<{
    show: boolean;
    type: AlertColor;
    msg: string;
  }>({
    show: false,
    type: 'success',
    msg: ''
  });

  // --- Feedback Alert ---

  const showAlert = useCallback(
    (type: AlertColor, msg: string) => {

      setAlertInfo({
        show: true,
        type,
        msg
      });

      setTimeout(() => {
        setAlertInfo(prev => ({
          ...prev,
          show: false
        }));
      }, 3000);
    },
    []
  );

  // --- Fetch Data ---

  const fetchData = useCallback(
    async (signal?: AbortSignal) => {

      setIsLoading(true);

      const token = sessionStorage.getItem('token');

      const headers = {
        Authorization: `Bearer ${token}`
      };

      try {

        const [semRes, progRes, batchRes] =
          await Promise.all([

            fetch(`${API_BASE_URL}/api/semesters`, {
              headers,
              signal
            }),

            fetch(`${API_BASE_URL}/api/classes`, {
              headers,
              signal
            }),

            fetch(`${API_BASE_URL}/api/batches`, {
              headers,
              signal
            })

          ]);

        if (!semRes.ok || !progRes.ok || !batchRes.ok) {

          const failedResponse = [
            semRes,
            progRes,
            batchRes
          ].find(response => !response.ok);

          const errorData =
            await failedResponse?.json().catch(() => ({}));

          throw new Error(
            errorData?.message ||
            'Failed to load academic data'
          );
        }

        const [semesterData, programData, batchData] =
          await Promise.all([
            semRes.json(),
            progRes.json(),
            batchRes.json()
          ]);

        // Support array or wrapped API responses.

        const semesterList = Array.isArray(semesterData)
          ? semesterData
          : semesterData.semesters;

        const programList = Array.isArray(programData)
          ? programData
          : programData.programs || programData.classes;

        const batchList = Array.isArray(batchData)
          ? batchData
          : batchData.batches;

        if (
          !Array.isArray(semesterList) ||
          !Array.isArray(programList) ||
          !Array.isArray(batchList)
        ) {
          throw new Error('Invalid academic data response');
        }

        if (signal?.aborted) {
          return;
        }

        setSemesters(semesterList);
        setPrograms(programList);
        setBatches(batchList);

      } catch (e) {

        if (
          e instanceof Error &&
          e.name === 'AbortError'
        ) {
          return;
        }

        console.error(e);

        showAlert(
          'error',
          e instanceof Error
            ? e.message
            : 'Failed to load academic data'
        );

      } finally {

        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [showAlert]
  );

  useEffect(() => {

    const controller = new AbortController();

    void fetchData(controller.signal);

    return () => controller.abort();

  }, [fetchData]);

  // Update semester statuses without requiring
  // a full browser refresh.

  useEffect(() => {

    const interval = window.setInterval(() => {
      setAcademicClock(previous => previous + 1);
    }, 60000);

    return () => window.clearInterval(interval);

  }, []);

  // --- Selected Program and Batch ---

  const selectedProgram =
    programs.find(
      program => program.id === selectedProgramId
    ) || null;

  const selectedBatch =
    batches.find(
      batch =>
        batch.id === selectedBatchId &&
        batch.classId === selectedProgramId
    ) || null;

  const isLegacyView =
    selectedBatchId === LEGACY_BATCH_ID;

  const isSemesterView =
    Boolean(selectedProgram) &&
    (Boolean(selectedBatch) || isLegacyView);

  // --- Navigation ---

  const handleSelectProgram = (program: Program) => {

    setSelectedProgramId(program.id);
    setSelectedBatchId(null);
    setSearchTerm('');
  };

  const handleSelectBatch = (batch: AcademicBatch) => {

    setSelectedBatchId(batch.id);
    setSearchTerm('');
  };

  const handleBack = () => {

    setSearchTerm('');

    if (selectedBatchId) {
      setSelectedBatchId(null);
      return;
    }

    setSelectedProgramId(null);
  };

  // --- Generate Academic Batch ---

  const handleCreate = async (data: SemesterFormData) => {

    if (isCreating) {
      return;
    }

    setIsCreating(true);

    const token = sessionStorage.getItem('token');

    try {

      const res = await fetch(
        `${API_BASE_URL}/api/semesters`,
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },

          body: JSON.stringify(data)
        }
      );

      const responseData =
        await res.json().catch(() => ({}));

      if (res.ok) {

        setIsCreateModalOpen(false);

        await fetchData();

        // Navigate to the generated academic batch.

        const programId =
          responseData.classId ||
          responseData.programId ||
          data.classId;

        const batchId = responseData.batchId;

        if (programId) {
          setSelectedProgramId(programId);
        }

        setSelectedBatchId(batchId || null);
        setSearchTerm('');

        showAlert(
          'success',
          'Academic batch and semester schedule initialized successfully'
        );

      } else {

        showAlert(
          'error',
          responseData.message ||
          responseData.error ||
          'Failed to generate academic batch'
        );
      }

    } catch (e) {

      console.error(e);

      showAlert('error', 'Network error');

    } finally {

      setIsCreating(false);
    }
  };

  // --- Synchronize Academic Batches ---

  const handleSync = async () => {

    if (isSyncing) {
      return;
    }

    setIsSyncing(true);

    const token = sessionStorage.getItem('token');

    try {

      // If a batch is selected, repair only its schedule.
      // Otherwise synchronize all automatic academic batches.

      const endpoint = selectedBatch

        ? `${API_BASE_URL}/api/batches/${selectedBatch.id}/semesters/sync`

        : `${API_BASE_URL}/api/batches/sync`;

      const res = await fetch(endpoint, {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      });

      const responseData =
        await res.json().catch(() => ({}));

      if (res.ok) {

        await fetchData();

        const hasErrors =
          responseData.success === false ||
          (
            Array.isArray(responseData.errors) &&
            responseData.errors.length > 0
          ) ||
          (
            Array.isArray(responseData.result?.errors) &&
            responseData.result.errors.length > 0
          );

        if (hasErrors) {

          showAlert(
            'warning',
            'Synchronization completed with some errors'
          );

        } else {

          showAlert(
            'success',
            selectedBatch
              ? 'Semester schedule synchronized successfully'
              : 'Academic batches synchronized successfully'
          );
        }

      } else {

        showAlert(
          'error',
          responseData.message ||
          'Failed to synchronize academic data'
        );
      }

    } catch (e) {

      console.error(e);

      showAlert('error', 'Network error');

    } finally {

      setIsSyncing(false);
    }
  };

  // --- Delete Legacy Semester ---

  const handleDelete = async () => {

    if (isDeleting) {
      return;
    }

    const semester = semesters.find(
      item => item.id === deleteModal.id
    );

    if (
      !semester ||
      semester.batchId ||
      semester.isAutomaticallyGenerated ||
      semester.startDate ||
      semester.endDate ||
      (semester.subjectCount ?? semester._count?.subjects ?? 0) > 0 ||
      (semester.examCount ?? semester._count?.exams ?? 0) > 0
    ) {

      setDeleteModal({
        show: false,
        id: '',
        name: ''
      });

      showAlert(
        'warning',
        'This semester is protected and cannot be deleted'
      );

      return;
    }

    setIsDeleting(true);

    const token = sessionStorage.getItem('token');

    try {

      const res = await fetch(
        `${API_BASE_URL}/api/semesters/${deleteModal.id}`,
        {
          method: 'DELETE',

          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const responseData =
        await res.json().catch(() => ({}));

      if (res.ok) {

        await fetchData();

        setDeleteModal({
          show: false,
          id: '',
          name: ''
        });

        showAlert(
          'success',
          'Semester deleted'
        );

      } else {

        showAlert(
          'error',
          responseData.message ||
          responseData.error ||
          'Failed to delete semester'
        );
      }

    } catch (e) {

      console.error(e);

      showAlert('error', 'Network error');

    } finally {

      setIsDeleting(false);
    }
  };

  // --- Filtering ---

  const normalizedSearch =
    searchTerm.trim().toLowerCase();

  const filteredPrograms = programs.filter(program =>
    program.name.toLowerCase().includes(normalizedSearch)
  );

  const programBatches = batches
    .filter(batch =>
      batch.classId === selectedProgramId
    )
    .sort(
      (a, b) => b.admissionYear - a.admissionYear
    );

  const filteredBatches = programBatches.filter(batch => {

    const status = getAcademicStatus(
      batch.startDate,
      batch.endDate
    );

    return (
      batch.name.toLowerCase().includes(normalizedSearch) ||
      String(batch.admissionYear).includes(normalizedSearch) ||
      status.toLowerCase().includes(normalizedSearch)
    );
  });

  // Legacy semesters are kept separately.
  // They are not automatically assigned to a batch.

  const legacySemesters = semesters.filter(semester =>
    semester.classId === selectedProgramId &&
    !semester.batchId
  );

  const currentSemesters = semesters
    .filter(semester => {

      const matchesProgram =
        semester.classId === selectedProgramId;

      const matchesBatch = isLegacyView

        ? !semester.batchId

        : semester.batchId === selectedBatchId;

      const status = getAcademicStatus(
        semester.startDate,
        semester.endDate
      );

      const matchesSearch =
        semester.name.toLowerCase().includes(normalizedSearch) ||
        status.toLowerCase().includes(normalizedSearch);

      return (
        matchesProgram &&
        matchesBatch &&
        matchesSearch
      );
    })
    .sort(
      (a, b) =>
        getSemesterNumber(a) -
        getSemesterNumber(b)
    );

  const showLegacyBatch =
    legacySemesters.length > 0 &&
    (
      !normalizedSearch ||
      'legacy unassigned semesters'.includes(normalizedSearch)
    );

  const isBusy =
    isCreating ||
    isDeleting ||
    isSyncing;

  // --- Render ---

  return (

    <div className="semester-page">

      <FeedbackAlert
        isOpen={alertInfo.show}
        type={alertInfo.type}
        message={alertInfo.msg}
        onClose={() =>
          setAlertInfo(prev => ({
            ...prev,
            show: false
          }))
        }
      />

      {/* --- HEADER --- */}

      <div className="page-header">

        <div className="header-content">

          {selectedProgram ? (

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '1rem'
              }}
            >

              <button
                className="back-btn-round"
                onClick={handleBack}
                aria-label="Go back"
              >
                <FaArrowLeft />
              </button>

              <div>

                <h2>
                  {selectedBatch

                    ? `${selectedProgram.name} ${selectedBatch.admissionYear}–${
                        selectedBatch.completionYear ??
                        (
                          selectedBatch.admissionYear +
                          selectedBatch.durationYears
                        )
                      }`

                    : isLegacyView

                      ? `${selectedProgram.name} - Legacy Semesters`

                      : selectedProgram.name
                  }
                </h2>

                <p>
                  {selectedBatch

                    ? 'Automatically generated semester schedule.'

                    : isLegacyView

                      ? 'Existing semesters requiring academic batch migration.'

                      : 'Select an academic batch to view its semesters.'
                  }
                </p>

              </div>

            </div>

          ) : (

            <div>

              <h2>
                <FaCalendarAlt /> Manage Semesters
              </h2>

              <p>
                Select a program to view its academic batches.
              </p>

            </div>

          )}

        </div>

        <div className="header-actions">

          <div className="search-box">

            <FaSearch />

            <input
              placeholder={
                isSemesterView

                  ? 'Search Semesters...'

                  : selectedProgram

                    ? 'Search Batches...'

                    : 'Search Programs...'
              }

              value={searchTerm}

              onChange={e =>
                setSearchTerm(e.target.value)
              }
            />

          </div>

          {!isLegacyView && (

            <button
              className="btn-add-primary"
              onClick={handleSync}
              disabled={isBusy || isLoading}
            >

              <FaSync />

              {isSyncing

                ? 'Syncing...'

                : selectedBatch

                  ? 'Sync Semesters'

                  : 'Sync Batches'
              }

            </button>

          )}

          {!isSemesterView && (

            <button
              className="btn-add-primary"
              onClick={() => setIsCreateModalOpen(true)}
              disabled={isBusy || isLoading}
            >

              <FaPlus /> Add Batch

            </button>

          )}

        </div>

      </div>

      {/* --- CONTENT --- */}

      <div className="content-area">

        {isLoading ? (

          <div className="program-grid">

            {Array.from(new Array(4)).map((_, i) => (

              <Skeleton
                key={i}
                variant="rectangular"
                height={140}
                style={{ borderRadius: 16 }}
              />

            ))}

          </div>

        ) : !selectedProgram ? (

          // VIEW 1: PROGRAM BOXES

          <div className="program-grid">

            {filteredPrograms.length > 0 ? (

              filteredPrograms.map(program => {

                const batchCount = batches.filter(
                  batch => batch.classId === program.id
                ).length;

                const semesterCount = semesters.filter(
                  semester => semester.classId === program.id
                ).length;

                return (

                  <div
                    key={program.id}
                    className="program-box"

                    onClick={() =>
                      handleSelectProgram(program)
                    }

                    role="button"
                    tabIndex={0}

                    onKeyDown={e => {

                      if (
                        e.key === 'Enter' ||
                        e.key === ' '
                      ) {

                        e.preventDefault();

                        handleSelectProgram(program);
                      }
                    }}
                  >

                    <div className="box-icon">
                      <FaLayerGroup />
                    </div>

                    <div className="box-info">

                      <h3>{program.name}</h3>

                      <p>
                        {batchCount} Academic
                        {batchCount === 1 ? ' Batch' : ' Batches'}
                      </p>

                      <p>
                        {semesterCount} Semester
                        {semesterCount !== 1 ? 's' : ''}
                      </p>

                    </div>

                    <div className="box-arrow">
                      <FaFolderOpen />
                    </div>

                  </div>
                );
              })

            ) : (

              <div className="empty-state">
                No programs found.
              </div>

            )}

          </div>

        ) : !isSemesterView ? (

          // VIEW 2: ACADEMIC BATCH BOXES

          <div className="program-grid">

            {filteredBatches.map(batch => {

              const status = getAcademicStatus(
                batch.startDate,
                batch.endDate
              );

              const statusStyle = getStatusColor(status);

              const semesterCount = semesters.filter(
                semester => semester.batchId === batch.id
              ).length;

              const activeSemester = semesters.find(
                semester =>
                  semester.batchId === batch.id &&
                  getAcademicStatus(
                    semester.startDate,
                    semester.endDate
                  ) === 'ACTIVE'
              );

              return (

                <div
                  key={batch.id}
                  className="program-box"

                  onClick={() =>
                    handleSelectBatch(batch)
                  }

                  role="button"
                  tabIndex={0}

                  onKeyDown={e => {

                    if (
                      e.key === 'Enter' ||
                      e.key === ' '
                    ) {

                      e.preventDefault();

                      handleSelectBatch(batch);
                    }
                  }}
                >

                  <div className="box-icon">
                    <FaCalendarAlt />
                  </div>

                  <div className="box-info">

                    <h3>
                      {batch.admissionYear}–{
                        batch.completionYear ??
                        (
                          batch.admissionYear +
                          batch.durationYears
                        )
                      }
                    </h3>

                    <p>
                      {semesterCount}/{batch.totalSemesters}
                      {' Semesters'}
                    </p>

                    <p>
                      {batch.studentCount ??
                        batch._count?.students ??
                        0}
                      {' Students'}
                    </p>

                    {activeSemester && (

                      <p>
                        Current: {activeSemester.name}
                      </p>

                    )}

                    <span
                      className={`status-badge ${status.toLowerCase()}`}

                      style={{
                        color: statusStyle.text,
                        backgroundColor: statusStyle.bg
                      }}
                    >
                      {status.replace(/_/g, ' ')}
                    </span>

                  </div>

                  <div className="box-arrow">
                    <FaFolderOpen />
                  </div>

                </div>
              );
            })}

            {/* LEGACY SEMESTERS */}

            {showLegacyBatch && (

              <div
                className="program-box"

                onClick={() => {
                  setSelectedBatchId(LEGACY_BATCH_ID);
                  setSearchTerm('');
                }}

                role="button"
                tabIndex={0}

                onKeyDown={e => {

                  if (
                    e.key === 'Enter' ||
                    e.key === ' '
                  ) {

                    e.preventDefault();

                    setSelectedBatchId(LEGACY_BATCH_ID);
                    setSearchTerm('');
                  }
                }}
              >

                <div className="box-icon">
                  <FaLayerGroup />
                </div>

                <div className="box-info">

                  <h3>Legacy Semesters</h3>

                  <p>
                    {legacySemesters.length} Unassigned Semesters
                  </p>

                  <p>
                    Academic batch migration required
                  </p>

                </div>

                <div className="box-arrow">
                  <FaFolderOpen />
                </div>

              </div>

            )}

            {filteredBatches.length === 0 &&
              !showLegacyBatch && (

                <div className="empty-state">

                  <p>
                    No academic batches found for{' '}
                    {selectedProgram.name}.
                  </p>

                  {!normalizedSearch && (

                    <button
                      className="link-btn"

                      onClick={() =>
                        setIsCreateModalOpen(true)
                      }

                      disabled={isBusy}
                    >
                      Generate Academic Batch
                    </button>

                  )}

                </div>

              )}

          </div>

        ) : (

          // VIEW 3: BATCH SEMESTER LIST

          <div className="semester-list">

            {currentSemesters.length > 0 ? (

              currentSemesters.map(semester => {

                const status = getAcademicStatus(
                  semester.startDate,
                  semester.endDate
                );

                const statusStyle =
                  getStatusColor(status);

                const subjectCount =
                  semester.subjectCount ??
                  semester._count?.subjects ??
                  0;

                const examCount =
                  semester.examCount ??
                  semester._count?.exams ??
                  0;

                const canDelete =
                  !semester.batchId &&
                  !semester.isAutomaticallyGenerated &&
                  !semester.startDate &&
                  !semester.endDate &&
                  subjectCount === 0 &&
                  examCount === 0;

                return (

                  <div
                    key={semester.id}
                    className={`semester-row ${status.toLowerCase()}`}
                  >

                    <div className="row-left">

                      <div className="icon-box">
                        <FaCalendarAlt />
                      </div>

                      <div className="info">

                        <h3>{semester.name}</h3>

                        <div className="dates">

                          <FaClock
                            style={{
                              fontSize: '0.8rem',
                              color: 'var(--primary-color)'
                            }}
                          />

                          {formatDate(semester.startDate)}
                          {' — '}
                          {formatDate(semester.endDate)}

                        </div>

                        {isLegacyView && (

                          <div className="dates">
                            Academic batch not assigned
                          </div>

                        )}

                      </div>

                    </div>

                    <div className="row-right">

                      <span
                        className={`status-badge ${status.toLowerCase()}`}

                        style={{
                          color: statusStyle.text,
                          backgroundColor: statusStyle.bg
                        }}
                      >

                        {status.replace(/_/g, ' ')}

                      </span>

                      {canDelete && (

                        <button
                          className="delete-btn"

                          onClick={() =>
                            setDeleteModal({
                              show: true,
                              id: semester.id,
                              name: semester.name
                            })
                          }

                          disabled={isBusy}
                        >

                          <FaTrash /> Delete

                        </button>

                      )}

                    </div>

                  </div>
                );
              })

            ) : (

              <div className="empty-state">

                <p>
                  {normalizedSearch

                    ? 'No matching semesters found.'

                    : 'No semesters found for this academic batch.'
                  }
                </p>

                {!normalizedSearch &&
                  !isLegacyView &&
                  selectedBatch && (

                    <button
                      className="link-btn"
                      onClick={handleSync}
                      disabled={isBusy}
                    >

                      {isSyncing

                        ? 'Synchronizing...'

                        : 'Generate Semester Schedule'
                      }

                    </button>

                  )}

              </div>

            )}

          </div>

        )}

      </div>

      {/* --- CREATE ACADEMIC BATCH MODAL --- */}

      <CreateSemesterModal
        isOpen={isCreateModalOpen}

        onClose={() =>
          setIsCreateModalOpen(false)
        }

        onSave={handleCreate}

        isLoading={isCreating}
      />

      {/* --- DELETE LEGACY SEMESTER MODAL --- */}

      <DeleteModal

        isOpen={deleteModal.show}

        onClose={() =>
          setDeleteModal(prev => ({
            ...prev,
            show: false
          }))
        }

        onConfirm={handleDelete}

        title="Delete Semester"

        message="Are you sure you want to delete"

        itemName={deleteModal.name}

        isLoading={isDeleting}
      />

    </div>
  );
};

export default SemesterManager;