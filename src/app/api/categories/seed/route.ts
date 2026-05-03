import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// All 34 literary categories with their subcategories
const CATEGORIES_DATA: { name: string; description: string; color: string; subcategories: string[] }[] = [
  {
    name: 'Ficción literaria',
    description: 'Obras de ficción con valor literario reconocido',
    color: '#E74C3C',
    subcategories: ['Realismo mágico', 'Realismo sucio', 'Ficción posmoderna', 'Ficción existencialista', 'Narrativa lírica o poética', 'Novela de formación (Bildungsroman)', 'Ficción epistolar', 'Metaficción'],
  },
  {
    name: 'Novela histórica',
    description: 'Ficción ambientada en épocas históricas',
    color: '#C0392B',
    subcategories: ['Antigüedad (Egipto, Grecia, Roma)', 'Edad Media', 'Renacimiento', 'Época colonial', 'Revolución francesa / Napoleón', 'Guerras mundiales (I y II)', 'Guerra Civil Española', 'Revolución mexicana / Rusa', 'Siglo XIX (Victoriana, Oeste americano)'],
  },
  {
    name: 'Ciencia ficción',
    description: 'Obras que exploran conceptos científicos y tecnológicos imaginarios',
    color: '#3498DB',
    subcategories: ['Ciberpunk', 'Steampunk', 'Biopunk', 'Space opera', 'Hard SF (alta dureza científica)', 'Soft SF (centrada en ciencias sociales)', 'Postapocalíptica / Distopía', 'Ficción climática (cli-fi)', 'Viajes en el tiempo', 'Universos paralelos', 'Militar', 'Primer contacto'],
  },
  {
    name: 'Fantasía',
    description: 'Obras que involucran elementos mágicos o sobrenaturales',
    color: '#9B59B6',
    subcategories: ['Alta fantasía (épica)', 'Baja fantasía', 'Fantasía urbana', 'Fantasía oscura', 'Grimdark', 'Fantasía romántica', 'Realismo mágico (solapa con ficción)', 'Fantasía histórica', 'Fantasía cómica', 'Fantasía de espada y brujería', 'Fantasía de hadas y mitos', 'LitRPG (literatura de rol)'],
  },
  {
    name: 'Terror / Horror',
    description: 'Obras diseñadas para provocar miedo y angustia',
    color: '#2C3E50',
    subcategories: ['Gótico', 'Terror psicológico', 'Body horror', 'Slasher (asesino en serie)', 'Terror cósmico (lovecraftiano)', 'Terror sobrenatural (fantasmas, demonios)', 'Terror de supervivencia', 'Splatterpunk (gore extremo)', 'Terror folclórico'],
  },
  {
    name: 'Misterio / Suspenso',
    description: 'Obras centradas en la resolución de enigmas y tensión narrativa',
    color: '#1ABC9C',
    subcategories: ['Whodunit (¿quién lo hizo?)', 'Cozy mystery (intriga amable)', 'Hardboiled (detective duro)', 'Noir', 'Thriller psicológico', 'Thriller legal', 'Thriller médico', 'Thriller tecnológico', 'Misterio histórico', 'Misterio de habitación cerrada'],
  },
  {
    name: 'Policíaco / Negro',
    description: 'Novelas de crimen y detectives',
    color: '#34495E',
    subcategories: ['Novela negra clásica', 'Policial procedimental', 'Policía científico (forense)', 'Novela de gánsteres', 'Policíaco juvenil', 'Policíaco cómico'],
  },
  {
    name: 'Romántica',
    description: 'Obras centradas en relaciones amorosas',
    color: '#E91E63',
    subcategories: ['Romántica contemporánea', 'Romántica histórica (Regencia, Victoriana, Medieval)', 'Romántica paranormal (vampiros, licántropos)', 'Romántica de época (siglo XX)', 'Romántica de suspense', 'Romántica erótica', 'New Adult (universitario, +18)', 'Romántica LGBT+', 'Romántica de viajes'],
  },
  {
    name: 'Aventuras',
    description: 'Obras de acción, exploración y viajes emocionantes',
    color: '#F39C12',
    subcategories: ['Aventuras marítimas (piratas, navegación)', 'Aventuras selváticas o de exploración', 'Aventuras bélicas', 'Aventuras de caza y tesoros', 'Aventuras pulp (estilo Indiana Jones)', 'Aventuras de supervivencia (naufragios, montaña)'],
  },
  {
    name: 'Juvenil / Young Adult (YA)',
    description: 'Ficción dirigida a lectores jóvenes y adolescentes',
    color: '#FF9800',
    subcategories: ['Fantasía juvenil', 'Distopía juvenil', 'Romance juvenil', 'Misterio / thriller juvenil', 'Realismo contemporáneo juvenil', 'Ciencia ficción juvenil', 'Coming of age (madurez)', 'Novela escolar / bullying'],
  },
  {
    name: 'Infantil',
    description: 'Libros para niños y lectores principiantes',
    color: '#4CAF50',
    subcategories: ['Álbum ilustrado (0-5 años)', 'Primeros lectores (5-7 años)', 'Novela infantil (8-12 años)', 'Fábulas y cuentos tradicionales', 'Poesía infantil', 'Teatro infantil', 'Libros interactivos / desplegables', 'Ciencia para niños'],
  },
  {
    name: 'Poesía',
    description: 'Obras en verso o prosa poética',
    color: '#00BCD4',
    subcategories: ['Lírica (oda, elegía, égloga)', 'Narrativa en verso', 'Poesía visual / caligrama', 'Haiku / tanka', 'Soneto', 'Verso libre', 'Prosa poética', 'Poesía de la experiencia', 'Poesía experimental (concreta, fonética)'],
  },
  {
    name: 'Teatro',
    description: 'Obras dramáticas para representación escénica',
    color: '#795548',
    subcategories: ['Tragedia', 'Comedia', 'Drama', 'Tragicomedia', 'Entremés / sainete', 'Teatro del absurdo', 'Monólogo', 'Ópera (libreto)', 'Teatro histórico', 'Teatro infantil'],
  },
  {
    name: 'Ensayo',
    description: 'Obras de reflexión, análisis y opinión sobre diversos temas',
    color: '#607D8B',
    subcategories: ['Ensayo filosófico', 'Ensayo literario', 'Ensayo político', 'Ensayo científico', 'Ensayo periodístico (crónica)', 'Ensayo autobiográfico', 'Ensayo religioso / espiritual', 'Ensayo feminista'],
  },
  {
    name: 'Biografía / Memorias',
    description: 'Obras que relatan vidas reales o experiencias personales',
    color: '#8D6E63',
    subcategories: ['Autobiografía', 'Memorias (temáticas: guerra, arte, viajes)', 'Biografía autorizada', 'Biografía no autorizada', 'Biografía colectiva', 'Diarios personales', 'Epistolario (cartas)'],
  },
  {
    name: 'Autoayuda',
    description: 'Libros de desarrollo personal y crecimiento',
    color: '#FFC107',
    subcategories: ['Desarrollo personal (autoestima, hábitos)', 'Inteligencia emocional', 'Finanzas personales (ahorro, inversión)', 'Crecimiento espiritual', 'Habilidades sociales (comunicación, asertividad)', 'Productividad y gestión del tiempo', 'Superación de adicciones o traumas', 'PNL (programación neurolingüística)'],
  },
  {
    name: 'Filosofía',
    description: 'Obras de pensamiento filosófico y reflexión',
    color: '#673AB7',
    subcategories: ['Ética / moral', 'Metafísica', 'Epistemología', 'Lógica', 'Estética', 'Filosofía política', 'Filosofía del lenguaje', 'Historia de la filosofía (presocráticos, medieval, moderna, contemporánea)', 'Filosofía oriental (budismo, taoísmo, confucianismo)'],
  },
  {
    name: 'Historia',
    description: 'Obras sobre eventos y procesos históricos',
    color: '#795548',
    subcategories: ['Historia universal', 'Historia antigua', 'Historia medieval', 'Historia moderna (s. XVI-XVIII)', 'Historia contemporánea', 'Historia regional (Europa, América, Asia, África)', 'Historia militar', 'Historia económica', 'Historia del arte', 'Historia de las religiones', 'Historiografía'],
  },
  {
    name: 'Ciencia (divulgación)',
    description: 'Libros de divulgación científica para público general',
    color: '#009688',
    subcategories: ['Física (cuántica, relatividad)', 'Astronomía y cosmología', 'Biología (evolución, genética)', 'Química', 'Neurociencia', 'Geología y paleontología', 'Climatología y cambio climático', 'Robótica e inteligencia artificial', 'Divulgación matemática'],
  },
  {
    name: 'Tecnología / Informática',
    description: 'Libros sobre tecnología, programación y sistemas',
    color: '#2196F3',
    subcategories: ['Programación (lenguajes, algoritmos)', 'Desarrollo web y móvil', 'Inteligencia artificial y machine learning', 'Ciberseguridad', 'Bases de datos', 'Redes y sistemas', 'Hardware y arquitectura de computadoras', 'Tecnología blockchain / criptomonedas', 'Linux / software libre'],
  },
  {
    name: 'Arte y fotografía',
    description: 'Libros sobre arte, técnicas artísticas y fotografía',
    color: '#E91E63',
    subcategories: ['Historia del arte', 'Técnicas pictóricas (óleo, acuarela, acrílico)', 'Dibujo y grabado', 'Escultura', 'Arquitectura', 'Fotografía de paisaje / retrato / callejera', 'Fotografía digital y edición', 'Teoría del color y composición'],
  },
  {
    name: 'Música',
    description: 'Libros sobre teoría, historia y práctica musical',
    color: '#9C27B0',
    subcategories: ['Teoría musical (solfeo, armonía)', 'Historia de la música (clásica, moderna)', 'Biografías de músicos', 'Composición y arreglos', 'Instrumentos (guitarra, piano, violín, etc.)', 'Géneros musicales (rock, jazz, electrónica, folk)', 'Musicología'],
  },
  {
    name: 'Cocina / Gastronomía',
    description: 'Libros de recetas, técnicas culinarias y cultura gastronómica',
    color: '#FF5722',
    subcategories: ['Cocina internacional (italiana, japonesa, mexicana…)', 'Repostería y panadería', 'Cocina saludable (vegana, sin gluten, baja en carbohidratos)', 'Cocina rápida / para principiantes', 'Cocina de autor / alta cocina', 'Bebidas (cócteles, vinos, cerveza)', 'Técnicas culinarias (sous-vide, fermentación)', 'Historia de la gastronomía'],
  },
  {
    name: 'Viajes',
    description: 'Guías, relatos y literatura de viajes',
    color: '#4CAF50',
    subcategories: ['Guías de viaje por países o ciudades', 'Relatos de viajes (literatura de viajes)', 'Viajes de aventura (trekking, expediciones)', 'Viajes gastronómicos', 'Viajes espirituales (camino de Santiago, peregrinaciones)', 'Viajes en familia', 'Fotografía de viajes'],
  },
  {
    name: 'Deportes',
    description: 'Libros sobre deportes, entrenamiento y biografías deportivas',
    color: '#FF9800',
    subcategories: ['Fútbol (tácticas, historia, biografías)', 'Baloncesto', 'Tenis', 'Deportes de combate (boxeo, artes marciales)', 'Deportes de montaña (escalada, alpinismo)', 'Running y triatlón', 'Deportes acuáticos (surf, vela)', 'Fitness y entrenamiento', 'Psicología deportiva'],
  },
  {
    name: 'Salud y bienestar',
    description: 'Libros sobre salud, nutrición y bienestar general',
    color: '#66BB6A',
    subcategories: ['Nutrición y dietética', 'Medicina preventiva', 'Enfermedades comunes (diabetes, hipertensión)', 'Salud mental (ansiedad, depresión)', 'Yoga y meditación', 'Sueño y descanso', 'Salud femenina / masculina', 'Envejecimiento saludable'],
  },
  {
    name: 'Psicología',
    description: 'Libros sobre teorías, investigaciones y aplicaciones psicológicas',
    color: '#AB47BC',
    subcategories: ['Psicología clínica', 'Psicología cognitiva', 'Psicología del desarrollo', 'Psicología social', 'Neuropsicología', 'Terapias (Cognitivo-conductual, Gestalt, psicoanálisis)', 'Psicología educativa', 'Psicología organizacional'],
  },
  {
    name: 'Religión / Espiritualidad',
    description: 'Libros sobre religiones, espiritualidad y creencias',
    color: '#78909C',
    subcategories: ['Cristianismo (teología, historia de la iglesia)', 'Judaísmo', 'Islam', 'Hinduismo', 'Budismo', 'Taoísmo', 'Espiritualidad New Age', 'Misticismo y esoterismo', 'Comparación de religiones'],
  },
  {
    name: 'Derecho',
    description: 'Libros sobre legislación, jurisprudencia y teoría legal',
    color: '#546E7A',
    subcategories: ['Derecho civil', 'Derecho penal', 'Derecho constitucional', 'Derecho laboral', 'Derecho mercantil', 'Derecho internacional', 'Derechos humanos', 'Filosofía del derecho', 'Jurisprudencia y casos prácticos'],
  },
  {
    name: 'Economía y negocios',
    description: 'Libros sobre economía, empresa y gestión',
    color: '#26A69A',
    subcategories: ['Microeconomía / Macroeconomía', 'Economía del desarrollo', 'Finanzas corporativas e inversión', 'Marketing y publicidad', 'Emprendimiento y startups', 'Liderazgo y gestión empresarial', 'Comercio internacional', 'Economía conductual', 'Historia económica'],
  },
  {
    name: 'Educación / Pedagogía',
    description: 'Libros sobre enseñanza, aprendizaje y pedagogía',
    color: '#42A5F5',
    subcategories: ['Psicología educativa', 'Didáctica general y por materias', 'Tecnología educativa (TIC)', 'Educación inclusiva y especial', 'Planificación curricular', 'Evaluación del aprendizaje', 'Pedagogía crítica (Freire, Montessori, Waldorf)', 'Educación infantil, primaria y secundaria', 'Formación docente'],
  },
  {
    name: 'Lingüística',
    description: 'Libros sobre el estudio científico del lenguaje',
    color: '#5C6BC0',
    subcategories: ['Fonética y fonología', 'Morfología', 'Sintaxis', 'Semántica', 'Pragmática', 'Sociolingüística', 'Psicolingüística', 'Adquisición del lenguaje', 'Lingüística histórica', 'Gramática normativa de lenguas específicas'],
  },
  {
    name: 'Cómics / Novela gráfica',
    description: 'Historietas, manga y novelas gráficas',
    color: '#EF5350',
    subcategories: ['Superhéroes (Marvel, DC, independientes)', 'Manga (shonen, seinen, shojo, josei, kodomo, gekiga)', 'Cómic europeo (franco-belga, italiano)', 'Novela gráfica autobiográfica', 'Novela gráfica histórica', 'Cómic de humor (tiras, humor adulto)', 'Cómic de terror / fantasía oscura', 'Webcómic', 'Cómic educativo / divulgativo'],
  },
  {
    name: 'Humor',
    description: 'Obras cómicas, satíricas y de entretenimiento',
    color: '#FFCA28',
    subcategories: ['Humor absurdo', 'Sátira política y social', 'Parodia', 'Chistes y monólogos', 'Humor negro', 'Humor costumbrista', 'Viñetas de humor gráfico', 'Libros de humor ingenioso (Wodehouse, Wilde, etc.)'],
  },
];

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove accents
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export async function POST() {
  try {
    let totalCreated = 0;
    let totalUpdated = 0;
    let subcategoriesCreated = 0;
    const results: { name: string; subcategories: string[]; status: string }[] = [];

    for (let i = 0; i < CATEGORIES_DATA.length; i++) {
      const catData = CATEGORIES_DATA[i];
      const slug = slugify(catData.name);

      // Find or create parent category
      let parent = await db.category.findFirst({
        where: {
          isPredefined: true,
          parentId: null,
          OR: [
            { name: catData.name },
            { slug: slug },
          ],
        },
      });

      if (!parent) {
        parent = await db.category.create({
          data: {
            name: catData.name,
            slug,
            description: catData.description,
            color: catData.color,
            order: i,
            isPredefined: true,
          },
        });
        totalCreated++;
        results.push({ name: catData.name, subcategories: [], status: 'created' });
      } else {
        // Update slug and other fields if missing/wrong
        const needsUpdate = parent.slug !== slug || parent.description !== catData.description || parent.order !== i;
        if (needsUpdate) {
          await db.category.update({
            where: { id: parent.id },
            data: { slug, description: catData.description, order: i, isPredefined: true },
          });
          totalUpdated++;
        }
        results.push({ name: catData.name, subcategories: [], status: 'existing' });
      }

      // Create missing subcategories
      const existingSubs = await db.category.findMany({
        where: { parentId: parent.id },
        select: { name: true },
      });
      const existingSubNames = new Set(existingSubs.map(s => s.name));

      for (let j = 0; j < catData.subcategories.length; j++) {
        const subName = catData.subcategories[j];
        if (existingSubNames.has(subName)) continue; // already exists

        const subSlug = `${slug}-${slugify(subName)}-${j}`;

        try {
          await db.category.create({
            data: {
              name: subName,
              slug: subSlug,
              description: `Subcategoría de ${catData.name}`,
              color: catData.color,
              order: j,
              isPredefined: true,
              parentId: parent.id,
            },
          });
          subcategoriesCreated++;
          results[results.length - 1].subcategories.push(subName);
        } catch (err) {
          console.warn(`[seed] Skipping subcategory "${subName}":`, err);
        }
      }
    }

    const total = totalCreated + totalUpdated + subcategoriesCreated;
    return NextResponse.json({
      message: total > 0
        ? `Seed completado: ${totalCreated} creadas, ${totalUpdated} actualizadas, ${subcategoriesCreated} subcategorías creadas`
        : 'Todo está al día. No se necesitó ninguna actualización.',
      count: total,
      parentsCreated: totalCreated,
      parentsUpdated: totalUpdated,
      subcategoriesCreated,
      results,
    });
  } catch (error) {
    console.error('[categories/seed] Error:', error);
    return NextResponse.json({ error: 'Error creating predefined categories' }, { status: 500 });
  }
}

// GET endpoint to check seed status
export async function GET() {
  try {
    const count = await db.category.count({ where: { isPredefined: true } });
    const parents = await db.category.findMany({
      where: { isPredefined: true, parentId: null },
      include: { subcategories: { orderBy: { order: 'asc' } } },
      orderBy: { order: 'asc' },
    });

    return NextResponse.json({
      seeded: count > 0,
      totalCategories: count,
      mainCategories: parents.length,
      categories: parents.map(p => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        color: p.color,
        subcategoriesCount: p.subcategories.length,
        subcategories: p.subcategories.map(s => ({ id: s.id, name: s.name, slug: s.slug })),
      })),
    });
  } catch (error) {
    return NextResponse.json({ error: 'Error querying categories' }, { status: 500 });
  }
}
