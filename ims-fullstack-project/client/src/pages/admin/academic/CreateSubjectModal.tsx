// client/src/components/admin/CreateSubjectModal.tsx

import React, { useState, useEffect } from 'react';
import { FaTimes, FaBook, FaCheck } from 'react-icons/fa';
import type { SelectChangeEvent } from '@mui/material';
import CustomSelect from '../../../components/common/CustomSelect';
import './CreateSubjectModal.scss';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

// --------------------------------------
// 1. INTERFACES
// --------------------------------------

export interface SubjectFormData {
  name: string;
  code: string;
  classId: string;
  teacherId: string;
  semesterId: string;
  batchId?: string;
}

interface ClassOption {
  id: string;
  name: string;
  section?: string;
  durationYears?: number;
}

interface TeacherOption {
  id: string;
  name: string;
  role: string;
}

interface BatchOption {
  id: string;
  name: string;
  classId: string;
  admissionYear: number;
  completionYear?: number;
  durationYears: number;
  status?: string;
}

interface SemesterOption {
  id: string;
  name: string;
  classId?: string;
  programName?: string;
  batchId?: string | null;
  semesterNumber?: number | null;
  status?: string;
}

interface RawStaff {
  id: string;
  name: string;
  role: string;
}

interface CreateSubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: SubjectFormData) => Promise<void>;
  isLoading: boolean;
}

// --------------------------------------
// 2. INITIAL FORM DATA
// --------------------------------------

const getInitialFormData = (): SubjectFormData => ({
  name: '',
  code: '',
  classId: '',
  teacherId: '',
  semesterId: '',
  batchId: ''
});

// --------------------------------------
// 3. COMPONENT
// --------------------------------------

export const CreateSubjectModal: React.FC<
  CreateSubjectModalProps
> = ({
  isOpen,
  onClose,
  onSave,
  isLoading
}) => {

  const [formData, setFormData] =
    useState<SubjectFormData>(getInitialFormData);

  const [classes, setClasses] =
    useState<ClassOption[]>([]);

  const [teachers, setTeachers] =
    useState<TeacherOption[]>([]);

  const [batches, setBatches] =
    useState<BatchOption[]>([]);

  const [semesters, setSemesters] =
    useState<SemesterOption[]>([]);

  const [isFetching, setIsFetching] =
    useState(false);

  const [fetchError, setFetchError] =
    useState('');

  const [formError, setFormError] =
    useState('');

  // --------------------------------------
  // 4. FETCH DATA
  // --------------------------------------

  useEffect(() => {

    if (!isOpen) return;

    const controller = new AbortController();

    setFormData(getInitialFormData());
    setFormError('');
    setFetchError('');

    const fetchData = async () => {

      setIsFetching(true);

      try {

        const token = sessionStorage.getItem('token');

        const headers = {
          Authorization: `Bearer ${token}`
        };

        const [
          classesResponse,
          staffResponse,
          batchesResponse,
          semestersResponse
        ] = await Promise.all([

          fetch(`${API_BASE_URL}/api/classes`, {
            headers,
            signal: controller.signal
          }),

          fetch(`${API_BASE_URL}/api/staff`, {
            headers,
            signal: controller.signal
          }),

          fetch(`${API_BASE_URL}/api/batches`, {
            headers,
            signal: controller.signal
          }),

          fetch(`${API_BASE_URL}/api/semesters`, {
            headers,
            signal: controller.signal
          })

        ]);

        if (
          !classesResponse.ok ||
          !staffResponse.ok ||
          !batchesResponse.ok ||
          !semestersResponse.ok
        ) {
          throw new Error(
            'Failed to load subject configuration data.'
          );
        }

        const [
          classesData,
          staffData,
          batchesData,
          semestersData
        ] = await Promise.all([

          classesResponse.json(),
          staffResponse.json(),
          batchesResponse.json(),
          semestersResponse.json()

        ]);

        if (controller.signal.aborted) return;

        // Programs

        const classList = Array.isArray(classesData)
          ? classesData
          : classesData.classes || classesData.data || [];

        setClasses(
          Array.isArray(classList) ? classList : []
        );

        // Academic batches

        const batchList = Array.isArray(batchesData)
          ? batchesData
          : batchesData.batches || batchesData.data || [];

        setBatches(
          Array.isArray(batchList) ? batchList : []
        );

        // Semesters

        const semesterList = Array.isArray(semestersData)
          ? semestersData
          : semestersData.semesters ||
            semestersData.data ||
            [];

        setSemesters(
          Array.isArray(semesterList)
            ? semesterList
            : []
        );

        // Teachers

        const staffList = Array.isArray(staffData)
          ? staffData
          : staffData.staff || staffData.data || [];

        const teacherList = (
          Array.isArray(staffList)
            ? staffList as RawStaff[]
            : []
        )
          .filter(
            staff =>
              String(staff.role)
                .trim()
                .toUpperCase() === 'TEACHER'
          )
          .map(teacher => ({
            id: teacher.id,
            name: teacher.name,
            role: teacher.role
          }));

        setTeachers(teacherList);

      } catch (error) {

        if (controller.signal.aborted) return;

        console.error(
          'Failed to fetch subject configuration:',
          error
        );

        setFetchError(
          'Failed to load programs, batches, semesters or teachers. Please reopen the modal and try again.'
        );

        setClasses([]);
        setTeachers([]);
        setBatches([]);
        setSemesters([]);

      } finally {

        if (!controller.signal.aborted) {
          setIsFetching(false);
        }
      }
    };

    void fetchData();

    return () => {
      controller.abort();
    };

  }, [isOpen]);

  // --------------------------------------
  // 5. FORM HANDLERS
  // --------------------------------------

  const handleClassChange = (
    e: SelectChangeEvent<string | number>
  ) => {

    setFormError('');

    setFormData(previous => ({
      ...previous,
      classId: String(e.target.value),
      batchId: '',
      semesterId: ''
    }));
  };

  const handleBatchChange = (
    e: SelectChangeEvent<string | number>
  ) => {

    setFormError('');

    setFormData(previous => ({
      ...previous,
      batchId: String(e.target.value),
      semesterId: ''
    }));
  };

  const handleSelectChange =
    (field: keyof SubjectFormData) =>
    (e: SelectChangeEvent<string | number>) => {

      setFormError('');

      setFormData(previous => ({
        ...previous,
        [field]: String(e.target.value)
      }));
    };

  // --------------------------------------
  // 6. DROPDOWN OPTIONS
  // --------------------------------------

  const classOptions = classes.map(cls => ({
    value: cls.id,
    label: cls.name
  }));

  const teacherOptions = [
    {
      value: '',
      label: 'Unassigned'
    },
    ...teachers.map(teacher => ({
      value: teacher.id,
      label: teacher.name
    }))
  ];

  // Filter batches by selected program.

  const filteredBatches = formData.classId

    ? batches
        .filter(
          batch =>
            batch.classId === formData.classId
        )
        .sort(
          (a, b) =>
            b.admissionYear - a.admissionYear
        )

    : [];

  const batchOptions = [

    {
      value: '',
      label: 'General / All Batches'
    },

    ...filteredBatches.map(batch => ({

      value: batch.id,

      label:
        batch.name ||
        `${batch.admissionYear}-${
          batch.completionYear ??
          batch.admissionYear + batch.durationYears
        }`

    }))

  ];

  // Filter semesters by both program and batch.

  const filteredSemesters = formData.classId

    ? semesters
        .filter(semester => {

          if (
            semester.classId !== formData.classId
          ) {
            return false;
          }

          if (formData.batchId) {

            return (
              semester.batchId === formData.batchId
            );
          }

          // Preserve access to existing legacy semesters
          // that have not yet been assigned to a batch.

          return !semester.batchId;

        })
        .sort(
          (a, b) =>
            (a.semesterNumber ?? 0) -
            (b.semesterNumber ?? 0)
        )

    : [];

  const semesterOptions = [

    ...(!formData.batchId
      ? [
          {
            value: '',
            label: 'General / All Semesters'
          }
        ]
      : []),

    ...filteredSemesters.map(semester => ({

      value: semester.id,

      label: semester.batchId

        ? semester.name

        : `${semester.name} (Legacy)`

    }))

  ];

  // --------------------------------------
  // 7. SUBMIT FORM
  // --------------------------------------

  const handleSubmit = async (
    e: React.FormEvent
  ) => {

    e.preventDefault();

    setFormError('');

    if (isLoading || isFetching || fetchError) {
      return;
    }

    const name = formData.name.trim();
    const code = formData.code.trim();

    if (!name || !code || !formData.classId) {

      setFormError(
        'Subject name, subject code and program are required.'
      );

      return;
    }

    const selectedProgram = classes.find(
      cls => cls.id === formData.classId
    );

    if (!selectedProgram) {

      setFormError(
        'Please select a valid program.'
      );

      return;
    }

    // Validate academic batch.

    if (formData.batchId) {

      const selectedBatch = filteredBatches.find(
        batch => batch.id === formData.batchId
      );

      if (!selectedBatch) {

        setFormError(
          'Please select a valid academic batch.'
        );

        return;
      }

      if (!formData.semesterId) {

        setFormError(
          'Please select a semester for the academic batch.'
        );

        return;
      }
    }

    // Validate selected semester.

    if (formData.semesterId) {

      const selectedSemester =
        filteredSemesters.find(
          semester =>
            semester.id === formData.semesterId
        );

      if (!selectedSemester) {

        setFormError(
          'Selected semester does not belong to the selected program or batch.'
        );

        return;
      }
    }

    try {

      await onSave({

        name,
        code,

        classId: formData.classId,

        teacherId: formData.teacherId,

        semesterId: formData.semesterId,

        batchId: formData.batchId || ''

      });

      // The parent component handles closing the modal.
      // Form data is reset when the modal opens again.
      // This preserves entered values if saving fails.

    } catch (error) {

      console.error(
        'Failed to save subject:',
        error
      );

      setFormError(
        'Failed to save subject. Please try again.'
      );
    }
  };

  if (!isOpen) return null;

  // --------------------------------------
  // 8. RENDER
  // --------------------------------------

  return (
    <div className="subject-modal-overlay">
      <div className="subject-modal-container">

        {/* Header */}

        <div className="modal-header">
          <div className="header-title">
            <div className="icon-box">
              <FaBook />
            </div>

            <h3>Add New Subject</h3>
          </div>

          <button
            type="button"
            className="close-btn"
            onClick={onClose}
            disabled={isLoading}
          >
            <FaTimes />
          </button>
        </div>

        <form onSubmit={handleSubmit}>

          <div className="modal-body">

            <p className="modal-subtitle">
              Define a new course or subject for a
              specific curriculum.
            </p>

            {/* Loading Status */}

            {isFetching && (
              <p className="modal-subtitle">
                Loading academic configuration...
              </p>
            )}

            {/* Fetch Error */}

            {fetchError && (
              <div
                role="alert"
                style={{
                  color: '#dc2626',
                  fontSize: '13px',
                  marginBottom: '12px'
                }}
              >
                {fetchError}
              </div>
            )}

            {/* Form Validation Error */}

            {formError && (
              <div
                role="alert"
                style={{
                  color: '#dc2626',
                  fontSize: '13px',
                  marginBottom: '12px'
                }}
              >
                {formError}
              </div>
            )}

            {/* Subject Name */}

            <div className="form-group">

              <label>
                Subject Name{' '}
                <span className="required">*</span>
              </label>

              <input
                placeholder="e.g. Advanced Mathematics"
                value={formData.name}
                onChange={e =>
                  setFormData(previous => ({
                    ...previous,
                    name: e.target.value
                  }))
                }
                required
                autoFocus
                disabled={isLoading}
              />

            </div>

            {/* Subject Code */}

            <div className="form-group">

              <label>
                Subject Code{' '}
                <span className="required">*</span>
              </label>

              <input
                placeholder="e.g. MTH-101"
                value={formData.code}
                onChange={e =>
                  setFormData(previous => ({
                    ...previous,
                    code: e.target.value
                  }))
                }
                required
                disabled={isLoading}
              />

            </div>

            {/* CUSTOM SELECT: CLASS / PROGRAM */}

            <div className="form-group">

              <CustomSelect
                label="Assign Class / Program"
                placeholder="Select Class first..."
                value={formData.classId}
                onChange={handleClassChange}
                options={classOptions}
                required={true}
                disabled={
                  isLoading ||
                  isFetching ||
                  Boolean(fetchError)
                }
              />

            </div>

            {/* CUSTOM SELECT: ACADEMIC BATCH */}

            <div className="form-group">

              <CustomSelect
                label="Academic Batch (Optional)"
                placeholder={
                  formData.classId
                    ? 'Select Academic Batch...'
                    : 'Select Class first'
                }
                value={formData.batchId || ''}
                onChange={handleBatchChange}
                options={batchOptions}
                disabled={
                  !formData.classId ||
                  isLoading ||
                  isFetching ||
                  Boolean(fetchError)
                }
              />

            </div>

            {/* CUSTOM SELECT: SEMESTER */}

            <div className="form-group">

              <CustomSelect
                label={
                  formData.batchId
                    ? 'Semester'
                    : 'Semester (Optional)'
                }
                placeholder={
                  !formData.classId

                    ? 'Select Class first'

                    : formData.batchId

                      ? 'Select Semester...'

                      : 'General / All Semesters'
                }
                value={formData.semesterId}
                onChange={
                  handleSelectChange('semesterId')
                }
                options={semesterOptions}
                required={Boolean(formData.batchId)}
                disabled={
                  !formData.classId ||
                  isLoading ||
                  isFetching ||
                  Boolean(fetchError)
                }
              />

            </div>

            {/* CUSTOM SELECT: TEACHER */}

            <div className="form-group">

              <CustomSelect
                label="Assign Teacher (Optional)"
                placeholder="Select Teacher..."
                value={formData.teacherId}
                onChange={
                  handleSelectChange('teacherId')
                }
                options={teacherOptions}
                disabled={
                  isLoading ||
                  isFetching ||
                  Boolean(fetchError)
                }
              />

            </div>

          </div>

          {/* Footer */}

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
              disabled={
                isLoading ||
                isFetching ||
                Boolean(fetchError) ||
                Boolean(
                  formData.batchId &&
                  !formData.semesterId
                )
              }
            >
              {isLoading
                ? 'Saving...'
                : <>
                    <FaCheck /> Save Subject
                  </>
              }
            </button>

          </div>

        </form>

      </div>
    </div>
  );
};