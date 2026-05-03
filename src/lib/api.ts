import type { Book, Category } from './library-store';

const API_BASE = '/api';

export async function fetchBooks(params: {
  search?: string;
  categoryId?: string;
  status?: string;
  format?: string;
  sortBy?: string;
  sortOrder?: string;
  page?: number;
  limit?: number;
}): Promise<{
  books: Book[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const searchParams = new URLSearchParams();
  if (params.search) searchParams.set('search', params.search);
  if (params.categoryId) searchParams.set('categoryId', params.categoryId);
  if (params.status) searchParams.set('status', params.status);
  if (params.format) searchParams.set('format', params.format);
  if (params.sortBy) searchParams.set('sortBy', params.sortBy);
  if (params.sortOrder) searchParams.set('sortOrder', params.sortOrder);
  if (params.page) searchParams.set('page', params.page.toString());
  if (params.limit) searchParams.set('limit', params.limit.toString());

  const res = await fetch(`${API_BASE}/books?${searchParams.toString()}`);
  if (!res.ok) throw new Error('Error al obtener libros');
  return res.json();
}

export async function createBook(data: Record<string, unknown>): Promise<Book> {
  const res = await fetch(`${API_BASE}/books`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Error al crear libro');
  }
  return res.json();
}

export async function updateBook(id: string, data: Record<string, unknown>): Promise<Book> {
  const res = await fetch(`${API_BASE}/books/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Error al actualizar libro');
  return res.json();
}

export async function deleteBook(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/books/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Error al eliminar libro');
}

export async function fetchCategories(): Promise<Category[]> {
  const res = await fetch(`${API_BASE}/categories`);
  if (!res.ok) throw new Error('Error al obtener categorías');
  return res.json();
}

export async function createCategory(data: {
  name: string;
  description?: string;
  color?: string;
}): Promise<Category> {
  const res = await fetch(`${API_BASE}/categories`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Error al crear categoría');
  return res.json();
}

export async function updateCategory(
  id: string,
  data: { name: string; description?: string; color?: string }
): Promise<Category> {
  const res = await fetch(`${API_BASE}/categories/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Error al actualizar categoría');
  return res.json();
}

export async function deleteCategory(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/categories/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Error al eliminar categoría');
}

export async function fetchStats() {
  const res = await fetch(`${API_BASE}/stats`);
  if (!res.ok) throw new Error('Error al obtener estadísticas');
  return res.json();
}

export async function identifyBook(imageData: string) {
  const res = await fetch(`${API_BASE}/identify-book`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageData }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Error al identificar libro');
  }
  return res.json();
}

export interface ScannedBook {
  title: string;
  author: string;
  description: string;
  publisher?: string;
  yearPublished?: number;
  isbn?: string;
  language: string;
  format: string;
  tags: string[];
  category?: string;
  categoryId?: string;
  confidence: number;
  originalFilename: string;
  location?: string;
}

export async function scanFiles(filenames: string[]): Promise<{ books: ScannedBook[]; total: number }> {
  const res = await fetch(`${API_BASE}/scan-files`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filenames }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Error al escanear archivos');
  }
  return res.json();
}

export interface FoundFile {
  name: string;
  path: string;
  extension: string;
  size: number;
  parentFolder: string;
}

export async function scanDirectory(directoryPath: string): Promise<{
  files: FoundFile[];
  totalFiles: number;
  totalScanned: number;
  errors: string[];
  message?: string;
}> {
  const res = await fetch(`${API_BASE}/scan-directory`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ directoryPath }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Error al escanear el directorio');
  }
  return res.json();
}

export async function searchByTopic(topic: string, lang?: string): Promise<{
  results: (Book & { relevance: number; relevanceReason: string })[];
  topic: string;
  expandedTopics: string[];
  totalMatched: number;
  totalScanned: number;
  aiUsed: boolean;
  message?: string;
}> {
  const res = await fetch(`${API_BASE}/search-topic`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic, lang }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Error al buscar por tema');
  }
  return res.json();
}
