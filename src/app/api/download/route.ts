import { NextResponse } from 'next/server';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

export async function GET() {
  try {
    const dir = join(process.cwd(), 'public', 'download');
    const files = readdirSync(dir).filter(f => f.endsWith('.zip')).sort().reverse();

    if (files.length === 0) {
      return NextResponse.json({ error: 'No hay archivo disponible' }, { status: 404 });
    }

    const latest = files[0];
    const filePath = join(dir, latest);
    const buffer = readFileSync(filePath);

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${latest}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: 'Error al descargar' }, { status: 500 });
  }
}
