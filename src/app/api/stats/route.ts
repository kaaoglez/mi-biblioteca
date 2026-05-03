import { db } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const [
      totalBooks,
      booksRead,
      booksReading,
      booksUnread,
      totalPages,
      categories,
      authors,
      avgRating,
      recentBooks,
      booksByCategory,
      booksByYear,
      booksByFormat,
      booksByStatus,
    ] = await Promise.all([
      db.book.count(),
      db.book.count({ where: { status: 'Leído' } }),
      db.book.count({ where: { status: 'Leyendo' } }),
      db.book.count({ where: { status: 'No leído' } }),
      db.book.aggregate({ _sum: { pages: true } }),
      db.category.count(),
      db.book.groupBy({ by: ['author'], _count: { author: true } }),
      db.book.aggregate({
        where: { rating: { not: null } },
        _avg: { rating: true },
      }),
      db.book.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { category: true },
      }),
      db.category.findMany({
        include: { _count: { select: { books: true } } },
      }),
      db.book.groupBy({
        by: ['yearPublished'],
        where: { yearPublished: { not: null } },
        _count: { yearPublished: true },
        orderBy: { yearPublished: 'asc' },
      }),
      db.book.groupBy({
        by: ['format'],
        _count: { format: true },
      }),
      db.book.groupBy({
        by: ['status'],
        _count: { status: true },
      }),
    ]);

    return NextResponse.json({
      totalBooks,
      booksRead,
      booksReading,
      booksUnread,
      totalPages: totalPages._sum.pages || 0,
      categories,
      uniqueAuthors: authors.length,
      avgRating: avgRating._avg.rating ? Math.round(avgRating._avg.rating * 10) / 10 : 0,
      recentBooks,
      booksByCategory,
      booksByYear,
      booksByFormat,
      booksByStatus,
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    return NextResponse.json({ error: 'Error fetching statistics' }, { status: 500 });
  }
}
