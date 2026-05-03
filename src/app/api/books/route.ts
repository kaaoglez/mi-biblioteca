import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

// Searchable fields on Book model
const FIELDS = ['title', 'author', 'description', 'isbn', 'publisher', 'notes', 'language', 'format', 'location'] as const;

// Common accent mappings: ascii → accented variants
const ACCENT_MAP: Record<string, string[]> = {
  'a': ['á', 'à', 'â', 'ã', 'ä'],
  'e': ['é', 'è', 'ê', 'ë'],
  'i': ['í', 'ì', 'î', 'ï'],
  'o': ['ó', 'ò', 'ô', 'õ', 'ö'],
  'u': ['ú', 'ù', 'û', 'ü'],
  'n': ['ñ'],
  'c': ['ç'],
};

// Generate accent variants of a word: "garcia" → ["garcia", "gárcia", "gàrcia", ...]
// Only generates if the word contains only ASCII letters (no accents already)
function accentVariants(word: string): string[] {
  // If word already has non-ASCII chars, just return it as-is
  if (/[^\x00-\x7F]/.test(word)) return [word];

  // Only generate variants if word has chars that could be accented
  const hasExpandable = /[aeiounc]/.test(word);
  if (!hasExpandable) return [word];

  const variants: string[] = [word];

  // Replace each expandable char with its accented versions one at a time
  for (let i = 0; i < word.length; i++) {
    const c = word[i].toLowerCase();
    const accents = ACCENT_MAP[c];
    if (!accents) continue;

    for (const acc of accents) {
      variants.push(
        word.substring(0, i) + (word[i] === word[i].toUpperCase() ? acc.toUpperCase() : acc) + word.substring(i + 1)
      );
    }
  }

  return variants;
}

// Build OR conditions for a search word across all fields (with accent variants)
function wordConditions(word: string): Record<string, unknown>[] {
  const variants = accentVariants(word);
  const conditions: Record<string, unknown>[] = [];

  for (const field of FIELDS) {
    for (const v of variants) {
      conditions.push({ [field]: { contains: v } });
    }
  }

  // Also search category name
  for (const v of variants) {
    conditions.push({ category: { name: { contains: v } } });
  }

  return conditions;
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search') || '';
    const categoryId = searchParams.get('categoryId');
    const status = searchParams.get('status');
    const format = searchParams.get('format');
    const sortBy = searchParams.get('sortBy') || 'createdAt';
    const sortOrder = searchParams.get('sortOrder') || 'desc';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const where: Record<string, unknown> = {};

    if (search) {
      const words = search.trim().split(/\s+/).filter(w => w.length >= 2);

      if (words.length > 0) {
        // AND between words, OR across fields
        if (words.length === 1) {
          where.OR = wordConditions(words[0]);
        } else {
          where.AND = words.map(w => ({ OR: wordConditions(w) }));
        }
      }
    }

    if (categoryId) {
      if (categoryId === '__none__') {
        where.categoryId = null;
      } else {
        where.categoryId = categoryId;
      }
    }

    if (status) where.status = status;
    if (format) where.format = format;

    const orderBy: Record<string, string> = {};
    if (['title', 'author', 'yearPublished', 'rating', 'createdAt'].includes(sortBy)) {
      orderBy[sortBy] = sortOrder === 'asc' ? 'asc' : 'desc';
    } else {
      orderBy.createdAt = 'desc';
    }

    const [books, total] = await Promise.all([
      db.book.findMany({
        where,
        include: { category: true, tags: { include: { tag: true } } },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.book.count({ where }),
    ]);

    return NextResponse.json({ books, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    console.error('Error fetching books:', error);
    return NextResponse.json({ error: 'Error fetching books' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      title, author, description, isbn, publisher,
      yearPublished, pages, language, format, coverUrl,
      location, status, rating, notes, categoryId, tags,
    } = body;

    if (!title || !author) {
      return NextResponse.json({ error: 'Title and author are required' }, { status: 400 });
    }

    const book = await db.book.create({
      data: {
        title, author, description, isbn, publisher,
        yearPublished: yearPublished ? parseInt(yearPublished) : null,
        pages: pages ? parseInt(pages) : null,
        language: language || 'Español',
        format: format || 'Físico',
        coverUrl, location,
        status: status || 'No leído',
        rating: rating ? parseInt(rating) : null,
        notes,
        categoryId: categoryId || null,
        tags: tags ? {
          create: tags.map((tagName: string) => ({
            tag: { connectOrCreate: { where: { name: tagName }, create: { name: tagName } } },
          })),
        } : undefined,
      },
      include: { category: true, tags: { include: { tag: true } } },
    });

    return NextResponse.json(book, { status: 201 });
  } catch (error) {
    console.error('Error creating book:', error);
    return NextResponse.json({ error: 'Error creating book' }, { status: 500 });
  }
}
