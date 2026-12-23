// client/src/pages/admin/academic/SubjectManager.tsx

import React, {
  useState,
  useEffect,
  useCallback
} from 'react';

import {
  FaBook,
  FaPlus,
  FaTrash,
  FaSearch,
  FaLayerGroup,
  FaArrowLeft,
  FaFolderOpen,
  FaCalendarAlt,
  FaChalkboardTeacher,
  FaBarcode,
  FaUserFriends
} from 'react-icons/fa';

import Skeleton from '@mui/material/Skeleton';

import FeedbackAlert from '../../../components/common/FeedbackAlert';
import { DeleteModal } from '../../../components/common/DeleteModal';

import { type AlertColor } from '@mui/material/Alert';

import './SubjectManager.scss';

import {
  CreateSubjectModal,
  type SubjectFormData
} from './CreateSubjectModal';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

// --------------------------------------
// 1. INTERFACES
// --------------------------------------

interface Subject {
  id: string;
  name: string;
  code: string;
  classId: string;

  semesterId?: string | null;
  batchId?: string | null;

  className?: string;
  programName?: string;

  teacherId?: string | null;
  teacherName?: string;
  teacherAvatar?: string | null;

  teacher?: {
    fullName: string;
  } | null;

  semesterName?: string;
  semesterNumber?: number | null;

  batchName?: string | null;
  admissionYear?: number | null;

  hasMissingProgram?: boolean;
  hasMissingSemester?: boolean;
  hasInvalidSemesterProgram?: boolean;
  hasMissingBatch?: boolean;
  hasInvalidBatchProgram?: boolean;
  requiresMigration?: boolean;
}

interface ClassOption {
  id: string;
  name: string;
  description?: string;
  durationYears?: number;
}

interface BatchOption {
  id: string;
  name: string;
  classId: string;

  admissionYear: number;
  completionYear?: number;
  durationYears: number;

  totalSemesters?: number;
  status?: string;
}

interface SemesterOption {
  id: string;
  name: string;
  classId: string;
  status: string;

  batchId?: string | null;
  semesterNumber?: number | null;
}

interface DeleteModalState {
  show: boolean;
  id: string;
  name: string;
}

interface AlertState {
  show: boolean;
  type: AlertColor;
  msg: string;
}

type SubjectView =
  | 'PROGRAMS'
  | 'BATCHES'
  | 'SEMESTERS'
  | 'SUBJECTS'
  | 'GENERAL'
  | 'UNASSIGNED';

const LEGACY_BATCH_ID = 'legacy';

// --------------------------------------
// 2. RESPONSE HELPER
// --------------------------------------

const extractArray = <T,>(
  response: unknown,
  key: string
): T[] => {

  if (Array.isArray(response)) {
    return response as T[];
  }

  if (
    response &&
    typeof response === 'object'
  ) {

    const result =
      response as Record<string, unknown>;

    if (Array.isArray(result[key])) {
      return result[key] as T[];
    }

    if (Array.isArray(result.data)) {
      return result.data as T[];
    }
  }

  throw new Error(
    `Invalid response received for ${key}`
  );
};

// --------------------------------------
// 3. COMPONENT
// --------------------------------------

const SubjectManager: React.FC = () => {

  // --------------------------------------
  // DATA STATE
  // --------------------------------------

  const [subjects, setSubjects] =
    useState<Subject[]>([]);

  const [classes, setClasses] =
    useState<ClassOption[]>([]);

  const [batches, setBatches] =
    useState<BatchOption[]>([]);

  const [semesters, setSemesters] =
    useState<SemesterOption[]>([]);

  // --------------------------------------
  // VIEW STATE
  // --------------------------------------

  const [currentView, setCurrentView] =
    useState<SubjectView>('PROGRAMS');

  const [selectedClassId, setSelectedClassId] =
    useState<string | null>(null);

  const [selectedBatchId, setSelectedBatchId] =
    useState<string | null>(null);

  const [
    selectedSemesterId,
    setSelectedSemesterId
  ] = useState<string | null>(null);

  const [isLoading, setIsLoading] =
    useState(true);

  const [searchTerm, setSearchTerm] =
    useState('');

  // --------------------------------------
  // MODAL STATE
  // --------------------------------------

  const [
    isCreateModalOpen,
    setIsCreateModalOpen
  ] = useState(false);

  const [deleteModal, setDeleteModal] =
    useState<DeleteModalState>({
      show: false,
      id: '',
      name: ''
    });

  const [isCreating, setIsCreating] =
    useState(false);

  const [isDeleting, setIsDeleting] =
    useState(false);

  const [alertInfo, setAlertInfo] =
    useState<AlertState>({
      show: false,
      type: 'success',
      msg: ''
    });

  // --------------------------------------
  // 4. ALERT HANDLER
  // --------------------------------------

  const showAlert = useCallback(
    (type: AlertColor, msg: string) => {

      setAlertInfo({
        show: true,
        type,
        msg
      });

    },
    []
  );

  useEffect(() => {

    if (!alertInfo.show) return;

    const timer = setTimeout(() => {

      setAlertInfo(previous => ({
        ...previous,
        show: false
      }));

    }, 3000);

    return () => clearTimeout(timer);

  }, [alertInfo]);

  // --------------------------------------
  // 5. FETCH ALL DATA
  // --------------------------------------

  const fetchData = useCallback(
    async (signal?: AbortSignal) => {

      setIsLoading(true);

      const token =
        localStorage.getItem('token');

      const headers = {
        Authorization: `Bearer ${token}`
      };

      try {

        const [
          subjRes,
          classRes,
          batchRes,
          semRes
        ] = await Promise.all([

          fetch(`${API_BASE_URL}/api/subjects`, {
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
          }),

          fetch(`${API_BASE_URL}/api/semesters`, {
            headers,
            signal
          })

        ]);

        if (
          !subjRes.ok ||
          !classRes.ok ||
          !batchRes.ok ||
          !semRes.ok
        ) {
          throw new Error(
            'Failed to load academic data'
          );
        }

        const [
          subjectsData,
          classesData,
          batchesData,
          semestersData
        ] = await Promise.all([

          subjRes.json(),
          classRes.json(),
          batchRes.json(),
          semRes.json()

        ]);

        if (signal?.aborted) return;

        const subjectList =
          extractArray<Subject>(
            subjectsData,
            'subjects'
          );

        const classList =
          extractArray<ClassOption>(
            classesData,
            'classes'
          );

        const batchList =
          extractArray<BatchOption>(
            batchesData,
            'batches'
          );

        const semesterList =
          extractArray<SemesterOption>(
            semestersData,
            'semesters'
          );

        setSubjects(subjectList);
        setClasses(classList);
        setBatches(batchList);
        setSemesters(semesterList);

      } catch (error) {

        if (signal?.aborted) return;

        console.error(
          'Failed to load subjects:',
          error
        );

        showAlert(
          'error',
          'Failed to load academic data'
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

    const controller =
      new AbortController();

    void fetchData(controller.signal);

    return () => {
      controller.abort();
    };

  }, [fetchData]);

  // --------------------------------------
  // 6. SELECTED ACADEMIC RECORDS
  // --------------------------------------

  const selectedClass = classes.find(
    cls => cls.id === selectedClassId
  );

  const selectedBatch = batches.find(
    batch => batch.id === selectedBatchId
  );

  const selectedSemester = semesters.find(
    semester =>
      semester.id === selectedSemesterId
  );

  const isLegacyBatch =
    selectedBatchId === LEGACY_BATCH_ID;

  // --------------------------------------
  // 7. CREATE SUBJECT
  // --------------------------------------

  const handleCreate = async (
    data: SubjectFormData
  ) => {

    setIsCreating(true);

    const token =
      localStorage.getItem('token');

    try {

      const res = await fetch(
        `${API_BASE_URL}/api/subjects`,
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

        setSearchTerm('');

        setSelectedClassId(data.classId);

        // Navigate directly to the newly
        // created subject's academic location.

        if (data.semesterId) {

          const semester = semesters.find(
            item =>
              item.id === data.semesterId
          );

          const batchId =
            responseData.batchId ||
            data.batchId ||
            semester?.batchId ||
            LEGACY_BATCH_ID;

          setSelectedBatchId(batchId);

          setSelectedSemesterId(
            data.semesterId
          );

          setCurrentView('SUBJECTS');

        } else {

          setSelectedBatchId(null);
          setSelectedSemesterId(null);

          setCurrentView('GENERAL');
        }

        showAlert(
          'success',
          'Subject created successfully'
        );

        await fetchData();

      } else {

        showAlert(
          'error',
          responseData.message ||
          responseData.error ||
          'Failed to create subject'
        );
      }

    } catch (error) {

      console.error(
        'Create Subject Error:',
        error
      );

      showAlert(
        'error',
        'Network error'
      );

    } finally {

      setIsCreating(false);
    }
  };

  // --------------------------------------
  // 8. DELETE SUBJECT
  // --------------------------------------

  const handleDelete = async () => {

    if (!deleteModal.id) return;

    setIsDeleting(true);

    const token =
      localStorage.getItem('token');

    try {

      const res = await fetch(
        `${API_BASE_URL}/api/subjects/${deleteModal.id}`,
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

        setDeleteModal({
          show: false,
          id: '',
          name: ''
        });

        showAlert(
          'success',
          'Subject deleted'
        );

        await fetchData();

      } else {

        showAlert(
          'error',
          responseData.message ||
          responseData.error ||
          'Failed to delete subject'
        );
      }

    } catch (error) {

      console.error(
        'Delete Subject Error:',
        error
      );

      showAlert(
        'error',
        'Network error'
      );

    } finally {

      setIsDeleting(false);
    }
  };

  // --------------------------------------
  // 9. FILTERING LOGIC
  // --------------------------------------

  const normalizedSearch =
    searchTerm.trim().toLowerCase();

  const matchesSearch = (
    ...values: (string | null | undefined)[]
  ) => {

    return values.some(value =>
      String(value ?? '')
        .toLowerCase()
        .includes(normalizedSearch)
    );
  };

  const classIds = new Set(
    classes.map(cls => cls.id)
  );

  const batchMap = new Map(
    batches.map(batch => [
      batch.id,
      batch
    ])
  );

  const semesterMap = new Map(
    semesters.map(semester => [
      semester.id,
      semester
    ])
  );

  // Identify subjects that cannot be placed
  // inside the normal academic navigation.

  const isUnassignedSubject = (
    subject: Subject
  ): boolean => {

    if (
      subject.hasMissingProgram ||
      subject.hasMissingSemester ||
      subject.hasInvalidSemesterProgram ||
      subject.hasMissingBatch ||
      subject.hasInvalidBatchProgram
    ) {
      return true;
    }

    if (!classIds.has(subject.classId)) {
      return true;
    }

    if (subject.semesterId) {

      const semester =
        semesterMap.get(subject.semesterId);

      if (
        !semester ||
        semester.classId !== subject.classId
      ) {
        return true;
      }

      if (semester.batchId) {

        const batch =
          batchMap.get(semester.batchId);

        if (
          !batch ||
          batch.classId !== subject.classId
        ) {
          return true;
        }
      }
    }

    return false;
  };

  const unassignedSubjects =
    subjects.filter(isUnassignedSubject);

  const unassignedSubjectIds = new Set(
    unassignedSubjects.map(
      subject => subject.id
    )
  );

  const validSubjects = subjects.filter(
    subject =>
      !unassignedSubjectIds.has(subject.id)
  );

  // A. Programs

  const filteredClasses = classes.filter(
    cls => matchesSearch(cls.name)
  );

  // B. Academic batches

  const currentBatches = selectedClassId

    ? batches
        .filter(
          batch =>
            batch.classId === selectedClassId
        )
        .sort(
          (a, b) =>
            b.admissionYear - a.admissionYear
        )

    : [];

  const filteredBatches =
    currentBatches.filter(batch =>
      matchesSearch(
        batch.name,
        String(batch.admissionYear),
        batch.status
      )
    );

  // C. Legacy semesters

  const legacySemesters = selectedClassId

    ? semesters.filter(
        semester =>
          semester.classId === selectedClassId &&
          !semester.batchId
      )

    : [];

  // D. General subjects

  const generalSubjects = selectedClassId

    ? validSubjects.filter(
        subject =>
          subject.classId === selectedClassId &&
          !subject.semesterId
      )

    : [];

  // E. Batch-specific semesters

  const currentSemesters = selectedClassId

    ? semesters
        .filter(semester => {

          if (
            semester.classId !== selectedClassId
          ) {
            return false;
          }

          if (isLegacyBatch) {
            return !semester.batchId;
          }

          return (
            Boolean(selectedBatchId) &&
            semester.batchId === selectedBatchId
          );
        })
        .filter(semester =>
          matchesSearch(
            semester.name,
            semester.status
          )
        )
        .sort(
          (a, b) =>
            (a.semesterNumber ?? 0) -
            (b.semesterNumber ?? 0)
        )

    : [];

  // F. Subjects in the selected view

  const currentSubjects = (() => {

    let subjectList: Subject[] = [];

    if (currentView === 'GENERAL') {

      subjectList = generalSubjects;

    } else if (
      currentView === 'UNASSIGNED'
    ) {

      subjectList = unassignedSubjects;

    } else if (
      currentView === 'SUBJECTS' &&
      selectedSemesterId
    ) {

      subjectList = validSubjects.filter(
        subject =>
          subject.classId === selectedClassId &&
          subject.semesterId === selectedSemesterId
      );
    }

    return subjectList.filter(subject =>
      matchesSearch(
        subject.name,
        subject.code,
        subject.teacherName,
        subject.teacher?.fullName,
        subject.className
      )
    );

  })();

  // --------------------------------------
  // 10. NAVIGATION HANDLERS
  // --------------------------------------

  const handleSelectClass = (
    classId: string
  ) => {

    setSelectedClassId(classId);

    setSelectedBatchId(null);
    setSelectedSemesterId(null);

    setSearchTerm('');

    setCurrentView('BATCHES');
  };

  const handleSelectBatch = (
    batchId: string
  ) => {

    setSelectedBatchId(batchId);
    setSelectedSemesterId(null);

    setSearchTerm('');

    setCurrentView('SEMESTERS');
  };

  const handleSelectSemester = (
    semesterId: string
  ) => {

    setSelectedSemesterId(semesterId);

    setSearchTerm('');

    setCurrentView('SUBJECTS');
  };

  const handleGeneralSubjects = () => {

    setSelectedBatchId(null);
    setSelectedSemesterId(null);

    setSearchTerm('');

    setCurrentView('GENERAL');
  };

  const handleUnassignedSubjects = () => {

    setSelectedClassId(null);
    setSelectedBatchId(null);
    setSelectedSemesterId(null);

    setSearchTerm('');

    setCurrentView('UNASSIGNED');
  };

  const handleBack = () => {

    setSearchTerm('');

    switch (currentView) {

      case 'SUBJECTS':

        setSelectedSemesterId(null);

        setCurrentView('SEMESTERS');

        break;

      case 'SEMESTERS':

        setSelectedBatchId(null);
        setSelectedSemesterId(null);

        setCurrentView('BATCHES');

        break;

      case 'GENERAL':

        setSelectedBatchId(null);
        setSelectedSemesterId(null);

        setCurrentView('BATCHES');

        break;

      case 'BATCHES':
      case 'UNASSIGNED':

        setSelectedClassId(null);
        setSelectedBatchId(null);
        setSelectedSemesterId(null);

        setCurrentView('PROGRAMS');

        break;

      default:

        setCurrentView('PROGRAMS');

        break;
    }
  };

  // --------------------------------------
  // 11. BREADCRUMB HELPERS
  // --------------------------------------

  const getBreadcrumbTitle = () => {

    switch (currentView) {

      case 'BATCHES':

        return selectedClass?.name ||
          'Academic Batches';

      case 'SEMESTERS':

        return isLegacyBatch

          ? 'Legacy Semesters'

          : selectedBatch?.name ||
            'Academic Semesters';

      case 'SUBJECTS':

        return selectedSemester?.name ||
          'Semester Subjects';

      case 'GENERAL':

        return 'General Subjects';

      case 'UNASSIGNED':

        return 'Unassigned Subjects';

      default:

        return 'Manage Subjects';
    }
  };

  const getBreadcrumbSubtitle = () => {

    switch (currentView) {

      case 'BATCHES':

        return 'Select an academic batch to view semesters';

      case 'SEMESTERS':

        return isLegacyBatch

          ? `${selectedClass?.name || 'Program'} • Existing unassigned semesters`

          : `${selectedClass?.name || 'Program'} • Select a semester`;

      case 'SUBJECTS':

        return [
          selectedClass?.name,

          isLegacyBatch

            ? 'Legacy Semesters'

            : selectedBatch?.name,

          selectedSemester?.name

        ]
          .filter(Boolean)
          .join(' • ');

      case 'GENERAL':

        return `${selectedClass?.name || 'Program'} • Subjects applicable across all batches`;

      case 'UNASSIGNED':

        return 'Subjects with missing or invalid academic relationships';

      default:

        return 'Organize curriculum by Program, Batch and Semester.';
    }
  };

  // --------------------------------------
  // 12. RENDER
  // --------------------------------------

  return (
    <div className="subject-page">

      <FeedbackAlert
        isOpen={alertInfo.show}
        type={alertInfo.type}
        message={alertInfo.msg}
        onClose={() =>
          setAlertInfo(previous => ({
            ...previous,
            show: false
          }))
        }
      />

      {/* HEADER */}

      <div className="page-header">

        <div className="header-content">

          {currentView !== 'PROGRAMS' ? (

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '1rem'
              }}
            >

              <button
                type="button"
                className="back-btn-round"
                onClick={handleBack}
                aria-label="Go back"
              >
                <FaArrowLeft />
              </button>

              <div>

                <h2>
                  {getBreadcrumbTitle()}
                </h2>

                <p>
                  {getBreadcrumbSubtitle()}
                </p>

              </div>

            </div>

          ) : (

            <div>

              <h2>
                <FaBook /> Manage Subjects
              </h2>

              <p>
                Organize curriculum by Program,
                Batch and Semester.
              </p>

            </div>

          )}

        </div>

        <div className="header-actions">

          <div className="search-box">

            <FaSearch />

            <input
              placeholder="Search..."
              value={searchTerm}
              onChange={e =>
                setSearchTerm(e.target.value)
              }
            />

          </div>

          <button
            type="button"
            className="btn-add-primary"
            onClick={() =>
              setIsCreateModalOpen(true)
            }
          >
            <FaPlus /> Add Subject
          </button>

        </div>

      </div>

      {/* CONTENT AREA */}

      <div className="content-area">

        {isLoading ? (

          <div className="grid-view">

            {Array.from(
              { length: 4 },
              (_, i) => (

                <Skeleton
                  key={i}
                  variant="rectangular"
                  height={140}
                  style={{
                    borderRadius: 16
                  }}
                />

              )
            )}

          </div>

        ) : (

          <>

            {/* VIEW 1: PROGRAMS */}

            {currentView === 'PROGRAMS' && (

              <div className="grid-view">

                {filteredClasses.map(cls => {

                  const batchCount =
                    batches.filter(
                      batch =>
                        batch.classId === cls.id
                    ).length;

                  const subjectCount =
                    validSubjects.filter(
                      subject =>
                        subject.classId === cls.id
                    ).length;

                  return (

                    <div
                      key={cls.id}
                      className="nav-box"
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        handleSelectClass(cls.id)
                      }
                      onKeyDown={e => {

                        if (
                          e.key === 'Enter' ||
                          e.key === ' '
                        ) {

                          e.preventDefault();

                          handleSelectClass(cls.id);
                        }
                      }}
                    >

                      <div className="box-icon">
                        <FaLayerGroup />
                      </div>

                      <div className="box-info">

                        <h3>{cls.name}</h3>

                        <p>
                          {batchCount} Batch
                          {batchCount !== 1 ? 'es' : ''}
                          {' • '}
                          {subjectCount} Subject
                          {subjectCount !== 1 ? 's' : ''}
                        </p>

                      </div>

                      <div className="box-arrow">
                        <FaFolderOpen />
                      </div>

                    </div>

                  );
                })}

                {/* UNASSIGNED SUBJECTS */}

                {unassignedSubjects.length > 0 &&
                  matchesSearch(
                    'Unassigned Subjects',
                    'Missing Program',
                    'Invalid Relationships'
                  ) && (

                  <div
                    className="nav-box"
                    role="button"
                    tabIndex={0}
                    onClick={
                      handleUnassignedSubjects
                    }
                    onKeyDown={e => {

                      if (
                        e.key === 'Enter' ||
                        e.key === ' '
                      ) {

                        e.preventDefault();

                        handleUnassignedSubjects();
                      }
                    }}
                  >

                    <div className="box-icon">
                      <FaBook />
                    </div>

                    <div className="box-info">

                      <h3>
                        Unassigned Subjects
                      </h3>

                      <p>
                        {unassignedSubjects.length}
                        {' '}Subject
                        {unassignedSubjects.length !== 1
                          ? 's'
                          : ''}
                        {' • '}Requires review
                      </p>

                    </div>

                    <div className="box-arrow">
                      <FaFolderOpen />
                    </div>

                  </div>

                )}

                {filteredClasses.length === 0 &&
                  !(
                    unassignedSubjects.length > 0 &&
                    matchesSearch(
                      'Unassigned Subjects',
                      'Missing Program',
                      'Invalid Relationships'
                    )
                  ) && (

                  <div className="empty-state">
                    No programs found.
                  </div>

                )}

              </div>

            )}

            {/* VIEW 2: ACADEMIC BATCHES */}

            {currentView === 'BATCHES' && (

              <div className="grid-view">

                {/* GENERAL SUBJECTS */}

                {matchesSearch(
                  'General Subjects',
                  'All Batches'
                ) && (

                  <div
                    className="nav-box"
                    role="button"
                    tabIndex={0}
                    onClick={
                      handleGeneralSubjects
                    }
                    onKeyDown={e => {

                      if (
                        e.key === 'Enter' ||
                        e.key === ' '
                      ) {

                        e.preventDefault();

                        handleGeneralSubjects();
                      }
                    }}
                  >

                    <div className="box-icon">
                      <FaBook />
                    </div>

                    <div className="box-info">

                      <h3>
                        General Subjects
                      </h3>

                      <p>
                        {generalSubjects.length}
                        {' '}Subject
                        {generalSubjects.length !== 1
                          ? 's'
                          : ''}
                        {' • '}All Batches
                      </p>

                    </div>

                    <div className="box-arrow">
                      <FaFolderOpen />
                    </div>

                  </div>

                )}

                {/* ACADEMIC BATCH CARDS */}

                {filteredBatches.map(batch => {

                  const batchSemesters =
                    semesters.filter(
                      semester =>
                        semester.batchId === batch.id &&
                        semester.classId === batch.classId
                    );

                  const batchSemesterIds =
                    new Set(
                      batchSemesters.map(
                        semester => semester.id
                      )
                    );

                  const subjectCount =
                    validSubjects.filter(
                      subject =>
                        subject.semesterId &&
                        batchSemesterIds.has(
                          subject.semesterId
                        )
                    ).length;

                  return (

                    <div
                      key={batch.id}
                      className="nav-box"
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        handleSelectBatch(batch.id)
                      }
                      onKeyDown={e => {

                        if (
                          e.key === 'Enter' ||
                          e.key === ' '
                        ) {

                          e.preventDefault();

                          handleSelectBatch(batch.id);
                        }
                      }}
                    >

                      <div className="box-icon">
                        <FaUserFriends />
                      </div>

                      <div className="box-info">

                        <h3>
                          {batch.name ||
                            `${selectedClass?.name || ''} ${batch.admissionYear}-${
                              batch.completionYear ??
                              batch.admissionYear +
                              batch.durationYears
                            }`
                          }
                        </h3>

                        <p>
                          {batchSemesters.length}
                          {' '}Semester
                          {batchSemesters.length !== 1
                            ? 's'
                            : ''}
                          {' • '}
                          {subjectCount}
                          {' '}Subject
                          {subjectCount !== 1
                            ? 's'
                            : ''}
                        </p>

                      </div>

                      <div className="box-arrow">
                        <FaFolderOpen />
                      </div>

                    </div>

                  );
                })}

                {/* LEGACY SEMESTERS */}

                {legacySemesters.length > 0 &&
                  matchesSearch(
                    'Legacy Semesters',
                    'Unassigned Semesters'
                  ) && (

                  <div
                    className="nav-box"
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      handleSelectBatch(
                        LEGACY_BATCH_ID
                      )
                    }
                    onKeyDown={e => {

                      if (
                        e.key === 'Enter' ||
                        e.key === ' '
                      ) {

                        e.preventDefault();

                        handleSelectBatch(
                          LEGACY_BATCH_ID
                        );
                      }
                    }}
                  >

                    <div className="box-icon">
                      <FaCalendarAlt />
                    </div>

                    <div className="box-info">

                      <h3>
                        Legacy Semesters
                      </h3>

                      <p>
                        {legacySemesters.length}
                        {' '}Semester
                        {legacySemesters.length !== 1
                          ? 's'
                          : ''}
                        {' • '}Not assigned to a batch
                      </p>

                    </div>

                    <div className="box-arrow">
                      <FaFolderOpen />
                    </div>

                  </div>

                )}

                {filteredBatches.length === 0 &&
                  !matchesSearch(
                    'General Subjects',
                    'All Batches'
                  ) &&
                  !(
                    legacySemesters.length > 0 &&
                    matchesSearch(
                      'Legacy Semesters',
                      'Unassigned Semesters'
                    )
                  ) && (

                  <div className="empty-state">
                    No academic batches found.
                  </div>

                )}

              </div>

            )}

            {/* VIEW 3: SEMESTERS */}

            {currentView === 'SEMESTERS' && (

              <div className="grid-view">

                {currentSemesters.length > 0 ? (

                  currentSemesters.map(sem => {

                    const subCount =
                      validSubjects.filter(
                        subject =>
                          subject.semesterId === sem.id
                      ).length;

                    return (

                      <div
                        key={sem.id}
                        className="nav-box"
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          handleSelectSemester(
                            sem.id
                          )
                        }
                        onKeyDown={e => {

                          if (
                            e.key === 'Enter' ||
                            e.key === ' '
                          ) {

                            e.preventDefault();

                            handleSelectSemester(
                              sem.id
                            );
                          }
                        }}
                      >

                        <div className="box-icon">
                          <FaCalendarAlt />
                        </div>

                        <div className="box-info">

                          <h3>{sem.name}</h3>

                          <p>
                            {subCount} Subject
                            {subCount !== 1
                              ? 's'
                              : ''}

                            {sem.status &&
                              ` • ${sem.status}`
                            }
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

                    <p>
                      No semesters found in{' '}

                      {isLegacyBatch

                        ? 'Legacy Semesters'

                        : selectedBatch?.name ||
                          'this academic batch'

                      }.
                    </p>

                  </div>

                )}

              </div>

            )}

            {/* VIEW 4: SUBJECTS */}

            {(
              currentView === 'SUBJECTS' ||
              currentView === 'GENERAL' ||
              currentView === 'UNASSIGNED'
            ) && (

              <div className="list-view">

                {currentSubjects.length > 0 ? (

                  currentSubjects.map(sub => {

                    const teacherName =
                      sub.teacherName ||
                      sub.teacher?.fullName ||
                      'Unassigned';

                    return (

                      <div
                        key={sub.id}
                        className="list-row"
                      >

                        <div className="row-left">

                          <div className="icon-box">
                            <FaBook />
                          </div>

                          <div className="info">

                            <h3>{sub.name}</h3>

                            <div className="details">

                              <span>
                                <FaBarcode />
                                {' '}{sub.code}
                              </span>

                              <span>

                                {sub.teacherAvatar ? (

                                  <img
                                    src={sub.teacherAvatar}
                                    alt={teacherName}
                                    loading="lazy"
                                    style={{
                                      width: '22px',
                                      height: '22px',
                                      borderRadius: '50%',
                                      objectFit: 'cover',
                                      verticalAlign: 'middle',
                                      marginRight: '5px'
                                    }}
                                    onError={e => {

                                      e.currentTarget.style.display =
                                        'none';

                                    }}
                                  />

                                ) : (

                                  <FaChalkboardTeacher />

                                )}

                                {' '}{teacherName}

                              </span>

                              {currentView ===
                                'UNASSIGNED' && (

                                <span>

                                  <FaLayerGroup />

                                  {' '}
                                  {sub.className ||
                                    'Missing Program'}

                                </span>

                              )}

                            </div>

                            {currentView ===
                              'UNASSIGNED' && (

                              <p
                                style={{
                                  color: '#dc2626',
                                  fontSize: '12px',
                                  marginTop: '5px'
                                }}
                              >
                                Academic relationship
                                requires review.
                              </p>

                            )}

                          </div>

                        </div>

                        <div className="row-right">

                          <button
                            type="button"
                            className="delete-btn"
                            onClick={() =>
                              setDeleteModal({
                                show: true,
                                id: sub.id,
                                name: sub.name
                              })
                            }
                          >
                            <FaTrash /> Delete
                          </button>

                        </div>

                      </div>

                    );
                  })

                ) : (

                  <div className="empty-state">

                    <p>

                      {currentView === 'GENERAL'

                        ? 'No general subjects found.'

                        : currentView === 'UNASSIGNED'

                          ? 'No unassigned subjects found.'

                          : `No subjects found in ${
                              selectedSemester?.name ||
                              'this semester'
                            }.`

                      }

                    </p>

                    {currentView !== 'UNASSIGNED' && (

                      <button
                        type="button"
                        className="link-btn"
                        onClick={() =>
                          setIsCreateModalOpen(true)
                        }
                      >
                        Add Subject?
                      </button>

                    )}

                  </div>

                )}

              </div>

            )}

          </>

        )}

      </div>

      {/* CREATE SUBJECT MODAL */}

      <CreateSubjectModal
        isOpen={isCreateModalOpen}
        onClose={() =>
          setIsCreateModalOpen(false)
        }
        onSave={handleCreate}
        isLoading={isCreating}
      />

      {/* DELETE SUBJECT MODAL */}

      <DeleteModal
        isOpen={deleteModal.show}
        onClose={() =>
          setDeleteModal(previous => ({
            ...previous,
            show: false
          }))
        }
        onConfirm={handleDelete}
        title="Delete Subject"
        message="Are you sure you want to delete"
        itemName={deleteModal.name}
        isLoading={isDeleting}
      />

    </div>
  );
};

export default SubjectManager;