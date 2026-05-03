import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function DELETE() {
  try {
    // Find all non-predefined categories that have no parent
    const customCategories = await db.category.findMany({
      where: {
        isPredefined: false,
        parentId: null,
      },
    });

    // Collect IDs to delete (including their subcategories)
    const idsToDelete: string[] = [];
    for (const cat of customCategories) {
      idsToDelete.push(cat.id);
      const subs = await db.category.findMany({
        where: { parentId: cat.id },
      });
      for (const sub of subs) {
        idsToDelete.push(sub.id);
      }
    }

    if (idsToDelete.length === 0) {
      return NextResponse.json({ deleted: 0, message: 'No hay categorías personalizadas para eliminar' });
    }

    // Nullify categoryId on books that reference these categories
    await db.book.updateMany({
      where: { categoryId: { in: idsToDelete } },
      data: { categoryId: null },
    });

    // Delete the categories
    const result = await db.category.deleteMany({
      where: { id: { in: idsToDelete } },
    });

    return NextResponse.json({
      deleted: result.count,
      message: `Se eliminaron ${result.count} categorías personalizadas`,
    });
  } catch (error) {
    console.error('[categories/cleanup] Error:', error);
    return NextResponse.json({ error: 'Error cleaning up categories' }, { status: 500 });
  }
}
