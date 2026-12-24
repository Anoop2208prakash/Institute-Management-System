
// client/src/pages/admin/hostel/ViewHostelStudents.tsx

import React, {
  useEffect,
  useState,
  useCallback,
  useMemo
} from 'react';

import {
  FaSearch,
  FaBuilding,
  FaBed,
  FaPhoneAlt,
  FaCalendarAlt,
  FaLayerGroup,
  FaUserGraduate
} from 'react-icons/fa';

import Skeleton from '@mui/material/Skeleton';

import './ViewHostelStudents.scss';

import CustomSelect from '../../../components/common/CustomSelect';
import CommonPagination from '../../../components/common/CommonPagination';

// --- DATA INTERFACE ---

interface HostelResident {
  id: string;
  name: string;
  admissionNo: string;
  className: string;
  hostelName: string;
  roomNumber: string;
  floor: number | null;
  phone: string;
  admissionDate: string;
  avatar?: string;
}

// --- API CONFIGURATION ---

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

// --- MAIN COMPONENT ---

const ViewHostelStudents: React.FC = () => {

  // --- STATE MANAGEMENT ---

  const [residents, setResidents] = useState<HostelResident[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [filterBlock, setFilterBlock] = useState('ALL');
  const [filterFloor, setFilterFloor] = useState('ALL');

  // --- PAGINATION ---

  const [page, setPage] = useState(1);

  const pageSize = 10;

  const token = sessionStorage.getItem('token');

  // --- FETCH HOSTEL RESIDENTS ---

  const fetchResidents = useCallback(async () => {

    if (!token) {
      setFetchError('Session expired. Please login again.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setFetchError('');

    try {

      const res = await fetch(
        `${API_BASE_URL}/api/hostel/all-residents`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (!res.ok) {

        const errorData = await res.json().catch(() => ({}));

        throw new Error(
          errorData.message ||
          `Failed to load hostel residents (${res.status})`
        );
      }

      const data = await res.json();

      if (!Array.isArray(data)) {
        throw new Error('Invalid resident data received from server.');
      }

      setResidents(data);

    } catch (error) {

      console.error(
        'Network error during directory fetch:',
        error
      );

      setFetchError(
        error instanceof Error
          ? error.message
          : 'Failed to load hostel residents.'
      );

    } finally {

      setLoading(false);

    }

  }, [token]);

  useEffect(() => {
    fetchResidents();
  }, [fetchResidents]);

  // --- FILTER RESIDENTS ---

  const filteredData = useMemo(() => {

    const search = searchTerm.trim().toLowerCase();

    return residents.filter(resident => {

      const name =
        resident.name?.toLowerCase() || '';

      const admissionNo =
        resident.admissionNo?.toLowerCase() || '';

      const matchesSearch =
        name.includes(search) ||
        admissionNo.includes(search);

      const matchesBlock =
        filterBlock === 'ALL' ||
        resident.hostelName === filterBlock;

      const currentFloorStr =
        resident.floor !== null &&
        resident.floor !== undefined
          ? String(resident.floor)
          : 'N/A';

      const matchesFloor =
        filterFloor === 'ALL' ||
        currentFloorStr === filterFloor;

      return (
        matchesSearch &&
        matchesBlock &&
        matchesFloor
      );

    });

  }, [
    residents,
    searchTerm,
    filterBlock,
    filterFloor
  ]);

  // --- PAGINATION VALIDATION ---

  const totalPages = Math.max(
    1,
    Math.ceil(filteredData.length / pageSize)
  );

  const currentPage = Math.min(page, totalPages);

  useEffect(() => {

    if (page > totalPages) {
      setPage(totalPages);
    }

  }, [page, totalPages]);

  // --- PAGINATED RESIDENTS ---

  const paginatedData = useMemo(() => {

    const start = (currentPage - 1) * pageSize;

    return filteredData.slice(
      start,
      start + pageSize
    );

  }, [filteredData, currentPage]);

  // --- HOSTEL BLOCK OPTIONS ---

  const blockOptions = useMemo(() => {

    const blocks = Array.from(
      new Set(
        residents
          .map(resident => resident.hostelName)
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));

    return [
      {
        value: 'ALL',
        label: 'All Blocks'
      },

      ...blocks.map(block => ({
        value: block,
        label: block
      }))
    ];

  }, [residents]);

  // --- FLOOR OPTIONS ---

  const floorOptions = useMemo(() => {

    const floors = Array.from(
      new Set(
        residents
          .map(resident => resident.floor)
          .filter(
            (floor): floor is number =>
              typeof floor === 'number' &&
              Number.isFinite(floor)
          )
      )
    ).sort((a, b) => a - b);

    return [
      {
        value: 'ALL',
        label: 'All Floors'
      },

      ...floors.map(floor => ({
        value: String(floor),
        label: `Floor ${floor}`
      }))
    ];

  }, [residents]);

  // --- DATE FORMATTER ---

  const formatDate = (dateString: string) => {

    if (!dateString) return 'N/A';

    const date = new Date(dateString);

    return isNaN(date.getTime())
      ? 'N/A'
      : date.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        });

  };

  // --- FILTER CHANGE HANDLER ---

  const handleFilterChange = (
    setter: (value: string) => void,
    value: string | number
  ) => {

    setter(String(value) || 'ALL');

    setPage(1);

  };

  // --- AVATAR ERROR HANDLER ---

  const handleAvatarError = (
    event: React.SyntheticEvent<HTMLImageElement>,
    name: string
  ) => {

    const image = event.currentTarget;

    if (image.dataset.fallback === 'true') {
      return;
    }

    image.dataset.fallback = 'true';

    image.src =
      `https://ui-avatars.com/api/?name=${
        encodeURIComponent(name || 'Student')
      }&background=random`;

  };

  // --- RENDER COMPONENT ---

  return (

    <div className="view-hostel-container">

      {/* --- PAGE HEADER --- */}

      <header className="page-header">

        <div className="title-section">

          <h1>Hostel Student Directory</h1>

          <p>
            Institutional Housing Registry •{' '}
            {filteredData.length} Residents Found
          </p>

        </div>

        {/* --- SEARCH AND FILTERS --- */}

        <div className="action-bar">

          <div className="search-input-wrapper">

            <FaSearch className="search-icon" />

            <input
              type="text"
              placeholder="Search name or ID..."
              aria-label="Search hostel students"
              value={searchTerm}
              onChange={event => {

                setSearchTerm(event.target.value);

                setPage(1);

              }}
            />

          </div>

          <div className="filters-group">

            {/* --- HOSTEL BLOCK FILTER --- */}

            <CustomSelect
              label=""
              width="100%"
              placeholder="All Blocks"
              searchPlaceholder="Search blocks..."
              value={filterBlock}
              options={blockOptions}
              searchable={true}
              onChange={event =>
                handleFilterChange(
                  setFilterBlock,
                  event.target.value
                )
              }
            />

            {/* --- FLOOR FILTER --- */}

            <CustomSelect
              label=""
              width="100%"
              placeholder="All Floors"
              searchPlaceholder="Search floors..."
              value={filterFloor}
              options={floorOptions}
              searchable={true}
              onChange={event =>
                handleFilterChange(
                  setFilterFloor,
                  event.target.value
                )
              }
            />

          </div>

        </div>

      </header>

      {/* --- RESIDENT DATA CONTAINER --- */}

      <div className="table-card">

        {loading ? (

          <div style={{ padding: '2rem' }}>

            <Skeleton
              variant="rectangular"
              height={400}
              sx={{ borderRadius: '16px' }}
            />

          </div>

        ) : fetchError ? (

          <div className="empty-results">

            <FaUserGraduate
              size={50}
              style={{
                opacity: 0.2,
                marginBottom: '1rem'
              }}
            />

            <p>{fetchError}</p>

          </div>

        ) : filteredData.length === 0 ? (

          <div className="empty-results">

            <FaUserGraduate
              size={50}
              style={{
                opacity: 0.2,
                marginBottom: '1rem'
              }}
            />

            <p>
              No students matching your search criteria.
            </p>

          </div>

        ) : (

          <>

            {/* --- DESKTOP TABLE --- */}

            <div className="table-responsive desktop-only">

              <table className="residents-table">

                <thead>

                  <tr>
                    <th>Student Name</th>
                    <th>Admission ID</th>
                    <th>Class</th>
                    <th>Hostel Block</th>
                    <th>Allocation</th>
                    <th>Joined Date</th>
                    <th>Contact</th>
                  </tr>

                </thead>

                <tbody>

                  {paginatedData.map(student => (

                    <tr key={student.id}>

                      <td className="student-info-cell">

                        <div className="avatar-small">

                          {student.avatar ? (

                            <img
                              src={student.avatar}
                              alt={student.name}
                              loading="lazy"
                              onError={event =>
                                handleAvatarError(
                                  event,
                                  student.name
                                )
                              }
                            />

                          ) : (

                            student.name?.charAt(0) || '?'

                          )}

                        </div>

                        <strong>
                          {student.name}
                        </strong>

                      </td>

                      <td>

                        <code>
                          {student.admissionNo}
                        </code>

                      </td>

                      <td>
                        {student.className}
                      </td>

                      <td>

                        <span className="badge-hostel">

                          <FaBuilding />

                          {student.hostelName}

                        </span>

                      </td>

                      <td>

                        <div className="allocation-info">

                          <span className="badge-room">

                            <FaBed />

                            Room {student.roomNumber || 'N/A'}

                          </span>

                          <span className="floor-label">

                            <FaLayerGroup />

                            Floor {student.floor ?? 'N/A'}

                          </span>

                        </div>

                      </td>

                      <td>

                        <span className="date-text">

                          <FaCalendarAlt />

                          {formatDate(student.admissionDate)}

                        </span>

                      </td>

                      <td>

                        {student.phone ? (

                          <a
                            href={`tel:${student.phone}`}
                            className="contact-link"
                          >

                            <FaPhoneAlt />

                            {student.phone}

                          </a>

                        ) : (

                          <span>N/A</span>

                        )}

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

            {/* --- MOBILE RESIDENT CARDS --- */}

            <div className="mobile-resident-grid">

              {paginatedData.map(student => (

                <div
                  key={student.id}
                  className="resident-mobile-card"
                >

                  {/* --- CARD HEADER --- */}

                  <div className="card-header">

                    <div className="avatar-small">

                      {student.avatar ? (

                        <img
                          src={student.avatar}
                          alt={student.name}
                          loading="lazy"
                          onError={event =>
                            handleAvatarError(
                              event,
                              student.name
                            )
                          }
                        />

                      ) : (

                        student.name?.charAt(0) || '?'

                      )}

                    </div>

                    <div className="name-meta">

                      <strong>
                        {student.name}
                      </strong>

                      <span>
                        {student.className} •{' '}
                        {student.admissionNo}
                      </span>

                    </div>

                  </div>

                  {/* --- CARD BODY --- */}

                  <div className="card-body">

                    <div className="info-row">

                      <span className="label">

                        <FaBuilding />

                        Block:

                      </span>

                      <span className="value">

                        {student.hostelName}

                      </span>

                    </div>

                    <div className="info-row">

                      <span className="label">

                        <FaBed />

                        Room:

                      </span>

                      <span className="value">

                        {student.roomNumber || 'N/A'}

                        {' '}

                        (Floor {student.floor ?? 'N/A'})

                      </span>

                    </div>

                  </div>

                  {/* --- CARD FOOTER --- */}

                  <div className="card-footer">

                    {student.phone ? (

                      <a
                        href={`tel:${student.phone}`}
                        className="contact-btn"
                      >

                        <FaPhoneAlt />

                        Call Student

                      </a>

                    ) : (

                      <span
                        className="contact-btn"
                        aria-disabled="true"
                      >

                        <FaPhoneAlt />

                        Contact Unavailable

                      </span>

                    )}

                  </div>

                </div>

              ))}

            </div>

            {/* --- PAGINATION --- */}

            <div className="pagination-footer">

              <CommonPagination
                totalCount={filteredData.length}
                pageSize={pageSize}
                currentPage={currentPage}
                onPageChange={(_, value) =>
                  setPage(value)
                }
              />

            </div>

          </>

        )}

      </div>

    </div>

  );

};

export default ViewHostelStudents;
