import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { lookupOpenLibrary, validateCoverUrl } from '@/lib/open-library-lookup';

/**
 * POST /api/books/fetch-covers
 * 
 * Fetches book covers from Open Library for books that don't have one.
 * Strategy per book:
 *   1. Search OL by ISBN or title+author
 *   2. Collect all ISBNs from the best OL result
 *   3. Validate cover URLs before saving (avoid broken placeholders)
 *   4. Try multiple ISBNs if the first one doesn't have a cover
 *   5. Fall back to OLID-based cover URLs
 *   6. For books already having a coverUrl, optionally re-validate
 */

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { bookIds?: string[]; all?: boolean; revalidate?: boolean };
    const { bookIds, all, revalidate } = body;

    // Get books that need covers
    let books;
    if (revalidate && all) {
      // Re-validate all books that already have a cover URL
      books = await db.book.findMany({
        where: {
          coverUrl: { not: null, not: '' },
        },
        select: { id: true, title: true, author: true, isbn: true, coverUrl: true },
      });
    } else if (all) {
      books = await db.book.findMany({
        where: {
          OR: [
            { coverUrl: null },
            { coverUrl: '' },
          ],
        },
        select: { id: true, title: true, author: true, isbn: true },
      });
    } else if (bookIds && bookIds.length > 0) {
      books = await db.book.findMany({
        where: { id: { in: bookIds } },
        select: { id: true, title: true, author: true, isbn: true, coverUrl: true },
      });
    } else {
      return NextResponse.json({ error: 'Provide bookIds or all=true' }, { status: 400 });
    }

    if (books.length === 0) {
      return NextResponse.json({ updated: 0, removed: 0, total: 0, message: 'No books to process' });
    }

    console.log(`[fetch-covers] Processing ${books.length} books...`);

    let updated = 0;
    let removed = 0;
    const errors: string[] = [];

    for (const book of books) {
      try {
        if (revalidate && book.coverUrl) {
          // Re-validate existing cover URL
          const valid = await withTimeout(validateCoverUrl(book.coverUrl), 5000);
          if (!valid) {
            console.log(`[fetch-covers] ✗ "${book.title}" — existing cover broken, will re-fetch`);
            await db.book.update({
              where: { id: book.id },
              data: { coverUrl: null },
            });
            removed++;
            // Continue to try to find a new cover below
          } else {
            console.log(`[fetch-covers] ✓ "${book.title}" — cover still valid`);
            await new Promise(r => setTimeout(r, 100));
            continue;
          }
        }

        // Strategy 1: Search Open Library
        const query = book.isbn || `${book.title} ${book.author}`;
        const result = await withTimeout(lookupOpenLibrary(query), 10000);

        let foundUrl: string | null = null;

        if (result) {
          // Collect all ISBNs from the result
          const allIsbns = result.allIsbns && result.allIsbns.length > 0
            ? result.allIsbns
            : result.isbn ? [result.isbn] : [];

          // Also include the book's own ISBN if not already there
          if (book.isbn && !allIsbns.includes(book.isbn)) {
            allIsbns.unshift(book.isbn);
          }

          // Try each ISBN (validate before saving)
          if (allIsbns.length > 0) {
            console.log(`[fetch-covers] "${book.title}" — trying ${allIsbns.length} ISBNs...`);
            for (const isbn of allIsbns.slice(0, 5)) {
              const url = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`;
              const valid = await withTimeout(validateCoverUrl(url), 4000);
              if (valid) {
                foundUrl = url;
                break;
              }
            }
          }

          // If no ISBN worked, try the coverUrl from OL result
          if (!foundUrl && result.coverUrl) {
            const valid = await withTimeout(validateCoverUrl(result.coverUrl), 4000);
            if (valid) {
              foundUrl = result.coverUrl;
            }
          }

          // If we have ISBNs but none worked, try the /covers/api endpoint
          if (!foundUrl && allIsbns.length > 0) {
            try {
              const apiUrl = `https://covers.openlibrary.org/b/isbn/${allIsbns[0]}-M.jpg?default=false`;
              const res = await fetch(apiUrl, { method: 'HEAD', signal: AbortSignal.timeout(4000) });
              if (res.ok && res.headers.get('content-type')?.startsWith('image/')) {
                // Get the -L version
                foundUrl = `https://covers.openlibrary.org/b/isbn/${allIsbns[0]}-L.jpg`;
              }
            } catch { /* skip */ }
          }

          // Update book metadata from OL while we're at it
          if (result.isbn && !book.isbn) {
            await db.book.update({
              where: { id: book.id },
              data: { isbn: result.isbn },
            });
          }
        }

        if (foundUrl) {
          await db.book.update({
            where: { id: book.id },
            data: { coverUrl: foundUrl },
          });
          updated++;
          console.log(`[fetch-covers] ✓ "${book.title}" → ${foundUrl.substring(foundUrl.length - 30)}`);
        } else {
          errors.push(book.title);
          console.log(`[fetch-covers] ✗ "${book.title}" — no valid cover found`);
        }

        // Rate limit: 350ms between OL requests (polite-use)
        await new Promise(r => setTimeout(r, 350));
      } catch (e) {
        console.error(`[fetch-covers] Error for "${book.title}":`, e);
        errors.push(book.title);
      }
    }

    console.log(`[fetch-covers] Done: ${updated} updated, ${removed} removed, ${errors.length} failed`);

    return NextResponse.json({
      updated,
      removed,
      total: books.length,
      errors: errors.length > 0 ? errors : undefined,
      message: `Covers: ${updated} actualizadas, ${removed} eliminadas (rotas), ${errors.length} sin portada`,
    });
  } catch (error) {
    console.error('[fetch-covers] Error:', error);
    return NextResponse.json({ error: 'Error fetching covers' }, { status: 500 });
  }
}
