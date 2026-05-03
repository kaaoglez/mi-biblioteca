import { db } from '@/lib/db';
import { NextResponse } from 'next/server';

/**
 * Cleanup endpoint: Deletes all books that don't have a good description.
 * These are books that were imported via AI fallback or mechanical extraction,
 * NOT from Open Library (which always provides descriptions).
 *
 * A "good description" must:
 * - Exist (not empty or null)
 * - Be at least 30 characters long
 * - Not be a generic scan message
 */
export async function POST() {
  try {
    const allBooks = await db.book.findMany({
      select: { id: true, title: true, author: true, description: true },
    });

    const toDelete: string[] = [];
    const toKeep: string[] = [];

    for (const book of allBooks) {
      if (isGoodDescription(book.description)) {
        toKeep.push(book.id);
      } else {
        toDelete.push(book.id);
      }
    }

    // Delete tags connections first
    if (toDelete.length > 0) {
      await db.bookTag.deleteMany({ where: { bookId: { in: toDelete } } });

      // Clear categoryId from books (set to null)
      await db.book.updateMany({
        where: { id: { in: toDelete } },
        data: { categoryId: null },
      });

      // Delete the books
      await db.book.deleteMany({
        where: { id: { in: toDelete } },
      });

      // Clean up orphaned tags
      const orphanedTags = await db.tag.findMany({
        where: { books: { none: {} } },
        select: { id: true },
      });
      if (orphanedTags.length > 0) {
        await db.tag.deleteMany({
          where: { id: { in: orphanedTags.map(t => t.id) } },
        });
      }
    }

    return NextResponse.json({
      deleted: toDelete.length,
      kept: toKeep.length,
      total: allBooks.length,
      deletedBooks: allBooks.filter(b => toDelete.includes(b.id)).map(b => ({
        id: b.id,
        title: b.title,
        author: b.author,
        reason: !b.description ? 'sin descripción' : 'descripción muy corta o genérica',
      })),
    });
  } catch (error) {
    console.error('[cleanup] Error:', error);
    return NextResponse.json({ error: 'Error cleaning up books' }, { status: 500 });
  }
}

function isGoodDescription(desc: string | null): boolean {
  if (!desc || desc.trim().length < 30) return false;
  if (/^duplicate\s+of\s/i.test(desc)) return false;
  if (/^https?:\/\//i.test(desc.trim())) return false;
  if (/^libro:\s*.+\s+por\s+.+\.$/i.test(desc.trim())) return false;
  if (/escaneado|encontrado en el escaneo/i.test(desc)) return false;
  if (/^\s*.+\s+(de|por)\s+.+\.$/.test(desc.trim()) && desc.length < 80) return false;
  return true;
}
