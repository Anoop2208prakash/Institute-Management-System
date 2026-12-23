// client/src/components/admin/CreateClassModal.tsx

import React, { useState, useEffect } from 'react';
import { FaTimes, FaLayerGroup, FaCheck } from 'react-icons/fa';
import './CreateClassModal.scss';

export interface ClassFormData {
  name: string;
  description: string;
  durationYears: number;
  academicStartYear: number;
  autoCreateBatches: boolean;
}

interface CreateClassModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: ClassFormData) => Promise<void>;
  isLoading: boolean;
}

// Get the current academic year in Indian Standard Time.
// Academic year starts in August.
const getCurrentAcademicYear = (): number => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'numeric'
  }).formatToParts(new Date());

  const year = Number(
    parts.find(part => part.type === 'year')?.value
  );

  const month = Number(
    parts.find(part => part.type === 'month')?.value
  );

  return month >= 8 ? year : year - 1;
};

// Initial form configuration
const getInitialFormData = (): ClassFormData => ({
  name: '',
  description: '',
  durationYears: 3,
  academicStartYear: getCurrentAcademicYear(),
  autoCreateBatches: true
});

export const CreateClassModal: React.FC<CreateClassModalProps> = ({
  isOpen,
  onClose,
  onSave,
  isLoading
}) => {

  const [formData, setFormData] = useState<ClassFormData>(
    getInitialFormData
  );

  // Reset form whenever the modal opens.
  useEffect(() => {
    if (isOpen) {
      setFormData(getInitialFormData());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Automatically calculate total semesters.
  const totalSemesters = formData.durationYears * 2;

  // Automatically calculate the course completion year.
  const completionYear =
    formData.academicStartYear + formData.durationYears;

  const isValidDuration =
    Number.isInteger(formData.durationYears) &&
    formData.durationYears >= 1 &&
    formData.durationYears <= 10;

  const isValidAcademicYear =
    Number.isInteger(formData.academicStartYear) &&
    formData.academicStartYear >= 1900 &&
    formData.academicStartYear <= 2100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      isLoading ||
      !formData.name.trim() ||
      !isValidDuration ||
      !isValidAcademicYear
    ) {
      return;
    }

    await onSave({
      ...formData,
      name: formData.name.trim(),
      description: formData.description.trim()
    });

    // Do not reset here.
    // Preserve entered values if the API request fails.
    // The form resets when the modal opens again.
  };

  return (
    <div className="class-modal-overlay">
      <div className="class-modal-container">

        {/* Header */}
        <div className="modal-header">
          <div className="header-title">
            <div className="icon-box">
              <FaLayerGroup />
            </div>
            <h3>New Program</h3>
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

        <form onSubmit={handleSubmit}>
          <div className="modal-body">

            <p className="modal-subtitle">
              Create a permanent academic program with automatic
              yearly batches and semester schedules.
            </p>

            {/* Program Name */}
            <div className="form-group">
              <label>
                Program Name <span className="required">*</span>
              </label>

              <input
                type="text"
                placeholder="e.g. B.Tech Computer Science"
                value={formData.name}
                onChange={e =>
                  setFormData({
                    ...formData,
                    name: e.target.value
                  })
                }
                required
                autoFocus
                disabled={isLoading}
              />
            </div>

            {/* Description */}
            <div className="form-group">
              <label>Description</label>

              <textarea
                placeholder="Brief details about the curriculum..."
                value={formData.description}
                onChange={e =>
                  setFormData({
                    ...formData,
                    description: e.target.value
                  })
                }
                rows={3}
                disabled={isLoading}
              />
            </div>

            {/* Course Duration */}
            <div className="form-group">
              <label>
                Course Duration (Years)
                {' '}
                <span className="required">*</span>
              </label>

              <input
                type="number"
                placeholder="e.g. 3"
                min={1}
                max={10}
                step={1}
                value={formData.durationYears || ''}
                onChange={e =>
                  setFormData({
                    ...formData,
                    durationYears: Number(e.target.value)
                  })
                }
                required
                disabled={isLoading}
              />
            </div>

            {/* First Academic Admission Year */}
            <div className="form-group">
              <label>
                First Admission Year
                {' '}
                <span className="required">*</span>
              </label>

              <input
                type="number"
                placeholder="e.g. 2026"
                min={1900}
                max={2100}
                step={1}
                value={formData.academicStartYear || ''}
                onChange={e =>
                  setFormData({
                    ...formData,
                    academicStartYear: Number(e.target.value)
                  })
                }
                required
                disabled={isLoading}
              />
            </div>

            {/* Automatically Calculated Total Semesters */}
            <div className="form-group">
              <label>Total Semesters Per Batch</label>

              <input
                type="text"
                value={
                  isValidDuration
                    ? `${totalSemesters} Semesters`
                    : ''
                }
                readOnly
              />
            </div>

            {/* Automatic Academic Batch Configuration */}
            <div className="form-group">
              <label>Automatic Yearly Batches</label>

              <input
                type="text"
                value="Enabled"
                readOnly
              />

              <p className="modal-subtitle">
                A new academic batch will be generated every
                August without creating another program.
              </p>
            </div>

            {/* Academic Schedule Preview */}
            {isValidDuration && isValidAcademicYear && (
              <div className="form-group">
                <label>First Batch Schedule</label>

                <input
                  type="text"
                  value={
                    `${formData.academicStartYear}–${completionYear}`
                  }
                  readOnly
                />

                <p className="modal-subtitle">
                  Starts: 01 August {formData.academicStartYear}
                  <br />
                  Ends: 31 July {completionYear}
                  <br />
                  Each semester has a duration of six months.
                </p>
              </div>
            )}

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
                !formData.name.trim() ||
                !isValidDuration ||
                !isValidAcademicYear
              }
            >
              {isLoading
                ? 'Creating...'
                : <><FaCheck /> Create Program</>
              }
            </button>

          </div>
        </form>
      </div>
    </div>
  );
};