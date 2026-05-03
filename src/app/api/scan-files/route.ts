import { NextRequest, NextResponse } from 'next/server';
import { resolve } from 'path';
import { db } from '@/lib/db';
import { buildSearchQuery, lookupOpenLibrary, moveNumbersToEnd, mapSubjectsToCategory, isGoodDescription, type OpenLibraryResult } from '@/lib/open-library-lookup';

// ─── Types ───────────────────────────────────────────────────────

interface FoundFileData {
  name: string;
  path: string;
  fullPath?: string;
  size: number;
  extension: string;
  parentFolder: string;
}

interface IdentifiedBook {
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
  subcategory?: string;
  categoryId?: string;
  confidence: number;
  originalFilename: string;
  location: string;
  filePath?: string;
  fragments?: string[];
  fragmentCount?: number;
  folderTitle?: string;
  pages?: number;
  coverUrl?: string;
}

interface ExtractedInfo {
  title: string;
  author: string | null;
}

// ─── Utility Functions ──────────────────────────────────────────

function isNumericFilename(filename: string): boolean {
  return /^\d+$/.test(filename.replace(/\.[^.]+$/, '').trim());
}

const AUDIO_EXTENSIONS = new Set(['mp3', 'm4a', 'm4b', 'ogg', 'aac', 'flac', 'wma', 'opus', 'mp4']);

function guessFormat(filename: string): string {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  if (AUDIO_EXTENSIONS.has(ext)) return 'Audiolibro';
  if (['pdf', 'epub', 'mobi', 'djvu', 'djv', 'azw3', 'azw', 'fb2', 'cbz', 'cbr', 'doc', 'docx', 'rtf', 'txt'].includes(ext)) return 'Digital';
  return 'Digital';
}

function isAudioFile(filename: string): boolean {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  return AUDIO_EXTENSIONS.has(ext);
}

function guessLanguage(filename: string, title?: string): string {
  const text = `${filename} ${title || ''}`.toLowerCase();

  if (/[\u0370-\u03FF\u1F00-\u1FFF]/.test(text)) return 'Griego';
  if (/[\u0400-\u04FF]/.test(text)) return 'Ruso';
  if (/[\u0600-\u06FF\u0750-\u077F]/.test(text)) return 'Árabe';
  if (/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\u3400-\u4DBF]/.test(text)) return 'Japonés';
  if (/[àâäéèêëïîôùûüÿçœæ]/i.test(text) && /\b(le|la|les|de|des|un|une|et|est|dans|pour|avec|sur|sont|que|qui|par|pas|plus|comme|ou|mais|résultat|histoire|livre|roman|théorie|analyse|méthode|société|philosophie|psychologie)/i.test(text)) return 'Francés';
  if (/\b(der|die|das|und|ist|ein|eine|von|mit|auf|für|sich|nicht|auch|als|nach|wie|kann|wird|bei|über|theorie|geschichte|buch|roman|gesellschaft|philosophie|psychologie|analyse|methode)/i.test(text)) return 'Alemán';
  if (/\b(o|a|os|as|de|do|da|dos|das|em|um|uma|que|não|com|para|por|mais|como|tem|seu|sua|história|livro|romance|teoria|sociedade|filosofia|psicologia|análise|método)/i.test(text) && !/\b(the|and|of|for|in|is|are|with|from|about|guide|complete|learning)/i.test(text)) return 'Portugués';
  if (/\b(il|lo|la|le|gli|di|del|della|dei|un|una|e|che|non|è|per|con|sono|da|più|come|storia|libro|romanzo|teoria|società|filosofia|psicologia|analisi|metodo)/i.test(text)) return 'Italiano';
  if (/\b(the|and|of|for|in|to|is|are|was|with|from|about|guide|complete|learning|history|book|story|theory|analysis|method|society|philosophy|psychology|thinking|critical|reasoning|effective|science|universe|world|life|mind|brain)/i.test(text)) return 'English';

  return 'Español';
}

function cleanFilename(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

// ─── Phase 1: Mechanical Extraction ────────────────────────────

function looksLikeAuthorName(text: string): boolean {
  const clean = text.trim().replace(/[\[\](){}]/g, '');
  if (!clean || clean.length < 2 || /^\d+$/.test(clean)) return false;
  const words = clean.split(/\s+/);
  if (words.length > 4) return false;

  const fillerWords = new Set([
    'the', 'a', 'an', 'of', 'in', 'and', 'or', 'for', 'to', 'from', 'with',
    'on', 'at', 'by', 'into', 'through', 'la', 'el', 'los', 'las', 'un', 'una',
    'de', 'del', 'en', 'y', 'o', 'por', 'para', 'con', 'su', 'sus', 'que',
    'novel', 'book', 'story', 'tales', 'chronicles', 'saga', 'vol', 'volume',
    'tome', 'part', 'parte', 'chapter', 'cap', 'audiobook', 'unabridged',
  ]);

  for (const word of words) {
    if (fillerWords.has(word.toLowerCase())) return false;
  }
  return true;
}

function countTitleWords(text: string): number {
  const titleIndicators = new Set([
    'the', 'a', 'an', 'of', 'in', 'and', 'or', 'for', 'to', 'from', 'with',
    'on', 'at', 'by', 'into', 'through', 'la', 'el', 'los', 'las', 'un', 'una',
    'de', 'del', 'en', 'y', 'o', 'por', 'para', 'con', 'su', 'sus', 'que',
    'not', 'but', 'how', 'why', 'what', 'when', 'who', 'where', 'all', 'every',
    'this', 'that', 'these', 'those', 'my', 'your', 'his', 'her', 'its', 'our',
  ]);
  const words = text.trim().toLowerCase().split(/\s+/);
  let count = 0;
  for (const w of words) {
    if (titleIndicators.has(w)) count += 2;
  }
  return count;
}

/**
 * Extracts title and author from a single text string using pattern matching.
 * Handles: "Author - Title", "Title - Author", "N - Title - Author - Year", "Title by Author"
 */
function extractFromText(text: string): ExtractedInfo {
  let title = text;
  let author: string | null = null;

  // Step 1: Strip trailing 4-digit year
  let cleanText = text.replace(/\s*[-–—]\s*(19|20)\d{2}\s*$/, '').trim();
  if (!cleanText) cleanText = text;

  // Step 2: Split by dash
  const dashParts = cleanText.split(/\s*[-–—]\s*/);

  if (dashParts.length >= 3) {
    let parts = dashParts;
    if (/^\d+$/.test(parts[0].trim())) {
      parts = parts.slice(1);
    }

    if (parts.length >= 2) {
      let bestAuthorIdx = -1;
      let bestAuthorScore = -1;
      let bestTitleIdx = -1;
      let bestTitleScore = -1;

      for (let i = 0; i < parts.length; i++) {
        const p = parts[i].trim();
        if (!p || /^\d{4}$/.test(p)) continue;
        const words = p.split(/\s+/);
        const isAuthor = looksLikeAuthorName(p);
        const titleWordCount = countTitleWords(p);

        const authorScore = (isAuthor ? words.length * 3 : 0) - titleWordCount * 2;
        const titleScore = titleWordCount;

        if (authorScore > bestAuthorScore) {
          bestAuthorScore = authorScore;
          bestAuthorIdx = i;
        }
        if (titleScore > bestTitleScore) {
          bestTitleScore = titleScore;
          bestTitleIdx = i;
        }
      }

      if (bestAuthorIdx >= 0 && bestTitleIdx >= 0 && bestAuthorIdx !== bestTitleIdx) {
        author = parts[bestAuthorIdx].trim();
        title = parts.filter((_, i) => i !== bestAuthorIdx).join(' - ').trim();
      } else if (bestAuthorIdx >= 0) {
        author = parts[bestAuthorIdx].trim();
        title = parts.filter((_, i) => i !== bestAuthorIdx).join(' - ').trim();
      }
    }
  }

  // Step 3: Simple 2-part split
  if (!author && dashParts.length >= 2) {
    const first = dashParts[0].trim();
    const rest = dashParts.slice(1).join(' ').trim();

    const firstIsAuthor = looksLikeAuthorName(first);
    const restIsAuthor = looksLikeAuthorName(rest);
    const firstTitleWords = countTitleWords(first);
    const restTitleWords = countTitleWords(rest);

    if (firstIsAuthor && !restIsAuthor) {
      author = first; title = rest;
    } else if (restIsAuthor && !firstIsAuthor) {
      author = rest; title = first;
    } else if (firstIsAuthor && restIsAuthor) {
      if (firstTitleWords > restTitleWords) {
        title = first; author = rest;
      } else if (restTitleWords > firstTitleWords) {
        title = rest; author = first;
      } else {
        const firstWords = first.split(/\s+/).length;
        const restWords = rest.split(/\s+/).length;
        if (restWords > firstWords) {
          author = rest; title = first;
        } else if (firstWords > restWords) {
          author = first; title = rest;
        }
      }
    }
  }

  // Step 4: Pattern "Title by Author"
  if (!author) {
    const byMatch = text.match(/^(.+?)\s+by\s+(.+)$/i);
    if (byMatch && looksLikeAuthorName(byMatch[2].trim())) {
      title = byMatch[1].trim();
      author = byMatch[2].trim();
    }
  }

  return { title: title.trim(), author };
}

function looksLikeTrackFilename(filename: string): boolean {
  const nameNoExt = filename.replace(/\.[^.]+$/, '').trim();
  return /^\d+/.test(nameNoExt) ||
    /^\d+[a-zA-Z]\s/.test(nameNoExt) ||
    /\b(chapter|track|parte?|pt\.?|cd|disco?|disc|vol\.?)\s*\d+/i.test(nameNoExt) ||
    isNumericFilename(filename);
}

/**
 * Extracts book info from filename + folder.
 * KEY RULE for audio files: ALWAYS use the folder name for title/author.
 * Audio tracks are NEVER book titles.
 */
function extractBookInfo(filename: string, parentFolder?: string, forceFolder?: boolean): ExtractedInfo {
  // ── AUDIO FILES: ALWAYS use folder name ──
  if (forceFolder || isAudioFile(filename)) {
    if (parentFolder) {
      const cleanFolder = moveNumbersToEnd(parentFolder);
      const folderInfo = extractFromText(cleanFolder);
      if (folderInfo.author) return folderInfo;
      return { title: cleanFolder, author: null };
    }
    // Fallback to filename even for audio
  }

  // ── Pure numeric filename → always extract from folder ──
  if (isNumericFilename(filename)) {
    if (parentFolder) {
      const cleanFolder = moveNumbersToEnd(parentFolder);
      const folderInfo = extractFromText(cleanFolder);
      if (folderInfo.author) return folderInfo;
      return { title: cleanFolder, author: null };
    }
    return { title: filename, author: null };
  }

  // ── Track-like filename (Chapter, Track, CD, leading number) → use FOLDER ──
  if (parentFolder && looksLikeTrackFilename(filename)) {
    const cleanFolder = moveNumbersToEnd(parentFolder);
    const folderInfo = extractFromText(cleanFolder);
    if (folderInfo.author) return folderInfo;
    return { title: cleanFolder, author: null };
  }

  // ── Descriptive filename → extract from filename, fallback to folder ──
  let cleanName = filename.replace(/\.[^.]+$/, '');
  cleanName = cleanName.replace(/\[AudioBook\]/gi, '').replace(/\[Unabridged\]/gi, '').replace(/\(Unabridged\)/gi, '');
  cleanName = cleanName.replace(/\[AB\]/gi, '').replace(/\[[\w\s,.:;'"-]*\]/g, '').replace(/\([\w\s,.:;'"-]*\)/g, '');
  cleanName = cleanName.replace(/\./g, ' ').replace(/_/g, ' ');
  cleanName = cleanName.replace(/\s*[-–—]\s*/g, ' - ');
  cleanName = moveNumbersToEnd(cleanName);
  cleanName = cleanName.replace(/\s+/g, ' ').trim();

  let result = extractFromText(cleanName);

  if (!result.author && parentFolder) {
    const cleanFolder = moveNumbersToEnd(parentFolder);
    const folderInfo = extractFromText(cleanFolder);
    if (folderInfo.author) {
      result.author = folderInfo.author;
      if (result.title.length < 4) result.title = folderInfo.title;
    } else if (looksLikeAuthorName(cleanFolder)) {
      result.author = cleanFolder;
    }
  }

  result.title = result.title.replace(/\b(cap\.?|chapter|track|parte|pt\.?)\s*\d+/gi, '').trim();
  result.title = result.title.replace(/\(\d{4}\)/g, '').trim();
  if (!result.title) result.title = cleanFilename(filename);

  return result;
}

// ─── Folder-Based Grouping (REWRITTEN) ──────────────────────────

/**
 * Groups ALL files from the same parent folder into ONE book entry.
 * This is the primary grouping mechanism for audiobooks.
 *
 * Strategy:
 * 1. Group ALL files by parentFolder
 * 2. If a folder has multiple files → they're fragments of 1 book (use folder name)
 * 3. If a folder has exactly 1 file and it's an audio file with a track-like name → still 1 book (use folder name)
 * 4. If a folder has exactly 1 file and it's a descriptive name → use the file name
 */
function groupFilesByFolder(files: FoundFileData[]): {
  bookGroups: Map<string, FoundFileData[]>;  // folder → all files in it
  standaloneFiles: FoundFileData[];            // files that should be treated individually
} {
  const folderMap = new Map<string, FoundFileData[]>();
  const processed = new Set<string>();

  for (const file of files) {
    const folder = file.parentFolder || '';
    if (!folder) continue;

    const isAudio = isAudioFile(file.name);
    const isTrack = looksLikeTrackFilename(file.name);

    if (!folderMap.has(folder)) folderMap.set(folder, []);
    folderMap.get(folder)!.push(file);
    processed.add(file.path);
  }

  // Standalone files: files without parentFolder
  const standaloneFiles = files.filter(f => !f.parentFolder || !processed.has(f.path));

  // Separate: folders with multiple files → always 1 book
  // Folders with 1 audio/track file → also 1 book (audiobook track)
  // Folders with 1 descriptive non-audio file → standalone (e.g., a single PDF)
  const bookGroups = new Map<string, FoundFileData[]>();
  const reclassifiedStandalone: FoundFileData[] = [];

  for (const [folder, group] of folderMap) {
    if (group.length >= 2) {
      // Multiple files in folder → always 1 book
      bookGroups.set(folder, group);
    } else {
      // Single file in folder
      const file = group[0];
      const isAudio = isAudioFile(file.name);
      const isTrack = looksLikeTrackFilename(file.name);

      if (isAudio || isTrack) {
        // Single audio/track file → still 1 book (the folder IS the book)
        bookGroups.set(folder, group);
      } else {
        // Single non-audio, non-track file → standalone (descriptive filename)
        reclassifiedStandalone.push(file);
      }
    }
  }

  return {
    bookGroups,
    standaloneFiles: [...standaloneFiles, ...reclassifiedStandalone],
  };
}

// ─── Category Helpers ──────────────────────────────────────────

async function getCategoryLookup() {
  const categories = await db.category.findMany({
    where: { isPredefined: true },
    include: { parent: { select: { name: true, color: true } } },
  });
  const lookup = new Map<string, { id: string; name: string; parentName: string; color: string }>();
  for (const cat of categories) {
    const key = cat.name.toLowerCase().trim();
    const parentName = cat.parent?.name || '';
    const color = cat.parent?.color || cat.color;
    lookup.set(key, { id: cat.id, name: cat.name, parentName, color });
    if (parentName) lookup.set(`${parentName.toLowerCase()} > ${key}`, { id: cat.id, name: cat.name, parentName, color });
  }
  return lookup;
}

function normalizeText(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
}

function findBestCategoryMatch(aiCategory: string, lookup: Map<string, { id: string; name: string; parentName: string; color: string }>): { categoryId: string; categoryName: string; color: string } | null {
  if (!aiCategory) return null;
  const catNorm = normalizeText(aiCategory);

  for (const [key, value] of lookup) {
    if (normalizeText(key) === catNorm && !value.parentName) return { categoryId: value.id, categoryName: value.name, color: value.color };
  }
  for (const [key, value] of lookup) {
    const keyNorm = normalizeText(key);
    if (keyNorm.length >= 4 && (catNorm.includes(keyNorm) || keyNorm.includes(catNorm)) && !value.parentName) {
      return { categoryId: value.id, categoryName: value.name, color: value.color };
    }
  }

  const searchParts = catNorm.split(' ').filter(w => w.length > 2);
  let bestMatch: { id: string; name: string; parentName: string; color: string } | null = null;
  let bestScore = 0;
  for (const [, value] of lookup) {
    const targetText = normalizeText(`${value.parentName ? value.parentName + ' ' : ''}${value.name}`);
    const targetParts = targetText.split(' ').filter(w => w.length > 2);
    let score = 0;
    for (const sp of searchParts) {
      for (const tp of targetParts) {
        if (sp === tp) score += 4;
        else if (sp.includes(tp) || tp.includes(sp)) score += 2;
      }
    }
    if (searchParts.some(sp => normalizeText(value.name).includes(sp))) score += 3;
    if (score > bestScore && score >= 3) { bestScore = score; bestMatch = value; }
  }
  if (bestMatch) return { categoryId: bestMatch.id, categoryName: bestMatch.parentName ? `${bestMatch.parentName} > ${bestMatch.name}` : bestMatch.name, color: bestMatch.color };
  return null;
}

// ─── Fallback Book Generator ──────────────────────────────────

function generateFallbackBook(file: FoundFileData, fragments?: string[], baseDir?: string): IdentifiedBook {
  const info = extractBookInfo(file.name, file.parentFolder);
  let title = info.title;
  let author = info.author || 'Autor desconocido';

  if (!info.author && title.includes(' - ')) {
    const parts = title.split(/\s*[-–—]\s*/);
    if (parts.length >= 2) {
      const first = parts[0].replace(/[\[\](){}]/g, '').trim();
      const rest = parts.slice(1).join(' ').replace(/[\[\](){}]/g, '').trim();
      const wc = first.split(/\s+/).length;
      if (wc >= 2 && wc <= 4 && /^[A-ZÁÉÍÓÚÑ]/.test(first)) { author = first; title = rest; }
    }
  }

  const ym = (file.name + ' ' + file.parentFolder).match(/\b(19|20)\d{2}\b/);

  let resolvedFilePath = file.fullPath || '';
  if (!resolvedFilePath && file.path && baseDir) {
    resolvedFilePath = resolve(baseDir, file.path).replace(/\\/g, '/');
  }
  if (!resolvedFilePath) resolvedFilePath = file.path;

  return {
    title, author,
    description: '',
    yearPublished: ym ? parseInt(ym[0]) : undefined,
    language: guessLanguage(file.name, title),
    format: guessFormat(file.name),
    tags: [guessFormat(file.name)],
    confidence: 3,
    originalFilename: file.name,
    location: file.path,
    filePath: resolvedFilePath,
    fragments: fragments?.length ? fragments : undefined,
    fragmentCount: fragments?.length,
  };
}

// ─── JSON Extraction ──────────────────────────────────────────

function extractJSON(content: string): unknown[] | null {
  try { const p = JSON.parse(content); if (Array.isArray(p)) return p; } catch {}
  const cb = content.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (cb) { try { const p = JSON.parse(cb[1].trim()); if (Array.isArray(p)) return p; } catch {} }
  const am = content.match(/\[[\s\S]*\]/);
  if (am) { try { const p = JSON.parse(am[0]); if (Array.isArray(p)) return p; } catch {} }
  const om = content.match(/\{[\s\S]*\}/);
  if (om) { try { const p = JSON.parse(om[0]); if (Array.isArray(p)) return p; for (const k of ['books', 'results', 'items', 'data']) { if (p[k] && Array.isArray(p[k])) return p[k]; } } catch {} }
  return null;
}

// ─── AI Processing (Phase 3) ──────────────────────────────────

async function processBatchWithAI(
  files: FoundFileData[],
  categoryListForAI: string,
): Promise<IdentifiedBook[]> {
  try {
    const ZAIDefault = (await import('z-ai-web-dev-sdk')).default;
    const client = await ZAIDefault.create();

    const fileList = files.map((f, idx) => {
      const info = extractBookInfo(f.name, f.parentFolder);
      const cleanFolder = f.parentFolder ? moveNumbersToEnd(f.parentFolder) : '';
      const folder = cleanFolder ? ` [carpeta: ${cleanFolder}]` : '';
      const isNum = isNumericFilename(f.name);
      const numNote = isNum ? `\n   ⚠️ NOMBRE NUMÉRICO → El nombre del libro es la CARPETA: "${cleanFolder || 'desconocida'}"` : '';
      const extracted = `\n   Info extraída: título="${info.title}", autor="${info.author || 'desconocido'}"`;
      let entry = `${idx + 1}. Archivo: "${f.name}"${folder}${numNote}${extracted}`;
      return entry;
    }).join('\n\n');

    const result = await client.chat.completions.create({
      messages: [
        {
          role: 'assistant',
          content: `Eres un experto bibliotecario. Analiza archivos de libros y extrae su información.

REGLAS:
1. Devuelve UN libro por CADA archivo.
2. Los archivos .mp3, .m4a, .m4b son AUDIOLIBROS.
3. Si el nombre del archivo es SOLO UN NÚMERO, el nombre del libro es la CARPETA. Los números de track al inicio ya se eliminaron — ÚSALA TAL CUAL.
4. NÚMEROS DE TRACK: Números al inicio del nombre NO son parte del título. "42 Jurassic Park" → título es "Jurassic Park".
5. CLASIFICA cada libro usando EXACTAMENTE un nombre de categoría de la lista (OBLIGATORIO).
6. Incluye al menos 4 tags relevantes.
7. La descripción DEBE ser de 2-3 frases describiendo el CONTENIDO TEMÁTICO del libro, NO el nombre del archivo. Ejemplo MAL: "Libro escaneado del archivo 01.mp3". Ejemplo BIEN: "Este libro explora las estrategias de seducción a través de la historia, desde figuras históricas hasta técnicas modernas de persuasión social."
8. NUNCA dejes "category" vacío.
9. Si reconoces el libro, usa el título y autor REAL. Si no lo reconoces, infiere el mejor título posible de la carpeta y nombre del archivo.
10. El idioma debe reflejar el idioma REAL del libro, no del sistema.

CATEGORÍAS:
${categoryListForAI}

RESPONDE SOLO CON JSON.`,
        },
        {
          role: 'user',
          content: `Analiza estos archivos:
${fileList}

Devuelve un JSON ARRAY. Cada objeto:
{
  "title": "título del libro",
  "author": "autor",
  "description": "2-3 frases sobre el contenido",
  "publisher": null,
  "yearPublished": null,
  "language": "Español o English",
  "tags": ["tema1","tema2","tema3","tema4"],
  "category": "NOMBRE EXACTO de categoría (OBLIGATORIO)",
  "subcategory": null,
  "confidence": 7,
  "originalFilename": "nombre del archivo"
}`,
        },
      ],
    });

    const content = result.choices?.[0]?.message?.content || '';
    console.log('[scan-files] AI response length:', content.length);
    const books = extractJSON(content);
    if (!books || books.length === 0) return [];

    return books.map((book: Record<string, unknown>) => {
      const of = String(book.originalFilename || book.filename || '');
      const mf = files.find(f => f.name === of || f.path === of);

      return {
        title: String(book.title || 'Sin título'),
        author: String(book.author || 'Autor desconocido'),
        description: String(book.description || 'Libro escaneado.'),
        publisher: book.publisher ? String(book.publisher) : undefined,
        yearPublished: book.yearPublished ? Number(book.yearPublished) : undefined,
        language: String(book.language || guessLanguage(of, String(book.title || ''))),
        format: mf ? guessFormat(mf.name) : guessFormat(of),
        tags: Array.isArray(book.tags) ? book.tags.map(String) : [],
        category: String(book.category || ''),
        subcategory: book.subcategory ? String(book.subcategory) : undefined,
        confidence: Number(book.confidence) || 5,
        originalFilename: of || mf?.name || '',
        location: mf?.path || '',
      } as IdentifiedBook;
    });
  } catch (error) {
    console.error('[scan-files] AI error:', error);
    return [];
  }
}

// ─── Helpers for Dedup/Merge ───────────────────────────────────

function normalizeKey(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
}

function bookScore(book: IdentifiedBook): number {
  let score = 0;
  if (book.title && book.title.length > 3) score += 2;
  if (book.author && book.author.length > 3) score += 2;
  if (book.description && book.description.length > 20) score += 2;
  if (book.isbn) score += 2;
  if (book.publisher) score += 1;
  if (book.yearPublished) score += 1;
  if (book.pages) score += 1;
  if (book.categoryId) score += 1;
  if (book.tags && book.tags.length > 0) score += 1;
  if (book.confidence >= 8) score += 3;
  else if (book.confidence >= 5) score += 1;
  return score;
}

function extractPartFromPath(path: string): { part: number; label: string } | null {
  if (!path) return null;
  const patterns = [
    /\b(?:cd|disco?|disc|parte?|pt|vol\.?|volumen)\s*(\d{1,3})\b/i,
    /\bpart\s*(\d{1,3})\b/i,
  ];
  for (const pat of patterns) {
    const match = path.match(pat);
    if (match) {
      const partNum = parseInt(match[1], 10);
      if (partNum > 0 && partNum <= 999) {
        const matchedText = match[0];
        const cleanLabel = matchedText.replace(/\s*(\d{1,3})/, '').trim();
        return { part: partNum, label: cleanLabel.charAt(0).toUpperCase() + cleanLabel.slice(1).toLowerCase() };
      }
    }
  }
  return null;
}

// ─── Main POST Handler ────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { filenames: string[]; files?: FoundFileData[]; baseDir?: string };
    const filenames: string[] = body.filenames || [];
    const files: FoundFileData[] = body.files || [];
    const baseDir: string = body.baseDir || '';

    if (!filenames || filenames.length === 0)
      return NextResponse.json({ error: 'No files provided' }, { status: 400 });

    // ═══════════════════════════════════════════════════════════
    // STEP 1: Group files by folder (THE KEY FIX)
    // ═══════════════════════════════════════════════════════════
    // ALL files in the same folder → 1 book entry (especially audio files)
    const { bookGroups, standaloneFiles } = groupFilesByFolder(files);

    // Build the file list for lookup: 1 representative per group + standalone files
    const filesForLookup: FoundFileData[] = [];
    const fragmentMap = new Map<string, {
      files: string[];
      representative: FoundFileData;
      folderTitle: string;
    }>();

    for (const [folder, group] of bookGroups) {
      const rep = group[0];
      filesForLookup.push(rep);
      const folderClean = (rep.parentFolder || '').replace(/\.[^.]+$/, '').trim();
      fragmentMap.set(folder.toLowerCase(), {
        files: group.map(f => f.name),
        representative: rep,
        folderTitle: folderClean,
      });
    }

    // Add standalone files (single PDFs, etc.)
    for (const f of standaloneFiles) {
      filesForLookup.push(f);
    }

    console.log(`[scan-files] ${files.length} files → ${bookGroups.size} folder groups + ${standaloneFiles.length} standalone = ${filesForLookup.length} unique books`);

    // ─── Auto-seed categories if needed ───
    const predefCount = await db.category.count({ where: { isPredefined: true } });
    if (predefCount === 0) {
      console.log('[scan-files] No predefined categories, auto-seeding...');
      try {
        const seedRes = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || ''}/api/categories/seed`, { method: 'POST' });
        if (seedRes.ok) console.log('[scan-files] Categories seeded');
      } catch (e) { console.error('[scan-files] Seed error:', e); }
    }

    // ─── Get categories from DB ───
    const categoryLookup = await getCategoryLookup();
    const allCategories = await db.category.findMany({
      where: { isPredefined: true, parentId: null },
      include: { subcategories: { orderBy: { order: 'asc' } } },
      orderBy: { order: 'asc' },
    });
    const categoryListForAI = allCategories.map(cat =>
      `- ${cat.name}: ${cat.subcategories.map(s => s.name).join(', ')}`
    ).join('\n');

    // ═══════════════════════════════════════════════════════════
    // PHASE 1: Mechanical extraction (title + author)
    // ═══════════════════════════════════════════════════════════
    const extractedInfo = new Map<string, ExtractedInfo>();
    for (const f of filesForLookup) {
      // For folder groups: force folder-based extraction
      const isGroupRep = [...bookGroups.values()].some(g => g[0] === f);
      const info = extractBookInfo(f.name, f.parentFolder, isGroupRep);
      extractedInfo.set(f.name, info);
      console.log(`[Phase1] "${f.name}" → title="${info.title}", author="${info.author || 'null'}" (folder: ${f.parentFolder || 'none'})`);
    }

    // ═══════════════════════════════════════════════════════════
    // PHASE 2: Open Library lookup
    // ═══════════════════════════════════════════════════════════
    console.log(`[Phase2] Searching ${filesForLookup.length} books in Open Library...`);
    const olResults = new Map<string, OpenLibraryResult>();
    const olFailedFiles: FoundFileData[] = [];

    for (const f of filesForLookup) {
      const info = extractedInfo.get(f.name)!;
      const query = info.author
        ? `${info.title} ${info.author}`
        : info.title;
      console.log(`[Phase2] OL query: "${query}"`);

      try {
        const result = await lookupOpenLibrary(query);
        if (result) {
          olResults.set(f.name, result);
        } else {
          olFailedFiles.push(f);
        }
      } catch (e) {
        console.log(`[Phase2] OL error:`, e);
        olFailedFiles.push(f);
      }
      await new Promise(r => setTimeout(r, 300));
    }
    console.log(`[Phase2] OL found: ${olResults.size}, failed: ${olFailedFiles.length}`);

    // ─── Convert OL results to IdentifiedBook ───
    const allBooks: IdentifiedBook[] = [];
    let discardedCount = 0;

    for (const [fileName, ol] of olResults) {
      const hasTitle = ol.title && ol.title.trim().length > 2;
      const hasAuthor = ol.author && ol.author.trim().length > 2;

      if (!hasTitle || !hasAuthor) {
        discardedCount++;
        continue;
      }

      const matchingFile = files.find(ff => ff.name === fileName || ff.path === fileName);
      const format = matchingFile ? guessFormat(matchingFile.name) : guessFormat(fileName);

      const catMatch = findBestCategoryMatch(ol.categoryName, categoryLookup);
      const categoryId = catMatch?.categoryId || '';
      const categoryName = catMatch?.categoryName || ol.categoryName;

      let resolvedFilePath = matchingFile?.fullPath || '';
      if (!resolvedFilePath && matchingFile?.path && baseDir) {
        resolvedFilePath = resolve(baseDir, matchingFile.path).replace(/\\/g, '/');
      }
      if (!resolvedFilePath && matchingFile?.path) resolvedFilePath = matchingFile.path;

      const book: IdentifiedBook = {
        title: ol.title,
        author: ol.author,
        description: ol.description,
        publisher: ol.publisher || undefined,
        yearPublished: ol.yearPublished || undefined,
        isbn: ol.isbn || undefined,
        language: ol.language,
        format,
        tags: ol.subjects.slice(0, 6),
        category: categoryName,
        categoryId: categoryId || undefined,
        confidence: 8,
        originalFilename: fileName,
        location: matchingFile?.path || '',
        filePath: resolvedFilePath,
        pages: ol.pages || undefined,
        coverUrl: ol.coverUrl || undefined,
      };

      // Attach fragment info from folder grouping
      const fileFolder = (matchingFile?.parentFolder || '').toLowerCase();
      for (const [folderKey, fragData] of fragmentMap) {
        if (fileFolder && (folderKey === fileFolder || folderKey.includes(fileFolder) || fileFolder.includes(folderKey))) {
          book.fragments = fragData.files;
          book.fragmentCount = fragData.files.length;
          break;
        }
      }

      allBooks.push(book);
    }

    console.log(`[Phase2] OL accepted: ${allBooks.length}, discarded: ${discardedCount}, failed: ${olFailedFiles.length}`);

    // Collect books that need AI fallback
    const aiFallbackFiles: FoundFileData[] = [];
    for (const f of olFailedFiles) aiFallbackFiles.push(f);

    // ═══════════════════════════════════════════════════════════
    // PHASE 3: AI fallback for books not found in OL
    // ═══════════════════════════════════════════════════════════
    if (aiFallbackFiles.length > 0) {
      console.log(`[Phase3] AI fallback for ${aiFallbackFiles.length} books...`);
      const batchSize = 5;

      for (let i = 0; i < aiFallbackFiles.length; i += batchSize) {
        const batch = aiFallbackFiles.slice(i, i + batchSize);
        const batchResults = await processBatchWithAI(batch, categoryListForAI);

        if (batchResults.length === 0) {
          for (const f of batch) {
            let fragments: string[] | undefined;
            const fileFolder = (f.parentFolder || '').toLowerCase();
            for (const [folderKey, fragData] of fragmentMap) {
              if (fileFolder && (folderKey === fileFolder || folderKey.includes(fileFolder) || fileFolder.includes(folderKey))) {
                fragments = fragData.files;
                break;
              }
            }
            batchResults.push(generateFallbackBook(f, fragments, baseDir));
          }
        } else {
          const matchedFiles = new Set(batchResults.map(b => b.originalFilename));
          for (const f of batch) {
            if (!matchedFiles.has(f.name) && !matchedFiles.has(f.path)) {
              batchResults.push(generateFallbackBook(f, undefined, baseDir));
            }
          }
        }

        // Match categories for AI results
        for (const book of batchResults) {
          const match = findBestCategoryMatch(book.category || '', categoryLookup);
          if (match) {
            book.categoryId = match.categoryId;
            book.category = match.categoryName;
          }

          // Attach fragment info
          const matchingFile = batch.find(f => f.name === book.originalFilename || f.path === book.originalFilename);
          const fileFolder = (matchingFile?.parentFolder || '').toLowerCase();
          for (const [folderKey, fragData] of fragmentMap) {
            if (fileFolder && (folderKey === fileFolder || folderKey.includes(fileFolder) || fileFolder.includes(folderKey))) {
              book.fragments = fragData.files;
              book.fragmentCount = fragData.files.length;
              break;
            }
          }
        }

        allBooks.push(...batchResults);
      }
    }

    // ═══════════════════════════════════════════════════════════
    // PHASE 4: AI Description Enrichment
    // ═══════════════════════════════════════════════════════════
    const needsDesc: IdentifiedBook[] = [
      ...allBooks.filter(b => !isGoodDescription(b.description)),
    ];

    if (needsDesc.length > 0) {
      console.log(`[Phase4] Enriching descriptions for ${needsDesc.length} books...`);
      try {
        const ZAIDefault = (await import('z-ai-web-dev-sdk')).default;
        const client = await ZAIDefault.create();

        const batchSize = 15;
        for (let i = 0; i < needsDesc.length; i += batchSize) {
          const batch = needsDesc.slice(i, i + batchSize);
          const bookList = batch.map((b, idx) => {
            const tags = b.tags?.join(', ') || '';
            return `${idx + 1}. "${b.title}" por ${b.author} | Categoría: ${b.category || 'desconocida'} | Tags: ${tags}`;
          }).join('\n');

          const result = await client.chat.completions.create({
            messages: [
              {
                role: 'assistant',
                content: `Eres un bibliotecario experto. Genera descripciones breves (2-3 frases) para cada libro listado.
La descripción debe describir el CONTENIDO TEMÁTICO del libro, no el formato del archivo.

REGLAS:
- Si reconoces el libro, escribe una descripción basada en tu conocimiento.
- Si no lo reconoces, infiere el tema por el título, autor, categoría y tags.
- NUNCA digas "Libro escaneado", "encontrado en", "archivo", etc.
- NUNCA incluyas URLs.
- Escribe en español por defecto, pero si el libro es claramente en inglés, escribe en inglés.

Responde SOLO con un JSON array: [{"index": N, "description": "..."}]`
              },
              {
                role: 'user',
                content: `Genera descripciones para estos libros:\n${bookList}`,
              },
            ],
          });

          const content = result.choices?.[0]?.message?.content || '';
          const jsonMatch = content.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            try {
              const descs = JSON.parse(jsonMatch[0]) as Array<{ index: number; description: string }>;
              for (const d of descs) {
                if (d.description && isGoodDescription(d.description)) {
                  const bookIdx = d.index - 1;
                  if (bookIdx >= 0 && bookIdx < batch.length) {
                    const targetBook = batch[bookIdx];
                    const match = allBooks.find(b => b.title === targetBook.title && b.author === targetBook.author);
                    if (match) match.description = d.description;
                  }
                }
              }
            } catch (e) {
              console.error('[Phase4] JSON parse error:', e);
            }
          }

          if (i + batchSize < needsDesc.length) {
            await new Promise(r => setTimeout(r, 500));
          }
        }
        console.log(`[Phase4] Description enrichment complete`);
      } catch (error) {
        console.error('[Phase4] Description enrichment error:', error);
      }
    }

    // ═══════════════════════════════════════════════════════════
    // DEDUPLICATION + SMART PART NUMBERING
    // ═══════════════════════════════════════════════════════════
    const dupGroups = new Map<string, IdentifiedBook[]>();
    for (const book of allBooks) {
      const key = `${normalizeKey(book.title)}|||${normalizeKey(book.author)}`;
      if (!dupGroups.has(key)) dupGroups.set(key, []);
      dupGroups.get(key)!.push(book);
    }

    const finalBooks: IdentifiedBook[] = [];
    let consolidatedCount = 0;
    let partsNumbered = 0;

    for (const [, group] of dupGroups) {
      if (group.length === 1) {
        finalBooks.push(group[0]);
        continue;
      }

      // Check for explicit part indicators
      const withPart = group.map(book => ({
        book,
        extracted: extractPartFromPath(book.filePath || book.location || ''),
      }));
      const withValidPart = withPart.filter(w => w.extracted !== null);

      if (withValidPart.length >= group.length * 0.5) {
        // REAL SUBDIVISIONS: keep separate, add part labels
        const originalTitle = group[0].title;
        for (const { book, extracted } of withPart) {
          if (extracted) {
            const num = String(extracted.part).padStart(2, '0');
            book.title = `${originalTitle} (${extracted.label} ${num})`;
          }
          finalBooks.push(book);
          partsNumbered++;
        }
        console.log(`[Dedup] "${originalTitle}": ${withValidPart.length} parts with explicit indicators`);
      } else {
        // DUPLICATE COPIES: consolidate into ONE entry
        group.sort((a, b) => bookScore(b) - bookScore(a));
        const best = group[0];

        const allLocations = new Set<string>();
        const allFiles = new Set<string>();
        for (const book of group) {
          if (book.filePath) allLocations.add(book.filePath);
          if (book.location) allLocations.add(book.location);
          if (book.originalFilename) allFiles.add(book.originalFilename);
          if (book.fragments) {
            for (const f of book.fragments) allFiles.add(f);
          }
        }

        for (const other of group.slice(1)) {
          if (!best.description && other.description) best.description = other.description;
          if (!best.publisher && other.publisher) best.publisher = other.publisher;
          if (!best.yearPublished && other.yearPublished) best.yearPublished = other.yearPublished;
          if (!best.isbn && other.isbn) best.isbn = other.isbn;
          if (!best.pages && other.pages) best.pages = other.pages;
          if (!best.categoryId && other.categoryId) { best.categoryId = other.categoryId; best.category = other.category; }
          if (!best.tags || best.tags.length === 0) best.tags = other.tags;
          if (other.tags && other.tags.length > 0) {
            const tagSet = new Set(best.tags);
            for (const t of other.tags) tagSet.add(t);
            best.tags = [...tagSet];
          }
        }

        const locArray = [...allLocations].filter(Boolean);
        if (locArray.length > 0) {
          best.location = locArray.join('|||');
          best.filePath = locArray[0];
        }

        const fileArray = [...allFiles].filter(Boolean);
        if (fileArray.length > 1) {
          best.fragments = fileArray;
          best.fragmentCount = fileArray.length;
        }

        finalBooks.push(best);
        consolidatedCount++;
        console.log(`[Dedup] "${best.title}": consolidated ${group.length} copies into 1`);
      }
    }

    console.log(`[Dedup] Results: ${allBooks.length} → ${finalBooks.length} (${consolidatedCount} consolidated, ${partsNumbered} parts numbered)`);

    return NextResponse.json({
      books: finalBooks,
      total: finalBooks.length,
      duplicatesConsolidated: consolidatedCount,
      partsNumbered,
      discarded: discardedCount,
      olFailed: olFailedFiles.length,
      phase3Processed: aiFallbackFiles.length,
      folderGroups: Object.fromEntries(
        Array.from(fragmentMap.entries()).map(([k, v]) => [k, v.files.length])
      ),
      standaloneFiles: standaloneFiles.length,
    });
  } catch (error) {
    console.error('[scan-files] Error:', error);
    return NextResponse.json({ error: 'Error scanning files' }, { status: 500 });
  }
}
