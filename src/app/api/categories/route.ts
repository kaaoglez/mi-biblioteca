import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  try {
    const categories = await db.category.findMany({
      include: {
        _count: {
          select: { books: true },
        },
        subcategories: {
          include: {
            _count: {
              select: { books: true },
            },
          },
          orderBy: { order: 'asc' },
        },
      },
      orderBy: { order: 'asc' },
    });
    return NextResponse.json(categories);
  } catch (error) {
    console.error('Error fetching categories:', error);
    return NextResponse.json({ error: 'Error fetching categories' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, description, color, parentId } = body;

    if (!name) {
      return NextResponse.json({ error: 'Nombre es obligatorio' }, { status: 400 });
    }

    const category = await db.category.create({
      data: {
        name,
        description,
        color: color || '#6B7280',
        parentId: parentId || null,
      },
    });

    return NextResponse.json(category, { status: 201 });
  } catch (error) {
    console.error('Error creating category:', error);
    return NextResponse.json({ error: 'Error creating category' }, { status: 500 });
  }
}
