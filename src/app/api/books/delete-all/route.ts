import { db } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function POST() {
  try {
    const count = await db.book.count();
    await db.bookTag.deleteMany();
    await db.book.deleteMany();
    // Clean up orphan tags
    const orphanTags = await db.tag.findMany({
      where: { books: { none: {} } },
      select: { id: true },
    });
    if (orphanTags.length > 0) {
      await db.tag.deleteMany({
        where: { id: { in: orphanTags.map(t => t.id) } },
      });
    }
    return NextResponse.json({ deleted: count });
  } catch (error) {
    console.error('Error deleting all books:', error);
    return NextResponse.json({ error: 'Error deleting books' }, { status: 500 });
  }
}
