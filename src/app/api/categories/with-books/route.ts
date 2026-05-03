import { db } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const categories = await db.category.findMany({
      include: {
        books: {
          orderBy: { title: 'asc' },
        },
        _count: {
          select: { books: true },
        },
      },
      orderBy: { name: 'asc' },
    });
    return NextResponse.json(categories);
  } catch (error) {
    console.error('Error fetching categories with books:', error);
    return NextResponse.json({ error: 'Error fetching categories with books' }, { status: 500 });
  }
}
