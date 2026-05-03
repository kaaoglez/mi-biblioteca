import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const book = await db.book.findUnique({
      where: { id },
      include: {
        category: true,
        tags: { include: { tag: true } },
      },
    });

    if (!book) {
      return NextResponse.json({ error: 'Libro no encontrado' }, { status: 404 });
    }

    return NextResponse.json(book);
  } catch (error) {
    console.error('Error fetching book:', error);
    return NextResponse.json({ error: 'Error fetching book' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const {
      title,
      author,
      description,
      isbn,
      publisher,
      yearPublished,
      pages,
      language,
      format,
      coverUrl,
      location,
      status,
      rating,
      notes,
      categoryId,
      tags,
    } = body;

    // First delete existing tags
    await db.bookTag.deleteMany({ where: { bookId: id } });

    const book = await db.book.update({
      where: { id },
      data: {
        title,
        author,
        description,
        isbn,
        publisher,
        yearPublished: yearPublished ? parseInt(yearPublished) : null,
        pages: pages ? parseInt(pages) : null,
        language,
        format,
        coverUrl,
        location,
        status,
        rating: rating ? parseInt(rating) : null,
        notes,
        categoryId: categoryId || null,
        tags: tags
          ? {
              create: tags.map((tagName: string) => ({
                tag: {
                  connectOrCreate: {
                    where: { name: tagName },
                    create: { name: tagName },
                  },
                },
              })),
            }
          : undefined,
      },
      include: {
        category: true,
        tags: { include: { tag: true } },
      },
    });

    return NextResponse.json(book);
  } catch (error) {
    console.error('Error updating book:', error);
    return NextResponse.json({ error: 'Error updating book' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await db.bookTag.deleteMany({ where: { bookId: id } });
    await db.book.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting book:', error);
    return NextResponse.json({ error: 'Error deleting book' }, { status: 500 });
  }
}
