import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

const AI_TIMEOUT_MS = 15000; // 15 seconds timeout for each AI call

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

export async function POST(request: NextRequest) {
  try {
    const { topic, lang } = await request.json();

    if (!topic || typeof topic !== 'string') {
      return NextResponse.json({ error: 'Search topic is required' }, { status: 400 });
    }

    const isSpanish = lang === 'es';
    const words = topic.toLowerCase().split(/\s+/).filter(w => w.length >= 2);

    // ─── Phase 1: Quick text pre-filter ────────────────────────
    let textResults: Awaited<ReturnType<typeof db.book.findMany>> = [];

    if (words.length > 0) {
      const fieldOr = (w: string) => [
        { title: { contains: w } },
        { author: { contains: w } },
        { description: { contains: w } },
        { isbn: { contains: w } },
        { publisher: { contains: w } },
        { notes: { contains: w } },
      ];

      const preFilter: Record<string, unknown> = words.length === 1
        ? { OR: fieldOr(words[0]) }
        : { AND: words.map(w => ({ OR: fieldOr(w) })) };

      textResults = await db.book.findMany({
        where: preFilter,
        include: {
          category: true,
          tags: { include: { tag: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 60,
      });
    }

    // ─── Phase 2: Decide scope ─────────────────────────────────
    const isVagueQuery = words.length <= 1 || topic.length < 15;
    const booksToAnalyze = (textResults.length >= 5 && !isVagueQuery)
      ? textResults
      : await db.book.findMany({
          include: {
            category: true,
            tags: { include: { tag: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 300,
        });

    if (booksToAnalyze.length === 0) {
      return NextResponse.json({
        results: [],
        topic,
        expandedTopics: [],
        totalMatched: 0,
        totalScanned: 0,
        aiUsed: false,
        message: isSpanish ? 'No hay libros en la biblioteca' : 'No books in the library',
      });
    }

    // ─── Try AI phases (graceful degradation) ──────────────────
    let aiAvailable = false;
    let expandedTopics: string[] = [topic];
    let matchedBooks = textResults;

    try {
      // ─── Phase 3: AI-powered semantic analysis ───────────────
      const ZAIDefault = (await import('z-ai-web-dev-sdk')).default;
      const client = await withTimeout(ZAIDefault.create(), 5000);

      if (!client) {
        console.warn('[search-topic] AI SDK init timed out, using text-only search');
      } else {
        const bookList = booksToAnalyze.map((b, i) => ({
          i,
          t: b.title,
          a: b.author,
          d: (b.description || '').substring(0, 300),
          n: (b.notes || '').substring(0, 200),
          tg: b.tags.map(t => t.tag.name),
          c: b.category?.name || '',
          f: b.format || '',
          y: b.yearPublished || null,
          p: b.publisher || '',
        }));

        // Phase 3: Query expansion
        const expansionResult = await withTimeout(
          client.chat.completions.create({
            messages: [
              {
                role: 'assistant',
                content: isSpanish
                  ? `Eres un experto en bibliotecología. EXPANDE la búsqueda del usuario en 8-15 términos relacionados (sinónimos, temas, conceptos afines). Responde SOLO con un JSON array de strings.`
                  : `You are a library science expert. EXPAND the user's search into 8-15 related terms (synonyms, topics, concepts). Respond ONLY with a JSON array of strings.`
              },
              { role: 'user', content: `"${topic}"` }
            ],
          }),
          AI_TIMEOUT_MS
        );

        if (expansionResult) {
          try {
            const raw = expansionResult.choices?.[0]?.message?.content || '';
            const m = raw.match(/\[[\s\S]*\]/);
            if (m) {
              const parsed = JSON.parse(m[0].replace(/,\s*]/g, ']').replace(/,\s*}/g, '}'));
              if (Array.isArray(parsed)) expandedTopics = [topic, ...parsed.map(String)];
            }
          } catch { /* keep original */ }
        }

        // Phase 4: AI relevance ranking (chunked)
        const chunks: typeof bookList[] = [];
        for (let i = 0; i < bookList.length; i += 60) chunks.push(bookList.slice(i, i + 60));

        const allResults: Array<{ bookIndex: number; relevance: number; reason: string }> = [];

        const sysPrompt = isSpanish
          ? `Eres un bibliotecario experto. Busca libros sobre: "${topic}" (temas expandidos: ${expandedTopics.join(', ')}).
Sé GENEROSO. Incluye cualquier libro con conexión temática (título, autor, descripción, categoría).
Criterios: 9-10 directo, 7-8 fuerte, 5-6 moderado, 3-4 débil. Mínimo: 3.
LA BIBLIOTECA PUEDE ESTAR EN VARIOS IDIOMAS.
Responde SOLO con JSON array: [{"bookIndex":N,"relevance":N,"reason":"explicación"}]`
          : `You are an expert librarian. Find books about: "${topic}" (expanded: ${expandedTopics.join(', ')}).
Be GENEROUS. Include any book with thematic connection (title, author, description, category).
Criteria: 9-10 direct, 7-8 strong, 5-6 moderate, 3-4 weak. Minimum: 3.
THE LIBRARY MAY BE IN MULTIPLE LANGUAGES.
Respond ONLY with JSON array: [{"bookIndex":N,"relevance":N,"reason":"explanation"}]`;

        for (const chunk of chunks) {
          try {
            const result = await withTimeout(
              client.chat.completions.create({
                messages: [
                  { role: 'assistant', content: sysPrompt },
                  { role: 'user', content: `Books: ${JSON.stringify(chunk)}` }
                ],
              }),
              AI_TIMEOUT_MS
            );

            if (!result) continue;

            const content = result.choices?.[0]?.message?.content || '';
            const jm = content.match(/\[[\s\S]*\]/);
            if (jm) {
              const cleaned = jm[0].replace(/,\s*}/g, '}').replace(/,\s*]/g, ']').replace(/[\x00-\x1F\x7F]/g, '');
              const parsed = JSON.parse(cleaned);
              if (Array.isArray(parsed)) allResults.push(...parsed);
            }
          } catch (e) {
            console.error('[search-topic] Chunk parse error:', e);
          }
        }

        // Phase 5: Deduplicate and rank
        if (allResults.length > 0) {
          const seen = new Set<number>();
          const unique = allResults.filter(r => !seen.has(r.bookIndex) && seen.add(r.bookIndex) && r.relevance >= 3);
          unique.sort((a, b) => b.relevance - a.relevance);

          matchedBooks = unique.slice(0, 50)
            .map(r => {
              const book = booksToAnalyze[r.bookIndex];
              return book ? { ...book, relevance: r.relevance, relevanceReason: r.reason } : null;
            })
            .filter(Boolean) as typeof textResults;

          aiAvailable = true;
        }
      }
    } catch (error) {
      console.warn('[search-topic] AI unavailable, falling back to text search:', error instanceof Error ? error.message : error);
    }

    // Fallback: if AI wasn't used or produced no results, use text pre-filter
    if (!aiAvailable && textResults.length > 0) {
      matchedBooks = textResults;
    }

    return NextResponse.json({
      results: matchedBooks,
      topic,
      expandedTopics,
      totalMatched: matchedBooks.length,
      totalScanned: booksToAnalyze.length,
      aiUsed: aiAvailable,
      ...(aiAvailable ? {} : {
        message: isSpanish
          ? '⚠️ Búsqueda por texto únicamente (servicio IA no disponible). Los resultados se basan en coincidencias literales de palabras.'
          : '⚠️ Text-only search (AI service unavailable). Results are based on literal word matches.'
      }),
    });
  } catch (error) {
    console.error('Error searching by topic:', error);
    return NextResponse.json({ error: 'Error searching by topic' }, { status: 500 });
  }
}
