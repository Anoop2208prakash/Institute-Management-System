import React, { useState, useEffect, useCallback } from 'react';
import {
  FaEdit,
  FaEnvelope,
  FaPhone,
  FaIdCard,
  FaCalendarAlt,
  FaTint,
  FaSave,
  FaTimes,
  FaCamera,
  FaLock,
  FaCheck
} from 'react-icons/fa';

import Cropper from 'react-easy-crop';
import { getCroppedImg } from '../utils/canvasUtils';
import CustomSelect from '../components/common/CustomSelect';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import FeedbackAlert from '../components/common/FeedbackAlert';

import './ProfilePage.scss';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

const PROFILE_API = `${API_BASE_URL}/api/profile/me`;

// --- TYPES ---
interface ProfileData {
  id: string;
  name: string;
  email: string;
  sID: string;
  role: string;
  roleDisplay: string;
  avatar?: string;
  details: {
    phone?: string;
    bloodGroup?: string;
    joinDate?: string;
  };
}

interface PixelCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ToastAlertState {
  show: boolean;
  msg: string;
  type: 'success' | 'error';
}

// --- BLOOD GROUP OPTIONS ---
const bloodGroupOptions = [
  { value: '', label: 'Select...' },
  { value: 'A+', label: 'A+' },
  { value: 'A-', label: 'A-' },
  { value: 'B+', label: 'B+' },
  { value: 'B-', label: 'B-' },
  { value: 'O+', label: 'O+' },
  { value: 'O-', label: 'O-' },
  { value: 'AB+', label: 'AB+' },
  { value: 'AB-', label: 'AB-' }
];

// --- API ERROR HANDLER ---
const getApiError = async (
  response: Response,
  fallbackMessage: string
): Promise<string> => {
  try {
    const contentType =
      response.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const data = await response.json();

      if (typeof data?.message === 'string') {
        return data.message;
      }

      if (typeof data?.error === 'string') {
        return data.error;
      }
    }

    if (response.status === 404) {
      return 'Profile API endpoint not found. Please check backend routes.';
    }

    if (response.status === 401) {
      return 'Session expired. Please login again.';
    }

    if (response.status === 403) {
      return 'You do not have permission to perform this action.';
    }

    return `${fallbackMessage} (${response.status})`;

  } catch {
    return `${fallbackMessage} (${response.status})`;
  }
};

const ProfilePage: React.FC = () => {

  // --- PROFILE STATE ---
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [fetchError, setFetchError] = useState('');

  // --- TOAST ALERT STATE ---
  const [toastAlert, setToastAlert] = useState<ToastAlertState>({
    show: false,
    msg: '',
    type: 'success'
  });

  // --- CONFIRMATION MODAL STATE ---
  const [isConfirmationModalOpen, setIsConfirmationModalOpen] =
    useState(false);

  // --- EDIT STATE ---
  const [isEditing, setIsEditing] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    bloodGroup: '',
    password: '',
  });

  // --- CROPPER STATE ---
  const [newAvatar, setNewAvatar] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // --- CROPPER CONTROLS ---
  const [crop, setCrop] = useState({
    x: 0,
    y: 0
  });

  const [zoom, setZoom] = useState(1);

  const [croppedAreaPixels, setCroppedAreaPixels] =
    useState<PixelCrop | null>(null);

  const [isCropping, setIsCropping] = useState(false);

  const [tempImageSrc, setTempImageSrc] =
    useState<string | null>(null);

  // ------------------------------------------
  // SHOW TOAST ALERT
  // ------------------------------------------
  const showToast = useCallback((
    message: string,
    type: 'success' | 'error' = 'success'
  ) => {
    setToastAlert({
      show: true,
      msg: message,
      type
    });
  }, []);

  // ------------------------------------------
  // CLOSE TOAST ALERT
  // ------------------------------------------
  const handleCloseToast = useCallback(() => {
    setToastAlert(prev => ({
      ...prev,
      show: false
    }));
  }, []);

  // ------------------------------------------
  // FETCH PROFILE
  // ------------------------------------------
  const fetchProfile = useCallback(async (
    showErrorToast: boolean = true
  ) => {
    try {
      setFetchError('');

      const token = sessionStorage.getItem('token');

      if (!token) {
        throw new Error(
          'Session expired. Please login again.'
        );
      }

      const res = await fetch(PROFILE_API, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json'
        }
      });

      if (!res.ok) {
        throw new Error(
          await getApiError(
            res,
            'Failed to fetch profile'
          )
        );
      }

      const contentType =
        res.headers.get('content-type') || '';

      if (!contentType.includes('application/json')) {
        throw new Error(
          'Invalid response received from server.'
        );
      }

      const data: ProfileData = await res.json();

      setProfile(data);

      setFormData({
        fullName: data.name || '',
        phone: data.details?.phone || '',
        bloodGroup: data.details?.bloodGroup || '',
        password: ''
      });

      setPreviewUrl(null);
      setNewAvatar(null);

      return true;

    } catch (error) {
      console.error('Profile Fetch Error:', error);

      const message =
        error instanceof Error
          ? error.message
          : 'Failed to load profile.';

      setFetchError(message);

      if (showErrorToast) {
        showToast(message, 'error');
      }

      return false;

    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // --- CLEANUP AVATAR PREVIEW URL ---
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // ------------------------------------------
  // HANDLE INPUT CHANGE
  // ------------------------------------------
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const { name, value } = e.target;

    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // ------------------------------------------
  // HANDLE EDIT PROFILE
  // ------------------------------------------
  const handleEdit = () => {
    if (!profile || isSaving) return;

    setFormData({
      fullName: profile.name || '',
      phone: profile.details?.phone || '',
      bloodGroup: profile.details?.bloodGroup || '',
      password: ''
    });

    setNewAvatar(null);
    setPreviewUrl(null);
    setIsEditing(true);
  };

  // ------------------------------------------
  // HANDLE CANCEL EDIT
  // ------------------------------------------
  const handleCancel = () => {
    if (isSaving) return;

    if (profile) {
      setFormData({
        fullName: profile.name || '',
        phone: profile.details?.phone || '',
        bloodGroup: profile.details?.bloodGroup || '',
        password: ''
      });
    }

    setNewAvatar(null);
    setPreviewUrl(null);
    setTempImageSrc(null);
    setCroppedAreaPixels(null);
    setIsCropping(false);
    setIsEditing(false);
    setIsConfirmationModalOpen(false);

    setCrop({
      x: 0,
      y: 0
    });

    setZoom(1);
  };

  // ------------------------------------------
  // HANDLE AVATAR FILE CHANGE
  // ------------------------------------------
  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];

    if (
      !file ||
      isSaving ||
      isConfirmationModalOpen
    ) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      showToast(
        'Please select a valid image file.',
        'error'
      );

      e.target.value = '';
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setCrop({
        x: 0,
        y: 0
      });

      setZoom(1);
      setCroppedAreaPixels(null);
      setTempImageSrc(reader.result as string);
      setIsCropping(true);
    };

    reader.onerror = () => {
      showToast(
        'Failed to read the selected image.',
        'error'
      );
    };

    reader.readAsDataURL(file);

    // Allow selecting the same image again
    e.target.value = '';
  };

  // ------------------------------------------
  // HANDLE CROP COMPLETE
  // ------------------------------------------
  const onCropComplete = useCallback(
    (
      _croppedArea: PixelCrop,
      croppedAreaPixels: PixelCrop
    ) => {
      setCroppedAreaPixels(croppedAreaPixels);
    },
    []
  );

  // ------------------------------------------
  // CANCEL CROPPING
  // ------------------------------------------
  const handleCancelCrop = () => {
    setIsCropping(false);
    setTempImageSrc(null);
    setCroppedAreaPixels(null);

    setCrop({
      x: 0,
      y: 0
    });

    setZoom(1);
  };

  // ------------------------------------------
  // APPLY CROPPED IMAGE
  // ------------------------------------------
  const showCroppedImage = async () => {
    if (!tempImageSrc || !croppedAreaPixels) return;

    try {
      const croppedFile = await getCroppedImg(
        tempImageSrc,
        croppedAreaPixels,
        'new-avatar.jpeg'
      );

      if (!croppedFile) {
        throw new Error(
          'Failed to crop the selected image.'
        );
      }

      setNewAvatar(croppedFile);

      setPreviewUrl(
        URL.createObjectURL(croppedFile)
      );

      setIsCropping(false);
      setTempImageSrc(null);
      setCroppedAreaPixels(null);

    } catch (error) {
      console.error('Image Crop Error:', error);

      showToast(
        'Failed to crop the selected image.',
        'error'
      );
    }
  };

  // ------------------------------------------
  // VALIDATE PROFILE FORM
  // ------------------------------------------
  const validateForm = (): boolean => {
    const token = sessionStorage.getItem('token');

    if (!token) {
      showToast(
        'Session expired. Please login again.',
        'error'
      );

      return false;
    }

    if (!formData.fullName.trim()) {
      showToast(
        'Full name is required.',
        'error'
      );

      return false;
    }

    if (
      formData.password &&
      (
        formData.password.trim().length < 6 ||
        new TextEncoder().encode(formData.password).length > 72
      )
    ) {
      showToast(
        'Password must contain at least 6 characters and must not exceed 72 bytes.',
        'error'
      );

      return false;
    }

    return true;
  };

  // ------------------------------------------
  // OPEN CONFIRMATION MODAL
  // ------------------------------------------
  const handleSaveClick = () => {
    if (
      isSaving ||
      isCropping ||
      isConfirmationModalOpen
    ) {
      return;
    }

    if (!validateForm()) return;

    setIsConfirmationModalOpen(true);
  };

  // ------------------------------------------
  // CLOSE CONFIRMATION MODAL
  // ------------------------------------------
  const handleCloseConfirmation = () => {
    if (isSaving) return;

    setIsConfirmationModalOpen(false);
  };

  // ------------------------------------------
  // CONFIRM AND SAVE PROFILE UPDATES
  // ------------------------------------------
  const handleSave = async () => {
    if (isSaving) return;

    if (!validateForm()) {
      setIsConfirmationModalOpen(false);
      return;
    }

    const token = sessionStorage.getItem('token');

    setIsSaving(true);

    try {
      const data = new FormData();

      data.append(
        'fullName',
        formData.fullName.trim()
      );

      data.append(
        'phone',
        formData.phone.trim()
      );

      data.append(
        'bloodGroup',
        formData.bloodGroup
      );

      // Update password only when provided
      if (formData.password.trim()) {
        data.append(
          'password',
          formData.password
        );
      }

      // Cloudinary avatar upload
      if (newAvatar) {
        data.append('avatar', newAvatar);
      }

      // PUT /api/profile/me
      const res = await fetch(PROFILE_API, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json'
        },
        body: data
      });

      // Safely handle HTML and JSON error responses
      if (!res.ok) {
        throw new Error(
          await getApiError(
            res,
            'Failed to update profile'
          )
        );
      }

      const contentType =
        res.headers.get('content-type') || '';

      if (!contentType.includes('application/json')) {
        throw new Error(
          'Invalid response received from server.'
        );
      }

      const responseData = await res.json();

      // --- UPDATE SUCCESS ---
      setIsConfirmationModalOpen(false);
      setIsEditing(false);
      setNewAvatar(null);
      setPreviewUrl(null);

      setFormData(prev => ({
        ...prev,
        password: ''
      }));

      // Refresh profile with updated database values
      const refreshed = await fetchProfile(false);

      if (refreshed) {
        showToast(
          responseData.message ||
          'Profile updated successfully.',
          'success'
        );
      } else {
        showToast(
          'Profile saved successfully, but failed to refresh profile details.',
          'error'
        );
      }

    } catch (error) {
      console.error('Update Profile Error:', error);

      setIsConfirmationModalOpen(false);

      showToast(
        error instanceof Error
          ? error.message
          : 'Failed to update profile.',
        'error'
      );

    } finally {
      setIsSaving(false);
    }
  };

  // ------------------------------------------
  // FORMAT DATE
  // ------------------------------------------
  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'N/A';

    const date = new Date(dateStr);

    if (Number.isNaN(date.getTime())) {
      return 'N/A';
    }

    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  // ------------------------------------------
  // LOADING STATE
  // ------------------------------------------
  if (loading) {
    return (
      <div style={{
        padding: '3rem',
        textAlign: 'center'
      }}>
        Loading Profile...
      </div>
    );
  }

  // ------------------------------------------
  // ERROR STATE
  // ------------------------------------------
  if (!profile) {
    return (
      <>
        <div style={{
          padding: '3rem',
          textAlign: 'center'
        }}>
          {fetchError || 'Profile not found.'}
        </div>

        {/* --- TOAST ALERT --- */}
        <FeedbackAlert
          isOpen={toastAlert.show}
          message={toastAlert.msg}
          type={toastAlert.type}
          onClose={handleCloseToast}
        />
      </>
    );
  }

  // --- DEFAULT AVATAR ---
  const fallbackAvatar =
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      profile.name
    )}&background=0D8ABC&color=fff`;

  // --- CLOUDINARY AVATAR ---
  const currentAvatar =
    previewUrl ||
    profile.avatar ||
    fallbackAvatar;

  return (
    <div className="profile-page">

      {/* --- CROPPER MODAL --- */}
      {isCropping && (
        <div className="cropper-modal">
          <div className="cropper-container">

            <div className="crop-area">
              <Cropper
                image={tempImageSrc || ''}
                crop={crop}
                zoom={zoom}
                aspect={1}
                onCropChange={setCrop}
                onCropComplete={onCropComplete}
                onZoomChange={setZoom}
              />
            </div>

            <div className="controls">

              <input
                type="range"
                value={zoom}
                min={1}
                max={3}
                step={0.1}
                aria-label="Zoom"
                onChange={(e) =>
                  setZoom(Number(e.target.value))
                }
                className="zoom-range"
              />

              <div className="buttons">

                <button
                  type="button"
                  className="btn-cancel"
                  onClick={handleCancelCrop}
                >
                  <FaTimes /> Cancel
                </button>

                <button
                  type="button"
                  className="btn-apply"
                  onClick={showCroppedImage}
                  disabled={!croppedAreaPixels}
                >
                  <FaCheck /> Crop & Apply
                </button>

              </div>
            </div>
          </div>
        </div>
      )}

      <div className="profile-cover"></div>

      <div className="profile-content">

        {/* --- IDENTITY COLUMN --- */}
        <div className="identity-column">

          <div className="avatar-card">

            <div className="avatar-wrapper">

              <img
                src={currentAvatar}
                alt={profile.name}
                onError={(e) => {
                  const image = e.currentTarget;

                  if (image.src !== fallbackAvatar) {
                    image.src = fallbackAvatar;
                  }
                }}
              />

              {isEditing && (
                <label
                  htmlFor="avatar-upload"
                  className="edit-overlay"
                >
                  <FaCamera />

                  <input
                    id="avatar-upload"
                    type="file"
                    hidden
                    accept="image/*"
                    onChange={handleFileChange}
                    disabled={
                      isSaving || isConfirmationModalOpen
                    }
                  />
                </label>
              )}

            </div>

            {/* --- PROFILE NAME --- */}
            {isEditing ? (
              <input
                type="text"
                name="fullName"
                className="edit-input name-input"
                value={formData.fullName}
                onChange={handleChange}
                disabled={
                  isSaving || isConfirmationModalOpen
                }
              />
            ) : (
              <h2>{profile.name}</h2>
            )}

            <span className="role-badge">
              {profile.roleDisplay}
            </span>

            {/* --- PROFILE ACTIONS --- */}
            <div className="actions">

              {isEditing ? (
                <div style={{
                  display: 'flex',
                  gap: '10px',
                  width: '100%'
                }}>

                  <button
                    type="button"
                    onClick={handleSaveClick}
                    disabled={
                      isSaving ||
                      isCropping ||
                      isConfirmationModalOpen
                    }
                    style={{
                      borderColor: 'var(--font-color-success)',
                      color: 'var(--font-color-success)'
                    }}
                  >
                    <FaSave style={{ marginRight: '8px' }} />

                    {isSaving ? 'Saving...' : 'Save'}
                  </button>

                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={
                      isSaving || isConfirmationModalOpen
                    }
                    style={{
                      borderColor: 'var(--font-color-danger)',
                      color: 'var(--font-color-danger)'
                    }}
                  >
                    <FaTimes style={{ marginRight: '8px' }} />
                    Cancel
                  </button>

                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleEdit}
                  disabled={isSaving}
                >
                  <FaEdit style={{ marginRight: '8px' }} />
                  Edit Profile
                </button>
              )}

            </div>
          </div>
        </div>

        {/* --- DETAILS COLUMN --- */}
        <div className="details-column">

          <div className="info-card">

            <div className="card-header">
              <h3>Personal Information</h3>
            </div>

            <div className="info-grid">

              {/* --- SYSTEM ID --- */}
              <div className="info-item">
                <label>
                  <FaIdCard /> System ID
                </label>

                <span>{profile.sID}</span>
              </div>

              {/* --- EMAIL ADDRESS --- */}
              <div className="info-item">
                <label>
                  <FaEnvelope /> Email Address
                </label>

                <span className="read-only">
                  {profile.email}
                </span>
              </div>

              {/* --- PHONE NUMBER --- */}
              <div className="info-item">

                <label>
                  <FaPhone /> Phone Number
                </label>

                {isEditing ? (
                  <input
                    type="tel"
                    name="phone"
                    className="edit-input"
                    value={formData.phone}
                    onChange={handleChange}
                    disabled={
                      isSaving || isConfirmationModalOpen
                    }
                  />
                ) : (
                  <span>
                    {profile.details?.phone || 'N/A'}
                  </span>
                )}

              </div>

              {/* --- BLOOD GROUP --- */}
              <div className="info-item">

                <label>
                  <FaTint /> Blood Group
                </label>

                {isEditing ? (
                  <CustomSelect
                    label=""
                    value={formData.bloodGroup}
                    onChange={(e) =>
                      setFormData(prev => ({
                        ...prev,
                        bloodGroup: String(e.target.value)
                      }))
                    }
                    options={bloodGroupOptions}
                    placeholder="Select Blood Group"
                    width="100%"
                    disabled={
                      isSaving || isConfirmationModalOpen
                    }
                  />
                ) : (
                  <span>
                    {profile.details?.bloodGroup || 'N/A'}
                  </span>
                )}

              </div>

              {/* --- CHANGE PASSWORD --- */}
              {isEditing && (
                <div className="info-item">

                  <label>
                    <FaLock /> Change Password
                  </label>

                  <input
                    type="password"
                    name="password"
                    className="edit-input"
                    placeholder="Leave blank to keep current"
                    value={formData.password}
                    onChange={handleChange}
                    autoComplete="new-password"
                    disabled={
                      isSaving || isConfirmationModalOpen
                    }
                  />

                </div>
              )}

              {/* --- JOINED DATE --- */}
              <div className="info-item">

                <label>
                  <FaCalendarAlt /> Joined Date
                </label>

                <span className="read-only">
                  {formatDate(profile.details?.joinDate)}
                </span>

              </div>

            </div>
          </div>
        </div>

      </div>

      {/* --- CONFIRMATION MODAL --- */}
      <ConfirmationModal
        isOpen={isConfirmationModalOpen}
        onClose={handleCloseConfirmation}
        onConfirm={handleSave}
        title="Update Profile"
        message="Are you sure you want to save the changes to your profile?"
        isLoading={isSaving}
      />

      {/* --- TOAST ALERT --- */}
      <FeedbackAlert
        isOpen={toastAlert.show}
        message={toastAlert.msg}
        type={toastAlert.type}
        onClose={handleCloseToast}
      />

    </div>
  );
};

export default ProfilePage;