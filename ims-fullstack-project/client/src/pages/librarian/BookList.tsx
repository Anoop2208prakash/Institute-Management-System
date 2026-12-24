// client/src/pages/librarian/BookList.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { FaBook, FaPlus, FaTrash, FaSearch } from 'react-icons/fa';
import Skeleton from '@mui/material/Skeleton'; 
import FeedbackAlert from '../../components/common/FeedbackAlert';
import { DeleteModal } from '../../components/common/DeleteModal';
import { type AlertColor } from '@mui/material/Alert';
import { useAuth } from '../../context/AuthContext'; 
import './BookList.scss';
import { CreateBookModal } from './CreateBookModal';

// Interface for existing books
interface Book {
  id: string;
  title: string;
  author: string;
  category: string;
  isbn: string;
  quantity: number;
  available: number;
}

// Interface for NEW book data
interface NewBookData {
  title: string;
  author: string;
  isbn: string;
  category: string;
  quantity: number;
}

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000')
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

const BookList: React.FC = () => {
  const { user } = useAuth(); 
  const [books, setBooks] = useState<Book[]>([]);
  const [isLoading, setIsLoading] = useState(true); 
  const [searchTerm, setSearchTerm] = useState('');

  // Alert State
  const [alertInfo, setAlertInfo] = useState<{show: boolean, type: AlertColor, msg: string}>({ 
    show: false, type: 'success', msg: '' 
  });

  // Modal States
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [bookToDelete, setBookToDelete] = useState<{ id: string, title: string } | null>(null);

  const [isCreating, setIsCreating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Robust Role Check
  const getRoleName = () => {
      if (!user || !user.role) return '';
      if (typeof user.role === 'object' && 'name' in user.role) {
          return (user.role as { name: string }).name;
      }
      return String(user.role);
  };

  const userRole = getRoleName().toLowerCase();
  const canManage = userRole === 'librarian' || userRole === 'super_admin' || userRole === 'admin';

  const showAlert = (type: AlertColor, msg: string) => {
    setAlertInfo({ show: true, type, msg });
    setTimeout(() => setAlertInfo(prev => ({ ...prev, show: false })), 3000);
  };

  // --- 1. FETCH BOOKS (FIXED: Added Token) ---
  const fetchBooks = useCallback(async () => {
    setIsLoading(true);
    try {
      const token = sessionStorage.getItem('token'); // <--- Get Token
      const res = await fetch(`${API_BASE_URL}/api/library/books`, {
          headers: { 'Authorization': `Bearer ${token}` } // <--- Send Token
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setBooks(data);
      } else {
         console.error("Failed to fetch books:", res.status);
      }
    } catch (e) {
      console.error(e);
      showAlert('error', 'Failed to load books.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { void fetchBooks(); }, [fetchBooks]);

  // --- 2. ADD BOOK (FIXED: Added Token) ---
  const handleAddBook = async (bookData: NewBookData) => {
    setIsCreating(true);
    try {
        const token = sessionStorage.getItem('token');
        const res = await fetch(`${API_BASE_URL}/api/library/books`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}` // <--- Send Token
            },
            body: JSON.stringify(bookData)
        });
        if(res.ok) {
            void fetchBooks();
            setIsCreateModalOpen(false);
            showAlert('success', 'Book added successfully!');
        } else {
            const err = await res.json();
            showAlert('error', err.message || 'Failed to add book.');
        }
    } catch(e) {
        console.error(e);
        showAlert('error', 'Network error.');
    } finally {
        setIsCreating(false);
    }
  };

  // --- 3. DELETE BOOK (FIXED: Added Token) ---
  const openDeleteModal = (id: string, title: string) => {
      setBookToDelete({ id, title });
      setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
      if(!bookToDelete) return;
      setIsDeleting(true);
      try {
          const token = sessionStorage.getItem('token');
          const res = await fetch(`${API_BASE_URL}/api/library/books/${bookToDelete.id}`, { 
              method: 'DELETE',
              headers: { 'Authorization': `Bearer ${token}` } // <--- Send Token
          });

          if(res.ok) {
              void fetchBooks();
              setIsDeleteModalOpen(false);
              showAlert('success', 'Book deleted.');
          } else {
              showAlert('error', 'Failed to delete book.');
          }
      } catch(e) {
          console.error(e);
          showAlert('error', 'Network error.');
      } finally {
          setIsDeleting(false);
      }
  };

  const filteredBooks = books.filter(b => 
    b.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    b.author.toLowerCase().includes(searchTerm.toLowerCase()) ||
    b.isbn.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="role-page">

      <div className="page-header">
        <div className="header-content">
            <h2><FaBook /> Library Catalog</h2>
            <p>Browse available resources and books.</p>
        </div>
        <div className="header-actions">
            <div className="search-box">
                <FaSearch />
                <input placeholder="Search Title, Author, ISBN..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
            </div>

            {canManage && (
                <button className="btn-add-primary" onClick={() => setIsCreateModalOpen(true)}>
                    <FaPlus /> Add Book
                </button>
            )}
        </div>
      </div>

      <FeedbackAlert isOpen={alertInfo.show} type={alertInfo.type} message={alertInfo.msg} onClose={() => setAlertInfo({...alertInfo, show: false})} />

      <div className="roles-grid">

        {/* Skeleton Loader */}
        {isLoading ? (
            Array.from(new Array(6)).map((_, index) => (
                <div key={index} className="role-card">
                    <div className="card-content">
                        <Skeleton variant="text" width="80%" height={32} style={{marginBottom: 8}} />
                        <Skeleton variant="text" width="50%" height={24} style={{marginBottom: 8}} />
                        <Skeleton variant="text" width="40%" height={20} />
                        <div style={{marginTop:'15px', display:'flex', gap:'15px'}}>
                            <Skeleton variant="text" width={60} height={20} />
                            <Skeleton variant="text" width={80} height={20} />
                        </div>
                    </div>
                    {canManage && (
                        <div className="card-actions">
                            <Skeleton variant="rectangular" width="100%" height={36} style={{borderRadius: 6}} />
                        </div>
                    )}
                </div>
            ))
        ) : (
            filteredBooks.map(book => (
                <div key={book.id} className="role-card">
                    <div className="card-content">
                        <h3>{book.title}</h3>
                        <p style={{color:'var(--primary-color)', fontWeight:'bold', marginBottom:'0.5rem'}}>{book.author}</p>
                        <span className="role-id">ISBN: {book.isbn}</span>
                        <div style={{marginTop:'15px', display:'flex', gap:'15px', fontSize:'0.9rem', fontWeight:'500'}}>
                            <span style={{color:'var(--text-muted-color)'}}>Total: {book.quantity}</span>
                            <span style={{color: book.available > 0 ? '#1a7f37' : '#cf222e'}}>
                                Available: {book.available}
                            </span>
                        </div>
                    </div>

                    {canManage && (
                        <div className="card-actions">
                            <button className="delete-btn" onClick={() => openDeleteModal(book.id, book.title)}>
                                <FaTrash /> Delete Book
                            </button>
                        </div>
                    )}
                </div>
            ))
        )}

        {!isLoading && filteredBooks.length === 0 && <div className="empty-state"><p>No books found.</p></div>}
      </div>

      {/* Modals */}
      {canManage && (
        <>
            <CreateBookModal
                isOpen={isCreateModalOpen} 
                onClose={() => setIsCreateModalOpen(false)} 
                onSave={handleAddBook} 
                isLoading={isCreating} 
            />

            <DeleteModal 
                isOpen={isDeleteModalOpen} 
                onClose={() => setIsDeleteModalOpen(false)} 
                onConfirm={handleConfirmDelete} 
                title="Delete Book" 
                message="Are you sure you want to delete" 
                itemName={bookToDelete?.title || ''} 
                isLoading={isDeleting} 
            />
        </>
      )}
    </div>
  );
};

export default BookList;