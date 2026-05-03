import { db } from '@/lib/db';
import { NextResponse } from 'next/server';
import type { Category } from '@prisma/client';

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

function normalizeText(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
}

function findBestCategory(
  aiCategory: string,
  categories: Category[],
): Category | null {
  if (!aiCategory) return null;
  const catNorm = normalizeText(aiCategory);

  for (const cat of categories) {
    if (normalizeText(cat.name) === catNorm) return cat;
  }

  for (const cat of categories) {
    const keyNorm = normalizeText(cat.name);
    if (keyNorm.length >= 4 && (catNorm.includes(keyNorm) || keyNorm.includes(catNorm))) {
      return cat;
    }
  }

  const searchParts = catNorm.split(' ').filter(w => w.length > 2);
  let bestMatch: Category | null = null;
  let bestScore = 0;

  for (const cat of categories) {
    const targetNorm = normalizeText(cat.name);
    const targetParts = targetNorm.split(' ').filter(w => w.length > 2);
    let score = 0;

    for (const sp of searchParts) {
      for (const tp of targetParts) {
        if (sp === tp) score += 4;
        else if (sp.includes(tp) || tp.includes(sp)) score += 2;
      }
    }
    if (searchParts.some(sp => targetNorm.includes(sp))) score += 3;
    if (score > bestScore && score >= 3) {
      bestScore = score;
      bestMatch = cat;
    }
  }

  return bestMatch;
}

// ─── Keyword-based categorization (offline fallback) ─────────
const KEYWORD_MAP: Record<string, string[]> = {
  'Ficción literaria': ['novela', 'cuento', 'relato', 'narrativa', 'ficcion', 'literatura', ' premio', 'pulitzer', 'nobel', 'nacional'],
  'Novela histórica': ['historica', 'historico', 'historia', 'edad media', 'renacimiento', 'guerra', 'revolucion', 'colonial', 'imperio', 'rey', 'reina', 'emperador', 'conquista', 'antiguo', 'antigua', 'siglo'],
  'Ciencia ficción': ['ciencia ficcion', 'scifi', 'sci-fi', 'futuro', 'robot', 'androide', 'espacio', 'galaxia', 'planeta', 'nave', 'ciberpunk', 'dystopia', 'distopia', 'inteligencia artificial', 'ia', 'alien', 'extraterrestre', 'mars', 'marciano', 'halo', 'star', 'trek', 'wars', 'neuromante', 'fundacion', 'asimov', 'clarke', 'dick', 'herbert', 'gibson', 'stephenson', 'le guin'],
  'Fantasía': ['fantasia', 'dragon', 'magia', 'hechizo', 'brujo', 'elfo', 'enano', 'hobbit', 'orco', 'espada', 'rey mago', 'dungeon', 'quest', 'tolkien', 'rowling', 'sandon', 'geralt', 'mundial', 'narnia', 'peter pan', 'neverending', 'game of thrones', 'juego de tronos', 'george rr martin'],
  'Terror / Horror': ['terror', 'horror', 'miedo', 'vampiro', 'hombre lobo', 'licantropo', 'fantasma', 'poseido', 'demonio', 'bram stoker', 'poe', 'lovecraft', 'king', 'stephen king', 'shining', 'it ', 'cemetario', 'exorcista', 'saw', 'noche', 'pesadilla', 'screamer', 'slasher'],
  'Misterio / Suspenso': ['misterio', 'suspenso', 'thriller', 'asesinato', 'detective', 'investigacion', 'clue', 'enigma', 'sospechoso', 'sherlock', 'holmes', 'poirot', 'christie', 'conan doyle', 'agatha', 'gillan flynn', 'girl on the train'],
  'Policíaco / Negro': ['policia', 'policial', 'crimen', 'criminal', 'noir', 'mafia', 'gandster', 'narco', 'secuestro', 'fbi', 'interpol', 'homicidio', 'negro'],
  'Romántica': ['romance', 'romantico', 'amor', 'amoroso', 'corazon', 'beso', 'pareja', 'novio', 'novia', 'boda', 'casamiento', 'passion', 'nicholas sparks', 'jane austen', 'orgullo y prejuicio', 'pride and prejudice', 'love'],
  'Aventuras': ['aventura', 'exploracion', 'tesoro', 'pirata', 'indiana jones', 'safari', 'expedicion', 'montana', 'supervivencia', 'naufragio', 'robinson', 'odisea', 'viaje'],
  'Juvenil / Young Adult (YA)': ['young adult', 'juvenile', 'hunger games', 'juegos del hambre', 'divergente', 'maze runner', 'percy jackson', 'twilight', 'crepusculo', 'teen', 'colegio', 'escuela secundaria', 'adolescente', 'vampire diaries'],
  'Infantil': ['infantil', 'nino', 'niño', 'pequeno', 'pequeño', 'cuento de hadas', 'hada', 'princesa', 'principe', 'dr. seuss', 'beatrix potter', 'grimm', 'pinocho', 'peter pan', 'winnie'],
  'Poesía': ['poesia', 'poema', 'verso', 'soneto', 'rima', 'ode', 'elegia', 'haiku', 'bard', 'lorca', 'neruda', 'machado', 'quinto', 'becquer', 'octavio paz'],
  'Teatro': ['teatro', 'obra', 'drama', 'comedia', 'tragedia', 'tragicomedia', 'shakespeare', 'hamlet', 'romeo', 'julieta', 'monologo', 'actuacion', 'escena'],
  'Ensayo': ['ensayo', 'reflexion', 'analisis', 'opinion', 'critica', 'filosofico', 'periodistico', 'sartre', 'montaigne', 'unamuno', 'ortega'],
  'Biografía / Memorias': ['biografia', 'memorias', 'autobiografia', 'diario', 'vida de', 'historia de vida', 'relato personal', 'cartas', 'epistolario'],
  'Autoayuda': ['autoayuda', 'superacion', 'motivacion', 'productividad', 'habitos', 'mindfulness', 'inteligencia emocional', 'finanzas personales', 'dale carnegie', 'stephen covey', 'james clear', 'atomic habits'],
  'Filosofía': ['filosofia', 'filosofo', 'etica', 'moral', 'metafisica', 'epistemologia', 'logica', 'existencialismo', 'platon', 'aristoteles', 'kant', 'hegel', 'nietzsche', 'wittgenstein', 'socrates'],
  'Historia': ['historia', 'civilizacion', 'imperio', 'revolucion', 'guerra mundial', 'batalla', 'tratado', 'conquista', 'cronica', 'siglo', 'edad', 'prehistoria', 'antiguedad'],
  'Ciencia (divulgación)': ['ciencia', 'fisica', 'quimica', 'biologia', 'matematica', 'astronomia', 'cosmologia', 'evolucion', 'genetica', 'neurociencia', 'paleontologia', 'clima', 'divulgacion', 'carl sagan', 'hawking', 'darwin', 'einstein', 'feynman'],
  'Tecnología / Informática': ['programacion', 'codigo', 'software', 'hardware', 'algoritmo', 'base de datos', 'inteligencia artificial', 'machine learning', 'web', 'app', 'linux', 'python', 'javascript', 'ciberseguridad', 'blockchain', 'redes', 'servidor', 'api'],
  'Arte y fotografía': ['arte', 'pintura', 'escultura', 'fotografia', 'dibujo', 'musica', 'diseño', 'arquitectura', 'renacimiento artistico', 'impresionismo', 'picasso', 'dali', 'monet', 'van gogh'],
  'Música': ['musica', 'partitura', 'guitarra', 'piano', 'violonchelo', 'canto', 'compositor', 'beethoven', 'mozart', 'bach', 'rock', 'jazz', 'blues', 'clasica'],
  'Cocina / Gastronomía': ['cocina', 'receta', 'gastronomia', 'chef', 'reposteria', 'panaderia', 'ingredientes', 'menu', 'postre', 'saludable', 'vegano', 'vegetariano'],
  'Viajes': ['viaje', 'guia de viaje', 'turismo', 'itinerario', 'destino', 'explorador', 'mapa', 'lonely planet', 'backpacker', 'mochilero'],
  'Deportes': ['deporte', 'futbol', 'baloncesto', 'tenis', 'boxeo', 'natacion', 'atletismo', 'gimnasio', 'fitness', 'entrenamiento', 'maraton', 'ciclismo', 'surf'],
  'Salud y bienestar': ['salud', 'medicina', 'nutricion', 'dieta', 'enfermedad', 'terapia', 'psicologia', 'yoga', 'meditacion', 'bienestar', 'ansiedad', 'depresion', 'sueño'],
  'Psicología': ['psicologia', 'psicologo', 'conducta', 'mente', 'cerebro', 'terapia', 'freud', 'jung', 'skinner', 'piaget', 'cognitiva', 'conductual'],
  'Religión / Espiritualidad': ['religion', 'espiritualidad', 'dios', 'iglesia', 'biblia', 'coran', 'torah', 'budismo', 'cristianismo', 'islam', 'hinduismo', 'meditacion', 'oracion', 'santo', 'santa'],
  'Derecho': ['derecho', 'ley', 'leyes', 'constitucion', 'codigo', 'jurisprudencia', 'tribunal', 'juicio', 'abogado', 'legal', 'penal', 'civil', 'laboral'],
  'Economía y negocios': ['economia', 'negocio', 'empresa', 'emprendimiento', 'startup', 'marketing', 'inversion', 'bolsa', 'finanzas', 'liderazgo', 'management', 'gerencia', 'macroeconomia', 'microeconomia'],
  'Educación / Pedagogía': ['educacion', 'pedagogia', 'ensenanza', 'aprendizaje', 'escuela', 'universidad', 'profesor', 'maestro', 'didactica', 'curriculo', 'montessori', 'freire'],
  'Lingüística': ['linguistica', 'idioma', 'lengua', 'gramatica', 'diccionario', 'traduccion', 'semantica', 'sintaxis', 'fonetica', 'vocabulario', 'aprender idioma', 'español', 'ingles', 'frances'],
  'Cómics / Novela gráfica': ['comic', 'manga', 'novela grafica', 'superheroe', 'marvel', 'dc comics', 'batman', 'spiderman', 'asterix', 'tintin', 'akira', 'one piece', 'dragon ball', 'naruto'],
  'Humor': ['humor', 'chiste', 'comedia', 'parodia', 'satira', 'ironia', 'wilde', 'chaplin', 'monologo', 'stand-up'],
};

function categorizeByKeywords(bookTitle: string, bookAuthor: string, bookDescription: string, categories: Category[]): Category | null {
  const combined = `${bookTitle} ${bookAuthor} ${bookDescription}`.toLowerCase();
  const combinedNorm = normalizeText(combined);

  let bestMatch: Category | null = null;
  let bestScore = 0;

  for (const cat of categories) {
    const keywords = KEYWORD_MAP[cat.name];
    if (!keywords) continue;

    let score = 0;
    for (const kw of keywords) {
      const kwNorm = normalizeText(kw);
      // Check title first (higher weight)
      const titleNorm = normalizeText(bookTitle);
      if (titleNorm.includes(kwNorm) || kwNorm.includes(titleNorm)) {
        score += 5;
      }
      // Check author (medium weight)
      const authorNorm = normalizeText(bookAuthor);
      if (authorNorm.includes(kwNorm) || kwNorm.includes(authorNorm)) {
        score += 4;
      }
      // Check combined text
      if (combinedNorm.includes(kwNorm)) {
        score += 2;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = cat;
    }
  }

  return bestScore >= 3 ? bestMatch : null;
}

export async function POST() {
  try {
    // 1. Get uncategorized books
    const uncategorized = await db.book.findMany({
      where: { categoryId: null },
      orderBy: { createdAt: 'desc' },
    });

    if (uncategorized.length === 0) {
      return NextResponse.json({
        categorized: 0,
        total: 0,
        message: 'Todos los libros ya tienen categoría asignada',
      });
    }

    // 2. Get parent categories for matching
    const categories = await db.category.findMany({
      where: { isPredefined: true, parentId: null },
      orderBy: { order: 'asc' },
    });

    if (categories.length === 0) {
      return NextResponse.json({
        categorized: 0,
        total: uncategorized.length,
        message: 'No hay categorías disponibles. Se necesita al menos una categoría.',
      });
    }

    let categorized = 0;
    let method = 'none';
    const results: { bookId: string; bookTitle: string; categoryName: string }[] = [];

    // 3. First pass: categorize by keywords (fast, offline)
    for (const book of uncategorized) {
      const match = categorizeByKeywords(
        book.title,
        book.author || '',
        book.description || '',
        categories,
      );
      if (match) {
        await db.book.update({
          where: { id: book.id },
          data: { categoryId: match.id },
        });
        categorized++;
        results.push({ bookId: book.id, bookTitle: book.title, categoryName: match.name });
      }
    }

    if (categorized > 0) {
      method = 'keywords';
    }

    // 4. Second pass: try AI for remaining books (optional, best-effort)
    const remaining = uncategorized.filter(b => !results.some(r => r.bookId === b.id));
    if (remaining.length > 0) {
      try {
        const categoryList = categories.map(c => c.name).join(', ');
        // Dynamic import with safety - don't crash if SDK unavailable
        let client: any = null;
        try {
          const sdk = await import('z-ai-web-dev-sdk');
          const ZAIDefault = sdk.default;
          client = await withTimeout(ZAIDefault.create(), 3000);
        } catch {
          console.warn('[categorize-all] SDK not available, skipping AI');
        }

        if (client) {
          const batchList = remaining.map((b, idx) => {
            const desc = (b.description || '').substring(0, 150);
            return `${idx + 1}. "${b.title}" por ${b.author || 'Desconocido'}${desc ? ` | ${desc}` : ''}`;
          }).join('\n');

          const aiResult = await withTimeout(
            client.chat.completions.create({
              messages: [
                {
                  role: 'system',
                  content: `Eres un bibliotecario experto. Clasifica cada libro en UNA de estas categorías.\n\nCATEGORÍAS DISPONIBLES:\n${categoryList}\n\nResponde SOLO con un JSON array: [{"index": N, "category": "Nombre exacto"}]`,
                },
                { role: 'user', content: `Clasifica estos libros:\n${batchList}` },
              ],
            }),
            15000,
          );

          if (aiResult) {
            const content = aiResult.choices?.[0]?.message?.content || '';
            const jsonMatch = content.match(/\[[\s\S]*\]/);
            if (jsonMatch) {
              try {
                const parsed = JSON.parse(jsonMatch[0]) as Array<{ index: number; category: string }>;
                for (const item of parsed) {
                  const bookIdx = item.index - 1;
                  if (bookIdx >= 0 && bookIdx < remaining.length) {
                    const book = remaining[bookIdx];
                    const match = findBestCategory(item.category, categories);
                    if (match) {
                      await db.book.update({ where: { id: book.id }, data: { categoryId: match.id } });
                      categorized++;
                      results.push({ bookId: book.id, bookTitle: book.title, categoryName: match.name });
                    }
                  }
                }
              } catch (e) {
                console.error('[categorize-all] AI JSON parse error:', e);
              }
            }
          }
          if (method === 'none') method = 'ai';
          else method = 'hybrid';
        }
      } catch (error) {
        console.warn('[categorize-all] AI unavailable:', error instanceof Error ? error.message : error);
      }
    }

    const methodLabel: Record<string, string> = {
      ai: 'IA (inteligencia artificial)',
      keywords: 'Análisis de palabras clave',
      hybrid: 'IA + palabras clave',
      none: 'Ninguno',
    };

    return NextResponse.json({
      categorized,
      total: uncategorized.length,
      uncategorizedRemaining: uncategorized.length - categorized,
      results,
      method,
      methodLabel: methodLabel[method],
      message: categorized === 0
        ? 'No se pudo categorizar automáticamente. Los libros no coinciden con ninguna categoría.'
        : `${categorized} de ${uncategorized.length} libros categorizados (${methodLabel[method]})`,
    });
  } catch (error) {
    console.error('[categorize-all] Error:', error);
    return NextResponse.json({ error: 'Error al categorizar libros' }, { status: 500 });
  }
}
