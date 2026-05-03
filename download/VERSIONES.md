# Versiones — Mi Biblioteca

## v004 (2026-04-26)
- **Corrección crítica de título/autor en audiolibros**:
  - Para "44 - UBIK - Philip K Dick - 1969" → antes: título="Chapter 17", autor="UBIK"
  - Ahora: título="UBIK", autor="Philip K. Dick" ✓
  - Nuevo `extractFromText()`: maneja patrones "N - TÍTULO - AUTOR - AÑO"
  - Nuevo `countTitleWords()`: distingue títulos (con "the", "of") de nombres de autor
- **`extractBookInfo()` prioriza carpeta sobre archivo**:
  - Si el archivo es track-like (empieza con número, "Chapter X", etc.) → SIEMPRE usa el nombre de la carpeta
  - Solo usa contenido del archivo si es descriptivo (no es track)
- **Chapter Merging post-scan**: 
  - nuevo paso que agrupa libros con títulos tipo "Chapter 17", "Chapter 18" del mismo autor y carpeta
  - Los mergea en 1 solo libro con todos los fragmentos
  - Corrige automáticamente el título y autor usando el nombre de la carpeta
- **Linter: 0 errores**

## v003 (2026-04-26)
- **Filtro de calidad corregido**: Phase 2 (Open Library) ahora acepta libros con título + autor (descripción opcional)
  - Antes: requería título + autor + descripción → descartaba ~17 libros
  - Ahora: acepta con título + autor → Phase 4 enriquece las descripciones faltantes
- **Phase 3 (AI fallback) habilitada**: libros que Open Library no encuentra van a AI
  - Procesa en lotes de 5 archivos
  - Genera título, autor, descripción, categoría, tags para cada libro
  - Fallback mecánico si AI falla
- **Phase 4 (AI Description Enrichment)**: enriquece descripciones vacías/malas
  - Procesa en lotes de 15 libros
  - Filtra descripciones tipo "Libro escaneado" o URLs
  - Genera descripciones temáticas de 2-3 frases
- **Deduplicación inteligente post-scan**: 
  - Mismo libro en múltiples colecciones → 1 entrada, locations mergeadas con |||
  - Indicadores de parte (CD/Vol/Part/Disco) → entradas separadas con etiqueta
  - Sistema de scoring: elige la entrada más completa como primaria
- **BookCard rediseñado como ficha individual**: badge de formato, categoría, tags, año, idioma, rating, páginas
- **BookDetailView como ficha completa**: metadata grid, descripción completa, ubicación de archivo con copiar

## v002 (2024-04-26)
- **Numeración inteligente de partes**: solo cuando hay indicadores explícitos en la ruta
  - Detecta: CD, Disco, Disc, Part, Parte, Vol, Volumen + número
  - Ejemplo: `Jurassic Park (CD 01)`, `Jurassic Park (Disco 02)`
  - NO numera copias duplicadas sin indicador (ej: mismo libro en distintas colecciones)
  - Se ejecuta DESPUÉS de todas las fases de lookup → no interfiere con Open Library/AI
- **Botón "Numerar duplicados"** en My Books
  - Endpoint `/api/books/renumber` con misma lógica inteligente
  - Limpia numeración previa si se re-ejecuta
  - Reporta cuántos numeró y cuántos omitió

## v001 (2024-04-24)
- Baseline: includes all work from previous sessions
- FormatBadge con iconos (Headphones/FileText/BookMarked) en todas las vistas
- CategoriesView rediseñada: libros agrupados por categoría con acordeones
- Fragment grouping: agrupa TODOS los archivos de audio en la misma carpeta
- Limpieza de títulos: elimina números de track/capítulo
- Topic Search: búsqueda por tags, categorías y palabras en descripción
- Scanner simplificado: solo ruta de carpeta
- Inglés por defecto, i18n ES + EN completo
