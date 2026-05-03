// ─── Internationalization (i18n) System ───────────────────────
// Bilingual support: Spanish (es) and English (en)

export type Language = 'es' | 'en';

export interface Translations {
  // ─── Navigation ───
  nav: {
    dashboard: string;
    myBooks: string;
    scan: string;
    topicSearch: string;
    categories: string;
  };
  // ─── Header ───
  header: {
    title: string;
    addBook: string;
  };
  // ─── Footer ───
  footer: {
    text: string;
  };
  // ─── Dashboard ───
  dashboard: {
    totalBooks: string;
    read: string;
    readingProgress: string;
    authors: string;
    totalPages: string;
    readingStatus: string;
    byFormat: string;
    noDataYet: string;
    categories: string;
    addCategoriesHint: string;
    recentlyAdded: string;
    addFirstBookHint: string;
    errorStats: string;
  };
  // ─── Book Card ───
  book: {
    pages: string;
    bookFound: string;
    booksFound: string;
    unknownAuthor: string;
  };
  // ─── Books View ───
  books: {
    searchPlaceholder: string;
    filters: string;
    filterBooks: string;
    category: string;
    allCategories: string;
    all: string;
    status: string;
    allStatuses: string;
    sortBy: string;
    dateAdded: string;
    title: string;
    author: string;
    year: string;
    rating: string;
    ascending: string;
    descending: string;
    clearFilters: string;
    noBooks: string;
    noBooksFiltered: string;
    noBooksEmpty: string;
    addFirstBook: string;
    errorLoading: string;
    deleted: string;
    errorDeleting: string;
  };
  // ─── Status / Format / Language Labels ───
  labels: {
    notRead: string;
    reading: string;
    read: string;
    favorite: string;
    physical: string;
    digital: string;
    audiobook: string;
    spanish: string;
    english: string;
    french: string;
    portuguese: string;
    german: string;
    italian: string;
    other: string;
    noRating: string;
    star: string;
    stars: string;
    noCategory: string;
  };
  // ─── Book Dialog ───
  bookDialog: {
    editBook: string;
    addNewBook: string;
    identifyWithAI: string;
    identifyDescription: string;
    analyzing: string;
    uploadCover: string;
    analyzingImage: string;
    titleLabel: string;
    titlePlaceholder: string;
    authorLabel: string;
    authorPlaceholder: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    isbnLabel: string;
    publisherLabel: string;
    publisherPlaceholder: string;
    yearLabel: string;
    pagesLabel: string;
    languageLabel: string;
    formatLabel: string;
    statusLabel: string;
    ratingLabel: string;
    categoryLabel: string;
    coverUrlLabel: string;
    locationLabel: string;
    locationPlaceholder: string;
    tagsLabel: string;
    tagsPlaceholder: string;
    notesLabel: string;
    notesPlaceholder: string;
    cancel: string;
    saving: string;
    updateBook: string;
    createBook: string;
    titleAuthorRequired: string;
    bookIdentified: string;
    bookUpdateSuccess: string;
    bookCreateSuccess: string;
    errorSaving: string;
    errorProcessingImage: string;
    errorIdentifying: string;
  };
  // ─── Book Detail ───
  bookDetail: {
    backToBooks: string;
    edit: string;
    bookNotFound: string;
    errorLoading: string;
    confirmDelete: string;
    deleted: string;
    errorDeleting: string;
    description: string;
    personalNotes: string;
    tags: string;
    location: string;
    isbn: string;
    language: string;
    format: string;
    pages: string;
    year: string;
    publisher: string;
    category: string;
  };
  // ─── Categories ───
  categoriesView: {
    title: string;
    description: string;
    newCategory: string;
    editCategory: string;
    nameLabel: string;
    namePlaceholder: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    colorLabel: string;
    cancel: string;
    update: string;
    create: string;
    noCategories: string;
    noCategoriesHint: string;
    book: string;
    books: string;
    errorLoading: string;
    updated: string;
    created: string;
    errorSaving: string;
    confirmDelete: string;
    deleted: string;
    errorDeleting: string;
    viewBooks: string;
    hideBooks: string;
    uncategorized: string;
    uncategorizedDesc: string;
    showAll: string;
    showingNBooks: string;
    noBooksInCategory: string;
    autoCategorize: string;
    autoCategorizing: string;
    autoCategorizeSuccess: string;
    autoCategorizeNoBooks: string;
    autoCategorizeError: string;
    assignBook: string;
    assignBookTitle: string;
    assignBookDesc: string;
    assignBookSearch: string;
    noUncategorizedBooks: string;
    bookAssigned: string;
    errorAssigningBook: string;
    subcategories: string;
    predefined: string;
    custom: string;
    uncategorizedCount: string;
    sortByCount: string;
    sortByName: string;
    sortByRecent: string;
    collapse: string;
    expand: string;
    removeBook: string;
    bookRemoved: string;
    errorRemovingBook: string;
    loadPredefined: string;
    loadingPredefined: string;
    predefinedLoaded: string;
    predefinedLoadError: string;
  };
  // ─── Scanner ───
  scanner: {
    pageTitle: string;
    pageDescription: string;
    howItWorks: string;
    step1Title: string;
    step1Desc: string;
    step2Title: string;
    step2Desc: string;
    step3Title: string;
    step3Desc: string;
    step4Title: string;
    step4Desc: string;
    tabPath: string;
    tabPathShort: string;
    tabFolder: string;
    tabFolderShort: string;
    tabFiles: string;
    tabFilesShort: string;
    methodPathTitle: string;
    methodPathDesc: string;
    pathLabel: string;
    pathPlaceholder: string;
    scanButton: string;
    supportedFormats: string;
    tipSubfolders: string;
    folderTitle: string;
    folderDesc: string;
    folderBadge: string;
    filesTitle: string;
    filesDesc: string;
    filesBadge: string;
    troubleshootingTitle: string;
    tip1: string;
    tip2: string;
    tip3: string;
    tip4: string;
    enterPath: string;
    noFilesFound: string;
    filesFoundToast: string;
    scanError: string;
    booksIdentifiedOf: string;
    aiAnalysisError: string;
    noBookFilesBrowser: string;
    booksIdentified: string;
    analysisError: string;
    scanningFolder: string;
    analyzingWithAI: string;
    searchingFiles: string;
    processingFiles: string;
    importingBooks: string;
    of: string;
    booksImported: string;
    identifiedBooksTitle: string;
    identifiedBooksDesc: string;
    back: string;
    importBooks: string;
    selectAll: string;
    deselectAll: string;
    selected: string;
    foundFilesTitle: string;
    foundFilesDesc: string;
    filesFound: string;
    scannedFiles: string;
    analyzeWithAI: string;
    scanWarnings: string;
    importSuccess: string;
    elapsedTime: string;
    analyzingPhase1: string;
    analyzingPhase2: string;
    analyzingPhase3: string;
    analyzingPhase4: string;
    openFileLocation: string;
    copyPath: string;
    copiedPath: string;
    noLocation: string;
  };
  // ─── Topic Search ───
  topicSearch: {
    pageTitle: string;
    pageDescription: string;
    searchPlaceholder: string;
    searchButton: string;
    exampleSearches: string;
    examples: string[];
    smartSearchTitle: string;
    smartSearchDesc: string;
    searching: string;
    analyzingLibrary: string;
    expandingQuery: string;
    relevantBook: string;
    relevantBooks: string;
    for: string;
    noResults: string;
    noResultsDesc: string;
    errorSearching: string;
    noRelevantBooks: string;
    expandedSearch: string;
    alsoSearched: string;
    scannedBooks: string;
    relevanceLabel: string;
    highlyRelevant: string;
    moderatelyRelevant: string;
    looselyRelated: string;
    tryThese: string;
  };
  // ─── Extra strings ───
  extra: {
    confirmDeleteAllBooks: string;
    booksDeleted: string;
    errorDeletingShort: string;
    errorDeletingBooks: string;
    deleteAll: string;
    renumberDuplicates: string;
    renumberSuccess: string;
    categoriesCreated: string;
    booksIdentifiedShort: string;
    confirmDeleteAllCategories: string;
    allCategoriesDeleted: string;
    errorDeletingCategories: string;
    deleteAllCategories: string;
    analysisErrorShort: string;
    cleanupNoDesc: string;
    cleanupNoDescConfirm: string;
    cleanupSuccess: string;
    cleanupDeleted: string;
    cleanupKept: string;
    fetchCovers: string;
    fetchingCovers: string;
    fetchCoversSuccess: string;
    fetchCoversError: string;
    fetchCoversNone: string;
  };
}

const es: Translations = {
  nav: {
    dashboard: 'Dashboard',
    myBooks: 'Mis Libros',
    scan: 'Escanear',
    topicSearch: 'Buscar Tema',
    categories: 'Categorías',
  },
  header: { title: 'Mi Biblioteca', addBook: 'Agregar Libro' },
  footer: { text: 'Mi Biblioteca Personal — Organiza y cataloga tu colección de libros', downloadApp: 'Descargar aplicación (.zip)' },
  dashboard: {
    totalBooks: 'Total Libros',
    read: 'Leídos',
    readingProgress: 'Progreso de lectura',
    authors: 'Autores',
    totalPages: 'Páginas Totales',
    readingStatus: 'Estado de Lectura',
    byFormat: 'Por Formato',
    noDataYet: 'Sin datos aún',
    categories: 'Categorías',
    addCategoriesHint: 'Agrega categorías para organizar tus libros',
    recentlyAdded: 'Agregados Recientemente',
    addFirstBookHint: 'Agrega tu primer libro para verlo aquí',
    errorStats: 'Error al cargar estadísticas',
  },
  book: {
    pages: 'págs',
    bookFound: 'libro encontrado',
    booksFound: 'libros encontrados',
    unknownAuthor: 'Autor desconocido',
  },
  books: {
    searchPlaceholder: 'Buscar por título, autor, ISBN...',
    filters: 'Filtros',
    filterBooks: 'Filtrar Libros',
    category: 'Categoría',
    allCategories: 'Todas las categorías',
    all: 'Todas',
    status: 'Estado',
    allStatuses: 'Todos los estados',
    sortBy: 'Ordenar por',
    dateAdded: 'Fecha de agregado',
    title: 'Título',
    author: 'Autor',
    year: 'Año',
    rating: 'Calificación',
    ascending: 'Ascendente',
    descending: 'Descendente',
    clearFilters: 'Limpiar filtros',
    noBooks: 'No hay libros',
    noBooksFiltered: 'No se encontraron libros con los filtros aplicados. Intenta cambiar los criterios de búsqueda.',
    noBooksEmpty: 'Comienza agregando tu primer libro a la biblioteca',
    addFirstBook: 'Agregar primer libro',
    errorLoading: 'Error al cargar libros',
    deleted: 'Libro eliminado correctamente',
    errorDeleting: 'Error al eliminar libro',
  },
  labels: {
    notRead: 'No leído',
    reading: 'Leyendo',
    read: 'Leído',
    favorite: 'Favorito',
    physical: 'Físico',
    digital: 'Digital',
    audiobook: 'Audiolibro',
    spanish: 'Español',
    english: 'Inglés',
    french: 'Francés',
    portuguese: 'Portugués',
    german: 'Alemán',
    italian: 'Italiano',
    other: 'Otro',
    noRating: 'Sin calificación',
    star: 'estrella',
    stars: 'estrellas',
    noCategory: 'Sin categoría',
  },
  bookDialog: {
    editBook: 'Editar Libro',
    addNewBook: 'Agregar Nuevo Libro',
    identifyWithAI: 'Identificar con IA',
    identifyDescription: 'Sube una foto de la portada y la IA intentará identificar el libro automáticamente',
    analyzing: 'Analizando...',
    uploadCover: 'Subir foto de portada',
    analyzingImage: 'Analizando imagen...',
    titleLabel: 'Título *',
    titlePlaceholder: 'Título del libro',
    authorLabel: 'Autor *',
    authorPlaceholder: 'Nombre del autor',
    descriptionLabel: 'Descripción',
    descriptionPlaceholder: 'Breve sinopsis del libro',
    isbnLabel: 'ISBN',
    publisherLabel: 'Editorial',
    publisherPlaceholder: 'Editorial',
    yearLabel: 'Año',
    pagesLabel: 'Páginas',
    languageLabel: 'Idioma',
    formatLabel: 'Formato',
    statusLabel: 'Estado',
    ratingLabel: 'Calificación',
    categoryLabel: 'Categoría',
    coverUrlLabel: 'URL de Portada',
    locationLabel: 'Ubicación',
    locationPlaceholder: 'Ej: Estante 3, Disco duro Externo...',
    tagsLabel: 'Etiquetas',
    tagsPlaceholder: 'Separadas por comas: novela, ciencia ficción, clásico',
    notesLabel: 'Notas personales',
    notesPlaceholder: 'Tus notas sobre el libro...',
    cancel: 'Cancelar',
    saving: 'Guardando...',
    updateBook: 'Actualizar Libro',
    createBook: 'Agregar Libro',
    titleAuthorRequired: 'Título y autor son obligatorios',
    bookIdentified: 'Libro identificado:',
    bookUpdateSuccess: 'Libro actualizado correctamente',
    bookCreateSuccess: 'Libro agregado correctamente',
    errorSaving: 'Error al guardar libro',
    errorProcessingImage: 'Error al procesar imagen',
    errorIdentifying: 'No se pudo identificar el libro',
  },
  bookDetail: {
    backToBooks: 'Volver a libros',
    edit: 'Editar',
    bookNotFound: 'Libro no encontrado',
    errorLoading: 'Error al cargar libro',
    confirmDelete: '¿Estás seguro de que quieres eliminar este libro?',
    deleted: 'Libro eliminado',
    errorDeleting: 'Error al eliminar libro',
    description: 'Descripción',
    personalNotes: 'Notas Personales',
    tags: 'Etiquetas',
    location: 'Ubicación',
    isbn: 'ISBN',
    language: 'Idioma',
    format: 'Formato',
    pages: 'Páginas',
    year: 'Año',
    publisher: 'Editorial',
    category: 'Categoría',
  },
  categoriesView: {
    title: 'Categorías',
    description: 'Organiza tu biblioteca con categorías personalizadas',
    newCategory: 'Nueva Categoría',
    editCategory: 'Editar Categoría',
    nameLabel: 'Nombre *',
    namePlaceholder: 'Nombre de la categoría',
    descriptionLabel: 'Descripción',
    descriptionPlaceholder: 'Descripción breve',
    colorLabel: 'Color',
    cancel: 'Cancelar',
    update: 'Actualizar',
    create: 'Crear',
    noCategories: 'Sin categorías',
    noCategoriesHint: 'Crea tu primera categoría para organizar tus libros',
    book: 'libro',
    books: 'libros',
    errorLoading: 'Error al cargar categorías',
    updated: 'Categoría actualizada',
    created: 'Categoría creada',
    errorSaving: 'Error al guardar categoría',
    confirmDelete: '¿Eliminar esta categoría? Los libros se quedarán sin categoría.',
    deleted: 'Categoría eliminada',
    errorDeleting: 'Error al eliminar categoría',
    viewBooks: 'Ver libros',
    hideBooks: 'Ocultar libros',
    uncategorized: 'Sin categoría',
    uncategorizedDesc: 'Libros que no tienen asignada una categoría',
    showAll: 'Ver todos',
    showingNBooks: 'Mostrando {n} libros',
    noBooksInCategory: 'No hay libros en esta categoría',
    autoCategorize: 'Auto-categorizar',
    autoCategorizing: 'Categorizando...',
    autoCategorizeSuccess: '{n} libros categorizados',
    autoCategorizeNoBooks: 'No hay libros sin categoría',
    autoCategorizeError: 'Error al categorizar',
    assignBook: 'Asignar libro',
    assignBookTitle: 'Asignar libro a categoría',
    assignBookDesc: 'Selecciona un libro sin categoría para asignar a esta categoría.',
    assignBookSearch: 'Buscar libro...',
    noUncategorizedBooks: 'No hay libros sin categoría para asignar.',
    bookAssigned: 'Libro asignado correctamente',
    errorAssigningBook: 'Error al asignar libro',
    subcategories: 'Subcategorías',
    predefined: 'Predefinida',
    custom: 'Personalizada',
    uncategorizedCount: '{n} sin categoría',
    sortByCount: 'Más libros',
    sortByName: 'Nombre A-Z',
    sortByRecent: 'Recientes',
    collapse: 'Colapsar',
    expand: 'Expandir',
    removeBook: 'Quitar',
    bookRemoved: 'Libro quitado de la categoría',
    errorRemovingBook: 'Error al quitar libro',
    loadPredefined: 'Cargar categorías predefinidas',
    loadingPredefined: 'Cargando categorías...',
    predefinedLoaded: 'Categorías predefinidas cargadas correctamente',
    predefinedLoadError: 'Error al cargar categorías predefinidas',
  },
  scanner: {
    pageTitle: 'Escanear Carpeta de Libros',
    pageDescription: 'Escanea las carpetas de tu disco duro para encontrar libros. La IA analizará los nombres y generará la información de cada libro automáticamente.',
    howItWorks: 'Cómo funciona',
    step1Title: 'Escanea tu carpeta',
    step1Desc: 'Ingresa la ruta donde tienes tus libros (PDF, EPUB, audiolibros, etc.)',
    step2Title: 'La IA analiza',
    step2Desc: 'Identifica título, autor, descripción temática y etiquetas por archivo',
    step3Title: 'Revisa e importa',
    step3Desc: 'Confirma los datos y agrega los libros a tu biblioteca',
    step4Title: '¡Listo!',
    step4Desc: 'Tus libros están en la biblioteca con descripciones y categorías',
    tabPath: 'Ruta de carpeta',
    tabPathShort: 'Ruta',
    tabFolder: 'Seleccionar carpeta',
    tabFolderShort: 'Carpeta',
    tabFiles: 'Seleccionar archivos',
    tabFilesShort: 'Archivos',
    methodPathTitle: 'Escanear por ruta de carpeta',
    methodPathDesc: 'Ingresa la ruta completa de la carpeta que contiene tus libros. El servidor escaneará todas las subcarpetas automáticamente.',
    pathLabel: 'Ruta de la carpeta',
    pathPlaceholder: 'Ej: C:\\Users\\Nombre\\Libros o /home/usuario/libros',
    scanButton: 'Escanear',
    supportedFormats: 'Formatos soportados: PDF, EPUB, MOBI, DJVU, AZW3, CBZ, CBR, FB2, DOC, DOCX, RTF, ODT, TXT, CHM, MP3, M4A, M4B, FLAC, y más.',
    tipSubfolders: 'Tip: Puedes poner la ruta de la carpeta principal y se escanearán todas las subcarpetas automáticamente.',
    folderTitle: 'Seleccionar Carpeta',
    folderDesc: 'Selecciona una carpeta desde el navegador. Se escanearán todos los archivos dentro de ella.',
    folderBadge: 'Funciona mejor en Chrome o Edge',
    filesTitle: 'Seleccionar Archivos',
    filesDesc: 'Elige archivos individuales de libros para analizar',
    filesBadge: 'Múltiples archivos a la vez',
    troubleshootingTitle: '¿No encuentra tus libros?',
    tip1: 'Ruta de carpeta es el método más confiable — escanea el disco duro directamente desde el servidor.',
    tip2: 'Verifica que los archivos tengan extensiones conocidas (PDF, EPUB, MOBI, MP3, etc.).',
    tip3: 'Los archivos que no tengan extensión serán ignorados — renómbralos si es necesario.',
    tip4: 'Asegúrate de que la ruta use barras correctas (/) y no contenga caracteres especiales.',
    enterPath: 'Por favor ingresa la ruta de la carpeta',
    noFilesFound: 'No se encontraron archivos de libros',
    filesFoundToast: 'Se encontraron {n} archivos de libros',
    scanError: 'Error al escanear el directorio',
    booksIdentifiedOf: '{n} libros identificados de {t} archivos',
    aiAnalysisError: 'Error al analizar los archivos con IA',
    noBookFilesBrowser: 'No se encontraron archivos de libros en la carpeta. Intenta usar el escaneo por ruta de carpeta.',
    booksIdentified: '{n} libros identificados',
    analysisError: 'Error al analizar los archivos',
    scanningFolder: 'Escaneando carpeta...',
    analyzingWithAI: 'Analizando archivos con IA...',
    searchingFiles: 'Buscando archivos de libros en el directorio...',
    processingFiles: 'Procesando {n} archivos. Esto puede tomar unos momentos.',
    importingBooks: 'Importando libros...',
    of: 'de',
    booksImported: 'libros importados',
    identifiedBooksTitle: 'Libros Identificados',
    identifiedBooksDesc: '{n} libros identificados. Revisa y selecciona cuáles importar.',
    back: 'Volver',
    importBooks: 'Importar {n} libros',
    selectAll: 'Seleccionar todos',
    deselectAll: 'Deseleccionar todos',
    selected: 'seleccionados',
    foundFilesTitle: 'Archivos Encontrados',
    foundFilesDesc: '{n} archivos de libros encontrados',
    filesFound: 'archivos de libros encontrados',
    scannedFiles: 'archivos escaneados',
    analyzeWithAI: 'Analizar {n} archivos con IA',
    scanWarnings: 'advertencia(s) durante el escaneo',
    importSuccess: 'libros importados correctamente',
    elapsedTime: 'Tiempo transcurrido',
    analyzingPhase1: 'Fase 1/4: Extracción mecánica...',
    analyzingPhase2: 'Fase 2/4: Buscando en Open Library...',
    analyzingPhase3: 'Fase 3/4: Analizando con IA...',
    analyzingPhase4: 'Fase 4/4: Enriqueciendo descripciones...',
    openFileLocation: 'Abrir ubicación del archivo',
    copyPath: 'Copiar ruta',
    copiedPath: '¡Ruta copiada!',
    noLocation: 'Sin ubicación registrada',
  },
  topicSearch: {
    pageTitle: 'Buscar por Tema',
    pageDescription: 'Describe lo que necesitas y la IA encontrará los libros más relevantes de tu biblioteca. No necesitas saber el título o autor — describe el tema que te interesa.',
    searchPlaceholder: 'Ej: algo de cocina, soldadura, cómo aprendo Python, historia de México...',
    searchButton: 'Buscar',
    exampleSearches: 'Prueba con búsquedas como estas:',
    examples: ['algo de cocina', 'cómo aprender Python', 'libros para mejorar como persona', 'soldadura y metalurgia', 'negocios y emprendimiento', 'novelas que te hagan reflexionar', 'manualidades y DIY', 'ciencia para niños'],
    smartSearchTitle: 'Búsqueda inteligente por contenido',
    smartSearchDesc: 'No necesitas recordar el título exacto ni el autor. Describe el tema, idea o lo que quieres aprender, y la IA analizará toda tu biblioteca para encontrar los libros más relevantes. Expande automáticamente tu búsqueda a temas relacionados para que no te pierdas nada.',
    searching: 'Buscando...',
    analyzingLibrary: 'La IA está analizando tu biblioteca completa',
    expandingQuery: 'Expandiendo tu búsqueda a temas relacionados...',
    relevantBook: 'libro relevante',
    relevantBooks: 'libros relevantes',
    for: 'para:',
    noResults: 'Sin resultados',
    noResultsDesc: 'No se encontraron libros relevantes para "{topic}". Intenta describir el tema de otra forma o con más detalle.',
    errorSearching: 'Error al buscar por tema',
    noRelevantBooks: 'No se encontraron libros relevantes para este tema',
    expandedSearch: 'Búsqueda ampliada',
    alsoSearched: 'La IA también buscó en estos temas relacionados:',
    scannedBooks: 'libros analizados',
    relevanceLabel: 'Relevancia',
    highlyRelevant: 'Muy relevante',
    moderatelyRelevant: 'Relacionado',
    looselyRelated: 'Conexión temática',
    tryThese: 'Intenta buscar:',
  },
  extra: {
    confirmDeleteAllBooks: '¿Estás seguro de que quieres borrar TODOS los libros de la biblioteca? Esta acción no se puede deshacer.',
    booksDeleted: 'libros eliminados',
    errorDeletingShort: 'Error al eliminar',
    errorDeletingBooks: 'Error al eliminar libros',
    deleteAll: 'Borrar todo',
    renumberDuplicates: 'Consolidar duplicados',
    renumberSuccess: '{n} libros procesados ({c} consolidados)',
    categoriesCreated: 'categorías creadas',
    booksIdentifiedShort: 'libros identificados',
    confirmDeleteAllCategories: '¿Estás seguro de borrar TODAS las categorías? Los libros no se borrarán, solo se les quitará la categoría.',
    allCategoriesDeleted: 'Todas las categorías fueron borradas',
    errorDeletingCategories: 'Error al borrar categorías',
    deleteAllCategories: 'Borrar todas',
    analysisErrorShort: 'Error en análisis',
    cleanupNoDesc: 'Limpiar sin descripción',
    cleanupNoDescConfirm: '¿Eliminar todos los libros que NO tienen una descripción válida de Open Library?\n\nSe conservarán solo los libros con descripción completa (30+ caracteres). Esta acción no se puede deshacer.',
    cleanupSuccess: 'Limpieza completada',
    cleanupDeleted: 'eliminados',
    cleanupKept: 'conservados',
    fetchCovers: 'Obtener portadas',
    fetchingCovers: 'Obteniendo portadas...',
    fetchCoversSuccess: 'portadas obtenidas',
    fetchCoversError: 'Error al obtener portadas',
    fetchCoversNone: 'Todos los libros ya tienen portada',
  },
};

const en: Translations = {
  nav: {
    dashboard: 'Dashboard',
    myBooks: 'My Books',
    scan: 'Scan',
    topicSearch: 'Topic Search',
    categories: 'Categories',
  },
  header: { title: 'My Library', addBook: 'Add Book' },
  footer: { text: 'My Personal Library — Organize and catalog your book collection', downloadApp: 'Download app (.zip)' },
  dashboard: {
    totalBooks: 'Total Books',
    read: 'Read',
    readingProgress: 'Reading Progress',
    authors: 'Authors',
    totalPages: 'Total Pages',
    readingStatus: 'Reading Status',
    byFormat: 'By Format',
    noDataYet: 'No data yet',
    categories: 'Categories',
    addCategoriesHint: 'Add categories to organize your books',
    recentlyAdded: 'Recently Added',
    addFirstBookHint: 'Add your first book to see it here',
    errorStats: 'Error loading statistics',
  },
  book: {
    pages: 'pp',
    bookFound: 'book found',
    booksFound: 'books found',
    unknownAuthor: 'Unknown Author',
  },
  books: {
    searchPlaceholder: 'Search by title, author, ISBN...',
    filters: 'Filters',
    filterBooks: 'Filter Books',
    category: 'Category',
    allCategories: 'All categories',
    all: 'All',
    status: 'Status',
    allStatuses: 'All statuses',
    sortBy: 'Sort by',
    dateAdded: 'Date added',
    title: 'Title',
    author: 'Author',
    year: 'Year',
    rating: 'Rating',
    ascending: 'Ascending',
    descending: 'Descending',
    clearFilters: 'Clear filters',
    noBooks: 'No books',
    noBooksFiltered: 'No books found with the applied filters. Try changing the search criteria.',
    noBooksEmpty: 'Start by adding your first book to the library',
    addFirstBook: 'Add first book',
    errorLoading: 'Error loading books',
    deleted: 'Book deleted successfully',
    errorDeleting: 'Error deleting book',
  },
  labels: {
    notRead: 'Unread',
    reading: 'Reading',
    read: 'Read',
    favorite: 'Favorite',
    physical: 'Physical',
    digital: 'Digital',
    audiobook: 'Audiobook',
    spanish: 'Spanish',
    english: 'English',
    french: 'French',
    portuguese: 'Portuguese',
    german: 'German',
    italian: 'Italian',
    other: 'Other',
    noRating: 'No rating',
    star: 'star',
    stars: 'stars',
    noCategory: 'No category',
  },
  bookDialog: {
    editBook: 'Edit Book',
    addNewBook: 'Add New Book',
    identifyWithAI: 'Identify with AI',
    identifyDescription: 'Upload a photo of the cover and AI will try to identify the book automatically',
    analyzing: 'Analyzing...',
    uploadCover: 'Upload cover photo',
    analyzingImage: 'Analyzing image...',
    titleLabel: 'Title *',
    titlePlaceholder: 'Book title',
    authorLabel: 'Author *',
    authorPlaceholder: 'Author name',
    descriptionLabel: 'Description',
    descriptionPlaceholder: 'Brief synopsis of the book',
    isbnLabel: 'ISBN',
    publisherLabel: 'Publisher',
    publisherPlaceholder: 'Publisher',
    yearLabel: 'Year',
    pagesLabel: 'Pages',
    languageLabel: 'Language',
    formatLabel: 'Format',
    statusLabel: 'Status',
    ratingLabel: 'Rating',
    categoryLabel: 'Category',
    coverUrlLabel: 'Cover URL',
    locationLabel: 'Location',
    locationPlaceholder: 'E.g: Shelf 3, External Hard Drive...',
    tagsLabel: 'Tags',
    tagsPlaceholder: 'Separated by commas: novel, sci-fi, classic',
    notesLabel: 'Personal notes',
    notesPlaceholder: 'Your notes about the book...',
    cancel: 'Cancel',
    saving: 'Saving...',
    updateBook: 'Update Book',
    createBook: 'Add Book',
    titleAuthorRequired: 'Title and author are required',
    bookIdentified: 'Book identified:',
    bookUpdateSuccess: 'Book updated successfully',
    bookCreateSuccess: 'Book added successfully',
    errorSaving: 'Error saving book',
    errorProcessingImage: 'Error processing image',
    errorIdentifying: 'Could not identify the book',
  },
  bookDetail: {
    backToBooks: 'Back to books',
    edit: 'Edit',
    bookNotFound: 'Book not found',
    errorLoading: 'Error loading book',
    confirmDelete: 'Are you sure you want to delete this book?',
    deleted: 'Book deleted',
    errorDeleting: 'Error deleting book',
    description: 'Description',
    personalNotes: 'Personal Notes',
    tags: 'Tags',
    location: 'Location',
    isbn: 'ISBN',
    language: 'Language',
    format: 'Format',
    pages: 'Pages',
    year: 'Year',
    publisher: 'Publisher',
    category: 'Category',
  },
  categoriesView: {
    title: 'Categories',
    description: 'Organize your library with custom categories',
    newCategory: 'New Category',
    editCategory: 'Edit Category',
    nameLabel: 'Name *',
    namePlaceholder: 'Category name',
    descriptionLabel: 'Description',
    descriptionPlaceholder: 'Brief description',
    colorLabel: 'Color',
    cancel: 'Cancel',
    update: 'Update',
    create: 'Create',
    noCategories: 'No categories',
    noCategoriesHint: 'Create your first category to organize your books',
    book: 'book',
    books: 'books',
    errorLoading: 'Error loading categories',
    updated: 'Category updated',
    created: 'Category created',
    errorSaving: 'Error saving category',
    confirmDelete: 'Delete this category? Books will be left without a category.',
    deleted: 'Category deleted',
    errorDeleting: 'Error deleting category',
    viewBooks: 'View books',
    hideBooks: 'Hide books',
    uncategorized: 'Uncategorized',
    uncategorizedDesc: 'Books that don\'t have a category assigned',
    showAll: 'Show all',
    showingNBooks: 'Showing {n} books',
    noBooksInCategory: 'No books in this category',
    autoCategorize: 'Auto-categorize',
    autoCategorizing: 'Categorizing...',
    autoCategorizeSuccess: '{n} books categorized',
    autoCategorizeNoBooks: 'No uncategorized books',
    autoCategorizeError: 'Error categorizing books',
    assignBook: 'Assign book',
    assignBookTitle: 'Assign book to category',
    assignBookDesc: 'Select an uncategorized book to assign to this category.',
    assignBookSearch: 'Search book...',
    noUncategorizedBooks: 'No uncategorized books available to assign.',
    bookAssigned: 'Book assigned successfully',
    errorAssigningBook: 'Error assigning book',
    subcategories: 'Subcategories',
    predefined: 'Predefined',
    custom: 'Custom',
    uncategorizedCount: '{n} uncategorized',
    sortByCount: 'Most books',
    sortByName: 'Name A-Z',
    sortByRecent: 'Recent',
    collapse: 'Collapse',
    expand: 'Expand',
    removeBook: 'Remove',
    bookRemoved: 'Book removed from category',
    errorRemovingBook: 'Error removing book',
    loadPredefined: 'Load predefined categories',
    loadingPredefined: 'Loading categories...',
    predefinedLoaded: 'Predefined categories loaded successfully',
    predefinedLoadError: 'Error loading predefined categories',
  },
  scanner: {
    pageTitle: 'Scan Book Folder',
    pageDescription: 'Scan folders on your hard drive to find books. AI will analyze file names and automatically generate book information.',
    howItWorks: 'How it works',
    step1Title: 'Scan your folder',
    step1Desc: 'Enter the path where your books are (PDF, EPUB, audiobooks, etc.)',
    step2Title: 'AI analyzes',
    step2Desc: 'Identifies title, author, thematic description and tags for each file',
    step3Title: 'Review & import',
    step3Desc: 'Confirm the data and add books to your library',
    step4Title: 'Done!',
    step4Desc: 'Your books are in the library with descriptions and categories',
    tabPath: 'Folder path',
    tabPathShort: 'Path',
    tabFolder: 'Select folder',
    tabFolderShort: 'Folder',
    tabFiles: 'Select files',
    tabFilesShort: 'Files',
    methodPathTitle: 'Scan by folder path',
    methodPathDesc: 'Enter the full path of the folder containing your books. The server will scan all subfolders automatically.',
    pathLabel: 'Folder path',
    pathPlaceholder: 'E.g: C:\\Users\\Name\\Books or /home/user/books',
    scanButton: 'Scan',
    supportedFormats: 'Supported formats: PDF, EPUB, MOBI, DJVU, AZW3, CBZ, CBR, FB2, DOC, DOCX, RTF, ODT, TXT, CHM, MP3, M4A, M4B, FLAC, and more.',
    tipSubfolders: 'Tip: You can enter the main folder path and all subfolders will be scanned automatically.',
    folderTitle: 'Select Folder',
    folderDesc: 'Select a folder from your browser. All files inside will be scanned.',
    folderBadge: 'Works best in Chrome or Edge',
    filesTitle: 'Select Files',
    filesDesc: 'Choose individual book files to analyze',
    filesBadge: 'Multiple files at once',
    troubleshootingTitle: 'Can\'t find your books?',
    tip1: 'Folder path is the most reliable method — it scans your hard drive directly from the server.',
    tip2: 'Make sure files have known extensions (PDF, EPUB, MOBI, MP3, etc.).',
    tip3: 'Files without extensions will be ignored — rename them if necessary.',
    tip4: 'Make sure the path uses the correct format (/ or \\) and does not contain special characters.',
    enterPath: 'Please enter the folder path',
    noFilesFound: 'No book files found',
    filesFoundToast: '{n} book files found',
    scanError: 'Error scanning directory',
    booksIdentifiedOf: '{n} books identified from {t} files',
    aiAnalysisError: 'Error analyzing files with AI',
    noBookFilesBrowser: 'No book files found in the folder. Try using the folder path scan method instead.',
    booksIdentified: '{n} books identified',
    analysisError: 'Error analyzing files',
    scanningFolder: 'Scanning folder...',
    analyzingWithAI: 'Analyzing files with AI...',
    searchingFiles: 'Searching for book files in the directory...',
    processingFiles: 'Processing {n} files. This may take a moment.',
    importingBooks: 'Importing books...',
    of: 'of',
    booksImported: 'books imported',
    identifiedBooksTitle: 'Identified Books',
    identifiedBooksDesc: '{n} books identified. Review and select which ones to import.',
    back: 'Back',
    importBooks: 'Import {n} books',
    selectAll: 'Select all',
    deselectAll: 'Deselect all',
    selected: 'selected',
    foundFilesTitle: 'Files Found',
    foundFilesDesc: '{n} book files found',
    filesFound: 'book files found',
    scannedFiles: 'files scanned',
    analyzeWithAI: 'Analyze {n} files with AI',
    scanWarnings: 'warning(s) during scan',
    importSuccess: 'books imported successfully',
    elapsedTime: 'Elapsed time',
    analyzingPhase1: 'Phase 1/4: Mechanical extraction...',
    analyzingPhase2: 'Phase 2/4: Searching Open Library...',
    analyzingPhase3: 'Phase 3/4: AI analysis...',
    analyzingPhase4: 'Phase 4/4: Enriching descriptions...',
    openFileLocation: 'Open file location',
    copyPath: 'Copy path',
    copiedPath: 'Path copied!',
    noLocation: 'No location recorded',
  },
  topicSearch: {
    pageTitle: 'Search by Topic',
    pageDescription: 'Describe what you need and AI will find the most relevant books in your library. No need to know the title or author — just describe the topic you\'re interested in.',
    searchPlaceholder: 'E.g: something about cooking, welding, how to learn Python, history of Mexico...',
    searchButton: 'Search',
    exampleSearches: 'Try searches like these:',
    examples: ['something about cooking', 'how to learn Python', 'self-improvement books', 'welding and metallurgy', 'business and entrepreneurship', 'thought-provoking novels', 'DIY and crafts', 'science for kids'],
    smartSearchTitle: 'Smart content-based search',
    smartSearchDesc: 'No need to remember the exact title or author. Describe the topic, idea, or what you want to learn, and AI will analyze your entire library to find the most relevant books. It automatically expands your search to related topics so you don\'t miss anything.',
    searching: 'Searching...',
    analyzingLibrary: 'AI is analyzing your entire library',
    expandingQuery: 'Expanding your search to related topics...',
    relevantBook: 'relevant book',
    relevantBooks: 'relevant books',
    for: 'for:',
    noResults: 'No results',
    noResultsDesc: 'No relevant books found for "{topic}". Try describing the topic in a different way or with more detail.',
    errorSearching: 'Error searching by topic',
    noRelevantBooks: 'No relevant books found for this topic',
    expandedSearch: 'Expanded search',
    alsoSearched: 'AI also searched these related topics:',
    scannedBooks: 'books analyzed',
    relevanceLabel: 'Relevance',
    highlyRelevant: 'Highly relevant',
    moderatelyRelevant: 'Related',
    looselyRelated: 'Thematic connection',
    tryThese: 'Try searching:',
  },
  extra: {
    confirmDeleteAllBooks: 'Are you sure you want to delete ALL books from the library? This action cannot be undone.',
    booksDeleted: 'books deleted',
    errorDeletingShort: 'Error deleting',
    errorDeletingBooks: 'Error deleting books',
    deleteAll: 'Delete all',
    renumberDuplicates: 'Consolidate duplicates',
    renumberSuccess: '{n} books processed ({c} consolidated)',
    categoriesCreated: 'categories created',
    booksIdentifiedShort: 'books identified',
    confirmDeleteAllCategories: 'Are you sure you want to delete ALL categories? Books will not be deleted, they will just lose their category.',
    allCategoriesDeleted: 'All categories deleted',
    errorDeletingCategories: 'Error deleting categories',
    deleteAllCategories: 'Delete all',
    analysisErrorShort: 'Analysis error',
    cleanupNoDesc: 'Clean no description',
    cleanupNoDescConfirm: 'Delete all books that do NOT have a valid Open Library description?\n\nOnly books with a complete description (30+ characters) will be kept. This action cannot be undone.',
    cleanupSuccess: 'Cleanup completed',
    cleanupDeleted: 'deleted',
    cleanupKept: 'kept',
    fetchCovers: 'Fetch Covers',
    fetchingCovers: 'Fetching covers...',
    fetchCoversSuccess: 'covers fetched',
    fetchCoversError: 'Error fetching covers',
    fetchCoversNone: 'All books already have covers',
  },
};

type ExtraTranslations = typeof en.extra;
export type { ExtraTranslations };

const translations: Record<Language, Translations> = { es, en };

export function getTranslations(lang: Language): Translations {
  return translations[lang];
}

// Simple hook-compatible function
export function useT(): Translations {
  // Will be used with the store
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('mi-biblioteca-lang');
    const lang = (stored === 'en' || stored === 'es') ? stored : 'en';
    return translations[lang];
  }
  return translations.en;
}

export function getLanguage(): Language {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('mi-biblioteca-lang');
    return (stored === 'en' || stored === 'es') ? stored : 'en';
  }
  return 'en';
}

export function setLanguage(lang: Language): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('mi-biblioteca-lang', lang);
  }
}

export function toggleLanguage(): Language {
  const current = getLanguage();
  const next = current === 'en' ? 'es' : 'en';
  setLanguage(next);
  return next;
}
