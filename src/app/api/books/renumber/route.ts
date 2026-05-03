import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/books/renumber
 * Two operations:
 * 1. CONSOLIDATE: Merge duplicate copies (same title+author, no part indicators) into ONE entry
 * 2. NUMBER PARTS: Add part labels (CD, Disco, Part, Vol) when explicit indicators exist
 *
 * Safe to run multiple times.
 */

function normalizeKey(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
}

function stripPreviousNumbering(title: string): string {
  return title
    .replace(/\s*\(\s*(?:cd|disco?|disc|parte?|pt|vol\.?|volumen)\s*\d{1,3}\s*\)\s*/gi, '')
    .replace(/\s+\d{1,3}\s*$/, '')
    .trim();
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

export async function POST(request: NextRequest) {
  try {
    const allBooks = await db.book.findMany({
      select: { id: true, title: true, author: true, location: true },
    });

    if (allBooks.length === 0) {
      return NextResponse.json({ updated: 0, consolidated: 0, message: 'No books to process' });
    }

    // Group by (base title, author)
    const groups = new Map<string, typeof allBooks>();
    for (const book of allBooks) {
      const baseTitle = stripPreviousNumbering(book.title);
      const key = `${normalizeKey(baseTitle)}|||${normalizeKey(book.author)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(book);
    }

    let updatedCount = 0;
    let consolidatedCount = 0;
    const changes: { action: string; oldTitle: string; newTitle: string }[] = [];

    for (const [, group] of groups) {
      if (group.length === 1) {
        // Single book - strip any previous numbering
        const stripped = stripPreviousNumbering(group[0].title);
        if (stripped !== group[0].title) {
          await db.book.update({ where: { id: group[0].id }, data: { title: stripped } });
          changes.push({ action: 'cleaned', oldTitle: group[0].title, newTitle: stripped });
          updatedCount++;
        }
        continue;
      }

      // Check for explicit part indicators
      const withPart = group.map(book => ({
        book,
        extracted: extractPartFromPath(book.location || ''),
      }));
      const withValidPart = withPart.filter(w => w.extracted !== null);

      if (withValidPart.length >= group.length * 0.5) {
        // REAL SUBDIVISIONS: number them
        const originalTitle = stripPreviousNumbering(group[0].title);
        for (const { book, extracted } of withPart) {
          if (extracted) {
            const num = String(extracted.part).padStart(2, '0');
            const newTitle = `${originalTitle} (${extracted.label} ${num})`;
            if (newTitle !== book.title) {
              await db.book.update({ where: { id: book.id }, data: { title: newTitle } });
              changes.push({ action: 'numbered', oldTitle: book.title, newTitle });
              updatedCount++;
            }
          }
        }
      } else {
        // DUPLICATE COPIES: consolidate into ONE
        const keep = group[0];
        const toDelete = group.slice(1);

        // Merge all locations
        const locations = new Set<string>();
        if (keep.location) locations.add(keep.location);
        for (const dup of toDelete) {
          if (dup.location) locations.add(dup.location);
        }

        const combinedLocation = [...locations].join('|||');
        if (combinedLocation !== keep.location) {
          await db.book.update({ where: { id: keep.id }, data: { location: combinedLocation } });
        }

        // Delete duplicates
        for (const dup of toDelete) {
          await db.bookTag.deleteMany({ where: { bookId: dup.id } });
          await db.book.delete({ where: { id: dup.id } });
        }

        // Clean title
        const stripped = stripPreviousNumbering(keep.title);
        if (stripped !== keep.title) {
          await db.book.update({ where: { id: keep.id }, data: { title: stripped } });
        }

        changes.push({
          action: 'consolidated',
          oldTitle: keep.title,
          newTitle: stripped,
        });
        consolidatedCount++;
        updatedCount += toDelete.length + 1;
      }
    }

    console.log(`[renumber] Updated: ${updatedCount}, Consolidated: ${consolidatedCount}`);

    return NextResponse.json({
      updated: updatedCount,
      consolidated: consolidatedCount,
      groupsProcessed: groups.size,
      changes: changes.slice(0, 50),
      totalChanges: changes.length,
    });
  } catch (error) {
    console.error('[renumber] Error:', error);
    return NextResponse.json({ error: 'Error renumbering books' }, { status: 500 });
  }
}
