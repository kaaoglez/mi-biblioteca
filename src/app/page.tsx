'use client';

import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { useLibraryStore, type Book, type Category } from '@/lib/library-store';
import { useLang, type Translations } from '@/lib/useLang';
import {
  fetchBooks,
  fetchCategories,
  createBook,
  updateBook,
  deleteBook,
  fetchStats,
  createCategory,
  updateCategory as updateCategoryApi,
  deleteCategory as deleteCategoryApi,
  identifyBook,
  scanFiles,
  scanDirectory,
  searchByTopic,
  type ScannedBook,
  type FoundFile,
} from '@/lib/api';
import { translateCategory } from '@/lib/category-translations';
import { toast } from 'sonner';
import {
  BookOpen, Library, BarChart3, Tags, Plus, Search, Filter, X, Star,
  BookMarked, Clock, Eye, Menu, Upload, Camera, Sparkles, Trash2, Edit,
  ChevronLeft, ChevronRight, Grid3X3, List, SortAsc, SortDesc,
  FolderOpen, Brain, FileText, Check, AlertTriangle, Loader2, Zap,
  HardDrive, RefreshCw, Headphones, Globe, ChevronDown, FolderSearch, Merge,
  UserPlus, Link2, Unlink2, Shield, Bookmark,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';

// ─── Book Extensions (shared across scanner methods) ──────────
const BOOK_EXTENSIONS_SET = new Set([
  'pdf', 'epub', 'mobi', 'djvu', 'djv', 'azw3', 'azw', 'azw1', 'azw4',
  'cbz', 'cbr', 'cb7', 'cbt', 'cba',
  'fb2', 'fb2.zip',
  'lit', 'lrf', 'lrz', 'pdb', 'prc',
  'doc', 'docx', 'rtf', 'odt', 'txt', 'html', 'htm',
  'chm',
  'mp3', 'm4a', 'm4b', 'mp4', 'ogg', 'aac', 'flac', 'wma', 'opus',
]);

// ─── Helper Functions (defined FIRST to avoid TDZ) ────────────

function statusLabel(status: string, t: Translations): string {
  const map: Record<string, string> = {
    'No leído': t.labels.notRead,
    'Leyendo': t.labels.reading,
    'Leído': t.labels.read,
    'Favorito': t.labels.favorite,
  };
  return map[status] || status;
}

function formatLabel(format: string, t: Translations): string {
  const map: Record<string, string> = {
    'Físico': t.labels.physical,
    'Digital': t.labels.digital,
    'Audiolibro': t.labels.audiobook,
  };
  return map[format] || format;
}

function guessFormat(filename: string): string {
  const ext = filename.toLowerCase().split('.').pop() || '';
  if (['mp3', 'm4a', 'm4b', 'ogg', 'aac', 'flac', 'wma', 'opus'].includes(ext)) return 'Audiolibro';
  if (['pdf', 'epub', 'mobi', 'djvu', 'azw3', 'fb2', 'cbz', 'cbr'].includes(ext)) return 'Digital';
  return 'Físico';
}

function statusColor(status: string): string {
  switch (status) {
    case 'Leído': return 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800';
    case 'Leyendo': return 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800';
    case 'Favorito': return 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800';
    default: return 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-900/30 dark:text-gray-400 dark:border-gray-800';
  }
}

function languageLabel(lang: string, t: Translations): string {
  const map: Record<string, string> = {
    'Español': t.labels.spanish,
    'English': t.labels.english,
    'Francés': t.labels.french,
    'Portugués': t.labels.portuguese,
    'Alemán': t.labels.german,
    'Italiano': t.labels.italian,
  };
  return map[lang] || lang;
}

// ─── Format Badge Component ──────────────────────────────────

function FormatBadge({ format, t }: { format: string; t: Translations }) {
  switch (format) {
    case 'Audiolibro':
      return (
        <Badge className="bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800 text-xs gap-1">
          <Headphones className="h-3 w-3" />
          {formatLabel(format, t)}
        </Badge>
      );
    case 'Digital':
      return (
        <Badge className="bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-400 dark:border-sky-800 text-xs gap-1">
          <FileText className="h-3 w-3" />
          {formatLabel(format, t)}
        </Badge>
      );
    case 'Físico':
    default:
      return (
        <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800 text-xs gap-1">
          <BookMarked className="h-3 w-3" />
          {formatLabel(format, t)}
        </Badge>
      );
  }
}

// ─── Cover URL Size Helper ────────────────────────────────────────

/** Convert a cover URL to use a specific size: S, M, or L (default) */
function coverSize(coverUrl: string | null | undefined, size: 'S' | 'M' | 'L' = 'L'): string {
  if (!coverUrl) return '';
  // Replace -L.jpg, -M.jpg, -S.jpg with the requested size
  return coverUrl.replace(/-[LMS]\.jpg$/, `-${size}.jpg`);
}

// ─── Elapsed Timer Hook ───────────────────────────────────────

function useElapsedTime(active: boolean): { elapsed: number; formatted: string } {
  const [elapsed, setElapsed] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (active) {
      const startTime = Date.now() - elapsed * 1000;
      intervalRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [active]);

  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return { elapsed, formatted };
}

// ─── Dashboard View ────────────────────────────────────────────

function DashboardView() {
  const { t, lang } = useLang();
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async () => {
    try {
      const data = await fetchStats();
      setStats(data);
    } catch {
      toast.error(t.dashboard.errorStats);
    } finally {
      setLoading(false);
    }
  }, [t.dashboard.errorStats]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="border-amber-200/50">
              <CardContent className="p-6">
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!stats) return null;

  const totalBooks = stats.totalBooks as number;
  const booksRead = stats.booksRead as number;
  const totalPages = stats.totalPages as number;
  const uniqueAuthors = stats.uniqueAuthors as number;
  const categories = (stats.booksByCategory || []) as { id: string; name: string; color: string; _count: { books: number } }[];
  const booksByFormat = (stats.booksByFormat || []) as { format: string; _count: { format: number } }[];
  const booksByStatus = (stats.booksByStatus || []) as { status: string; _count: { status: number } }[];
  const recentBooks = (stats.recentBooks || []) as Book[];

  const readingProgress = totalBooks > 0 ? Math.round((booksRead / totalBooks) * 100) : 0;

  const statusIcon = (s: string) => {
    switch (s) {
      case 'Leído': return <Eye className="h-4 w-4 text-emerald-500" />;
      case 'Leyendo': return <BookOpen className="h-4 w-4 text-amber-500" />;
      default: return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-amber-200/50 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{t.dashboard.totalBooks}</p>
                <p className="text-3xl font-bold text-amber-700 dark:text-amber-400">{totalBooks}</p>
              </div>
              <div className="p-3 rounded-xl bg-amber-100 dark:bg-amber-900/30">
                <Library className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-emerald-200/50 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/20 dark:to-teal-950/20">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{t.dashboard.read}</p>
                <p className="text-3xl font-bold text-emerald-700 dark:text-emerald-400">{booksRead}</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-900/30">
                <BookMarked className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
            <div className="mt-3">
              <div className="flex justify-between text-xs text-muted-foreground mb-1">
                <span>{t.dashboard.readingProgress}</span>
                <span>{readingProgress}%</span>
              </div>
              <Progress value={readingProgress} className="h-2" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-sky-200/50 bg-gradient-to-br from-sky-50 to-blue-50 dark:from-sky-950/20 dark:to-blue-950/20">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{t.dashboard.authors}</p>
                <p className="text-3xl font-bold text-sky-700 dark:text-sky-400">{uniqueAuthors}</p>
              </div>
              <div className="p-3 rounded-xl bg-sky-100 dark:bg-sky-900/30">
                <BookOpen className="h-6 w-6 text-sky-600 dark:text-sky-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-purple-200/50 bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-950/20 dark:to-purple-950/20">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{t.dashboard.totalPages}</p>
                <p className="text-3xl font-bold text-violet-700 dark:text-violet-400">
                  {totalPages.toLocaleString()}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-violet-100 dark:bg-violet-900/30">
                <BarChart3 className="h-6 w-6 text-violet-600 dark:text-violet-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Reading Status & Format */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-amber-200/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-amber-600" />
              {t.dashboard.readingStatus}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {booksByStatus.map((item) => (
                <div key={item.status} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {statusIcon(item.status)}
                    <span className="font-medium">{statusLabel(item.status, t)}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-32 bg-muted rounded-full h-2">
                      <div
                        className="bg-amber-500 h-2 rounded-full transition-all"
                        style={{ width: `${totalBooks > 0 ? (item._count.status / totalBooks) * 100 : 0}%` }}
                      />
                    </div>
                    <span className="text-sm text-muted-foreground w-8 text-right">{item._count.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-amber-200/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <BookMarked className="h-5 w-5 text-amber-600" />
              {t.dashboard.byFormat}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {booksByFormat.map((item) => (
                <div key={item.format} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold
                      ${item.format === 'Físico' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' : ''}
                      ${item.format === 'Digital' ? 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400' : ''}
                      ${item.format === 'Audiolibro' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' : ''}
                    `}>
                      {formatLabel(item.format, t).charAt(0)}
                    </div>
                    <span className="font-medium">{formatLabel(item.format, t)}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-32 bg-muted rounded-full h-2">
                      <div
                        className="bg-amber-500 h-2 rounded-full transition-all"
                        style={{ width: `${totalBooks > 0 ? (item._count.format / totalBooks) * 100 : 0}%` }}
                      />
                    </div>
                    <span className="text-sm text-muted-foreground w-8 text-right">{item._count.format}</span>
                  </div>
                </div>
              ))}
              {booksByFormat.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">{t.dashboard.noDataYet}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Categories & Recent Books */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-amber-200/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Tags className="h-5 w-5 text-amber-600" />
              {t.dashboard.categories}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {categories.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <Badge
                    key={cat.id}
                    variant="outline"
                    className="px-3 py-1.5 text-sm"
                    style={{ borderColor: cat.color, color: cat.color }}
                  >
                    {cat.name}
                    <span className="ml-1.5 text-muted-foreground">({cat._count.books})</span>
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                {t.dashboard.addCategoriesHint}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="border-amber-200/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-600" />
              {t.dashboard.recentlyAdded}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentBooks.length > 0 ? (
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {recentBooks.map((book) => (
                  <div
                    key={book.id}
                    className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                    onClick={() => {
                      useLibraryStore.getState().setSelectedBookId(book.id);
                      useLibraryStore.getState().setCurrentView('book-detail');
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-10 rounded bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center flex-shrink-0">
                        <BookOpen className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{book.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{book.author}</p>
                      </div>
                    </div>
                    {book.category && (
                      <Badge
                        variant="outline"
                        className="text-xs flex-shrink-0 ml-2"
                        style={{ borderColor: book.category.color, color: book.category.color }}
                      >
                        {translateCategory(book.category.name, lang)}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                {t.dashboard.addFirstBookHint}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ─── Book Card Component ───────────────────────────────────────

function BookCard({ book, onView, onEdit, onDelete }: { book: Book; onView: () => void; onEdit: () => void; onDelete: () => void }) {
  const { t, lang } = useLang();
  const [imageError, setImageError] = useState(false);

  return (
    <Card
      className="group border-amber-200/50 hover:border-amber-300 dark:hover:border-amber-700 transition-all duration-300 hover:shadow-lg hover:-translate-y-1 cursor-pointer overflow-hidden"
      onClick={onView}
    >
      <div className="flex flex-col h-full">
        {/* Cover */}
        <div className="relative aspect-[3/4] bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-950/40 dark:to-orange-950/40 overflow-hidden">
          {book.coverUrl && !imageError ? (
            <img
              src={coverSize(book.coverUrl, 'M')}
              alt={book.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              onError={() => setImageError(true)}
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
              <BookOpen className="h-12 w-12 text-amber-300 dark:text-amber-700 mb-3" />
              <p className="text-sm font-semibold text-amber-700 dark:text-amber-400 line-clamp-2">{book.title}</p>
              <p className="text-xs text-amber-600/60 dark:text-amber-500/60 mt-1">{book.author}</p>
            </div>
          )}
          {/* Format badge top-left */}
          <div className="absolute top-2 left-2">
            <FormatBadge format={book.format} t={t} />
          </div>
          {/* Status badge top-right */}
          <Badge className={`absolute top-2 right-2 text-xs ${statusColor(book.status)}`}>
            {statusLabel(book.status, t)}
          </Badge>
          {/* Edit button */}
          <Button
            variant="secondary"
            size="icon"
            className="absolute bottom-2 left-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity bg-white/90 dark:bg-gray-800/90 shadow-sm"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
          >
            <Edit className="h-3.5 w-3.5" />
          </Button>
          {/* Delete button */}
          <Button
            variant="secondary"
            size="icon"
            className="absolute bottom-2 right-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity bg-red-100 dark:bg-red-900/40 hover:bg-red-200 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 shadow-sm"
            onClick={(e) => {
              e.stopPropagation();
              if (window.confirm(t.bookDetail.confirmDelete)) onDelete();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Info */}
        <CardContent className="p-3 flex-1 flex flex-col gap-1.5">
          <h3 className="font-semibold text-sm line-clamp-2 leading-tight">{book.title}</h3>
          <p className="text-xs text-muted-foreground truncate">
            {book.author || t.book.unknownAuthor}
          </p>

          {/* Category + Tags row */}
          <div className="flex items-center gap-1 flex-wrap">
            {book.category && (
              <Badge
                variant="outline"
                className="text-[10px] px-1.5 py-0"
                style={{ borderColor: book.category.color, color: book.category.color }}
              >
                {translateCategory(book.category.name, lang)}
              </Badge>
            )}
            {book.tags && book.tags.length > 0 && (
              book.tags.slice(0, 2).map((bt) => (
                <Badge key={bt.tagId} variant="secondary" className="text-[10px] px-1.5 py-0 bg-muted">
                  {bt.tag.name}
                </Badge>
              ))
            )}
            {book.tags && book.tags.length > 2 && (
              <span className="text-[10px] text-muted-foreground">+{book.tags.length - 2}</span>
            )}
          </div>

          {/* Metadata row: Year + Language + Format */}
          <div className="flex items-center gap-2 flex-wrap">
            {book.yearPublished && (
              <span className="text-[10px] text-muted-foreground">{book.yearPublished}</span>
            )}
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-muted-foreground/30 text-muted-foreground">
              <Globe className="h-2.5 w-2.5 mr-0.5" />
              {languageLabel(book.language, t)}
            </Badge>
          </div>

          {/* Footer: Rating / Pages */}
          <div className="mt-auto flex items-center justify-between pt-1 border-t border-amber-100/50 dark:border-amber-900/30">
            {book.rating ? (
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`h-3 w-3 ${star <= (book.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-300 dark:text-gray-600'}`}
                  />
                ))}
              </div>
            ) : (
              <span className="text-[10px] text-muted-foreground">{book.yearPublished || ''}</span>
            )}
            <span className="text-[10px] text-muted-foreground">
              {book.pages ? `${book.pages} ${t.book.pages}` : ''}
            </span>
          </div>
        </CardContent>
      </div>
    </Card>
  );
}

// ─── Books View ────────────────────────────────────────────────

function BooksView() {
  const {
    books, setBooks, totalBooks, setTotalBooks,
    currentPage, setCurrentPage, totalPages, setTotalPages,
    searchQuery, setSearchQuery,
    filterCategory, setFilterCategory,
    filterStatus, setFilterStatus,
    filterFormat, setFilterFormat,
    sortBy, setSortBy, sortOrder, setSortOrder,
    categories, setCategories,
    editingBook, setEditingBook,
    setCurrentView, setSelectedBookId,
  } = useLibraryStore();

  const { t, lang } = useLang();
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [filterOpen, setFilterOpen] = useState(false);

  const loadBooks = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchBooks({
        search: searchQuery || undefined,
        categoryId: filterCategory || undefined,
        status: filterStatus || undefined,
        format: filterFormat || undefined,
        sortBy,
        sortOrder,
        page: currentPage,
        limit: 20,
      });
      setBooks(data.books);
      setTotalBooks(data.total);
      setTotalPages(data.totalPages);
    } catch {
      toast.error(t.books.errorLoading);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, filterCategory, filterStatus, filterFormat, sortBy, sortOrder, currentPage, setBooks, setTotalBooks, setTotalPages, t.books.errorLoading]);

  useEffect(() => {
    loadBooks();
    fetchCategories().then(setCategories).catch(() => {});
  }, [loadBooks, setCategories]);

  const handleDelete = async (bookId: string) => {
    try {
      await deleteBook(bookId);
      toast.success(t.books.deleted);
      loadBooks();
    } catch {
      toast.error(t.books.errorDeleting);
    }
  };

  const clearFilters = () => {
    setSearchQuery('');
    setFilterCategory('');
    setFilterStatus('');
    setFilterFormat('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setCurrentPage(1);
  };

  const hasFilters = searchQuery || filterCategory || filterStatus || filterFormat;

  const handleDeleteAll = async () => {
    if (!window.confirm(t.extra.confirmDeleteAllBooks)) return;
    try {
      const res = await fetch('/api/books/delete-all', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        toast.success(`${data.deleted} ${t.extra.booksDeleted}`);
        loadBooks();
      } else {
        toast.error(data.error || t.extra.errorDeletingShort);
      }
    } catch {
      toast.error(t.extra.errorDeletingBooks);
    }
  };

  const [consolidating, setConsolidating] = useState(false);
  const handleConsolidate = async () => {
    setConsolidating(true);
    try {
      const res = await fetch('/api/books/renumber', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        const msg = t.extra.renumberSuccess
          .replace('{n}', String(data.updated))
          .replace('{c}', String(data.consolidated));
        toast.success(msg);
        loadBooks();
        loadStats();
      } else {
        toast.error(data.error || 'Error consolidating books');
      }
    } catch {
      toast.error('Error consolidating books');
    } finally {
      setConsolidating(false);
    }
  };

  const [fetchingCovers, setFetchingCovers] = useState(false);
  const handleFetchCovers = async () => {
    setFetchingCovers(true);
    try {
      const res = await fetch('/api/books/fetch-covers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.updated > 0) {
          toast.success(`${data.updated} ${t.extra.fetchCoversSuccess}`);
          loadBooks();
        } else {
          toast.info(t.extra.fetchCoversNone);
        }
        if (data.errors?.length) {
          console.log('[fetch-covers] Errors:', data.errors);
        }
      } else {
        toast.error(data.error || t.extra.fetchCoversError);
      }
    } catch {
      toast.error(t.extra.fetchCoversError);
    } finally {
      setFetchingCovers(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t.books.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 border-amber-200/50 focus:border-amber-400"
          />
          {searchQuery && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
              onClick={() => setSearchQuery('')}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
        <div className="flex gap-2">
          {/* Filter button */}
          <Button
            variant="outline"
            className="border-amber-200/50"
            onClick={() => setFilterOpen(!filterOpen)}
          >
            <Filter className="h-4 w-4 mr-2" />
            {t.books.filters}
            {hasFilters && (
              <Badge className="ml-2 h-5 w-5 p-0 rounded-full bg-amber-500 text-white text-xs flex items-center justify-center">!</Badge>
            )}
          </Button>

          {/* Sort toggle */}
          <Button
            variant="outline"
            size="icon"
            className="border-amber-200/50"
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
          >
            {sortOrder === 'asc' ? <SortAsc className="h-4 w-4" /> : <SortDesc className="h-4 w-4" />}
          </Button>

          {/* View mode */}
          <div className="flex border rounded-md border-amber-200/50 overflow-hidden">
            <Button
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="icon"
              className="h-9 w-9 rounded-none"
              onClick={() => setViewMode('grid')}
            >
              <Grid3X3 className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'list' ? 'secondary' : 'ghost'}
              size="icon"
              className="h-9 w-9 rounded-none"
              onClick={() => setViewMode('list')}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Filter Panel (collapsible) */}
      {filterOpen && (
        <Card className="border-amber-200/50">
          <CardContent className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <Label className="text-sm mb-2 block">{t.books.category}</Label>
                <Select value={filterCategory} onValueChange={(v) => setFilterCategory(v === 'all' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder={t.books.allCategories} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t.books.all}</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm mb-2 block">{t.books.status}</Label>
                <Select value={filterStatus || 'all'} onValueChange={(v) => setFilterStatus(v === 'all' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder={t.books.allStatuses} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t.books.all}</SelectItem>
                    <SelectItem value="No leído">{t.labels.notRead}</SelectItem>
                    <SelectItem value="Leyendo">{t.labels.reading}</SelectItem>
                    <SelectItem value="Leído">{t.labels.read}</SelectItem>
                    <SelectItem value="Favorito">{t.labels.favorite}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm mb-2 block">{t.bookDialog.formatLabel}</Label>
                <Select value={filterFormat || 'all'} onValueChange={(v) => setFilterFormat(v === 'all' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder={t.labels.noCategory} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t.books.all}</SelectItem>
                    <SelectItem value="Físico">{t.labels.physical}</SelectItem>
                    <SelectItem value="Digital">{t.labels.digital}</SelectItem>
                    <SelectItem value="Audiolibro">{t.labels.audiobook}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm mb-2 block">{t.books.sortBy}</Label>
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="createdAt">{t.books.dateAdded}</SelectItem>
                    <SelectItem value="title">{t.books.title}</SelectItem>
                    <SelectItem value="author">{t.books.author}</SelectItem>
                    <SelectItem value="yearPublished">{t.books.year}</SelectItem>
                    <SelectItem value="rating">{t.books.rating}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {hasFilters && (
              <Button variant="ghost" onClick={clearFilters} className="mt-3">
                <X className="h-4 w-4 mr-2" />
                {t.books.clearFilters}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Results count + actions */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {totalBooks} {totalBooks === 1 ? t.book.bookFound : t.book.booksFound}
        </p>
        {totalBooks > 0 && (
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" className="text-sky-600 hover:text-sky-700 hover:bg-sky-50 dark:hover:bg-sky-950/20 text-xs" onClick={handleFetchCovers} disabled={fetchingCovers}>
              {fetchingCovers ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Camera className="h-3.5 w-3.5 mr-1" />}
              {fetchingCovers ? t.extra.fetchingCovers : t.extra.fetchCovers}
            </Button>
            <Button variant="ghost" size="sm" className="text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/20 text-xs" onClick={handleConsolidate} disabled={consolidating}>
              {consolidating ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Merge className="h-3.5 w-3.5 mr-1" />}
              {t.extra.renumberDuplicates}
            </Button>
            <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 text-xs" onClick={handleDeleteAll}>
              <Trash2 className="h-3.5 w-3.5 mr-1" />
              {t.extra.deleteAll}
            </Button>
          </div>
        )}
      </div>

      {/* Books Grid/List */}
      {loading ? (
        <div className={viewMode === 'grid' ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4' : 'space-y-3'}>
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className={viewMode === 'grid' ? 'aspect-[3/4] rounded-lg' : 'h-20 rounded-lg'} />
          ))}
        </div>
      ) : books.length === 0 ? (
        <Card className="border-dashed border-2 border-amber-200/50 dark:border-amber-800/50">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <BookOpen className="h-16 w-16 text-amber-300 dark:text-amber-700 mb-4" />
            <h3 className="text-lg font-semibold mb-2">{t.books.noBooks}</h3>
            <p className="text-muted-foreground mb-4 max-w-md">
              {hasFilters ? t.books.noBooksFiltered : t.books.noBooksEmpty}
            </p>
            {!hasFilters && (
              <Button
                className="bg-amber-600 hover:bg-amber-700 text-white"
                onClick={() => setEditingBook(null)}
              >
                <Plus className="h-4 w-4 mr-2" />
                {t.books.addFirstBook}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {books.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              onView={() => {
                setSelectedBookId(book.id);
                setCurrentView('book-detail');
              }}
              onEdit={() => setEditingBook(book)}
              onDelete={() => handleDelete(book.id)}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {books.map((book) => (
            <Card
              key={book.id}
              className="group border-amber-200/50 hover:border-amber-300 dark:hover:border-amber-700 transition-all duration-200 hover:shadow-md cursor-pointer overflow-hidden"
              onClick={() => {
                setSelectedBookId(book.id);
                setCurrentView('book-detail');
              }}
            >
              <CardContent className="flex gap-4 p-4">
                {/* Cover thumbnail */}
                <div className="w-14 h-20 rounded-md overflow-hidden bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-950/40 dark:to-orange-950/40 flex items-center justify-center flex-shrink-0">
                  {book.coverUrl ? (
                    <img src={coverSize(book.coverUrl, 'S')} alt={book.title} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <BookOpen className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                  )}
                </div>

                {/* Main content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-sm truncate">{book.title}</h3>
                      <p className="text-xs text-muted-foreground">{book.author || t.book.unknownAuthor}</p>
                    </div>
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      {book.rating ? (
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`h-3 w-3 ${star <= (book.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-300 dark:text-gray-600'}`}
                            />
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Description preview */}
                  {book.description && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">{book.description}</p>
                  )}

                  {/* Metadata badges row */}
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    <FormatBadge format={book.format} t={t} />
                    {book.category && (
                      <Badge
                        variant="outline"
                        className="text-[10px] px-1.5 py-0"
                        style={{ borderColor: book.category.color, color: book.category.color }}
                      >
                        {translateCategory(book.category.name, lang)}
                      </Badge>
                    )}
                    {book.tags && book.tags.length > 0 && (
                      book.tags.slice(0, 3).map((bt) => (
                        <Badge key={bt.tagId} variant="secondary" className="text-[10px] px-1.5 py-0 bg-muted">
                          {bt.tag.name}
                        </Badge>
                      ))
                    )}
                    {book.yearPublished && (
                      <span className="text-[10px] text-muted-foreground">{book.yearPublished}</span>
                    )}
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-muted-foreground/30 text-muted-foreground">
                      <Globe className="h-2.5 w-2.5 mr-0.5" />
                      {languageLabel(book.language, t)}
                    </Badge>
                    <Badge className={`text-[10px] px-1.5 py-0 ${statusColor(book.status)}`}>
                      {statusLabel(book.status, t)}
                    </Badge>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-col gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingBook(book);
                    }}
                  >
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-red-500 hover:text-red-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(book.id);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8 border-amber-200/50"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage(currentPage - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {Array.from({ length: Math.min(totalPages, 10) }, (_, i) => {
            let page: number;
            if (totalPages <= 10) {
              page = i + 1;
            } else if (currentPage <= 5) {
              page = i + 1;
            } else if (currentPage >= totalPages - 4) {
              page = totalPages - 9 + i;
            } else {
              page = currentPage - 5 + i;
            }
            return (
              <Button
                key={page}
                variant={page === currentPage ? 'default' : 'outline'}
                size="icon"
                className={`h-8 w-8 ${page === currentPage ? 'bg-amber-600 hover:bg-amber-700 text-white' : 'border-amber-200/50'}`}
                onClick={() => setCurrentPage(page)}
              >
                {page}
              </Button>
            );
          })}
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8 border-amber-200/50"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage(currentPage + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

// ─── Book Detail View ──────────────────────────────────────────

function BookDetailView() {
  const { t, lang } = useLang();
  const { selectedBookId, setCurrentView, setEditingBook } = useLibraryStore();
  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);

  const loadBook = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/books/${id}`);
      const data = await res.json();
      setBook(data);
    } catch {
      toast.error(t.bookDetail.errorLoading);
    } finally {
      setLoading(false);
    }
  }, [t.bookDetail.errorLoading]);

  useEffect(() => {
    if (!selectedBookId) return;
    loadBook(selectedBookId);
  }, [selectedBookId, loadBook]);

  const handleDelete = async () => {
    if (!selectedBookId) return;
    if (!window.confirm(t.bookDetail.confirmDelete)) return;
    try {
      await deleteBook(selectedBookId);
      toast.success(t.bookDetail.deleted);
      setCurrentView('books');
    } catch {
      toast.error(t.bookDetail.errorDeleting);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!book) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <AlertTriangle className="h-12 w-12 text-amber-400 mb-4" />
        <p className="text-lg font-semibold">{t.bookDetail.bookNotFound}</p>
        <Button
          variant="outline"
          className="mt-4 border-amber-200/50"
          onClick={() => setCurrentView('books')}
        >
          <ChevronLeft className="h-4 w-4 mr-2" />
          {t.bookDetail.backToBooks}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back & Actions */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          className="border-amber-200/50 hover:bg-amber-50 dark:hover:bg-amber-950/30"
          onClick={() => setCurrentView('books')}
        >
          <ChevronLeft className="h-4 w-4 mr-2" />
          {t.bookDetail.backToBooks}
        </Button>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="border-amber-200/50 hover:bg-amber-50 dark:hover:bg-amber-950/30"
            onClick={() => setEditingBook(book)}
          >
            <Edit className="h-4 w-4 mr-2" />
            {t.bookDetail.edit}
          </Button>
          <Button variant="destructive" onClick={handleDelete}>
            <Trash2 className="h-4 w-4 mr-2" />
          </Button>
        </div>
      </div>

      {/* Book Header Card (the Ficha) */}
      <Card className="border-amber-200/50 dark:border-amber-900/40 overflow-hidden">
        {/* Top accent bar */}
        <div className="h-1.5 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500" />

        <div className="flex flex-col sm:flex-row gap-6 p-6">
          {/* Cover */}
          <div className="w-full sm:w-44 h-60 rounded-lg overflow-hidden bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-950/40 dark:to-orange-950/40 flex-shrink-0 shadow-md">
            {book.coverUrl ? (
              <img src={coverSize(book.coverUrl, 'L')} alt={book.title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                <BookOpen className="h-16 w-16 text-amber-300 dark:text-amber-700 mb-3" />
                <p className="text-sm font-semibold text-amber-700 dark:text-amber-400 line-clamp-2">{book.title}</p>
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0 space-y-3">
            {/* Title row with badges */}
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <FormatBadge format={book.format} t={t} />
                <Badge className={statusColor(book.status)}>
                  {statusLabel(book.status, t)}
                </Badge>
              </div>
              <h1 className="text-2xl font-bold leading-tight">{book.title}</h1>
              <p className="text-lg text-muted-foreground mt-1">{book.author || t.book.unknownAuthor}</p>
            </div>

            {/* Rating */}
            {book.rating && (
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`h-5 w-5 ${star <= (book.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-300 dark:text-gray-600'}`}
                  />
                ))}
                <span className="text-sm text-muted-foreground ml-1">
                  ({book.rating} {book.rating === 1 ? t.labels.star : t.labels.stars})
                </span>
              </div>
            )}

            {/* Category + Tags */}
            <div className="flex items-center gap-2 flex-wrap">
              {book.category && (
                <Badge
                  variant="outline"
                  className="text-xs"
                  style={{ borderColor: book.category.color, color: book.category.color }}
                >
                  {translateCategory(book.category.name, lang)}
                </Badge>
              )}
              {book.tags && book.tags.length > 0 && (
                book.tags.map((bt) => (
                  <Badge key={bt.tagId} variant="secondary" className="text-xs bg-muted">
                    {bt.tag.name}
                  </Badge>
                ))
              )}
            </div>

            {/* Metadata grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5 text-sm pt-2 border-t border-amber-100/60 dark:border-amber-900/30">
              {book.yearPublished && (
                <div>
                  <span className="text-xs text-muted-foreground uppercase tracking-wide">{t.bookDetail.year}</span>
                  <p className="font-medium mt-0.5">{book.yearPublished}</p>
                </div>
              )}
              {book.publisher && (
                <div>
                  <span className="text-xs text-muted-foreground uppercase tracking-wide">{t.bookDetail.publisher}</span>
                  <p className="font-medium mt-0.5">{book.publisher}</p>
                </div>
              )}
              {book.pages && (
                <div>
                  <span className="text-xs text-muted-foreground uppercase tracking-wide">{t.bookDetail.pages}</span>
                  <p className="font-medium mt-0.5">{book.pages}</p>
                </div>
              )}
              {book.isbn && (
                <div>
                  <span className="text-xs text-muted-foreground uppercase tracking-wide">{t.bookDetail.isbn}</span>
                  <p className="font-medium mt-0.5 font-mono text-xs">{book.isbn}</p>
                </div>
              )}
              <div>
                <span className="text-xs text-muted-foreground uppercase tracking-wide">{t.bookDetail.language}</span>
                <p className="font-medium mt-0.5">{languageLabel(book.language, t)}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground uppercase tracking-wide">{t.bookDetail.format}</span>
                <p className="font-medium mt-0.5">{formatLabel(book.format, t)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Description section */}
        {book.description && (
          <div className="px-6 pb-6">
            <Separator className="mb-4" />
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-2">{t.bookDetail.description}</h3>
            <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">{book.description}</p>
          </div>
        )}

        {/* Location / File path section */}
        <div className="px-6 pb-6">
          {book.location ? (
            <>
              <Separator className="mb-4" />
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-2">{t.bookDetail.location}</h3>
              <div className="flex items-center gap-2">
                <code className="text-xs bg-muted rounded-md px-3 py-2 flex-1 overflow-x-auto whitespace-nowrap max-w-full block border border-border">
                  <FolderOpen className="h-3 w-3 inline mr-1.5 text-amber-500" />
                  {book.location}
                </code>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-3 text-xs flex-shrink-0 border-amber-200/50 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                  onClick={() => {
                    navigator.clipboard.writeText(book.location);
                    toast.success(t.scanner.copiedPath);
                  }}
                >
                  <Globe className="h-3 w-3 mr-1" />
                  {t.scanner.copyPath}
                </Button>
              </div>
            </>
          ) : null}
        </div>

        {/* Notes section */}
        {book.notes && (
          <div className="px-6 pb-6">
            <Separator className="mb-4" />
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-2">{t.bookDetail.personalNotes}</h3>
            <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap bg-amber-50/50 dark:bg-amber-950/10 rounded-md p-3 border border-amber-100/50 dark:border-amber-900/30">
              {book.notes}
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}

// ─── Scanner View ──────────────────────────────────────────────

function ScannerView() {
  const { t } = useLang();
  const [step, setStep] = useState<'scan' | 'found' | 'identified' | 'importing' | 'done'>('scan');
  const [directoryPath, setDirectoryPath] = useState('');
  const [scanning, setScanning] = useState(false);
  const [foundFiles, setFoundFiles] = useState<FoundFile[]>([]);
  const [scannedTotal, setScannedTotal] = useState(0);
  const [scanErrors, setScanErrors] = useState<string[]>([]);
  const [identifying, setIdentifying] = useState(false);
  const [identifyPhase, setIdentifyPhase] = useState('');
  const [identifiedBooks, setIdentifiedBooks] = useState<ScannedBook[]>([]);
  const [selectedBooks, setSelectedBooks] = useState<Set<number>>(new Set());
  const [importCount, setImportCount] = useState(0);
  const [bookImporting, setBookImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0 });

  const scanTimer = useElapsedTime(scanning);
  const analyzeTimer = useElapsedTime(identifying);
  const importTimer = useElapsedTime(bookImporting);

  // Handle directory scan
  const handleDirectoryScan = async () => {
    if (!directoryPath.trim()) {
      toast.error(t.scanner.enterPath);
      return;
    }
    setScanning(true);
    try {
      const result = await scanDirectory(directoryPath.trim());
      // API already returns only book files, no need to double-filter
      setFoundFiles(result.files);
      setScannedTotal(result.totalScanned);
      setScanErrors(result.errors);
      setStep('found');
      toast.success(t.scanner.filesFoundToast.replace('{n}', String(result.files.length)));
    } catch {
      toast.error(t.scanner.scanError);
    } finally {
      setScanning(false);
    }
  };



  // Analyze found files with AI
  const handleAnalyzeFiles = async () => {
    setIdentifying(true);
    try {
      const filenames = foundFiles.map((f) => f.path);
      // Send full file data so the API can use folder names for categories
      const result = await fetch('/api/scan-files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filenames,
          files: foundFiles.map((f) => ({
            name: f.name,
            path: f.path,
            extension: f.extension,
            size: f.size,
            parentFolder: f.parentFolder,
          })),
        }),
      });
      if (!result.ok) throw new Error(t.extra.analysisErrorShort);
      const data = await result.json();
      setIdentifiedBooks(data.books);
      setSelectedBooks(new Set(data.books.map((_: unknown, i: number) => i)));
      setStep('identified');
      const categoriesMsg = data.categoriesCreated?.length > 0
        ? ` (${data.categoriesCreated.length} ${t.extra.categoriesCreated})`
        : '';
      const discardedMsg = data.discarded > 0
        ? ` | ${data.discarded} descartados (sin datos en Open Library)`
        : '';
      toast.success(`${data.books.length} ${t.extra.booksIdentifiedShort}${categoriesMsg}${discardedMsg}`);
    } catch {
      toast.error(t.scanner.aiAnalysisError);
    } finally {
      setIdentifying(false);
    }
  };

  // Import selected books — CRITICAL: calls createBook() for each
  const handleImport = async () => {
    setBookImporting(true);
    const total = selectedBooks.size;
    setImportProgress({ current: 0, total });
    let count = 0;
    for (const idx of selectedBooks) {
      const book = identifiedBooks[idx] as Record<string, unknown> | undefined;
      if (!book) continue;
      try {
        await createBook({
          title: book.title,
          author: book.author,
          description: book.description,
          publisher: book.publisher || null,
          yearPublished: book.yearPublished || null,
          isbn: book.isbn || null,
          language: book.language,
          format: book.format,
          pages: book.pages || null,
          coverUrl: book.coverUrl || null,
          tags: book.tags,
          location: book.filePath || book.location || null,
          categoryId: book.categoryId || null,
        });
        count++;
        setImportProgress({ current: count, total });
      } catch {
        // skip failed books
      }
    }
    toast.success(`${count} ${t.scanner.importSuccess}`);
    setBookImporting(false);
    setImportCount(count);
    setStep('done');
    setSelectedBooks(new Set());
  };

  // Toggle book selection
  const toggleBookSelection = (idx: number) => {
    setSelectedBooks((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  // Select all / deselect all
  const selectAllBooks = () => setSelectedBooks(new Set(identifiedBooks.map((_, i) => i)));
  const deselectAllBooks = () => setSelectedBooks(new Set());

  // Reset scanner
  const resetScanner = () => {
    setStep('scan');
    setDirectoryPath('');
    setFoundFiles([]);
    setScannedTotal(0);
    setScanErrors([]);
    setIdentifiedBooks([]);
    setSelectedBooks(new Set());
    setImportCount(0);
  };

  // ─── Render: Scan (direct path input) ───
  if (step === 'scan') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold">{t.scanner.pageTitle}</h2>
          <p className="text-muted-foreground mt-1">{t.scanner.pageDescription}</p>
        </div>

        {/* How it works */}
        <Card className="border-amber-200/50 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-600" />
              {t.scanner.howItWorks}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-amber-200 dark:bg-amber-800 flex items-center justify-center text-sm font-bold text-amber-700 dark:text-amber-300 flex-shrink-0">1</div>
                <div>
                  <p className="font-semibold text-sm">{t.scanner.step1Title}</p>
                  <p className="text-xs text-muted-foreground">{t.scanner.step1Desc}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-amber-200 dark:bg-amber-800 flex items-center justify-center text-sm font-bold text-amber-700 dark:text-amber-300 flex-shrink-0">2</div>
                <div>
                  <p className="font-semibold text-sm">{t.scanner.step2Title}</p>
                  <p className="text-xs text-muted-foreground">{t.scanner.step2Desc}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-amber-200 dark:bg-amber-800 flex items-center justify-center text-sm font-bold text-amber-700 dark:text-amber-300 flex-shrink-0">3</div>
                <div>
                  <p className="font-semibold text-sm">{t.scanner.step3Title}</p>
                  <p className="text-xs text-muted-foreground">{t.scanner.step3Desc}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-amber-200 dark:bg-amber-800 flex items-center justify-center text-sm font-bold text-amber-700 dark:text-amber-300 flex-shrink-0">4</div>
                <div>
                  <p className="font-semibold text-sm">{t.scanner.step4Title}</p>
                  <p className="text-xs text-muted-foreground">{t.scanner.step4Desc}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Scan input */}
        <Card className="border-amber-200/50">
          <CardContent className="p-6 space-y-4">
            <div>
              <Label className="text-sm mb-2 block">{t.scanner.pathLabel}</Label>
              <Input
                placeholder={t.scanner.pathPlaceholder}
                value={directoryPath}
                onChange={(e) => setDirectoryPath(e.target.value)}
                className="border-amber-200/50 focus:border-amber-400"
                onKeyDown={(e) => { if (e.key === 'Enter') handleDirectoryScan(); }}
              />
            </div>
            <Button
              className="bg-amber-600 hover:bg-amber-700 text-white"
              onClick={handleDirectoryScan}
              disabled={scanning}
            >
              {scanning ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t.scanner.scanningFolder}</span>
                  <span className="inline-flex items-center gap-1 bg-white/20 rounded px-2 py-0.5 text-xs font-mono">
                    <Clock className="h-3 w-3" />
                    {scanTimer.formatted}
                  </span>
                </span>
              ) : (
                <>
                  <Search className="h-4 w-4 mr-2" />
                  {t.scanner.scanButton}
                </>
              )}
            </Button>
            {scanning && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground mt-2">
                <div className="h-2 flex-1 bg-amber-100 dark:bg-amber-900/30 rounded-full overflow-hidden">
                  <div className="h-full bg-amber-500 rounded-full animate-[pulse_2s_ease-in-out_infinite] w-2/3" />
                </div>
                <span className="text-xs">{t.scanner.elapsedTime}: {scanTimer.formatted}</span>
              </div>
            )}
            <p className="text-xs text-muted-foreground">{t.scanner.supportedFormats}</p>
            <p className="text-xs text-muted-foreground">{t.scanner.tipSubfolders}</p>
          </CardContent>
        </Card>

        {/* Troubleshooting */}
        <Card className="border-amber-200/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              {t.scanner.troubleshootingTitle}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-2"><Check className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />{t.scanner.tip1}</li>
              <li className="flex items-start gap-2"><Check className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />{t.scanner.tip2}</li>
              <li className="flex items-start gap-2"><Check className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />{t.scanner.tip3}</li>
              <li className="flex items-start gap-2"><Check className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />{t.scanner.tip4}</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ─── Render: Found Files ───
  if (step === 'found') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">{t.scanner.foundFilesTitle}</h2>
            <p className="text-muted-foreground mt-1">
              {t.scanner.foundFilesDesc.replace('{n}', String(foundFiles.length))}
            </p>
          </div>
          <Button variant="outline" className="border-amber-200/50" onClick={resetScanner}>
            <ChevronLeft className="h-4 w-4 mr-2" />
            {t.scanner.back}
          </Button>
        </div>

        {scanErrors.length > 0 && (
          <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200/50 rounded-lg p-3 text-sm text-amber-700 dark:text-amber-400">
            <AlertTriangle className="h-4 w-4 inline mr-2" />
            {scanErrors.length} {t.scanner.scanWarnings}
          </div>
        )}

        {foundFiles.length === 0 ? (
          <Card className="border-dashed border-2 border-amber-200/50">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <FolderOpen className="h-12 w-12 text-amber-300 dark:text-amber-700 mb-4" />
              <p className="text-lg font-semibold">{t.scanner.noFilesFound}</p>
            </CardContent>
          </Card>
        ) : (
          <>
            <ScrollArea className="h-[400px]">
              <div className="space-y-2">
                {foundFiles.map((file, idx) => {
                  const ext = file.extension.toLowerCase().replace(/^\./, '');
                  const isAudio = ['mp3', 'm4a', 'm4b', 'ogg', 'aac', 'flac', 'wma', 'opus'].includes(ext);
                  return (
                    <Card key={idx} className="border-amber-200/50">
                      <CardContent className="flex items-center gap-3 p-3">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${isAudio ? 'bg-purple-100 dark:bg-purple-900/30' : 'bg-amber-100 dark:bg-amber-900/30'}`}>
                          {isAudio ? (
                            <Headphones className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                          ) : (
                            <FileText className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{file.name}</p>
                          <p className="text-xs text-muted-foreground truncate">{file.path}</p>
                        </div>
                        <Badge variant="outline" className="text-xs flex-shrink-0">
                          {ext.toUpperCase()}
                        </Badge>
                        <span className="text-xs text-muted-foreground flex-shrink-0">
                          {(file.size / (1024 * 1024)).toFixed(1)} MB
                        </span>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </ScrollArea>

            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {foundFiles.length} {t.scanner.filesFound} • {scannedTotal} {t.scanner.scannedFiles}
              </p>
              <Button
                className="bg-amber-600 hover:bg-amber-700 text-white"
                onClick={handleAnalyzeFiles}
                disabled={identifying}
              >
                {identifying ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{t.scanner.analyzingWithAI}</span>
                    <span className="inline-flex items-center gap-1 bg-white/20 rounded px-2 py-0.5 text-xs font-mono">
                      <Clock className="h-3 w-3" />
                      {analyzeTimer.formatted}
                    </span>
                  </span>
                ) : (
                  <>
                    <Brain className="h-4 w-4 mr-2" />
                    {t.scanner.analyzeWithAI.replace('{n}', String(foundFiles.length))}
                  </>
                )}
              </Button>
            </div>
            {identifying && (
              <Card className="border-amber-300 bg-amber-50/50 dark:bg-amber-950/10">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-amber-700 dark:text-amber-400 flex items-center gap-2">
                      <Brain className="h-4 w-4 animate-pulse" />
                      {t.scanner.analyzingWithAI}
                    </span>
                    <span className="text-xs font-mono text-amber-600 dark:text-amber-500">
                      ⏱ {analyzeTimer.formatted}
                    </span>
                  </div>
                  <div className="h-2 bg-amber-100 dark:bg-amber-900/30 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-amber-400 to-amber-600 rounded-full animate-[pulse_1.5s_ease-in-out_infinite] w-3/4" />
                  </div>
                  <div className="flex justify-between mt-2">
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span className={identifyPhase === 'phase1' ? 'text-amber-600 font-medium' : ''}>
                        {t.scanner.analyzingPhase1}
                      </span>
                      <span className={identifyPhase === 'phase2' ? 'text-amber-600 font-medium' : ''}>
                        {t.scanner.analyzingPhase2}
                      </span>
                      <span className={identifyPhase === 'phase3' ? 'text-amber-600 font-medium' : ''}>
                        {t.scanner.analyzingPhase3}
                      </span>
                      <span className={identifyPhase === 'phase4' ? 'text-amber-600 font-medium' : ''}>
                        {t.scanner.analyzingPhase4}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">{foundFiles.length} {t.scanner.filesFound}</span>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    );
  }

  // ─── Render: Identified Books ───
  if (step === 'identified') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">{t.scanner.identifiedBooksTitle}</h2>
            <p className="text-muted-foreground mt-1">
              {t.scanner.identifiedBooksDesc.replace('{n}', String(identifiedBooks.length))}
            </p>
          </div>
          <Button variant="outline" className="border-amber-200/50" onClick={resetScanner}>
            <ChevronLeft className="h-4 w-4 mr-2" />
            {t.scanner.back}
          </Button>
        </div>

        {identifiedBooks.length === 0 ? (
          <Card className="border-dashed border-2 border-amber-200/50">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <Brain className="h-12 w-12 text-amber-300 dark:text-amber-700 mb-4" />
              <p className="text-lg font-semibold">{t.topicSearch.noRelevantBooks}</p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Select / deselect buttons */}
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="border-amber-200/50" onClick={selectAllBooks}>
                <Check className="h-4 w-4 mr-1" />
                {t.scanner.selectAll}
              </Button>
              <Button variant="outline" size="sm" className="border-amber-200/50" onClick={deselectAllBooks}>
                <X className="h-4 w-4 mr-1" />
                {t.scanner.deselectAll}
              </Button>
              <span className="text-sm text-muted-foreground">
                {selectedBooks.size} {t.scanner.selected}
              </span>
            </div>

            <ScrollArea className="h-[400px]">
              <div className="space-y-2">
                {identifiedBooks.map((book, idx) => {
                  const isSelected = selectedBooks.has(idx);
                  return (
                    <Card
                      key={idx}
                      className={`border-2 cursor-pointer transition-all ${isSelected ? 'border-amber-400 bg-amber-50/50 dark:bg-amber-950/10' : 'border-amber-200/50'}`}
                      onClick={() => toggleBookSelection(idx)}
                    >
                      <CardContent className="flex items-start gap-3 p-4">
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${isSelected ? 'bg-amber-500 border-amber-500 text-white' : 'border-gray-300 dark:border-gray-600'}`}>
                          {isSelected && <Check className="h-3 w-3" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-sm">{book.title}</h3>
                          <div className="flex items-center gap-2 mt-0.5">
                            <p className="text-xs text-muted-foreground">{book.author}</p>
                            {book.yearPublished && <span className="text-xs text-muted-foreground">({book.yearPublished})</span>}
                          </div>
                          {book.description && (
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-3 italic">{book.description}</p>
                          )}
                          <div className="flex items-center gap-2 mt-2 flex-wrap">
                            <Badge variant="outline" className="text-xs">{formatLabel(book.format, t)}</Badge>
                            {book.category && (
                              <Badge className="text-xs bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400">{book.category}</Badge>
                            )}
                            {book.publisher && <Badge variant="outline" className="text-xs">{book.publisher}</Badge>}
                            {book.location && <span className="text-xs text-muted-foreground truncate max-w-[200px]" title={book.location}>📁 {book.location.split('/').pop()}</span>}
                            {book.tags && book.tags.length > 0 && (
                              <div className="flex gap-1 flex-wrap">
                                {book.tags.slice(0, 4).map((tag) => (
                                  <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex-shrink-0 text-right">
                          <span className="text-xs text-muted-foreground">{book.originalFilename}</span>
                          <div className="text-xs text-amber-600 font-medium mt-1">
                            {Math.round(book.confidence * 100)}%
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </ScrollArea>

            {selectedBooks.size > 0 && (
              <div className="space-y-3">
                <Button
                  className="bg-amber-600 hover:bg-amber-700 text-white w-full sm:w-auto"
                  onClick={handleImport}
                  disabled={bookImporting}
                >
                  {bookImporting ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{importProgress.current}/{importProgress.total} — {t.scanner.importingBooks}</span>
                      <span className="inline-flex items-center gap-1 bg-white/20 rounded px-2 py-0.5 text-xs font-mono">
                        <Clock className="h-3 w-3" />
                        {importTimer.formatted}
                      </span>
                    </span>
                  ) : (
                    <>
                      <Zap className="h-4 w-4 mr-2" />
                      {t.scanner.importBooks.replace('{n}', String(selectedBooks.size))}
                    </>
                  )}
                </Button>
                {bookImporting && (
                  <div className="space-y-1">
                    <Progress value={(importProgress.current / importProgress.total) * 100} className="h-2" />
                    <p className="text-xs text-muted-foreground text-center">
                      {importProgress.current} / {importProgress.total} {t.scanner.importingBooks} ({importTimer.formatted})
                    </p>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // ─── Render: Importing / Done ───
  if (step === 'importing') {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="h-12 w-12 text-amber-500 animate-spin mb-4" />
        <h2 className="text-xl font-bold">{t.scanner.importingBooks}</h2>
      </div>
    );
  }

  // Done
  return (
    <div className="flex flex-col items-center justify-center py-16">
      <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mb-4">
        <Check className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
      </div>
      <h2 className="text-xl font-bold mb-2">
        {importCount} {t.scanner.booksImported}
      </h2>
      <div className="flex gap-3 mt-4">
        <Button variant="outline" className="border-amber-200/50" onClick={resetScanner}>
          <RefreshCw className="h-4 w-4 mr-2" />
          {t.scanner.back}
        </Button>
        <Button
          className="bg-amber-600 hover:bg-amber-700 text-white"
          onClick={() => useLibraryStore.getState().setCurrentView('books')}
        >
          <BookOpen className="h-4 w-4 mr-2" />
          {t.nav.myBooks}
        </Button>
      </div>
    </div>
  );
}

// ─── Categories View ───────────────────────────────────────────

function CategoriesView() {
  const { t, lang } = useLang();
  const { categories, setCategories, setEditingCategory, setCategoryDialogOpen, setCurrentView, setSelectedBookId } = useLibraryStore();
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [categoryBooks, setCategoryBooks] = useState<Record<string, Book[]>>({});
  const [loadingBooks, setLoadingBooks] = useState<string | null>(null);
  const [uncategorizedBooks, setUncategorizedBooks] = useState<Book[]>([]);
  const [showUncategorized, setShowUncategorized] = useState(false);
  const [loadingUncategorized, setLoadingUncategorized] = useState(false);
  const [autoCategorizing, setAutoCategorizing] = useState(false);
  const [sortMode, setSortMode] = useState<string>('count');
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');
  // Assign book dialog
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [assignTargetCategory, setAssignTargetCategory] = useState<Category | null>(null);
  const [assignableBooks, setAssignableBooks] = useState<Book[]>([]);
  const [assignSearch, setAssignSearch] = useState('');
  const [assigningBook, setAssigningBook] = useState<string | null>(null);
  const [removingBook, setRemovingBook] = useState<string | null>(null);
  const [loadingPredefined, setLoadingPredefined] = useState(false);

  // Derived: parent categories only (parentId === null or undefined)
  const parentCategories = categories.filter(c => !c.parentId);

  // Total uncategorized count (estimate: total books in DB minus categorized books)
  const totalCategorized = parentCategories.reduce((sum, p) => {
    const subCount = (p.subcategories || []).reduce((s, sub) => s + sub._count.books, 0);
    return sum + p._count.books + subCount;
  }, 0);

  const handleLoadPredefined = async () => {
    setLoadingPredefined(true);
    try {
      const res = await fetch('/api/categories/seed', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        const parts: string[] = [];
        if (data.parentsCreated > 0) parts.push(`${data.parentsCreated} categorías creadas`);
        if (data.parentsUpdated > 0) parts.push(`${data.parentsUpdated} actualizadas`);
        if (data.subcategoriesCreated > 0) parts.push(`${data.subcategoriesCreated} subcategorías`);
        const msg = parts.length > 0 ? parts.join(', ') : t.categoriesView.predefinedLoaded;
        toast.success(msg);
        fetchCategories().then(setCategories).catch(() => {});
      } else {
        toast.error(t.categoriesView.predefinedLoadError);
      }
    } catch {
      toast.error(t.categoriesView.predefinedLoadError);
    } finally {
      setLoadingPredefined(false);
    }
  };

  useEffect(() => {
    fetchCategories().then((cats) => {
      setCategories(cats);
      // Auto-seed if no categories exist
      if (cats.length === 0) {
        fetch('/api/categories/seed', { method: 'POST' })
          .then((res) => res.json())
          .then((data) => {
            if (data.count > 0) {
              fetchCategories().then(setCategories).catch(() => {});
            }
          })
          .catch(() => {});
      }
    }).catch(() => {});
  }, [setCategories]);

  // Helper: total book count for a parent (including subcategories)
  const totalBooksForParent = (cat: Category): number => {
    const subTotal = (cat.subcategories || []).reduce((s, sub) => s + sub._count.books, 0);
    return cat._count.books + subTotal;
  };

  const refreshData = useCallback(() => {
    fetchCategories().then(setCategories).catch(() => {});
    setCategoryBooks({});
    setUncategorizedBooks([]);
    setShowUncategorized(false);
    setExpandedCategory(null);
  }, [setCategories]);

  const handleDelete = async (id: string) => {
    if (!window.confirm(t.categoriesView.confirmDelete)) return;
    try {
      await deleteCategoryApi(id);
      toast.success(t.categoriesView.deleted);
      refreshData();
    } catch {
      toast.error(t.categoriesView.errorDeleting);
    }
  };

  const handleDeleteAllCategories = async () => {
    if (!window.confirm(t.extra.confirmDeleteAllCategories)) return;
    try {
      for (const cat of categories) {
        try { await deleteCategoryApi(cat.id); } catch { /* skip */ }
      }
      toast.success(t.extra.allCategoriesDeleted);
      refreshData();
    } catch {
      toast.error(t.extra.errorDeletingCategories);
    }
  };

  const handleAutoCategorize = async () => {
    setAutoCategorizing(true);
    try {
      const res = await fetch('/api/categorize-all', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        if (data.categorized > 0) {
          toast.success(t.categoriesView.autoCategorizeSuccess.replace('{n}', String(data.categorized)));
        } else if (data.message) {
          toast.info(data.message);
        } else {
          toast.info(t.categoriesView.autoCategorizeNoBooks);
        }
        refreshData();
      } else {
        toast.error(data.error || t.categoriesView.autoCategorizeError);
      }
    } catch {
      toast.error(t.categoriesView.autoCategorizeError);
    } finally {
      setAutoCategorizing(false);
    }
  };

  const toggleCategoryBooks = async (categoryId: string) => {
    if (expandedCategory === categoryId) {
      setExpandedCategory(null);
      return;
    }
    setExpandedCategory(categoryId);
    if (categoryBooks[categoryId]) return;
    setLoadingBooks(categoryId);
    try {
      const data = await fetchBooks({
        categoryId,
        sortBy: 'title',
        sortOrder: 'asc',
        page: 1,
        limit: 100,
      });
      setCategoryBooks(prev => ({ ...prev, [categoryId]: data.books }));
    } catch {
      toast.error(t.books.errorLoading);
    } finally {
      setLoadingBooks(null);
    }
  };

  const toggleUncategorized = async () => {
    if (showUncategorized) {
      setShowUncategorized(false);
      return;
    }
    setShowUncategorized(true);
    if (uncategorizedBooks.length > 0) return;
    setLoadingUncategorized(true);
    try {
      const data = await fetchBooks({
        categoryId: '__none__',
        sortBy: 'title',
        sortOrder: 'asc',
        page: 1,
        limit: 100,
      });
      setUncategorizedBooks(data.books);
    } catch {
      toast.error(t.books.errorLoading);
    } finally {
      setLoadingUncategorized(false);
    }
  };

  // ── Assign Book Dialog ──
  const openAssignDialog = async (cat: Category) => {
    setAssignTargetCategory(cat);
    setAssignSearch('');
    setAssignDialogOpen(true);
    // Fetch uncategorized books
    try {
      const data = await fetchBooks({
        categoryId: '__none__',
        sortBy: 'title',
        sortOrder: 'asc',
        page: 1,
        limit: 200,
      });
      setAssignableBooks(data.books);
    } catch {
      setAssignableBooks([]);
    }
  };

  const handleAssignBook = async (book: Book) => {
    if (!assignTargetCategory) return;
    setAssigningBook(book.id);
    try {
      await updateBook(book.id, { categoryId: assignTargetCategory.id });
      toast.success(t.categoriesView.bookAssigned);
      // Remove from assignable list
      setAssignableBooks(prev => prev.filter(b => b.id !== book.id));
      // Refresh categories
      fetchCategories().then(setCategories).catch(() => {});
      // Refresh books for expanded category if it's the target
      if (expandedCategory === assignTargetCategory.id) {
        setCategoryBooks(prev => ({ ...prev, [assignTargetCategory.id]: undefined }));
        const data = await fetchBooks({
          categoryId: assignTargetCategory.id,
          sortBy: 'title',
          sortOrder: 'asc',
          page: 1,
          limit: 100,
        });
        setCategoryBooks(prev => ({ ...prev, [assignTargetCategory.id]: data.books }));
      }
      // Close dialog if no more books
      if (assignableBooks.length <= 1) {
        setAssignDialogOpen(false);
        setAssignTargetCategory(null);
      }
    } catch {
      toast.error(t.categoriesView.errorAssigningBook);
    } finally {
      setAssigningBook(null);
    }
  };

  const handleRemoveBook = async (book: Book, categoryId: string) => {
    setRemovingBook(book.id);
    try {
      await updateBook(book.id, { categoryId: null });
      toast.success(t.categoriesView.bookRemoved);
      // Refresh categories
      fetchCategories().then(setCategories).catch(() => {});
      // Remove from displayed books
      setCategoryBooks(prev => {
        const existing = prev[categoryId];
        if (!existing) return prev;
        return { ...prev, [categoryId]: existing.filter(b => b.id !== book.id) };
      });
    } catch {
      toast.error(t.categoriesView.errorRemovingBook);
    } finally {
      setRemovingBook(null);
    }
  };

  const sortLabels: Record<string, string> = {
    count: t.categoriesView.sortByCount,
    name: t.categoriesView.sortByName,
    recent: t.categoriesView.sortByRecent,
  };

  const sortedCategories = [...parentCategories].sort((a, b) => {
    const aCount = totalBooksForParent(a);
    const bCount = totalBooksForParent(b);
    switch (sortMode) {
      case 'name': return translateCategory(a.name, lang).localeCompare(translateCategory(b.name, lang));
      case 'recent': return bCount - aCount;
      default: return bCount - aCount;
    }
  });

  const filteredAssignableBooks = assignSearch.trim()
    ? assignableBooks.filter(b =>
        b.title.toLowerCase().includes(assignSearch.toLowerCase()) ||
        (b.author && b.author.toLowerCase().includes(assignSearch.toLowerCase()))
      )
    : assignableBooks;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold">{t.categoriesView.title}</h2>
          <p className="text-muted-foreground mt-1">{t.categoriesView.description}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            className="bg-amber-600 hover:bg-amber-700 text-white"
            onClick={() => setCategoryDialogOpen(true)}
          >
            <Plus className="h-4 w-4 mr-2" />
            {t.categoriesView.newCategory}
          </Button>
          <Button
            variant="outline"
            className="border-sky-300 text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/20"
            onClick={handleAutoCategorize}
            disabled={autoCategorizing || parentCategories.length === 0}
          >
            {autoCategorizing ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 mr-2" />
            )}
            {autoCategorizing ? t.categoriesView.autoCategorizing : t.categoriesView.autoCategorize}
          </Button>
          {parentCategories.length === 0 && (
            <Button
              variant="outline"
              className="border-emerald-300 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/20"
              onClick={handleLoadPredefined}
              disabled={loadingPredefined}
            >
              {loadingPredefined ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Zap className="h-4 w-4 mr-2" />
              )}
              {loadingPredefined ? t.categoriesView.loadingPredefined : t.categoriesView.loadPredefined}
            </Button>
          )}
          {parentCategories.length > 0 && (
            <Button
              variant="outline"
              className="border-red-300 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
              onClick={handleDeleteAllCategories}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              {t.extra.deleteAllCategories}
            </Button>
          )}
        </div>
      </div>

      {/* Empty state */}
      {parentCategories.length === 0 ? (
        <Card className="border-dashed border-2 border-amber-200/50">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Tags className="h-16 w-16 text-amber-300 dark:text-amber-700 mb-4" />
            <h3 className="text-lg font-semibold">{t.categoriesView.noCategories}</h3>
            <p className="text-muted-foreground">{t.categoriesView.noCategoriesHint}</p>
            <div className="flex gap-3 mt-4">
              <Button
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={handleLoadPredefined}
                disabled={loadingPredefined}
              >
                {loadingPredefined ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Zap className="h-4 w-4 mr-2" />
                )}
                {loadingPredefined ? t.categoriesView.loadingPredefined : t.categoriesView.loadPredefined}
              </Button>
              <Button
                variant="outline"
                className="border-amber-300 text-amber-600"
                onClick={() => setCategoryDialogOpen(true)}
              >
                <Plus className="h-4 w-4 mr-2" />
                {t.categoriesView.newCategory}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Summary bar + controls */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Tags className="h-4 w-4" />
                {parentCategories.length} {t.categoriesView.title.toLowerCase()}
              </span>
              <span className="flex items-center gap-1.5">
                <BookOpen className="h-4 w-4" />
                {totalCategorized} {totalCategorized === 1 ? t.categoriesView.book : t.categoriesView.books}
              </span>
              <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <Bookmark className="h-3.5 w-3.5" />
                {t.categoriesView.uncategorizedCount.replace('{n}', '...')}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Select value={sortMode} onValueChange={setSortMode}>
                <SelectTrigger className="w-[150px] h-8 text-xs">
                  <SortAsc className="h-3.5 w-3.5 mr-1.5" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="count">{sortLabels.count}</SelectItem>
                  <SelectItem value="name">{sortLabels.name}</SelectItem>
                  <SelectItem value="recent">{sortLabels.recent}</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex border rounded-md overflow-hidden">
                <Button
                  variant="ghost"
                  size="sm"
                  className={`h-8 w-8 p-0 rounded-none ${viewMode === 'cards' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400' : 'text-muted-foreground'}`}
                  onClick={() => setViewMode('cards')}
                >
                  <Grid3X3 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className={`h-8 w-8 p-0 rounded-none border-l ${viewMode === 'list' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400' : 'text-muted-foreground'}`}
                  onClick={() => setViewMode('list')}
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* ────── CARDS VIEW ────── */}
          {viewMode === 'cards' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedCategories.map((cat) => {
                const isExpanded = expandedCategory === cat.id;
                const books = categoryBooks[cat.id] || [];
                const isLoading = loadingBooks === cat.id;
                const totalCount = totalBooksForParent(cat);
                const subs = cat.subcategories || [];

                return (
                  <Card
                    key={cat.id}
                    className={`overflow-hidden transition-all duration-200 ${isExpanded ? 'sm:col-span-2 lg:col-span-3 ring-2 ring-amber-400/40 dark:ring-amber-600/30' : ''} hover:shadow-md`}
                  >
                    {/* Card header */}
                    <div className="p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          className="flex items-start gap-3 min-w-0 text-left flex-1 group"
                          onClick={() => toggleCategoryBooks(cat.id)}
                        >
                          {/* Color dot */}
                          <div className="flex-shrink-0 pt-0.5">
                            <div
                              className="w-4 h-4 rounded-full ring-2 ring-offset-2 ring-offset-background"
                              style={{ backgroundColor: cat.color, ringColor: cat.color }}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-semibold text-base group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                                {translateCategory(cat.name, lang)}
                              </h3>
                              <Badge variant="secondary" className="text-xs">
                                {totalCount} {totalCount === 1 ? t.categoriesView.book : t.categoriesView.books}
                              </Badge>
                              {cat.isPredefined ? (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-blue-200 text-blue-600 dark:border-blue-800 dark:text-blue-400">
                                  <Shield className="h-3 w-3 mr-0.5" />
                                  {t.categoriesView.predefined}
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-purple-200 text-purple-600 dark:border-purple-800 dark:text-purple-400">
                                  <Zap className="h-3 w-3 mr-0.5" />
                                  {t.categoriesView.custom}
                                </Badge>
                              )}
                            </div>
                            {cat.description && (
                              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                                {cat.description}
                              </p>
                            )}
                            {/* Subcategories as small badges */}
                            {subs.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-2">
                                {subs.map(sub => (
                                  <span
                                    key={sub.id}
                                    className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground"
                                  >
                                    <span
                                      className="w-2 h-2 rounded-full flex-shrink-0"
                                      style={{ backgroundColor: sub.color }}
                                    />
                                    {translateCategory(sub.name, lang)}
                                    {sub._count.books > 0 && (
                                      <span className="text-muted-foreground/60">{sub._count.books}</span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </button>
                        {/* Action buttons */}
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title={t.categoriesView.assignBook}
                            onClick={() => openAssignDialog(cat)}
                          >
                            <Link2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => setEditingCategory(cat)}
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-red-500 hover:text-red-600"
                            onClick={() => handleDelete(cat.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => toggleCategoryBooks(cat.id)}
                          >
                            <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Expanded: horizontal book covers row */}
                    {isExpanded && (
                      <div className="border-t border-border/50 bg-muted/20">
                        <div className="flex items-center justify-between px-4 pt-3">
                          <span className="text-xs font-medium text-muted-foreground px-1">
                            {books.length > 0 ? `${books.length} ${books.length === 1 ? t.categoriesView.book : t.categoriesView.books}` : t.categoriesView.noBooksInCategory}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 text-xs gap-1 text-sky-600 hover:text-sky-700 hover:bg-sky-50 dark:hover:bg-sky-950/20"
                            onClick={() => openAssignDialog(cat)}
                          >
                            <UserPlus className="h-3 w-3" />
                            {t.categoriesView.assignBook}
                          </Button>
                        </div>
                        {isLoading ? (
                          <div className="p-6 flex justify-center">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                          </div>
                        ) : books.length === 0 ? (
                          <div className="p-6 text-center">
                            <BookOpen className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                            <p className="text-sm text-muted-foreground">
                              {t.categoriesView.noBooksInCategory}
                            </p>
                          </div>
                        ) : (
                          <div className="relative group/carousel">
                            {/* Left scroll button */}
                            <button
                              className="absolute left-0 top-0 bottom-0 z-10 w-8 bg-gradient-to-r from-card via-card/90 to-transparent flex items-center justify-start pl-1 opacity-0 group-hover/carousel:opacity-100 transition-opacity"
                              onClick={() => {
                                const el = document.getElementById(`carousel-${cat.id}`);
                                if (el) el.scrollBy({ left: -220, behavior: 'smooth' });
                              }}
                            >
                              <div className="h-7 w-7 rounded-full bg-background/90 shadow-md border border-border/50 flex items-center justify-center hover:bg-background transition-colors">
                                <ChevronLeft className="h-4 w-4 text-muted-foreground" />
                              </div>
                            </button>

                            {/* Books row */}
                            <div
                              id={`carousel-${cat.id}`}
                              className="flex gap-3 overflow-x-auto px-4 py-3 scroll-smooth"
                              style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                            >
                              {books.map((book) => (
                                <div key={book.id} className="flex-shrink-0 relative group/remove">
                                  <BookCoverItem
                                    book={book}
                                    t={t}
                                    onClick={() => {
                                      setSelectedBookId(book.id);
                                      setCurrentView('book-detail');
                                    }}
                                  />
                                  {/* Remove button on hover */}
                                  <button
                                    className="absolute top-1 right-1 h-5 w-5 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover/remove:opacity-100 transition-opacity shadow-sm hover:bg-red-600 z-10"
                                    title={t.categoriesView.removeBook}
                                    onClick={(e) => { e.stopPropagation(); handleRemoveBook(book, cat.id); }}
                                    disabled={removingBook === book.id}
                                  >
                                    {removingBook === book.id ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <X className="h-3 w-3" />
                                    )}
                                  </button>
                                </div>
                              ))}
                            </div>

                            {/* Right scroll button */}
                            <button
                              className="absolute right-0 top-0 bottom-0 z-10 w-8 bg-gradient-to-l from-card via-card/90 to-transparent flex items-center justify-end pr-1 opacity-0 group-hover/carousel:opacity-100 transition-opacity"
                              onClick={() => {
                                const el = document.getElementById(`carousel-${cat.id}`);
                                if (el) el.scrollBy({ left: 220, behavior: 'smooth' });
                              }}
                            >
                              <div className="h-7 w-7 rounded-full bg-background/90 shadow-md border border-border/50 flex items-center justify-center hover:bg-background transition-colors">
                                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                              </div>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}

              {/* Uncategorized card */}
              <Card className="border-dashed border-2 border-muted/50 overflow-hidden hover:shadow-md transition-all duration-200">
                <div className="p-4 sm:p-5">
                  <button
                    className="flex items-start gap-3 min-w-0 text-left w-full group"
                    onClick={toggleUncategorized}
                  >
                    <div className="w-4 h-4 rounded-full bg-gray-300 dark:bg-gray-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <X className="h-2.5 w-2.5 text-gray-500 dark:text-gray-300" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-base text-muted-foreground group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                        {t.categoriesView.uncategorized}
                      </h3>
                      <p className="text-sm text-muted-foreground/70 mt-1">
                        {t.categoriesView.uncategorizedDesc}
                      </p>
                    </div>
                    <ChevronDown className={`h-5 w-5 text-muted-foreground transition-transform duration-200 flex-shrink-0 ${showUncategorized ? 'rotate-180' : ''}`} />
                  </button>
                </div>
                {showUncategorized && (
                  <div className="border-t border-border/50 bg-muted/20">
                    {loadingUncategorized ? (
                      <div className="p-6 flex justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : uncategorizedBooks.length === 0 ? (
                      <div className="p-6 text-center">
                        <Check className="h-8 w-8 text-emerald-500/40 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">
                          {t.categoriesView.noBooksInCategory}
                        </p>
                      </div>
                    ) : (
                      <div className="p-4">
                        <div
                          className="flex gap-3 overflow-x-auto pb-1"
                          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                        >
                          {uncategorizedBooks.map((book) => (
                            <BookCoverItem
                              key={book.id}
                              book={book}
                              t={t}
                              onClick={() => {
                                setSelectedBookId(book.id);
                                setCurrentView('book-detail');
                              }}
                            />
                          ))}
                        </div>
                        {uncategorizedBooks.length >= 100 && (
                          <p className="text-xs text-muted-foreground text-center mt-2">
                            {t.categoriesView.showingNBooks.replace('{n}', '100')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* ────── LIST VIEW (accordion) ────── */}
          {viewMode === 'list' && (
            <div className="space-y-3">
              {sortedCategories.map((cat) => {
                const isExpanded = expandedCategory === cat.id;
                const books = categoryBooks[cat.id] || [];
                const isLoading = loadingBooks === cat.id;
                const totalCount = totalBooksForParent(cat);
                const subs = cat.subcategories || [];

                return (
                  <Card key={cat.id} className="border-amber-200/50 overflow-hidden">
                    <div
                      className="w-full text-left p-4 sm:p-5 hover:bg-muted/30 transition-colors cursor-pointer"
                      onClick={() => toggleCategoryBooks(cat.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-5 h-5 rounded-full flex-shrink-0 ring-2 ring-offset-2 ring-offset-background"
                            style={{ backgroundColor: cat.color, ringColor: cat.color }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-semibold text-base">
                                {translateCategory(cat.name, lang)}
                              </h3>
                              <Badge variant="secondary" className="text-xs">
                                {totalCount} {totalCount === 1 ? t.categoriesView.book : t.categoriesView.books}
                              </Badge>
                              {cat.isPredefined ? (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-blue-200 text-blue-600 dark:border-blue-800 dark:text-blue-400">
                                  <Shield className="h-3 w-3 mr-0.5" />
                                  {t.categoriesView.predefined}
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-purple-200 text-purple-600 dark:border-purple-800 dark:text-purple-400">
                                  <Zap className="h-3 w-3 mr-0.5" />
                                  {t.categoriesView.custom}
                                </Badge>
                              )}
                            </div>
                            {cat.description && (
                              <p className="text-sm text-muted-foreground mt-0.5 truncate">
                                {cat.description}
                              </p>
                            )}
                            {subs.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1.5">
                                {subs.map(sub => (
                                  <span
                                    key={sub.id}
                                    className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground"
                                  >
                                    <span
                                      className="w-2 h-2 rounded-full flex-shrink-0"
                                      style={{ backgroundColor: sub.color }}
                                    />
                                    {translateCategory(sub.name, lang)}
                                    {sub._count.books > 0 && (
                                      <span className="text-muted-foreground/60">{sub._count.books}</span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title={t.categoriesView.assignBook}
                            onClick={(e) => { e.stopPropagation(); openAssignDialog(cat); }}
                          >
                            <Link2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={(e) => { e.stopPropagation(); setEditingCategory(cat); }}
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-red-500 hover:text-red-600"
                            onClick={(e) => { e.stopPropagation(); handleDelete(cat.id); }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                          <ChevronDown className={`h-5 w-5 text-muted-foreground transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-border/50">
                        <div className="flex items-center justify-between px-5 pt-2">
                          <span className="text-xs font-medium text-muted-foreground">
                            {books.length > 0 ? `${books.length} ${books.length === 1 ? t.categoriesView.book : t.categoriesView.books}` : t.categoriesView.noBooksInCategory}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 text-xs gap-1 text-sky-600 hover:text-sky-700 hover:bg-sky-50 dark:hover:bg-sky-950/20"
                            onClick={() => openAssignDialog(cat)}
                          >
                            <UserPlus className="h-3 w-3" />
                            {t.categoriesView.assignBook}
                          </Button>
                        </div>
                        {isLoading ? (
                          <div className="p-6 flex justify-center">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                          </div>
                        ) : books.length === 0 ? (
                          <div className="p-6 text-center">
                            <BookOpen className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                            <p className="text-sm text-muted-foreground">
                              {t.categoriesView.noBooksInCategory}
                            </p>
                          </div>
                        ) : (
                          <div className="divide-y divide-border/30 max-h-96 overflow-y-auto">
                            {books.map((book) => (
                              <div
                                key={book.id}
                                className="flex items-center gap-3 group hover:bg-muted/30 transition-colors px-5 py-3"
                              >
                                <button
                                  className="flex items-center gap-3 min-w-0 text-left flex-1"
                                  onClick={() => {
                                    setSelectedBookId(book.id);
                                    setCurrentView('book-detail');
                                  }}
                                >
                                  <div className="w-9 h-12 rounded bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-950/40 dark:to-orange-950/40 flex items-center justify-center flex-shrink-0">
                                    <BookOpen className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium truncate group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                                      {book.title}
                                    </p>
                                    <p className="text-xs text-muted-foreground truncate">
                                      {book.author || t.book.unknownAuthor}
                                      {book.yearPublished && ` · ${book.yearPublished}`}
                                      {book.format && ` · ${formatLabel(book.format, t)}`}
                                    </p>
                                  </div>
                                  <Badge className={`text-xs flex-shrink-0 ${statusColor(book.status)}`}>
                                    {statusLabel(book.status, t)}
                                  </Badge>
                                </button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                                  title={t.categoriesView.removeBook}
                                  onClick={() => handleRemoveBook(book, cat.id)}
                                  disabled={removingBook === book.id}
                                >
                                  {removingBook === book.id ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Unlink2 className="h-3 w-3" />
                                  )}
                                </Button>
                              </div>
                            ))}
                            {books.length >= 100 && (
                              <div className="px-5 py-2 text-center">
                                <span className="text-xs text-muted-foreground">
                                  {t.categoriesView.showingNBooks.replace('{n}', '100')}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}

              {/* Uncategorized section — list view */}
              <Card className="border-dashed border-2 border-muted/50 overflow-hidden">
                <button
                  className="w-full text-left p-4 sm:p-5 hover:bg-muted/30 transition-colors"
                  onClick={toggleUncategorized}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-full flex-shrink-0 bg-gray-300 dark:bg-gray-600 flex items-center justify-center">
                        <X className="h-3 w-3 text-gray-500 dark:text-gray-300" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-base text-muted-foreground">
                            {t.categoriesView.uncategorized}
                          </h3>
                        </div>
                        <p className="text-sm text-muted-foreground/70 mt-0.5">
                          {t.categoriesView.uncategorizedDesc}
                        </p>
                      </div>
                    </div>
                    <ChevronDown className={`h-5 w-5 text-muted-foreground transition-transform duration-200 ${showUncategorized ? 'rotate-180' : ''}`} />
                  </div>
                </button>
                {showUncategorized && (
                  <div className="border-t border-border/50">
                    {loadingUncategorized ? (
                      <div className="p-6 flex justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : uncategorizedBooks.length === 0 ? (
                      <div className="p-6 text-center">
                        <Check className="h-8 w-8 text-emerald-500/40 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">
                          {t.categoriesView.noBooksInCategory}
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-border/30 max-h-96 overflow-y-auto">
                        {uncategorizedBooks.map((book) => (
                          <button
                            key={book.id}
                            className="w-full text-left px-5 py-3 hover:bg-muted/30 transition-colors flex items-center gap-3 group"
                            onClick={() => {
                              setSelectedBookId(book.id);
                              setCurrentView('book-detail');
                            }}
                          >
                            <div className="w-9 h-12 rounded bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-700 flex items-center justify-center flex-shrink-0">
                              <BookOpen className="h-4 w-4 text-muted-foreground" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium truncate group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                                {book.title}
                              </p>
                              <p className="text-xs text-muted-foreground truncate">
                                {book.author || t.book.unknownAuthor}
                                {book.yearPublished && ` · ${book.yearPublished}`}
                              </p>
                            </div>
                            <Badge className={`text-xs flex-shrink-0 ${statusColor(book.status)}`}>
                              {statusLabel(book.status, t)}
                            </Badge>
                          </button>
                        ))}
                        {uncategorizedBooks.length >= 100 && (
                          <div className="px-5 py-2 text-center">
                            <span className="text-xs text-muted-foreground">
                              {t.categoriesView.showingNBooks.replace('{n}', '100')}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </div>
          )}
        </>
      )}

      {/* ────── Assign Book Dialog ────── */}
      <Dialog open={assignDialogOpen} onOpenChange={(open) => { if (!open) { setAssignDialogOpen(false); setAssignTargetCategory(null); }}}>
        <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-sky-600" />
            {t.categoriesView.assignBookTitle}
          </DialogTitle>
          <DialogDescription>
            {assignTargetCategory && (
              <span>
                {t.categoriesView.assignBookDesc}{' '}
                <span className="font-semibold" style={{ color: assignTargetCategory.color }}>
                  {translateCategory(assignTargetCategory.name, lang)}
                </span>
              </span>
            )}
          </DialogDescription>

          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t.categoriesView.assignBookSearch}
              value={assignSearch}
              onChange={(e) => setAssignSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <ScrollArea className="flex-1 -mx-6 px-6">
            {filteredAssignableBooks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <BookOpen className="h-10 w-10 text-muted-foreground/30 mb-2" />
                <p className="text-sm text-muted-foreground">
                  {assignSearch ? t.books.noBooksFiltered : t.categoriesView.noUncategorizedBooks}
                </p>
              </div>
            ) : (
              <div className="space-y-1 py-2">
                {filteredAssignableBooks.map((book) => (
                  <div
                    key={book.id}
                    className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 transition-colors group cursor-pointer"
                    onClick={() => handleAssignBook(book)}
                  >
                    <div className="w-8 h-11 rounded bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-950/40 dark:to-orange-950/40 flex items-center justify-center flex-shrink-0">
                      <BookOpen className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{book.title}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {book.author || t.book.unknownAuthor}
                        {book.format && ` · ${formatLabel(book.format, t)}`}
                      </p>
                    </div>
                    {assigningBook === book.id ? (
                      <Loader2 className="h-4 w-4 animate-spin text-sky-600 flex-shrink-0" />
                    ) : (
                      <div className="h-6 w-6 rounded-full bg-sky-100 dark:bg-sky-900/30 flex items-center justify-center flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <UserPlus className="h-3.5 w-3.5 text-sky-600" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Book Cover Item (for horizontal scrollable rows) ─────────
function BookCoverItem({ book, t, onClick }: { book: Book; t: Translations; onClick: () => void }) {
  const [imageError, setImageError] = useState(false);

  return (
    <button
      className="group/cover flex-shrink-0 w-24 sm:w-28 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-lg"
      onClick={onClick}
    >
      <div className="relative aspect-[3/4] rounded-lg overflow-hidden shadow-md group-hover/cover:shadow-xl transition-shadow duration-200">
        {book.coverUrl && !imageError ? (
          <img
            src={coverSize(book.coverUrl, 'M')}
            alt={book.title}
            className="w-full h-full object-cover group-hover/cover:scale-105 transition-transform duration-300"
            onError={() => setImageError(true)}
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-950/40 dark:to-orange-950/40 flex flex-col items-center justify-center p-2 text-center">
            <BookOpen className="h-6 w-6 text-amber-300 dark:text-amber-700 mb-1.5" />
            <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 line-clamp-2 leading-tight">{book.title}</p>
            <p className="text-[9px] text-amber-600/60 dark:text-amber-500/60 mt-0.5 truncate">{book.author}</p>
          </div>
        )}
        {/* Hover tooltip overlay */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent p-2 pt-6 opacity-0 group-hover/cover:opacity-100 transition-opacity duration-200">
          <p className="text-[11px] font-semibold text-white line-clamp-2 leading-tight drop-shadow-sm">
            {book.title}
          </p>
          <p className="text-[10px] text-white/80 truncate mt-0.5">
            {book.author || t.book.unknownAuthor}
          </p>
          <div className="flex items-center gap-1 mt-1">
            <Badge className={`text-[9px] px-1 py-0 ${statusColor(book.status)}`}>
              {statusLabel(book.status, t)}
            </Badge>
            {book.rating && (
              <span className="flex items-center gap-0.5 text-[9px] text-amber-300">
                <Star className="h-2.5 w-2.5 fill-amber-300" />
                {book.rating}
              </span>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}

// ─── Topic Search Result Card ──────────────────────────────────

function TopicSearchResultCard({ book, t, lang }: { book: Book & { relevance: number; relevanceReason: string }; t: Translations; lang: string }) {
  const [imageError, setImageError] = useState(false);
  const relevanceInfo = (score: number) => {
    if (score >= 8) return { label: t.topicSearch.highlyRelevant, color: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' };
    if (score >= 5) return { label: t.topicSearch.moderatelyRelevant, color: 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' };
    return { label: t.topicSearch.looselyRelated, color: 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-900/30 dark:text-gray-400 dark:border-gray-800' };
  };

  const rel = relevanceInfo(book.relevance);

  return (
    <Card
      className="border-amber-200/50 hover:border-amber-300 dark:hover:border-amber-700 transition-all duration-200 hover:shadow-md cursor-pointer overflow-hidden"
      onClick={() => {
        useLibraryStore.getState().setSelectedBookId(book.id);
        useLibraryStore.getState().setCurrentView('book-detail');
      }}
    >
      <CardContent className="p-0">
        <div className="flex gap-3">
          {/* Cover thumbnail */}
          <div className="w-16 sm:w-20 flex-shrink-0">
            <div className="h-full aspect-[3/4] bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-950/40 dark:to-orange-950/40 overflow-hidden">
              {book.coverUrl && !imageError ? (
                <img
                  src={coverSize(book.coverUrl, 'S')}
                  alt={book.title}
                  className="w-full h-full object-cover"
                  onError={() => setImageError(true)}
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-1">
                  <BookOpen className="h-5 w-5 text-amber-300 dark:text-amber-700" />
                </div>
              )}
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0 py-3 pr-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-sm leading-tight line-clamp-2">{book.title}</h4>
                <p className="text-xs text-muted-foreground mt-0.5">{book.author}</p>
                <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                  <FormatBadge format={book.format} t={t} />
                  {book.category && (
                    <Badge
                      variant="outline"
                      className="text-[10px] px-1.5 py-0"
                      style={{ borderColor: book.category.color, color: book.category.color }}
                    >
                      {translateCategory(book.category.name, lang)}
                    </Badge>
                  )}
                  {book.tags && book.tags.length > 0 && (
                    book.tags.slice(0, 2).map((bt) => (
                      <Badge key={bt.tagId} variant="secondary" className="text-[10px] px-1.5 py-0 bg-muted">
                        {bt.tag.name}
                      </Badge>
                    ))
                  )}
                </div>
              </div>
              <div className="flex flex-col items-end flex-shrink-0 gap-1">
                <Badge className={`${rel.color} border text-xs font-medium`}>
                  {book.relevance}/10
                </Badge>
                <span className="text-[10px] text-muted-foreground">{rel.label}</span>
              </div>
            </div>
            {book.relevanceReason && (
              <div className="mt-2 p-2 rounded-md bg-amber-50/80 dark:bg-amber-950/20 border border-amber-100/50 dark:border-amber-900/30">
                <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed">
                  <Sparkles className="h-3 w-3 inline mr-1 -mt-0.5" />
                  {book.relevanceReason}
                </p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Topic Search View ─────────────────────────────────────────

function TopicSearchView() {
  const { t, lang } = useLang();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchPhase, setSearchPhase] = useState('');
  const [results, setResults] = useState<(Book & { relevance: number; relevanceReason: string })[]>([]);
  const [expandedTopics, setExpandedTopics] = useState<string[]>([]);
  const [totalScanned, setTotalScanned] = useState(0);
  const [searched, setSearched] = useState(false);
  const [aiUsed, setAiUsed] = useState(true);
  const [fallbackMessage, setFallbackMessage] = useState('');

  const handleSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setSearched(true);
    setResults([]);
    setExpandedTopics([]);
    setTotalScanned(0);
    setAiUsed(true);
    setFallbackMessage('');
    setSearchPhase(t.topicSearch.expandingQuery);
    try {
      const data = await searchByTopic(query.trim(), lang);
      setSearchPhase(t.topicSearch.analyzingLibrary);
      // Small delay to show the phase transition
      await new Promise(r => setTimeout(r, 400));
      setResults(data.results);
      setExpandedTopics(data.expandedTopics || []);
      setTotalScanned(data.totalScanned || 0);
      setAiUsed(data.aiUsed !== false);
      if (data.message) setFallbackMessage(data.message);
    } catch {
      toast.error(t.topicSearch.errorSearching);
      setResults([]);
    } finally {
      setSearching(false);
      setSearchPhase('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Brain className="h-6 w-6 text-amber-600" />
          {t.topicSearch.pageTitle}
        </h2>
        <p className="text-muted-foreground mt-1">{t.topicSearch.pageDescription}</p>
      </div>

      {/* Search input */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Brain className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-500" />
          <Input
            placeholder={t.topicSearch.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-10 pr-10 border-amber-200/50 focus:border-amber-400 h-11"
            onKeyDown={(e) => { if (e.key === 'Enter') handleSearch(); }}
          />
          {query && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
              onClick={() => { setQuery(''); setSearched(false); setResults([]); }}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
        <Button
          className="bg-amber-600 hover:bg-amber-700 text-white h-11 px-6"
          onClick={handleSearch}
          disabled={searching || !query.trim()}
        >
          {searching ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              {t.topicSearch.searching}
            </>
          ) : (
            <>
              <Search className="h-4 w-4 mr-2" />
              {t.topicSearch.searchButton}
            </>
          )}
        </Button>
      </div>

      {/* Smart search info card */}
      {!searched && (
        <Card className="border-amber-200/50 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20">
          <CardContent className="p-4">
            <h3 className="font-semibold text-sm flex items-center gap-2 mb-1">
              <Sparkles className="h-4 w-4 text-amber-600" />
              {t.topicSearch.smartSearchTitle}
            </h3>
            <p className="text-xs text-muted-foreground">{t.topicSearch.smartSearchDesc}</p>
          </CardContent>
        </Card>
      )}

      {/* Example searches */}
      {!searched && (
        <div>
          <p className="text-sm text-muted-foreground mb-2">{t.topicSearch.exampleSearches}</p>
          <div className="flex flex-wrap gap-2">
            {t.topicSearch.examples.map((example) => (
              <Button
                key={example}
                variant="outline"
                size="sm"
                className="border-amber-200/50 text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/20"
                onClick={() => setQuery(example)}
              >
                {example}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Searching state with phases */}
      {searching && (
        <div className="flex flex-col items-center justify-center py-16">
          <div className="relative">
            <Loader2 className="h-10 w-10 text-amber-500 animate-spin" />
            <Brain className="h-5 w-5 text-amber-700 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>
          <p className="text-sm font-medium text-amber-700 dark:text-amber-400 mt-4">{searchPhase}</p>
          <p className="text-xs text-muted-foreground mt-1">&ldquo;{query}&rdquo;</p>
        </div>
      )}

      {/* Results header */}
      {!searching && searched && results.length > 0 && (
        <div className="space-y-4">
          {/* Summary */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="font-semibold text-lg">
                {results.length} {results.length === 1 ? t.topicSearch.relevantBook : t.topicSearch.relevantBooks}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t.topicSearch.for} &ldquo;{query}&rdquo; &middot; {totalScanned} {t.topicSearch.scannedBooks}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="border-amber-200/50 self-start"
              onClick={handleSearch}
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              {t.topicSearch.searchButton}
            </Button>
          </div>

          {/* AI unavailable warning */}
          {!aiUsed && fallbackMessage && (
            <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/20">
              <CardContent className="p-3">
                <p className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
                  {fallbackMessage}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Expanded topics */}
          {expandedTopics.length > 1 && (
            <Card className="border-sky-200/50 bg-sky-50/50 dark:bg-sky-950/10">
              <CardContent className="p-3">
                <p className="text-xs font-medium text-sky-700 dark:text-sky-400 mb-1.5 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  {t.topicSearch.alsoSearched}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {expandedTopics.slice(1).map((topic, idx) => (
                    <Badge key={idx} variant="secondary" className="text-xs bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400">
                      {topic}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Results list */}
          <div className="space-y-3">
            {results.map((book) => (
              <TopicSearchResultCard key={book.id} book={book} t={t} lang={lang} />
            ))}
          </div>
        </div>
      )}

      {/* No results */}
      {!searching && searched && results.length === 0 && (
        <Card className="border-dashed border-2 border-amber-200/50 dark:border-amber-800/50">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Search className="h-12 w-12 text-amber-300 dark:text-amber-700 mb-4" />
            <h3 className="text-lg font-semibold">{t.topicSearch.noResults}</h3>
            <p className="text-muted-foreground max-w-md mt-2">
              {t.topicSearch.noResultsDesc.replace('{topic}', query)}
            </p>
            <div className="mt-4">
              <p className="text-xs text-muted-foreground mb-2">{t.topicSearch.tryThese}</p>
              <div className="flex flex-wrap gap-1.5 justify-center">
                {t.topicSearch.examples.slice(0, 4).map((ex) => (
                  <Button
                    key={ex}
                    variant="outline"
                    size="sm"
                    className="text-xs border-amber-200/50 text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/20"
                    onClick={() => { setQuery(ex); }}
                  >
                    {ex}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ─── Scan Icon Helper (inline SVG, not in Lucide) ────────────
function ScanIcon(props: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={props.className}
    >
      <path d="M3 7V5a2 2 0 0 1 2-2h2" />
      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
      <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
      <line x1="7" y1="12" x2="17" y2="12" />
    </svg>
  );
}

// ─── Main LibraryApp Component ─────────────────────────────────

function LibraryApp() {
  const { t, toggle, lang } = useLang();
  const {
    currentView, setCurrentView,
    sidebarOpen, setSidebarOpen,
    bookDialogOpen, setBookDialogOpen,
    editingBook, setEditingBook,
    categoryDialogOpen, setCategoryDialogOpen,
    editingCategory, setEditingCategory,
  } = useLibraryStore();

  // ─── BookDialog State ───
  const [bookFormData, setBookFormData] = useState({
    title: '', author: '', description: '', isbn: '', publisher: '',
    yearPublished: '', pages: '', language: 'Español', format: 'Físico',
    coverUrl: '', location: '', status: 'No leído', rating: '', notes: '',
    categoryId: '', tags: '',
  });
  const [bookSaving, setBookSaving] = useState(false);
  const [bookIdentifying, setBookIdentifying] = useState(false);

  // Reset book form when dialog opens
  useEffect(() => {
    if (bookDialogOpen) {
      if (editingBook) {
        setBookFormData({
          title: editingBook.title,
          author: editingBook.author,
          description: editingBook.description || '',
          isbn: editingBook.isbn || '',
          publisher: editingBook.publisher || '',
          yearPublished: editingBook.yearPublished?.toString() || '',
          pages: editingBook.pages?.toString() || '',
          language: editingBook.language || 'Español',
          format: editingBook.format || 'Físico',
          coverUrl: editingBook.coverUrl || '',
          location: editingBook.location || '',
          status: editingBook.status || 'No leído',
          rating: editingBook.rating?.toString() || '',
          notes: editingBook.notes || '',
          categoryId: editingBook.categoryId || '',
          tags: editingBook.tags?.map((bt) => bt.tag.name).join(', ') || '',
        });
      } else {
        setBookFormData({
          title: '', author: '', description: '', isbn: '', publisher: '',
          yearPublished: '', pages: '', language: 'Español', format: 'Físico',
          coverUrl: '', location: '', status: 'No leído', rating: '', notes: '',
          categoryId: '', tags: '',
        });
      }
    }
  }, [bookDialogOpen, editingBook]);

  // ─── CategoryDialog State ───
  const [catFormData, setCatFormData] = useState({
    name: '', description: '', color: '#f59e0b',
  });
  const [catSaving, setCatSaving] = useState(false);

  useEffect(() => {
    if (categoryDialogOpen) {
      if (editingCategory) {
        setCatFormData({
          name: editingCategory.name,
          description: editingCategory.description || '',
          color: editingCategory.color,
        });
      } else {
        setCatFormData({ name: '', description: '', color: '#f59e0b' });
      }
    }
  }, [categoryDialogOpen, editingCategory]);

  // ─── BookDialog Handlers ───
  const closeBookDialog = () => {
    setBookDialogOpen(false);
    // NOTE: We don't call setEditingBook(null) here because setBookDialogOpen(false)
    // already clears editingBook in the store. Calling setEditingBook(null) would reopen
    // the dialog because setEditingBook always sets bookDialogOpen=true.
  };

  // Close BookDialog on Escape key
  useEffect(() => {
    if (!bookDialogOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeBookDialog();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [bookDialogOpen]);

  const handleBookImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setBookIdentifying(true);
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const base64 = ev.target?.result as string;
        try {
          const info = await identifyBook(base64);
          setBookFormData((prev) => ({
            ...prev,
            title: info.title || prev.title,
            author: info.author || prev.author,
            description: info.description || prev.description,
            publisher: info.publisher || prev.publisher,
            yearPublished: info.yearPublished?.toString() || prev.yearPublished,
            isbn: info.isbn || prev.isbn,
            language: info.language || prev.language,
          }));
          toast.success(`${t.bookDialog.bookIdentified} ${info.title} - ${info.author}`);
        } catch {
          toast.error(t.bookDialog.errorIdentifying);
        } finally {
          setBookIdentifying(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setBookIdentifying(false);
      toast.error(t.bookDialog.errorProcessingImage);
    }
  };

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookFormData.title || !bookFormData.author) {
      toast.error(t.bookDialog.titleAuthorRequired);
      return;
    }
    try {
      setBookSaving(true);
      const tags = bookFormData.tags
        .split(',')
        .map((tg) => tg.trim())
        .filter(Boolean);

      const data = {
        title: bookFormData.title,
        author: bookFormData.author,
        description: bookFormData.description || null,
        isbn: bookFormData.isbn || null,
        publisher: bookFormData.publisher || null,
        yearPublished: bookFormData.yearPublished ? parseInt(bookFormData.yearPublished) : null,
        pages: bookFormData.pages ? parseInt(bookFormData.pages) : null,
        language: bookFormData.language,
        format: bookFormData.format,
        status: bookFormData.status,
        rating: bookFormData.rating && bookFormData.rating !== 'none' ? parseInt(bookFormData.rating) : null,
        coverUrl: bookFormData.coverUrl || null,
        location: bookFormData.location || null,
        notes: bookFormData.notes || null,
        categoryId: bookFormData.categoryId && bookFormData.categoryId !== 'none' ? bookFormData.categoryId : null,
        tags,
      };

      if (editingBook) {
        await updateBook(editingBook.id, data);
        toast.success(t.bookDialog.bookUpdateSuccess);
      } else {
        await createBook(data);
        toast.success(t.bookDialog.bookCreateSuccess);
      }
      setBookDialogOpen(false);
      useLibraryStore.getState().setCurrentPage(1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.bookDialog.errorSaving);
    } finally {
      setBookSaving(false);
    }
  };

  // ─── CategoryDialog Handlers ───
  const handleCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catFormData.name) return;
    try {
      setCatSaving(true);
      const data = {
        name: catFormData.name,
        description: catFormData.description || undefined,
        color: catFormData.color,
      };

      if (editingCategory) {
        await updateCategoryApi(editingCategory.id, data);
        toast.success(t.categoriesView.updated);
      } else {
        await createCategory(data);
        toast.success(t.categoriesView.created);
      }
      setCategoryDialogOpen(false);
      setEditingCategory(null);
      fetchCategories().then((cats) => useLibraryStore.getState().setCategories(cats)).catch(() => {});
    } catch {
      toast.error(t.categoriesView.errorSaving);
    } finally {
      setCatSaving(false);
    }
  };

  // ─── Navigation items ───
  const navItems = [
    { key: 'dashboard' as const, icon: BarChart3, label: t.nav.dashboard },
    { key: 'books' as const, icon: BookOpen, label: t.nav.myBooks },
    { key: 'scanner' as const, icon: ScanIcon, label: t.nav.scan },
    { key: 'topic-search' as const, icon: Brain, label: t.nav.topicSearch },
    { key: 'categories' as const, icon: Tags, label: t.nav.categories },
  ];

  // ─── Render current view ───
  const renderView = () => {
    switch (currentView) {
      case 'dashboard': return <DashboardView />;
      case 'books': return <BooksView />;
      case 'book-detail': return <BookDetailView />;
      case 'scanner': return <ScannerView />;
      case 'topic-search': return <TopicSearchView />;
      case 'categories': return <CategoriesView />;
      default: return <DashboardView />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* ─── Header ─── */}
      <header className="sticky top-0 z-40 border-b border-amber-200/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex items-center justify-between h-14 px-4">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-2">
              <Library className="h-5 w-5 text-amber-600" />
              <h1 className="text-lg font-bold hidden sm:inline">{t.header.title}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="border-amber-200/50"
              onClick={toggle}
              title={lang === 'es' ? 'Switch to English' : 'Cambiar a Español'}
            >
              <Globe className="h-4 w-4" />
            </Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700 text-white"
              onClick={() => setBookDialogOpen(true)}
            >
              <Plus className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">{t.header.addBook}</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {/* ─── Sidebar ─── */}
        {/* Mobile overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed lg:sticky top-14 z-40 lg:z-0 h-[calc(100vh-3.5rem)] w-64 border-r border-amber-200/50 bg-background transition-transform lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
          <nav className="p-4 space-y-1">
            {navItems.map((item) => (
              <Button
                key={item.key}
                variant={currentView === item.key ? 'secondary' : 'ghost'}
                className={`w-full justify-start gap-3 ${currentView === item.key ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' : ''}`}
                onClick={() => {
                  setCurrentView(item.key);
                  setSidebarOpen(false);
                }}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Button>
            ))}
          </nav>
        </aside>

        {/* ─── Main Content ─── */}
        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          {renderView()}
        </main>
      </div>

      {/* ─── Footer ─── */}
      <footer className="border-t border-amber-200/50 py-4 px-4 text-center text-sm text-muted-foreground mt-auto">
        <div className="flex flex-col items-center gap-2">
          {t.footer.text}
          <a
            href="/api/download"
            download
            className="inline-flex items-center gap-1.5 text-xs text-amber-600 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-300 transition-colors underline-offset-2 hover:underline"
          >
            ↓ {t.footer.downloadApp}
          </a>
        </div>
      </footer>

      {/* ─── BookDialog (rendered ONCE here, NEVER inside other components) ─── */}
      {bookDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          {/* Overlay */}
          <div className="absolute inset-0 bg-black/50" onClick={closeBookDialog} />
          {/* Panel */}
          <div className="relative z-10 bg-background rounded-lg border shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            {/* Header with X */}
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-amber-600" />
                {editingBook ? t.bookDialog.editBook : t.bookDialog.addNewBook}
              </h2>
              <button
                type="button"
                onClick={closeBookDialog}
                className="rounded-sm opacity-70 hover:opacity-100 transition-opacity p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* AI Identify section */}
            <div className="bg-amber-50 dark:bg-amber-950/20 rounded-lg p-4 border border-amber-200/50 mb-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                  <Sparkles className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-semibold mb-1">{t.bookDialog.identifyWithAI}</h4>
                  <p className="text-xs text-muted-foreground mb-3">{t.bookDialog.identifyDescription}</p>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleBookImageUpload}
                    />
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 px-3 py-1.5 text-sm border border-amber-300 text-amber-700 rounded-md hover:bg-amber-100 cursor-pointer"
                    >
                      <Camera className="h-4 w-4" />
                      {bookIdentifying ? t.bookDialog.analyzingImage : t.bookDialog.uploadCover}
                    </button>
                  </label>
                  {bookIdentifying && (
                    <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      {t.bookDialog.analyzingImage}
                    </div>
                  )}
                </div>
              </div>
            </div>

          <form onSubmit={handleBookSubmit} className="space-y-4">
            {/* Title & Author */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="book-title">{t.bookDialog.titleLabel}</Label>
                <Input
                  id="book-title"
                  value={bookFormData.title}
                  onChange={(e) => setBookFormData((p) => ({ ...p, title: e.target.value }))}
                  placeholder={t.bookDialog.titlePlaceholder}
                  className="border-amber-200/50 focus:border-amber-400"
                />
              </div>
              <div>
                <Label htmlFor="book-author">{t.bookDialog.authorLabel}</Label>
                <Input
                  id="book-author"
                  value={bookFormData.author}
                  onChange={(e) => setBookFormData((p) => ({ ...p, author: e.target.value }))}
                  placeholder={t.bookDialog.authorPlaceholder}
                  className="border-amber-200/50 focus:border-amber-400"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <Label htmlFor="book-description">{t.bookDialog.descriptionLabel}</Label>
              <Textarea
                id="book-description"
                value={bookFormData.description}
                onChange={(e) => setBookFormData((p) => ({ ...p, description: e.target.value }))}
                placeholder={t.bookDialog.descriptionPlaceholder}
                rows={3}
                className="border-amber-200/50 focus:border-amber-400"
              />
            </div>

            {/* ISBN, Publisher, Year, Pages */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <Label htmlFor="book-isbn">{t.bookDialog.isbnLabel}</Label>
                <Input
                  id="book-isbn"
                  value={bookFormData.isbn}
                  onChange={(e) => setBookFormData((p) => ({ ...p, isbn: e.target.value }))}
                  className="border-amber-200/50 focus:border-amber-400"
                />
              </div>
              <div>
                <Label htmlFor="book-publisher">{t.bookDialog.publisherLabel}</Label>
                <Input
                  id="book-publisher"
                  value={bookFormData.publisher}
                  onChange={(e) => setBookFormData((p) => ({ ...p, publisher: e.target.value }))}
                  placeholder={t.bookDialog.publisherPlaceholder}
                  className="border-amber-200/50 focus:border-amber-400"
                />
              </div>
              <div>
                <Label htmlFor="book-year">{t.bookDialog.yearLabel}</Label>
                <Input
                  id="book-year"
                  type="number"
                  value={bookFormData.yearPublished}
                  onChange={(e) => setBookFormData((p) => ({ ...p, yearPublished: e.target.value }))}
                  className="border-amber-200/50 focus:border-amber-400"
                />
              </div>
              <div>
                <Label htmlFor="book-pages">{t.bookDialog.pagesLabel}</Label>
                <Input
                  id="book-pages"
                  type="number"
                  value={bookFormData.pages}
                  onChange={(e) => setBookFormData((p) => ({ ...p, pages: e.target.value }))}
                  className="border-amber-200/50 focus:border-amber-400"
                />
              </div>
            </div>

            {/* Language, Format, Status */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label>{t.bookDialog.languageLabel}</Label>
                <Select value={bookFormData.language} onValueChange={(v) => setBookFormData((p) => ({ ...p, language: v }))}>
                  <SelectTrigger className="border-amber-200/50">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Español">{t.labels.spanish}</SelectItem>
                    <SelectItem value="English">{t.labels.english}</SelectItem>
                    <SelectItem value="Francés">{t.labels.french}</SelectItem>
                    <SelectItem value="Portugués">{t.labels.portuguese}</SelectItem>
                    <SelectItem value="Alemán">{t.labels.german}</SelectItem>
                    <SelectItem value="Italiano">{t.labels.italian}</SelectItem>
                    <SelectItem value="Otro">{t.labels.other}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t.bookDialog.formatLabel}</Label>
                <Select value={bookFormData.format} onValueChange={(v) => setBookFormData((p) => ({ ...p, format: v }))}>
                  <SelectTrigger className="border-amber-200/50">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Físico">{t.labels.physical}</SelectItem>
                    <SelectItem value="Digital">{t.labels.digital}</SelectItem>
                    <SelectItem value="Audiolibro">{t.labels.audiobook}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t.bookDialog.statusLabel}</Label>
                <Select value={bookFormData.status} onValueChange={(v) => setBookFormData((p) => ({ ...p, status: v }))}>
                  <SelectTrigger className="border-amber-200/50">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="No leído">{t.labels.notRead}</SelectItem>
                    <SelectItem value="Leyendo">{t.labels.reading}</SelectItem>
                    <SelectItem value="Leído">{t.labels.read}</SelectItem>
                    <SelectItem value="Favorito">{t.labels.favorite}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Rating & Category */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>{t.bookDialog.ratingLabel}</Label>
                <Select value={bookFormData.rating} onValueChange={(v) => setBookFormData((p) => ({ ...p, rating: v }))}>
                  <SelectTrigger className="border-amber-200/50">
                    <SelectValue placeholder={t.labels.noRating} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t.labels.noRating}</SelectItem>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n} {n === 1 ? t.labels.star : t.labels.stars}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t.bookDialog.categoryLabel}</Label>
                <Select value={bookFormData.categoryId} onValueChange={(v) => setBookFormData((p) => ({ ...p, categoryId: v }))}>
                  <SelectTrigger className="border-amber-200/50">
                    <SelectValue placeholder={t.labels.noCategory} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t.labels.noCategory}</SelectItem>
                    {useLibraryStore.getState().categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Cover URL & Location */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="book-coverUrl">{t.bookDialog.coverUrlLabel}</Label>
                <Input
                  id="book-coverUrl"
                  value={bookFormData.coverUrl}
                  onChange={(e) => setBookFormData((p) => ({ ...p, coverUrl: e.target.value }))}
                  className="border-amber-200/50 focus:border-amber-400"
                />
              </div>
              <div>
                <Label htmlFor="book-location">{t.bookDialog.locationLabel}</Label>
                <Input
                  id="book-location"
                  value={bookFormData.location}
                  onChange={(e) => setBookFormData((p) => ({ ...p, location: e.target.value }))}
                  placeholder={t.bookDialog.locationPlaceholder}
                  className="border-amber-200/50 focus:border-amber-400"
                />
              </div>
            </div>

            {/* Tags */}
            <div>
              <Label htmlFor="book-tags">{t.bookDialog.tagsLabel}</Label>
              <Input
                id="book-tags"
                value={bookFormData.tags}
                onChange={(e) => setBookFormData((p) => ({ ...p, tags: e.target.value }))}
                placeholder={t.bookDialog.tagsPlaceholder}
                className="border-amber-200/50 focus:border-amber-400"
              />
            </div>

            {/* Notes */}
            <div>
              <Label htmlFor="book-notes">{t.bookDialog.notesLabel}</Label>
              <Textarea
                id="book-notes"
                value={bookFormData.notes}
                onChange={(e) => setBookFormData((p) => ({ ...p, notes: e.target.value }))}
                placeholder={t.bookDialog.notesPlaceholder}
                rows={3}
                className="border-amber-200/50 focus:border-amber-400"
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                className="border-amber-200/50"
                onClick={closeBookDialog}
              >
                {t.bookDialog.cancel}
              </Button>
              <Button
                type="submit"
                className="bg-amber-600 hover:bg-amber-700 text-white"
                disabled={bookSaving}
              >
                {bookSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {t.bookDialog.saving}
                  </>
                ) : editingBook ? (
                  t.bookDialog.updateBook
                ) : (
                  t.bookDialog.createBook
                )}
              </Button>
            </div>
          </form>
          </div>
        </div>
      )}

      {/* ─── CategoryDialog (rendered ONCE here) ─── */}
      <Dialog open={categoryDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setCategoryDialogOpen(false);
          setEditingCategory(null);
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogTitle>{editingCategory ? t.categoriesView.editCategory : t.categoriesView.newCategory}</DialogTitle>
          <DialogDescription>
            {editingCategory ? t.categoriesView.editCategory : t.categoriesView.newCategory}
          </DialogDescription>
          <form onSubmit={handleCategorySubmit} className="space-y-4">
            <div>
              <Label htmlFor="cat-name">{t.categoriesView.nameLabel}</Label>
              <Input
                id="cat-name"
                value={catFormData.name}
                onChange={(e) => setCatFormData((p) => ({ ...p, name: e.target.value }))}
                placeholder={t.categoriesView.namePlaceholder}
                className="border-amber-200/50 focus:border-amber-400"
              />
            </div>
            <div>
              <Label htmlFor="cat-desc">{t.categoriesView.descriptionLabel}</Label>
              <Textarea
                id="cat-desc"
                value={catFormData.description}
                onChange={(e) => setCatFormData((p) => ({ ...p, description: e.target.value }))}
                placeholder={t.categoriesView.descriptionPlaceholder}
                rows={2}
                className="border-amber-200/50 focus:border-amber-400"
              />
            </div>
            <div>
              <Label htmlFor="cat-color">{t.categoriesView.colorLabel}</Label>
              <div className="flex items-center gap-3">
                <Input
                  id="cat-color"
                  type="color"
                  value={catFormData.color}
                  onChange={(e) => setCatFormData((p) => ({ ...p, color: e.target.value }))}
                  className="w-12 h-10 p-1 border-amber-200/50"
                />
                <Input
                  value={catFormData.color}
                  onChange={(e) => setCatFormData((p) => ({ ...p, color: e.target.value }))}
                  className="flex-1 border-amber-200/50 focus:border-amber-400"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                className="border-amber-200/50"
                onClick={() => {
                  setCategoryDialogOpen(false);
                  setEditingCategory(null);
                }}
              >
                {t.categoriesView.cancel}
              </Button>
              <Button
                type="submit"
                className="bg-amber-600 hover:bg-amber-700 text-white"
                disabled={catSaving}
              >
                {catSaving ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : null}
                {editingCategory ? t.categoriesView.update : t.categoriesView.create}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Page Export ───────────────────────────────────────────────
export default function Home() {
  return <LibraryApp />;
}
