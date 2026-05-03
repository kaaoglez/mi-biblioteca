import { create } from 'zustand';

export type ViewType = 'dashboard' | 'books' | 'categories' | 'book-detail' | 'scanner' | 'topic-search';

export interface Book {
  id: string;
  title: string;
  author: string;
  description?: string | null;
  isbn?: string | null;
  publisher?: string | null;
  yearPublished?: number | null;
  pages?: number | null;
  language: string;
  format: string;
  coverUrl?: string | null;
  location?: string | null;
  status: string;
  rating?: number | null;
  notes?: string | null;
  categoryId?: string | null;
  category?: { id: string; name: string; color: string } | null;
  tags: { tagId: string; tag: { id: string; name: string } }[];
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  description?: string | null;
  color: string;
  isPredefined?: boolean;
  parentId?: string | null;
  order?: number;
  subcategories?: Category[];
  _count: { books: number };
}

interface LibraryState {
  // Navigation
  currentView: ViewType;
  setCurrentView: (view: ViewType) => void;
  selectedBookId: string | null;
  setSelectedBookId: (id: string | null) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;

  // Books
  books: Book[];
  setBooks: (books: Book[]) => void;
  totalBooks: number;
  setTotalBooks: (total: number) => void;
  currentPage: number;
  setCurrentPage: (page: number) => void;
  totalPages: number;
  setTotalPages: (pages: number) => void;

  // Search & Filters
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filterCategory: string;
  setFilterCategory: (category: string) => void;
  filterStatus: string;
  setFilterStatus: (status: string) => void;
  filterFormat: string;
  setFilterFormat: (format: string) => void;
  sortBy: string;
  setSortBy: (sort: string) => void;
  sortOrder: string;
  setSortOrder: (order: string) => void;

  // Categories
  categories: Category[];
  setCategories: (categories: Category[]) => void;

  // Dialogs
  bookDialogOpen: boolean;
  setBookDialogOpen: (open: boolean) => void;
  editingBook: Book | null;
  setEditingBook: (book: Book | null) => void;
  categoryDialogOpen: boolean;
  setCategoryDialogOpen: (open: boolean) => void;
  editingCategory: Category | null;
  setEditingCategory: (category: Category | null) => void;
}

export const useLibraryStore = create<LibraryState>((set) => ({
  // Navigation
  currentView: 'dashboard',
  setCurrentView: (view) => set({ currentView: view }),
  selectedBookId: null,
  setSelectedBookId: (id) => set({ selectedBookId: id }),
  sidebarOpen: false,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  // Books
  books: [],
  setBooks: (books) => set({ books }),
  totalBooks: 0,
  setTotalBooks: (total) => set({ totalBooks: total }),
  currentPage: 1,
  setCurrentPage: (page) => set({ currentPage: page }),
  totalPages: 1,
  setTotalPages: (pages) => set({ totalPages: pages }),

  // Search & Filters
  searchQuery: '',
  setSearchQuery: (query) => set({ searchQuery: query, currentPage: 1 }),
  filterCategory: '',
  setFilterCategory: (category) => set({ filterCategory: category, currentPage: 1 }),
  filterStatus: '',
  setFilterStatus: (status) => set({ filterStatus: status, currentPage: 1 }),
  filterFormat: '',
  setFilterFormat: (format) => set({ filterFormat: format, currentPage: 1 }),
  sortBy: 'createdAt',
  setSortBy: (sort) => set({ sortBy: sort }),
  sortOrder: 'desc',
  setSortOrder: (order) => set({ sortOrder: order }),

  // Categories
  categories: [],
  setCategories: (categories) => set({ categories }),

  // Dialogs
  bookDialogOpen: false,
  setBookDialogOpen: (open) => set({ bookDialogOpen: open, editingBook: null }),
  editingBook: null,
  setEditingBook: (book) => set({ editingBook: book, ...(book && { bookDialogOpen: true }) }),
  categoryDialogOpen: false,
  setCategoryDialogOpen: (open) => set({ categoryDialogOpen: open, editingCategory: null }),
  editingCategory: null,
  setEditingCategory: (category) => set({ editingCategory: category, ...(category && { categoryDialogOpen: true }) }),
}));
