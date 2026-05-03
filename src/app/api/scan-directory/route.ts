import { NextRequest, NextResponse } from 'next/server';
import { readdir, stat } from 'fs/promises';
import { join, extname, basename } from 'path';

// All supported book file extensions
const BOOK_EXTENSIONS = new Set([
  '.pdf', '.epub', '.mobi', '.djvu', '.djv', '.azw3', '.azw', '.azw1', '.azw4',
  '.cbz', '.cbr', '.cb7', '.cbt', '.cba',
  '.fb2', '.fb2.zip',
  '.lit', '.lrf', '.lrz', '.pdb', '.prc',
  '.doc', '.docx', '.rtf', '.odt', '.txt', '.html', '.htm',
  '.chm', '.pdb',
  // Audiobook formats
  '.mp3', '.m4a', '.m4b', '.mp4', '.ogg', '.aac', '.flac', '.wma', '.opus',
  // Image/PDF collections
  '.iso', '.dmg',
]);

// Extensions that are clearly NOT books
const SKIP_EXTENSIONS = new Set([
  '.exe', '.dll', '.sys', '.ini', '.cfg', '.log', '.tmp', '.bak',
  '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz',
  '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.tiff', '.tif', '.webp', '.svg', '.ico',
  '.avi', '.mkv', '.mov', '.wmv', '.flv',
  '.psd', '.ai', '.indd',
  '.json', '.xml', '.yaml', '.yml',
  '.js', '.ts', '.py', '.java', '.cpp', '.c', '.h', '.css', '.scss',
  '.nfo', '.sfv', '.par2', '.cue', '.m3u', '.m3u8', '.pls', '.ds_store',
]);

interface FoundFile {
  name: string;
  path: string;
  extension: string;
  size: number;
  parentFolder: string;
}

async function scanDirectoryRecursive(
  dirPath: string,
  basePath: string,
  results: FoundFile[],
  maxFiles: number = 2000
): Promise<{ found: FoundFile[]; totalScanned: number; errors: string[] }> {
  const errors: string[] = [];
  let totalScanned = 0;

  try {
    const entries = await readdir(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      if (results.length >= maxFiles) break;

      // Skip hidden files and directories
      if (entry.name.startsWith('.')) continue;

      const fullPath = join(dirPath, entry.name);

      try {
        if (entry.isDirectory()) {
          // Recursively scan subdirectories
          const subResult = await scanDirectoryRecursive(fullPath, basePath, results, maxFiles);
          totalScanned += subResult.totalScanned;
          errors.push(...subResult.errors);
        } else if (entry.isFile()) {
          totalScanned++;
          const ext = extname(entry.name).toLowerCase();
          const stats = await stat(fullPath);

          // Only include files that match known book extensions
          if (BOOK_EXTENSIONS.has(ext)) {
            // Skip very small files (< 500KB for audio, < 10KB for documents)
            const audioExts = new Set(['.mp3', '.m4a', '.m4b', '.mp4', '.ogg', '.aac', '.flac', '.wma', '.opus']);
            const minSize = audioExts.has(ext) ? 500 * 1024 : 10 * 1024;
            if (stats.size < minSize) continue;

            const relativePath = fullPath.replace(basePath, '').replace(/\\/g, '/').replace(/^\//, '');
            const parentFolder = basename(dirPath);

            results.push({
              name: entry.name,
              path: relativePath,
              extension: ext,
              size: stats.size,
              parentFolder: parentFolder,
            });
          }
        }
      } catch (err) {
        // Skip files we can't read
        errors.push(`Could not read: ${entry.name}`);
      }
    }
  } catch (err) {
    errors.push(`Could not access directory: ${dirPath}`);
  }

  return { found: results, totalScanned, errors };
}

export async function POST(request: NextRequest) {
  try {
    const { directoryPath, includeNonBookFiles } = await request.json() as {
      directoryPath: string;
      includeNonBookFiles?: boolean;
    };

    if (!directoryPath || typeof directoryPath !== 'string') {
      return NextResponse.json(
        { error: 'Please provide a valid folder path' },
        { status: 400 }
      );
    }

    // Normalize the path
    const normalizedPath = directoryPath.replace(/\\/g, '/').replace(/\/$/, '');

    // Check if directory exists
    try {
      const dirStat = await stat(normalizedPath);
      if (!dirStat.isDirectory()) {
        return NextResponse.json(
          { error: 'The provided path is not a valid folder' },
          { status: 400 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: `Folder not found: ${normalizedPath}. Please check that the path is correct.` },
        { status: 404 }
      );
    }

    // Scan the directory
    const results: FoundFile[] = [];
    const scanResult = await scanDirectoryRecursive(normalizedPath, normalizedPath, results);

    console.log(`[scan-directory] Path: "${normalizedPath}"`);
    console.log(`[scan-directory] Total scanned: ${scanResult.totalScanned}, Found: ${results.length}`);
    if (results.length > 0) {
      console.log(`[scan-directory] First 5 files:`, results.slice(0, 5).map(f => `${f.name} (${f.extension})`));
    }
    if (scanResult.errors.length > 0) {
      console.log(`[scan-directory] Errors:`, scanResult.errors.slice(0, 5));
    }

    // If includeNonBookFiles is true, also return files that don't match book extensions
    // (useful for when folders contain non-standard file types)
    let finalFiles = results;

    if (finalFiles.length === 0) {
      return NextResponse.json({
        files: [],
        totalFiles: 0,
        totalScanned: scanResult.totalScanned,
        errors: scanResult.errors,
        message: 'No book files found in the selected folder. Please make sure files have known extensions (PDF, EPUB, MOBI, etc.) or try selecting the folder directly from the browser.',
      });
    }

    return NextResponse.json({
      files: finalFiles,
      totalFiles: finalFiles.length,
      totalScanned: scanResult.totalScanned,
      errors: scanResult.errors.length > 0 ? scanResult.errors.slice(0, 10) : [],
    });
  } catch (error) {
    console.error('Error scanning directory:', error);
    return NextResponse.json(
      { error: 'Error scanning directory. Please verify the path is correct and you have access permissions.' },
      { status: 500 }
    );
  }
}
