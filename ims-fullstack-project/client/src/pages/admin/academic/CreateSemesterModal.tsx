// client/src/pages/admin/academic/CreateSemesterModal.tsx

import React, {
  useState,
  useEffect,
  useMemo
} from 'react';

import {
  FaTimes,
  FaCalendarAlt,
  FaCheck
} from 'react-icons/fa';

import type { SelectChangeEvent } from '@mui/material';

import CustomSelect from '../../../components/common/CustomSelect';

import './CreateSemesterModal.scss';

// --------------------------------------
// API CONFIGURATION
// --------------------------------------

const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

// --------------------------------------
// INTERFACES
// --------------------------------------

export interface SemesterFormData {
  classId: string;
  admissionYear: number;
  batchId?: string;
}

interface ProgramOption {
  id: string;
  name: string;
  description?: string | null;

  durationYears?: number | null;
  academicStartYear?: number | null;
  totalSemesters?: number | null;

  autoCreateBatches?: boolean;
}

interface AcademicBatch {
  id: string;
  name: string;
  classId: string;

  admissionYear: number;
  durationYears: number;
  totalSemesters: number;

  startDate: string;
  endDate: string;
  status: string;

  createdSemesters?: number;

  _count?: {
    semesters?: number;
    students?: number;
  };
}

interface ExistingSemester {
  id: string;
  name: string;
  classId: string;
  batchId?: string | null;
  semesterNumber?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  status: string;
}

interface CreateSemesterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: SemesterFormData) => Promise<void>;
  isLoading: boolean;

  selectedProgramId?: string;
}

// --------------------------------------
// HELPER FUNCTIONS
// --------------------------------------

// Get current date in Indian Standard Time.

const getCurrentAcademicDate = (): Date => {

  const indiaTime = new Date(
    Date.now() + 330 * 60 * 1000
  );

  return new Date(
    Date.UTC(
      indiaTime.getUTCFullYear(),
      indiaTime.getUTCMonth(),
      indiaTime.getUTCDate()
    )
  );
};

// Academic year starts in August.

const getCurrentAcademicYear = (): number => {

  const today = getCurrentAcademicDate();

  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();

  return month >= 7 ? year : year - 1;
};

// Validate program duration.

const isValidDuration = (
  duration?: number | null
): boolean => {

  return (
    typeof duration === 'number' &&
    Number.isInteger(duration) &&
    duration >= 1 &&
    duration <= 10
  );
};

// Validate admission year.

const isValidAdmissionYear = (
  year: number
): boolean => {

  return (
    Number.isInteger(year) &&
    year >= 1900 &&
    year <= 2100
  );
};

// Automatically calculate semester dates.

const calculateSemesterDates = (
  admissionYear: number,
  semesterNumber: number
) => {

  const monthOffset =
    (semesterNumber - 1) * 6;

  const startDate = new Date(
    Date.UTC(
      admissionYear,
      7 + monthOffset,
      1
    )
  );

  const endDate = new Date(
    Date.UTC(
      admissionYear,
      7 + monthOffset + 6,
      0
    )
  );

  return {
    startDate,
    endDate
  };
};

// Format academic dates.

const formatDate = (
  date: Date | string
): string => {

  const parsedDate =
    typeof date === 'string'
      ? new Date(date)
      : date;

  if (Number.isNaN(parsedDate.getTime())) {
    return 'N/A';
  }

  return parsedDate.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  });
};

// Calculate academic status.

const calculateSemesterStatus = (
  startDate: Date,
  endDate: Date
): string => {

  const today = getCurrentAcademicDate();

  if (today.getTime() < startDate.getTime()) {
    return 'UPCOMING';
  }

  if (today.getTime() > endDate.getTime()) {
    return 'COMPLETED';
  }

  return 'ACTIVE';
};

// Get semester number.

const getSemesterNumber = (
  semester: ExistingSemester
): number | null => {

  if (
    typeof semester.semesterNumber === 'number' &&
    Number.isInteger(semester.semesterNumber) &&
    semester.semesterNumber > 0
  ) {
    return semester.semesterNumber;
  }

  const match = semester.name.match(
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

// Status colors.

const getStatusColor = (
  status: string
): string => {

  switch (status) {

    case 'ACTIVE':
      return '#1a7f37';

    case 'COMPLETED':
      return 'var(--text-muted-color)';

    default:
      return 'var(--primary-color)';
  }
};

// --------------------------------------
// MAIN COMPONENT
// --------------------------------------

export const CreateSemesterModal: React.FC<
  CreateSemesterModalProps
> = ({
  isOpen,
  onClose,
  onSave,
  isLoading,
  selectedProgramId
}) => {

  // --------------------------------------
  // STATE
  // --------------------------------------

  const [formData, setFormData] =
    useState<SemesterFormData>({
      classId: '',
      admissionYear: getCurrentAcademicYear()
    });

  const [programs, setPrograms] =
    useState<ProgramOption[]>([]);

  const [batches, setBatches] =
    useState<AcademicBatch[]>([]);

  const [existingSemesters, setExistingSemesters] =
    useState<ExistingSemester[]>([]);

  const [isFetching, setIsFetching] =
    useState(true);

  const [fetchError, setFetchError] =
    useState('');

  const [errorMessage, setErrorMessage] =
    useState('');

  // --------------------------------------
  // FETCH ACADEMIC DATA
  // --------------------------------------

  useEffect(() => {

    if (!isOpen) {
      return;
    }

    const controller = new AbortController();

    const fetchAcademicData = async () => {

      setIsFetching(true);
      setErrorMessage('');
      setFetchError('');

      setPrograms([]);
      setBatches([]);
      setExistingSemesters([]);

      setFormData({
        classId: selectedProgramId || '',
        admissionYear: getCurrentAcademicYear()
      });

      try {

        const token = sessionStorage.getItem('token');

        const headers = {
          Authorization: `Bearer ${token}`
        };

        const [
          programResponse,
          batchResponse,
          semesterResponse
        ] = await Promise.all([

          fetch(
            `${API_BASE_URL}/api/classes`,
            {
              headers,
              signal: controller.signal
            }
          ),

          fetch(
            `${API_BASE_URL}/api/batches`,
            {
              headers,
              signal: controller.signal
            }
          ),

          fetch(
            `${API_BASE_URL}/api/semesters`,
            {
              headers,
              signal: controller.signal
            }
          )

        ]);

        if (!programResponse.ok) {
          throw new Error(
            'Failed to load programs'
          );
        }

        if (!batchResponse.ok) {
          throw new Error(
            'Failed to load academic batches'
          );
        }

        if (!semesterResponse.ok) {
          throw new Error(
            'Failed to load existing semesters'
          );
        }

        const [
          programData,
          batchData,
          semesterData
        ] = await Promise.all([

          programResponse.json(),
          batchResponse.json(),
          semesterResponse.json()

        ]);

        // Support array and wrapped API responses.

        const programList =
          Array.isArray(programData)
            ? programData
            : programData.programs ||
              programData.classes;

        const batchList =
          Array.isArray(batchData)
            ? batchData
            : batchData.batches;

        const semesterList =
          Array.isArray(semesterData)
            ? semesterData
            : semesterData.semesters;

        if (
          !Array.isArray(programList) ||
          !Array.isArray(batchList) ||
          !Array.isArray(semesterList)
        ) {

          throw new Error(
            'Invalid academic data received'
          );
        }

        if (controller.signal.aborted) {
          return;
        }

        setPrograms(programList);
        setBatches(batchList);
        setExistingSemesters(semesterList);

        // Validate preselected program.

        const preselectedProgram =
          programList.find(
            (program: ProgramOption) =>
              program.id === selectedProgramId
          );

        if (preselectedProgram) {

          const currentYear =
            getCurrentAcademicYear();

          const firstAdmissionYear =
            preselectedProgram.academicStartYear;

          setFormData({
            classId: preselectedProgram.id,

            admissionYear: Math.max(
              currentYear,
              firstAdmissionYear || currentYear
            )
          });

        } else {

          setFormData({
            classId: '',
            admissionYear: getCurrentAcademicYear()
          });
        }

      } catch (error) {

        if (controller.signal.aborted) {
          return;
        }

        console.error(
          'Failed to load academic data:',
          error
        );

        setFetchError(
          error instanceof Error
            ? error.message
            : 'Failed to load academic data'
        );

      } finally {

        if (!controller.signal.aborted) {
          setIsFetching(false);
        }
      }
    };

    void fetchAcademicData();

    return () => {
      controller.abort();
    };

  }, [isOpen, selectedProgramId]);

  // --------------------------------------
  // SELECTED PROGRAM
  // --------------------------------------

  const selectedProgram = useMemo(() => {

    return (
      programs.find(
        program => program.id === formData.classId
      ) || null
    );

  }, [programs, formData.classId]);

  // --------------------------------------
  // PROGRAM OPTIONS
  // --------------------------------------

  const programOptions = useMemo(() => {

    return programs.map(program => ({
      value: program.id,
      label: program.name
    }));

  }, [programs]);

  // --------------------------------------
  // EXISTING PROGRAM BATCHES
  // --------------------------------------

  const programBatches = useMemo(() => {

    return batches.filter(
      batch => batch.classId === formData.classId
    );

  }, [batches, formData.classId]);

  // --------------------------------------
  // SELECTED EXISTING BATCH
  // --------------------------------------

  const existingBatch = useMemo(() => {

    return (
      programBatches.find(
        batch =>
          batch.admissionYear === formData.admissionYear
      ) || null
    );

  }, [programBatches, formData.admissionYear]);

  // --------------------------------------
  // COURSE DURATION
  // --------------------------------------

  // Existing batches retain their original duration.
  // New batches use the current program duration.

  const durationYears =
    existingBatch?.durationYears ??
    selectedProgram?.durationYears ??
    0;

  const isAcademicConfigured =
    Boolean(selectedProgram) &&
    isValidDuration(durationYears);

  const totalSemesters =
    isAcademicConfigured
      ? durationYears * 2
      : 0;

  // --------------------------------------
  // ADMISSION YEAR VALIDATION
  // --------------------------------------

  const firstAdmissionYear =
    selectedProgram?.academicStartYear ??
    1900;

  const isAdmissionYearAllowed =
    isValidAdmissionYear(formData.admissionYear) &&
    (
      Boolean(existingBatch) ||
      formData.admissionYear >= firstAdmissionYear
    );

  // --------------------------------------
  // EXISTING BATCH SEMESTERS
  // --------------------------------------

  const batchSemesters = useMemo(() => {

    if (!existingBatch) {
      return [];
    }

    return existingSemesters.filter(
      semester =>
        semester.batchId === existingBatch.id &&
        semester.classId === existingBatch.classId
    );

  }, [existingSemesters, existingBatch]);

  // --------------------------------------
  // EXISTING SEMESTER NUMBERS
  // --------------------------------------

  const existingSemesterNumbers = useMemo(() => {

    const numbers = new Set<number>();

    batchSemesters.forEach(semester => {

      const number =
        getSemesterNumber(semester);

      if (
        number !== null &&
        number <= totalSemesters
      ) {
        numbers.add(number);
      }
    });

    return numbers;

  }, [batchSemesters, totalSemesters]);

  // --------------------------------------
  // INVALID BATCH RECORDS
  // --------------------------------------

  const hasInvalidSemesterRecords = useMemo(() => {

    if (!existingBatch) {
      return false;
    }

    return (

      batchSemesters.some(semester => {

        const number =
          getSemesterNumber(semester);

        return (
          number === null ||
          number < 1 ||
          number > totalSemesters
        );

      }) ||

      existingSemesterNumbers.size !==
        batchSemesters.length ||

      existingSemesters.some(
        semester =>
          semester.batchId === existingBatch.id &&
          semester.classId !== existingBatch.classId
      )
    );

  }, [
    existingBatch,
    batchSemesters,
    existingSemesters,
    existingSemesterNumbers,
    totalSemesters
  ]);

  // --------------------------------------
  // CHECK EXISTING SEMESTER DATES
  // --------------------------------------

  const hasIncompleteDates = useMemo(() => {

    return batchSemesters.some(semester => {

      if (!semester.startDate || !semester.endDate) {
        return true;
      }

      const start = new Date(semester.startDate);
      const end = new Date(semester.endDate);

      return (
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime()) ||
        start.getTime() > end.getTime()
      );

    });

  }, [batchSemesters]);

  // --------------------------------------
  // BATCH COMPLETION CHECK
  // --------------------------------------

  const isBatchComplete =
    Boolean(existingBatch) &&
    totalSemesters > 0 &&
    existingSemesterNumbers.size === totalSemesters &&
    !hasInvalidSemesterRecords &&
    !hasIncompleteDates;

  const remainingSemesters = Math.max(
    0,
    totalSemesters - existingSemesterNumbers.size
  );

  // --------------------------------------
  // LEGACY SEMESTER RECORDS
  // --------------------------------------

  const legacySemesterCount = useMemo(() => {

    return existingSemesters.filter(
      semester =>
        semester.classId === formData.classId &&
        !semester.batchId
    ).length;

  }, [existingSemesters, formData.classId]);

  // --------------------------------------
  // AUTOMATIC SEMESTER SCHEDULE
  // --------------------------------------

  const semesterSchedule = useMemo(() => {

    if (
      !isAcademicConfigured ||
      !isAdmissionYearAllowed
    ) {
      return [];
    }

    return Array.from(
      { length: totalSemesters },
      (_, index) => {

        const semesterNumber = index + 1;

        const calculatedDates =
          calculateSemesterDates(
            formData.admissionYear,
            semesterNumber
          );

        const existingSemester =
          batchSemesters.find(
            semester =>
              getSemesterNumber(semester) ===
                semesterNumber
          );

        // Preserve valid existing dates in the preview.

        const savedStartDate =
          existingSemester?.startDate
            ? new Date(existingSemester.startDate)
            : null;

        const savedEndDate =
          existingSemester?.endDate
            ? new Date(existingSemester.endDate)
            : null;

        const startDate =
          savedStartDate &&
          !Number.isNaN(savedStartDate.getTime())

            ? savedStartDate

            : calculatedDates.startDate;

        const endDate =
          savedEndDate &&
          !Number.isNaN(savedEndDate.getTime())

            ? savedEndDate

            : calculatedDates.endDate;

        return {

          semesterNumber,

          name: `Semester ${semesterNumber}`,

          startDate,

          endDate,

          status:
            startDate.getTime() <= endDate.getTime()

              ? calculateSemesterStatus(
                  startDate,
                  endDate
                )

              : 'NOT_SCHEDULED',

          exists:
            existingSemesterNumbers.has(
              semesterNumber
            )
        };
      }
    );

  }, [
    isAcademicConfigured,
    isAdmissionYearAllowed,
    totalSemesters,
    formData.admissionYear,
    batchSemesters,
    existingSemesterNumbers
  ]);

  // --------------------------------------
  // BATCH DATE PREVIEW
  // --------------------------------------

  const batchPreview = useMemo(() => {

    if (
      !isAcademicConfigured ||
      !isAdmissionYearAllowed
    ) {
      return null;
    }

    const startDate = existingBatch

      ? new Date(existingBatch.startDate)

      : new Date(
          Date.UTC(
            formData.admissionYear,
            7,
            1
          )
        );

    const endDate = existingBatch

      ? new Date(existingBatch.endDate)

      : new Date(
          Date.UTC(
            formData.admissionYear + durationYears,
            6,
            31
          )
        );

    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      startDate.getTime() > endDate.getTime()
    ) {
      return null;
    }

    return {

      name: existingBatch?.name ||
        `${selectedProgram?.name || ''} ${
          formData.admissionYear
        }–${
          formData.admissionYear + durationYears
        }`,

      startDate: formatDate(startDate),

      endDate: formatDate(endDate),

      status: calculateSemesterStatus(
        startDate,
        endDate
      )
    };

  }, [
    selectedProgram,
    existingBatch,
    isAcademicConfigured,
    isAdmissionYearAllowed,
    formData.admissionYear,
    durationYears
  ]);

  // --------------------------------------
  // HANDLE PROGRAM CHANGE
  // --------------------------------------

  const handleProgramChange = (
    event: SelectChangeEvent<string | number>
  ) => {

    const classId =
      String(event.target.value);

    const program = programs.find(
      item => item.id === classId
    );

    const currentYear =
      getCurrentAcademicYear();

    const admissionYear = Math.max(
      currentYear,
      program?.academicStartYear || currentYear
    );

    setFormData({
      classId,
      admissionYear
    });

    setErrorMessage('');
  };

  // --------------------------------------
  // HANDLE ADMISSION YEAR CHANGE
  // --------------------------------------

  const handleAdmissionYearChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {

    setFormData(previous => ({
      ...previous,
      admissionYear: Number(event.target.value),
      batchId: undefined
    }));

    setErrorMessage('');
  };

  // --------------------------------------
  // SUBMIT FORM
  // --------------------------------------

  const handleSubmit = async (
    event: React.FormEvent
  ) => {

    event.preventDefault();

    if (
      isLoading ||
      isFetching ||
      fetchError
    ) {
      return;
    }

    setErrorMessage('');

    if (!formData.classId || !selectedProgram) {

      setErrorMessage(
        'Please select a program'
      );

      return;
    }

    if (!isAcademicConfigured) {

      setErrorMessage(
        'Please configure a valid course duration ' +
        'for this program first.'
      );

      return;
    }

    if (!isAdmissionYearAllowed) {

      setErrorMessage(
        `Admission year must be between ${
          firstAdmissionYear
        } and 2100.`
      );

      return;
    }

    if (hasInvalidSemesterRecords) {

      setErrorMessage(
        'This academic batch contains invalid or ' +
        'duplicate semester records. Please correct ' +
        'them before synchronization.'
      );

      return;
    }

    if (!batchPreview) {

      setErrorMessage(
        'The academic batch contains invalid dates.'
      );

      return;
    }

    if (isBatchComplete) {

      setErrorMessage(
        'This academic batch and all its semesters ' +
        'have already been created.'
      );

      return;
    }

    try {

      // Do not send individual semester numbers or dates.
      // The backend generates the complete batch schedule.

      await onSave({

        classId: formData.classId,

        admissionYear: formData.admissionYear,

        ...(existingBatch
          ? { batchId: existingBatch.id }
          : {})
      });

    } catch (error) {

      setErrorMessage(
        error instanceof Error

          ? error.message

          : 'Failed to generate academic batch'
      );
    }
  };

  // --------------------------------------
  // SUBMIT BUTTON VALIDATION
  // --------------------------------------

  const isSubmitDisabled =

    isLoading ||
    isFetching ||
    Boolean(fetchError) ||
    !formData.classId ||
    !selectedProgram ||
    !isAcademicConfigured ||
    !isAdmissionYearAllowed ||
    hasInvalidSemesterRecords ||
    isBatchComplete ||
    !batchPreview;

  // --------------------------------------
  // MODAL VISIBILITY
  // --------------------------------------

  if (!isOpen) {
    return null;
  }

  // --------------------------------------
  // RENDER
  // --------------------------------------

  return (

    <div className="semester-modal-overlay">

      <div className="semester-modal-container">

        {/* MODAL HEADER */}

        <div className="modal-header">

          <div className="header-title">

            <div className="icon-box">
              <FaCalendarAlt />
            </div>

            <h3>Add Academic Batch</h3>

          </div>

          <button
            type="button"
            className="close-btn"
            onClick={onClose}
            disabled={isLoading}
            aria-label="Close modal"
          >
            <FaTimes />
          </button>

        </div>

        {/* FORM */}

        <form onSubmit={handleSubmit}>

          <div className="modal-body">

            <p className="modal-subtitle">

              Generate an academic batch and its
              complete semester schedule automatically.

            </p>

            {/* PROGRAM SELECT */}

            <div className="form-group">

              <CustomSelect

                label="Program / Class"

                placeholder={
                  isFetching

                    ? 'Loading Programs...'

                    : 'Select Program...'
                }

                value={formData.classId}

                onChange={handleProgramChange}

                options={programOptions}

                required={true}

                disabled={
                  isFetching ||
                  isLoading ||
                  Boolean(fetchError)
                }

                width="100%"
              />

            </div>

            {/* ADMISSION YEAR */}

            <div className="form-group">

              <label>

                Admission Year
                {' '}
                <span className="required">*</span>

              </label>

              <input

                type="number"

                placeholder="e.g. 2027"

                min={1900}

                max={2100}

                step={1}

                value={formData.admissionYear || ''}

                onChange={handleAdmissionYearChange}

                required

                disabled={
                  isFetching ||
                  isLoading ||
                  !selectedProgram ||
                  Boolean(fetchError)
                }
              />

            </div>

            {/* PROGRAM DETAILS */}

            {selectedProgram &&
              isAcademicConfigured && (

              <div className="form-group">

                <div
                  style={{
                    display: 'grid',

                    gridTemplateColumns:
                      'repeat(2, minmax(0, 1fr))',

                    gap: '12px',
                    padding: '12px',
                    borderRadius: '8px',

                    background:
                      'var(--bg-secondary-color)',

                    border:
                      '1px solid var(--border-color)'
                  }}
                >

                  <div>

                    <small
                      style={{
                        color:
                          'var(--text-muted-color)'
                      }}
                    >
                      Course Duration
                    </small>

                    <div
                      style={{
                        fontWeight: 600,
                        marginTop: '4px'
                      }}
                    >

                      {durationYears}
                      {' '}
                      {durationYears === 1
                        ? 'Year'
                        : 'Years'}

                    </div>

                  </div>

                  <div>

                    <small
                      style={{
                        color:
                          'var(--text-muted-color)'
                      }}
                    >
                      Academic Batch
                    </small>

                    <div
                      style={{
                        fontWeight: 600,
                        marginTop: '4px'
                      }}
                    >

                      {isAdmissionYearAllowed

                        ? `${formData.admissionYear}–${
                            formData.admissionYear +
                            durationYears
                          }`

                        : 'N/A'
                      }

                    </div>

                  </div>

                  <div>

                    <small
                      style={{
                        color:
                          'var(--text-muted-color)'
                      }}
                    >
                      Total Semesters
                    </small>

                    <div
                      style={{
                        fontWeight: 600,
                        marginTop: '4px'
                      }}
                    >
                      {totalSemesters}
                    </div>

                  </div>

                  <div>

                    <small
                      style={{
                        color:
                          'var(--text-muted-color)'
                      }}
                    >
                      Created Semesters
                    </small>

                    <div
                      style={{
                        fontWeight: 600,
                        marginTop: '4px'
                      }}
                    >

                      {existingSemesterNumbers.size}
                      {' / '}
                      {totalSemesters}

                    </div>

                  </div>

                  <div>

                    <small
                      style={{
                        color:
                          'var(--text-muted-color)'
                      }}
                    >
                      Remaining Semesters
                    </small>

                    <div
                      style={{
                        fontWeight: 600,
                        marginTop: '4px'
                      }}
                    >
                      {remainingSemesters}
                    </div>

                  </div>

                  <div>

                    <small
                      style={{
                        color:
                          'var(--text-muted-color)'
                      }}
                    >
                      Automatic Yearly Batches
                    </small>

                    <div
                      style={{
                        fontWeight: 600,
                        marginTop: '4px',

                        color:
                          selectedProgram.autoCreateBatches === false

                            ? 'var(--text-muted-color)'

                            : '#1a7f37'
                      }}
                    >

                      {selectedProgram.autoCreateBatches === false

                        ? 'Disabled'

                        : 'Enabled'
                      }

                    </div>

                  </div>

                </div>

              </div>

            )}

            {/* ACADEMIC CONFIGURATION WARNING */}

            {selectedProgram &&
              !isAcademicConfigured &&
              !isFetching && (

              <div
                className="form-group"
                style={{
                  padding: '12px',
                  borderRadius: '8px',

                  background:
                    'rgba(245, 158, 11, 0.10)',

                  border:
                    '1px solid rgba(245, 158, 11, 0.30)',

                  color: '#d97706',
                  fontSize: '0.85rem',
                  lineHeight: 1.5
                }}
              >

                <strong>
                  Academic Configuration Required
                </strong>

                <p
                  style={{
                    margin: '6px 0 0'
                  }}
                >

                  This program requires a valid
                  course duration before academic
                  batches can be generated.

                </p>

              </div>

            )}

            {/* INVALID ADMISSION YEAR */}

            {selectedProgram &&
              !isAdmissionYearAllowed &&
              !isFetching && (

              <div
                className="form-group"
                style={{
                  padding: '12px',
                  borderRadius: '8px',

                  background:
                    'rgba(245, 158, 11, 0.10)',

                  color: '#d97706',
                  fontSize: '0.85rem'
                }}
              >

                Please select a valid admission year.

                {selectedProgram.academicStartYear && (

                  <p
                    style={{
                      margin: '6px 0 0'
                    }}
                  >

                    First permitted admission year:
                    {' '}
                    {selectedProgram.academicStartYear}

                  </p>

                )}

              </div>

            )}

            {/* LEGACY SEMESTERS WARNING */}

            {legacySemesterCount > 0 && (

              <div
                className="form-group"
                style={{
                  padding: '12px',
                  borderRadius: '8px',

                  background:
                    'rgba(245, 158, 11, 0.10)',

                  color: '#d97706',
                  fontSize: '0.85rem',
                  lineHeight: 1.5
                }}
              >

                <strong>
                  Existing Legacy Semesters
                </strong>

                <p
                  style={{
                    margin: '6px 0 0'
                  }}
                >

                  This program contains
                  {' '}
                  {legacySemesterCount}
                  {' '}
                  semester record(s) without an
                  academic batch.

                  These records will remain unchanged
                  and require separate migration.

                </p>

              </div>

            )}

            {/* INVALID EXISTING BATCH RECORDS */}

            {hasInvalidSemesterRecords && (

              <div
                className="form-group"
                style={{
                  padding: '12px',
                  borderRadius: '8px',

                  background:
                    'rgba(220, 38, 38, 0.08)',

                  color: '#dc2626',
                  fontSize: '0.85rem'
                }}
              >

                This academic batch contains invalid
                or duplicate semester records.

                Please correct them before
                synchronization.

              </div>

            )}

            {/* EXISTING COMPLETE BATCH */}

            {isBatchComplete && (

              <div
                className="form-group"
                style={{
                  padding: '12px',
                  borderRadius: '8px',

                  background:
                    'rgba(26, 127, 55, 0.10)',

                  color: '#1a7f37',
                  fontSize: '0.85rem',
                  lineHeight: 1.5
                }}
              >

                <FaCheck
                  style={{
                    marginRight: '6px'
                  }}
                />

                This academic batch already exists.

                All {totalSemesters} semesters
                have been generated successfully.

              </div>

            )}

            {/* EXISTING INCOMPLETE BATCH */}

            {existingBatch &&
              !isBatchComplete &&
              !hasInvalidSemesterRecords && (

              <div
                className="form-group"
                style={{
                  padding: '12px',
                  borderRadius: '8px',

                  background:
                    'rgba(9, 105, 218, 0.10)',

                  color: 'var(--primary-color)',
                  fontSize: '0.85rem',
                  lineHeight: 1.5
                }}
              >

                <strong>
                  Existing Academic Batch
                </strong>

                <p
                  style={{
                    margin: '6px 0 0'
                  }}
                >

                  This batch already exists.

                  Synchronization will generate missing
                  semesters and restore missing schedule
                  dates where supported by the backend.

                  Existing academic records will be
                  preserved.

                </p>

              </div>

            )}

            {/* BATCH DATE PREVIEW */}

            {batchPreview && (

              <div className="form-group">

                <div
                  style={{
                    padding: '14px',
                    borderRadius: '8px',

                    background:
                      'var(--bg-secondary-color)',

                    border:
                      '1px solid var(--border-color)'
                  }}
                >

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      marginBottom: '14px',
                      fontWeight: 600
                    }}
                  >

                    <FaCalendarAlt
                      style={{
                        color:
                          'var(--primary-color)'
                      }}
                    />

                    Academic Batch Schedule

                  </div>

                  <div
                    style={{
                      display: 'grid',

                      gridTemplateColumns:
                        'repeat(2, minmax(0, 1fr))',

                      gap: '12px'
                    }}
                  >

                    <div>

                      <small
                        style={{
                          color:
                            'var(--text-muted-color)'
                        }}
                      >
                        Start Date
                      </small>

                      <div
                        style={{
                          marginTop: '5px',
                          fontWeight: 600
                        }}
                      >
                        {batchPreview.startDate}
                      </div>

                    </div>

                    <div>

                      <small
                        style={{
                          color:
                            'var(--text-muted-color)'
                        }}
                      >
                        End Date
                      </small>

                      <div
                        style={{
                          marginTop: '5px',
                          fontWeight: 600
                        }}
                      >
                        {batchPreview.endDate}
                      </div>

                    </div>

                    <div>

                      <small
                        style={{
                          color:
                            'var(--text-muted-color)'
                        }}
                      >
                        Semester Duration
                      </small>

                      <div
                        style={{
                          marginTop: '5px',
                          fontWeight: 600
                        }}
                      >
                        6 Months
                      </div>

                    </div>

                    <div>

                      <small
                        style={{
                          color:
                            'var(--text-muted-color)'
                        }}
                      >
                        Batch Status
                      </small>

                      <div
                        style={{
                          marginTop: '5px',
                          fontWeight: 600,

                          color: getStatusColor(
                            batchPreview.status
                          )
                        }}
                      >
                        {batchPreview.status}
                      </div>

                    </div>

                  </div>

                </div>

              </div>

            )}

            {/* COMPLETE SEMESTER SCHEDULE */}

            {semesterSchedule.length > 0 && (

              <div className="form-group">

                <div
                  style={{
                    padding: '14px',
                    borderRadius: '8px',

                    background:
                      'var(--bg-secondary-color)',

                    border:
                      '1px solid var(--border-color)'
                  }}
                >

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      marginBottom: '12px',
                      fontWeight: 600
                    }}
                  >

                    <FaCalendarAlt
                      style={{
                        color:
                          'var(--primary-color)'
                      }}
                    />

                    Semester Schedule Preview

                  </div>

                  <div
                    style={{
                      maxHeight: '240px',
                      overflowY: 'auto'
                    }}
                  >

                    {semesterSchedule.map(
                      semester => (

                        <div
                          key={semester.semesterNumber}

                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '8px',
                            padding: '10px 0',

                            borderBottom:
                              '1px solid var(--border-color)'
                          }}
                        >

                          <div>

                            <div
                              style={{
                                fontWeight: 600,
                                fontSize: '0.85rem'
                              }}
                            >

                              {semester.name}

                              {semester.exists && (

                                <FaCheck
                                  style={{
                                    marginLeft: '8px',
                                    color: '#1a7f37',
                                    fontSize: '0.7rem'
                                  }}
                                />

                              )}

                            </div>

                            <small
                              style={{
                                color:
                                  'var(--text-muted-color)',

                                display: 'block',
                                marginTop: '4px'
                              }}
                            >

                              {formatDate(
                                semester.startDate
                              )}

                              {' — '}

                              {formatDate(
                                semester.endDate
                              )}

                            </small>

                          </div>

                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 600,

                              color: getStatusColor(
                                semester.status
                              )
                            }}
                          >

                            {semester.status.replace(
                              /_/g,
                              ' '
                            )}

                          </span>

                        </div>

                      )
                    )}

                  </div>

                </div>

              </div>

            )}

            {/* ERROR MESSAGE */}

            {(fetchError || errorMessage) && (

              <div
                className="form-group"
                role="alert"
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',

                  background:
                    'rgba(220, 38, 38, 0.08)',

                  border:
                    '1px solid rgba(220, 38, 38, 0.20)',

                  color: '#dc2626',
                  fontSize: '0.85rem',
                  lineHeight: 1.5
                }}
              >

                {fetchError || errorMessage}

              </div>

            )}

          </div>

          {/* MODAL FOOTER */}

          <div className="modal-footer">

            <button

              type="button"

              className="btn-cancel"

              onClick={onClose}

              disabled={isLoading}
            >
              Cancel
            </button>

            <button

              type="submit"

              className="btn-save"

              disabled={isSubmitDisabled}
            >

              {isLoading ? (

                existingBatch

                  ? 'Synchronizing...'

                  : 'Generating...'

              ) : (

                <>

                  <FaCheck />

                  {isBatchComplete

                    ? 'Batch Already Created'

                    : existingBatch

                      ? 'Sync Semesters'

                      : 'Generate Batch'
                  }

                </>

              )}

            </button>

          </div>

        </form>

      </div>

    </div>
  );
};