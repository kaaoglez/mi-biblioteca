import { db } from '@/lib/db';
import { NextResponse } from 'next/server';

// Normalizes text: removes accents, lowercase, strips special chars
function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[æ]/g, 'ae')
    .replace(/[œ]/g, 'oe')
    .replace(/[ß]/g, 'ss')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// POST /api/books/backfill-search-text
// Rebuilds searchText for all existing books (call once after adding the field)
export async function POST() {
  try {
    const books = await db.book.findMany({
      include: {
        category: true,
        tags: { include: { tag: true } },
      },
    });

    let updated = 0;

    for (const book of books) {
      const parts = [
        book.title,
        book.author,
        book.description || '',
        book.isbn || '',
        book.publisher || '',
        book.language || '',
        book.format || '',
        book.location || '',
        book.notes || '',
        book.category?.name || '',
        ...book.tags.map(t => t.tag.name),
        book.yearPublished ? String(book.yearPublished) : '',
      ];
      const searchText = normalize(parts.join(' '));

      await db.book.update({
        where: { id: book.id },
        data: { searchText },
      });
      updated++;
    }

    return NextResponse.json({
      success: true,
      updated,
      total: books.length,
      message: `searchText rebuilt for ${updated} books`,
    });
  } catch (error) {
    console.error('Error backfilling searchText:', error);
    return NextResponse.json({ error: 'Error backfilling searchText' }, { status: 500 });
  }
}
