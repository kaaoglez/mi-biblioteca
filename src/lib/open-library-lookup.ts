/**
 * Open Library Lookup Module
 *
 * Server-side only. Provides:
 * 1. moveNumbersToEnd — removes leading track numbers from names
 * 2. buildSearchQuery — builds clean search string from messy filenames
 * 3. mapSubjectsToCategory — maps OL subjects to category names
 * 4. lookupOpenLibrary — full search pipeline (search + work details)
 */

// ─── Types ───────────────────────────────────────────────────────

export interface OpenLibraryResult {
  title: string;
  author: string;
  description: string;
  publisher: string;
  yearPublished: number;
  isbn: string;
  allIsbns: string[];
  pages: number;
  subjects: string[];
  language: string;
  categoryName: string;
  categoryConfidence: number;
  coverUrl: string;
}

export interface FileInfo {
  name: string;
  parentFolder: string;
  path?: string;
}

// ─── Internal OL API types ──────────────────────────────────────

interface OLSearchDoc {
  key: string;
  title: string;
  author_name?: string[];
  first_publish_year?: number;
  publisher?: string[];
  isbn?: string[];
  subject?: string[];
  number_of_pages_median?: number;
  language?: string[];
  edition_key?: string[];
  subtitle?: string;
}

interface OLSearchResponse { numFound: number; docs: OLSearchDoc[]; }

interface OLWork {
  description?: string | { value: string };
  subjects?: string[];
  excerpts?: { text: string }[];
}

// ─── Constants ──────────────────────────────────────────────────

const USER_AGENT = "MiBibliotecaApp/1.0";
const SEARCH_TIMEOUT_MS = 5000;
const WORK_TIMEOUT_MS = 3000;

// ─── 1. moveNumbersToEnd ────────────────────────────────────────

/**
 * Removes leading track/sequence numbers from a string.
 * Numbers are only removed if there's a CLEAR separator between
 * the number and the text. Pure titles like "1984" are kept as-is.
 *
 * "42 Jurassic Park"       → "Jurassic Park"
 * "01 - Some Book"         → "Some Book"
 * "3 42 Jurassic Park"     → "Jurassic Park"
 * "901 02 5g The Book"     → "The Book"       (audiobook codes like 5g, 5f)
 * "01a Chapter Title"      → "Chapter Title"  (number+letter codes)
 * "CD3 Track 01 Intro"     → "Intro"
 * "Jurassic Park"          → "Jurassic Park"  (no change)
 * "1984"                   → "1984"           (only number, keep as-is)
 * "01"                     → "01"             (only number, keep as-is)
 */
export function moveNumbersToEnd(text: string): string {
  if (!text) return text;

  // Pattern: leading pure numbers with separators (e.g., "901 02 5 The Book")
  const m = text.match(/^((?:\d+[\s._\-]+)+)(.+)$/);
  if (m) {
    const rest = m[2].trim();
    if (rest) return rest;
  }

  // Pattern: leading audiobook codes like "5g", "5f", "02a", "12b" followed by text
  // Common in audiobook tracks: "901 02 5g The Encyclopedists"
  const m2 = text.match(/^((?:\d+[\s._\-]*)+(?:[a-zA-Z][\s._\-]+)?)(.+)$/);
  if (m2) {
    const rest = m2[2].trim();
    // Only accept if rest has at least 3 chars and starts with a letter
    if (rest && rest.length >= 3 && /^[a-zA-ZÀ-ÿ]/.test(rest)) return rest;
  }

  return text;
}

// ─── 2. buildSearchQuery ────────────────────────────────────────

const JUNK_PATTERNS: RegExp[] = [
  /\[AudioBook\]/gi, /\[Audio\s*Book\]/gi, /\[Audiobook\]/gi,
  /\[Unabridged\]/gi, /\(Unabridged\)/gi, /\[AB\]/gi,
  /\(CD\s*\d+\)/gi, /\(Disc\s*\d+\)/gi, /\[CD\s*\d+\]/gi,
  /Part\s*\d+/gi, /Track\s*\d+/gi,
  /\b(pt|parte|cd|disc|disco|vol|volume|tomo|libro|book|cap|capitulo|chapter)\s*[\.\:]?\s*\d+\b/gi,
  /\s*[-–—]\s*\d+\s*$/,
];

const GENERIC_FOLDERS = new Set([
  "audio", "audiobooks", "audiobook", "mp3", "m4b", "books", "libros",
  "downloads", "descargas", "media", "music", "musica",
]);

function cleanFolderName(folder: string): string {
  let c = folder;
  c = c.replace(/\s*[-–(]?\s*(unabridged|abridged|audiobook|audio\s*book)\s*[-–)]?\s*/gi, " ");
  c = c.replace(/[_\-\.]+/g, " ");
  c = c.replace(/[\[\](){}]/g, "");
  return c.replace(/\s+/g, " ").trim();
}

function isDescriptiveFolder(folder: string): boolean {
  const c = folder.toLowerCase().replace(/[\s_\-\.]+/g, " ").trim();
  if (c.length < 3) return false;
  if (GENERIC_FOLDERS.has(c)) return false;
  if (/^\d+$/.test(c)) return false;
  return true;
}

/**
 * Builds a clean search query from filename + folder.
 * Strips extensions, junk tags, track numbers, normalizes separators.
 */
export function buildSearchQuery(file: FileInfo): string {
  const { name, parentFolder } = file;
  let cleaned = name.replace(/\.[a-z0-9]{2,5}$/i, "");

  // Pure numeric filename → use folder
  if (/^\d+$/.test(cleaned.trim())) {
    return moveNumbersToEnd(cleanFolderName(parentFolder));
  }

  // Remove junk
  for (const p of JUNK_PATTERNS) cleaned = cleaned.replace(p, "");
  cleaned = cleaned.replace(/\[[\w\s,.:;'"-]*\]/g, "");
  cleaned = cleaned.replace(/\([\w\s,.:;'"-]*\)/g, "");

  // Normalize separators
  cleaned = cleaned.replace(/\./g, " ").replace(/_/g, " ");
  cleaned = cleaned.replace(/\s*[-–—]\s*/g, " ");
  cleaned = cleaned.replace(/\s+/g, " ").trim();

  // Remove leading track numbers
  cleaned = moveNumbersToEnd(cleaned);

  // Remove standalone numeric tokens
  cleaned = cleaned.split(" ").filter(t => !/^\d+$/.test(t)).join(" ").trim();

  if (!cleaned) return moveNumbersToEnd(cleanFolderName(parentFolder));

  // Prepend descriptive folder
  const folderClean = moveNumbersToEnd(cleanFolderName(parentFolder));
  if (folderClean && isDescriptiveFolder(parentFolder)) {
    const fl = folderClean.toLowerCase();
    const cl = cleaned.toLowerCase();
    if (!cl.startsWith(fl) && !cl.includes(fl)) {
      return `${folderClean} ${cleaned}`;
    }
  }
  return cleaned;
}

// ─── 3. mapSubjectsToCategory ───────────────────────────────────

const SUBJECT_MAP: Array<{ pattern: RegExp; category: string }> = [
  { pattern: /\bhistorical fiction\b/i, category: "Novela histórica" },
  { pattern: /\bhistorical novel/i, category: "Novela histórica" },
  { pattern: /\bmedieval/i, category: "Novela histórica" },

  { pattern: /\bscience fiction\b/i, category: "Ciencia ficción" },
  { pattern: /\bsci-?fi\b/i, category: "Ciencia ficción" },
  { pattern: /\bcyberpunk\b/i, category: "Ciencia ficción" },
  { pattern: /\bdystop/i, category: "Ciencia ficción" },
  { pattern: /\bspace opera\b/i, category: "Ciencia ficción" },
  { pattern: /\bpost-apocalyp/i, category: "Ciencia ficción" },
  { pattern: /\btime travel\b/i, category: "Ciencia ficción" },
  { pattern: /\brobot/i, category: "Ciencia ficción" },
  { pattern: /\bextraterrestrial\b/i, category: "Ciencia ficción" },
  { pattern: /\bsteampunk\b/i, category: "Ciencia ficción" },

  { pattern: /\bfantasy\b/i, category: "Fantasía" },
  { pattern: /\bdragons?\b/i, category: "Fantasía" },
  { pattern: /\bmagic\b/i, category: "Fantasía" },
  { pattern: /\bwizard\b/i, category: "Fantasía" },
  { pattern: /\bwitch/i, category: "Fantasía" },
  { pattern: /\bfairy tale/i, category: "Fantasía" },
  { pattern: /\bvampire/i, category: "Fantasía" },
  { pattern: /\bwerewolf/i, category: "Fantasía" },
  { pattern: /\bmytholog/i, category: "Fantasía" },

  { pattern: /\bhorror\b/i, category: "Terror / Horror" },
  { pattern: /\bghost/i, category: "Terror / Horror" },
  { pattern: /\bhaunted/i, category: "Terror / Horror" },
  { pattern: /\bgothic\b/i, category: "Terror / Horror" },
  { pattern: /\bparanormal\b/i, category: "Terror / Horror" },
  { pattern: /\bzombie/i, category: "Terror / Horror" },
  { pattern: /\bdemon/i, category: "Terror / Horror" },

  { pattern: /\bcrime fiction\b/i, category: "Policíaco / Negro" },
  { pattern: /\bnoir\b/i, category: "Policíaco / Negro" },
  { pattern: /\bhard-boiled\b/i, category: "Policíaco / Negro" },
  { pattern: /\bserial killer/i, category: "Policíaco / Negro" },
  { pattern: /\btrue crime\b/i, category: "Policíaco / Negro" },

  { pattern: /\bmystery\b/i, category: "Misterio / Suspenso" },
  { pattern: /\bdetective\b/i, category: "Misterio / Suspenso" },
  { pattern: /\bthriller\b/i, category: "Misterio / Suspenso" },
  { pattern: /\bsuspense\b/i, category: "Misterio / Suspenso" },
  { pattern: /\bespionage\b/i, category: "Misterio / Suspenso" },

  { pattern: /\bromance\b/i, category: "Romántica" },
  { pattern: /\blove stor/i, category: "Romántica" },
  { pattern: /\berotic/i, category: "Romántica" },

  { pattern: /\badventure\b/i, category: "Aventuras" },

  { pattern: /\byoung adult\b/i, category: "Juvenil / Young Adult (YA)" },
  { pattern: /\bteen fiction\b/i, category: "Juvenil / Young Adult (YA)" },

  { pattern: /\bchildren'?s\b/i, category: "Infantil" },
  { pattern: /\bkids?\b/i, category: "Infantil" },

  { pattern: /\bpoetr/i, category: "Poesía" },

  { pattern: /\bdrama\b/i, category: "Teatro" },
  { pattern: /\bplay\b/i, category: "Teatro" },
  { pattern: /\bscreenplay/i, category: "Teatro" },

  { pattern: /\bessay/i, category: "Ensayo" },

  { pattern: /\bbiography\b/i, category: "Biografía / Memorias" },
  { pattern: /\bautobiography\b/i, category: "Biografía / Memorias" },
  { pattern: /\bmemoir/i, category: "Biografía / Memorias" },

  { pattern: /\bself-help\b/i, category: "Autoayuda" },
  { pattern: /\bself improv/i, category: "Autoayuda" },
  { pattern: /\bmotivation/i, category: "Autoayuda" },
  { pattern: /\bmindfulness\b/i, category: "Autoayuda" },
  { pattern: /\bproductivity\b/i, category: "Autoayuda" },

  { pattern: /\bphilosophy\b/i, category: "Filosofía" },
  { pattern: /\bethics\b/i, category: "Filosofía" },
  { pattern: /\bexistential/i, category: "Filosofía" },

  { pattern: /\bhistory\b/i, category: "Historia" },
  { pattern: /\bwar\b/i, category: "Historia" },
  { pattern: /\bworld war\b/i, category: "Historia" },

  { pattern: /\bscience\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\bphysics\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\bbiology\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\bmathematics?\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\bastronom/i, category: "Ciencia (divulgación)" },
  { pattern: /\bevolution\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\bscience fiction\b/i, category: "Ciencia ficción" }, // override

  { pattern: /\bprogramming\b/i, category: "Tecnología / Informática" },
  { pattern: /\bsoftware\b/i, category: "Tecnología / Informática" },
  { pattern: /\bcomputer\b/i, category: "Tecnología / Informática" },
  { pattern: /\btechnology\b/i, category: "Tecnología / Informática" },
  { pattern: /\binternet\b/i, category: "Tecnología / Informática" },
  { pattern: /\bcoding\b/i, category: "Tecnología / Informática" },
  { pattern: /\bhacking\b/i, category: "Tecnología / Informática" },
  { pattern: /\bmachine learning\b/i, category: "Tecnología / Informática" },
  { pattern: /\bartificial intelligence\b/i, category: "Tecnología / Informática" },
  { pattern: /\balgorithms?\b/i, category: "Tecnología / Informática" },

  { pattern: /\bart\b/i, category: "Arte y fotografía" },
  { pattern: /\bphotograph/i, category: "Arte y fotografía" },
  { pattern: /\bpainting\b/i, category: "Arte y fotografía" },
  { pattern: /\barchitect/i, category: "Arte y fotografía" },
  { pattern: /\bdesign\b/i, category: "Arte y fotografía" },

  { pattern: /\bmusic\b/i, category: "Música" },
  { pattern: /\bjazz\b/i, category: "Música" },
  { pattern: /\bopera\b/i, category: "Música" },
  { pattern: /\bcompose/i, category: "Música" },

  { pattern: /\bcooking\b/i, category: "Cocina / Gastronomía" },
  { pattern: /\brecipe/i, category: "Cocina / Gastronomía" },
  { pattern: /\bfood\b/i, category: "Cocina / Gastronomía" },
  { pattern: /\bcuisine\b/i, category: "Cocina / Gastronomía" },

  { pattern: /\btravel\b/i, category: "Viajes" },
  { pattern: /\btourism\b/i, category: "Viajes" },

  { pattern: /\bsports?\b/i, category: "Deportes" },
  { pattern: /\bfitness\b/i, category: "Deportes" },
  { pattern: /\bfootball\b/i, category: "Deportes" },
  { pattern: /\bexercise\b/i, category: "Deportes" },

  { pattern: /\bhealth\b/i, category: "Salud y bienestar" },
  { pattern: /\bmedicine\b/i, category: "Salud y bienestar" },
  { pattern: /\bnutrition\b/i, category: "Salud y bienestar" },
  { pattern: /\bmental health\b/i, category: "Salud y bienestar" },

  { pattern: /\bpsychology\b/i, category: "Psicología" },
  { pattern: /\bcognitive\b/i, category: "Psicología" },
  { pattern: /\btherapy\b/i, category: "Psicología" },
  { pattern: /\bbehavior/i, category: "Psicología" },

  { pattern: /\breligion\b/i, category: "Religión / Espiritualidad" },
  { pattern: /\bspiritual/i, category: "Religión / Espiritualidad" },
  { pattern: /\bmeditation\b/i, category: "Religión / Espiritualidad" },
  { pattern: /\bbuddhism\b/i, category: "Religión / Espiritualidad" },
  { pattern: /\bchristian/i, category: "Religión / Espiritualidad" },
  { pattern: /\bislam\b/i, category: "Religión / Espiritualidad" },

  { pattern: /\blaw\b/i, category: "Derecho" },
  { pattern: /\blegal\b/i, category: "Derecho" },

  { pattern: /\bbusiness\b/i, category: "Economía y negocios" },
  { pattern: /\beconomics?\b/i, category: "Economía y negocios" },
  { pattern: /\bmanagement\b/i, category: "Economía y negocios" },
  { pattern: /\bfinance\b/i, category: "Economía y negocios" },
  { pattern: /\binvest/i, category: "Economía y negocios" },
  { pattern: /\bmarketing\b/i, category: "Economía y negocios" },
  { pattern: /\bleadership\b/i, category: "Economía y negocios" },
  { pattern: /\bentrepreneur/i, category: "Economía y negocios" },

  { pattern: /\beducation\b/i, category: "Educación / Pedagogía" },
  { pattern: /\bteaching\b/i, category: "Educación / Pedagogía" },
  { pattern: /\bschool\b/i, category: "Educación / Pedagogía" },

  { pattern: /\blinguistic/i, category: "Lingüística" },
  { pattern: /\bgrammar\b/i, category: "Lingüística" },
  { pattern: /\btranslation/i, category: "Lingüística" },

  { pattern: /\bcomics?\b/i, category: "Cómics / Novela gráfica" },
  { pattern: /\bgraphic novel/i, category: "Cómics / Novela gráfica" },
  { pattern: /\bmanga\b/i, category: "Cómics / Novela gráfica" },

  { pattern: /\bhumor\b/i, category: "Humor" },
  { pattern: /\bcomedy\b/i, category: "Humor" },
  { pattern: /\bsatire\b/i, category: "Humor" },

  // Catch-all: last priority
  { pattern: /\bfiction\b/i, category: "Ficción literaria" },
  { pattern: /\bnovel\b/i, category: "Ficción literaria" },
  { pattern: /\bliteratur/i, category: "Ficción literaria" },
  { pattern: /\bclassics?\b/i, category: "Ficción literaria" },
  { pattern: /\bshort stor/i, category: "Ficción literaria" },

  // Additional OL subject mappings
  { pattern: /\bconduct of life\b/i, category: "Autoayuda" },
  { pattern: /\bself-help\b/i, category: "Autoayuda" },
  { pattern: /\bpersonal development\b/i, category: "Autoayuda" },
  { pattern: /\bmental health\b/i, category: "Psicología" },
  { pattern: /\bapplied psychology\b/i, category: "Psicología" },
  { pattern: /\bcognitive psychology\b/i, category: "Psicología" },
  { pattern: /\bclinical psychology\b/i, category: "Psicología" },
  { pattern: /\bsocial psychology\b/i, category: "Psicología" },
  { pattern: /\bcommunication\b/i, category: "Psicología" },
  { pattern: /\binterpersonal communication\b/i, category: "Psicología" },
  { pattern: /\bmanagement\b/i, category: "Economía y negocios" },
  { pattern: /\bbusiness communication\b/i, category: "Economía y negocios" },
  { pattern: /\bleadership\b/i, category: "Economía y negocios" },
  { pattern: /\bpersonal growth\b/i, category: "Autoayuda" },
  { pattern: /\blife skills\b/i, category: "Autoayuda" },
  { pattern: /\bsuccess\b/i, category: "Autoayuda" },
  { pattern: /\bmotivation\b/i, category: "Autoayuda" },
  { pattern: /\bself-improvement\b/i, category: "Autoayuda" },
  { pattern: /\bhappiness\b/i, category: "Autoayuda" },
  { pattern: /\bwell-being\b/i, category: "Salud y bienestar" },
  { pattern: /\bwellbeing\b/i, category: "Salud y bienestar" },
  { pattern: /\brelationships\b/i, category: "Psicología" },
  { pattern: /\bparenting\b/i, category: "Familia" },
  { pattern: /\bfamily\b/i, category: "Familia" },
  { pattern: /\bpolitical science\b/i, category: "Historia" },
  { pattern: /\bsociology\b/i, category: "Historia" },
  { pattern: /\bsocial science\b/i, category: "Historia" },
  { pattern: /\bcultural\b/i, category: "Historia" },
  { pattern: /\banthropology\b/i, category: "Historia" },
  { pattern: /\bnature\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\benvironment\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\becology\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\bmath\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\bstatistics\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\bchemistry\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\bgeology\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\bpaleontology\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\bengineering\b/i, category: "Tecnología / Informática" },
  { pattern: /\bdata science\b/i, category: "Tecnología / Informática" },
  { pattern: /\bweb development\b/i, category: "Tecnología / Informática" },
  { pattern: /\bgraphic design\b/i, category: "Arte y fotografía" },
  { pattern: /\bfine arts\b/i, category: "Arte y fotografía" },
  { pattern: /\bphotography\b/i, category: "Arte y fotografía" },
  { pattern: /\bsculpture\b/i, category: "Arte y fotografía" },
  { pattern: /\bfilm\b/i, category: "Arte y fotografía" },
  { pattern: /\bcinema\b/i, category: "Arte y fotografía" },
  { pattern: /\btheater\b/i, category: "Teatro" },
  { pattern: /\bdrama\b/i, category: "Teatro" },
  { pattern: /\bpoetry\b/i, category: "Poesía" },
  { pattern: /\bpoems\b/i, category: "Poesía" },
  { pattern: /\bcookbook\b/i, category: "Cocina / Gastronomía" },
  { pattern: /\bfood\b/i, category: "Cocina / Gastronomía" },
  { pattern: /\bwine\b/i, category: "Cocina / Gastronomía" },
  { pattern: /\bbeer\b/i, category: "Cocina / Gastronomía" },
  { pattern: /\bcocktail/i, category: "Cocina / Gastronomía" },
  { pattern: /\bgarden/i, category: "Hogar y jardín" },
  { pattern: /\bhome\b/i, category: "Hogar y jardín" },
  { pattern: /\bdiy\b/i, category: "Hogar y jardín" },
  { pattern: /\bcraft/i, category: "Arte y fotografía" },
  { pattern: /\bsewing\b/i, category: "Hogar y jardín" },
  { pattern: /\bknitting\b/i, category: "Hogar y jardín" },
  { pattern: /\bpets\b/i, category: "Hogar y jardín" },
  { pattern: /\banimal/i, category: "Ciencia (divulgación)" },
  { pattern: /\bbiography\b/i, category: "Biografía / Memorias" },
  { pattern: /\bautobiography\b/i, category: "Biografía / Memorias" },
  { pattern: /\bmemoir\b/i, category: "Biografía / Memorias" },
  { pattern: /\bdiary\b/i, category: "Biografía / Memorias" },
  { pattern: /\bletters\b/i, category: "Biografía / Memorias" },
  { pattern: /\bjournal/i, category: "Biografía / Memorias" },
  { pattern: /\breligion\b/i, category: "Religión / Espiritualidad" },
  { pattern: /\btheology\b/i, category: "Religión / Espiritualidad" },
  { pattern: /\bmythology\b/i, category: "Fantasía" },
  { pattern: /\bfolklore\b/i, category: "Fantasía" },
  { pattern: /\bfairy tale\b/i, category: "Fantasía" },
  { pattern: /\blgbt\b/i, category: "Ficción literaria" },
  { pattern: /\bgay\b/i, category: "Ficción literaria" },
  { pattern: /\bfeminism\b/i, category: "Ensayo" },
  { pattern: /\bgender\b/i, category: "Ensayo" },
  { pattern: /\brace\b/i, category: "Historia" },
  { pattern: /\bimmigration\b/i, category: "Historia" },
  { pattern: /\burban\b/i, category: "Historia" },
  { pattern: /\barchitecture\b/i, category: "Arte y fotografía" },
  { pattern: /\binterior design\b/i, category: "Arte y fotografía" },
  { pattern: /\bfashion\b/i, category: "Arte y fotografía" },
  { pattern: /\bsex\b/i, category: "Psicología" },
  { pattern: /\bmarriage\b/i, category: "Familia" },
  { pattern: /\bdivorce\b/i, category: "Familia" },
  { pattern: /\bdeath\b/i, category: "Filosofía" },
  { pattern: /\bgrief\b/i, category: "Autoayuda" },
  { pattern: /\baddiction\b/i, category: "Salud y bienestar" },
  { pattern: /\brecovery\b/i, category: "Salud y bienestar" },
  { pattern: /\btrauma\b/i, category: "Psicología" },
  { pattern: /\bsleep\b/i, category: "Salud y bienestar" },
  { pattern: /\bmeditation\b/i, category: "Religión / Espiritualidad" },
  { pattern: /\byoga\b/i, category: "Salud y bienestar" },
  { pattern: /\btai chi\b/i, category: "Salud y bienestar" },
  { pattern: /\bmartial arts\b/i, category: "Deportes" },
  { pattern: /\bchess\b/i, category: "Deportes" },
  { pattern: /\bgaming\b/i, category: "Tecnología / Informática" },
  { pattern: /\bboard game\b/i, category: "Deportes" },
  { pattern: /\btravel\b/i, category: "Viajes" },
  { pattern: /\btourism\b/i, category: "Viajes" },
  { pattern: /\badventure travel\b/i, category: "Viajes" },
  { pattern: /\bguidebook\b/i, category: "Viajes" },
  { pattern: /\blanguage\b/i, category: "Lingüística" },
  { pattern: /\blinguistics\b/i, category: "Lingüística" },
  { pattern: /\bgrammar\b/i, category: "Lingüística" },
  { pattern: /\bvocabulary\b/i, category: "Lingüística" },
  { pattern: /\bwriting\b/i, category: "Ensayo" },
  { pattern: /\bcomposition\b/i, category: "Ensayo" },
  { pattern: /\bjournalism\b/i, category: "Ensayo" },
  { pattern: /\bcreative writing\b/i, category: "Ensayo" },
  { pattern: /\bgrammar\b/i, category: "Lingüística" },
  { pattern: /\bdictionaries\b/i, category: "Lingüística" },
  { pattern: /\bencyclopedia\b/i, category: "Ciencia (divulgación)" },
  { pattern: /\breference\b/i, category: "Ensayo" },
  { pattern: /\bcomic\b/i, category: "Cómics / Novela gráfica" },
  { pattern: /\bgraphic novel\b/i, category: "Cómics / Novela gráfica" },
  { pattern: /\bmanga\b/i, category: "Cómics / Novela gráfica" },
  { pattern: /\bromance\b/i, category: "Romántica" },
  { pattern: /\berotica\b/i, category: "Romántica" },
  { pattern: /\blove story\b/i, category: "Romántica" },
  { pattern: /\bwar\b/i, category: "Historia" },
  { pattern: /\bmilitary\b/i, category: "Historia" },
  { pattern: /\bnavy\b/i, category: "Historia" },
  { pattern: /\bair force\b/i, category: "Historia" },
  { pattern: /\bworld war\b/i, category: "Historia" },
  { pattern: /\bcivil war\b/i, category: "Historia" },
  { pattern: /\brevolution\b/i, category: "Historia" },
  { pattern: /\bafrican american\b/i, category: "Historia" },
  { pattern: /\bblack\b/i, category: "Historia" },
  { pattern: /\bcolonial\b/i, category: "Historia" },
  { pattern: /\bindian\b/i, category: "Historia" },
  { pattern: /\bjapanese\b/i, category: "Historia" },
  { pattern: /\bchinese\b/i, category: "Historia" },
  { pattern: /\blatin america\b/i, category: "Historia" },
  { pattern: /\bafrican\b/i, category: "Historia" },
  { pattern: /\beuropean\b/i, category: "Historia" },
];

/**
 * Maps Open Library subjects to a category name using scoring.
 */
export function mapSubjectsToCategory(subjects: string[]): { categoryName: string; confidence: number } {
  if (!subjects || subjects.length === 0) return { categoryName: "Ficción literaria", confidence: 0 };

  const scores = new Map<string, number>();
  for (const subject of subjects) {
    for (const { pattern, category } of SUBJECT_MAP) {
      if (pattern.test(subject)) scores.set(category, (scores.get(category) || 0) + 1);
    }
  }

  let best = "Ficción literaria", bestScore = 0;
  for (const [cat, score] of scores) {
    if (score > bestScore) { bestScore = score; best = cat; }
  }
  return { categoryName: best, confidence: bestScore > 0 ? Math.min(1, bestScore / subjects.length) : 0 };
}

// ─── 4. lookupOpenLibrary ───────────────────────────────────────

function guessLanguage(langCodes?: string[]): string {
  if (!langCodes?.length) return "Español";
  const c = (langCodes[0] || "").toLowerCase();
  if (c.includes("spa") || c.includes("es")) return "Español";
  if (c.includes("eng") || c.includes("en")) return "English";
  if (c.includes("fre") || c.includes("fr")) return "Français";
  if (c.includes("por") || c.includes("pt")) return "Português";
  if (c.includes("deu") || c.includes("de")) return "Deutsch";
  if (c.includes("ita") || c.includes("it")) return "Italiano";
  return "Español";
}

function titleSimilarity(a: string, b: string): number {
  const an = a.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  const bn = b.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  if (an === bn) return 1;
  if (an.includes(bn) || bn.includes(an)) return 0.85;
  const aw = new Set(an.split(/\s+/));
  const bw = new Set(bn.split(/\s+/));
  let overlap = 0;
  for (const w of aw) if (bw.has(w) && w.length > 2) overlap++;
  return new Set([...aw, ...bw]).size > 0 ? overlap / new Set([...aw, ...bw]).size : 0;
}

async function searchOL(query: string, limit = 3): Promise<OLSearchDoc[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=${limit}` +
    `&fields=key,title,author_name,first_publish_year,publisher,isbn,subject,number_of_pages_median,language,edition_key,subtitle`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS) });
    if (!res.ok) return [];
    const data: OLSearchResponse = await res.json();
    return data.docs || [];
  } catch { return []; }
}

/**
 * Checks if a description is meaningful (not a placeholder, URL, or error message).
 */
export function isGoodDescription(desc: string): boolean {
  if (!desc || desc.length < 30) return false;
  // Filter out "Duplicate of..." messages
  if (/^duplicate\s+of\s/i.test(desc)) return false;
  // Filter out bare URLs
  if (/^https?:\/\//i.test(desc.trim())) return false;
  // Filter out "Libro: X por Y." fallbacks
  if (/^libro:\s*.+\s+por\s+.+\.$/i.test(desc.trim())) return false;
  // Filter out generic scan messages
  if (/escaneado|encontrado en el escaneo/i.test(desc)) return false;
  // Filter out very short descriptions with just title/author
  if (/^\s*.+\s+(de|por)\s+.+\.$/.test(desc.trim()) && desc.length < 80) return false;
  return true;
}

async function getWorkDesc(workKey: string): Promise<string | null> {
  if (!workKey.startsWith("/works/")) return null;
  try {
    const res = await fetch(`https://openlibrary.org${workKey}.json`, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(WORK_TIMEOUT_MS) });
    if (!res.ok) return null;
    const work: OLWork = await res.json();
    let desc = '';
    if (typeof work.description === "string") desc = work.description;
    else if (work.description?.value) desc = work.description.value;
    if (isGoodDescription(desc)) return desc;
    // Try excerpts
    if (work.excerpts?.[0]?.text && work.excerpts[0].text.length > 50) return work.excerpts[0].text;
    return null;
  } catch { return null; }
}

/**
 * Try to fetch description from the first edition of a work.
 */
async function getEditionDesc(editionKey: string): Promise<string | null> {
  if (!editionKey) return null;
  try {
    const res = await fetch(`https://openlibrary.org${editionKey}.json`, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(WORK_TIMEOUT_MS) });
    if (!res.ok) return null;
    const edition = await res.json();
    if (typeof edition.description === "string" && isGoodDescription(edition.description)) return edition.description;
    if (edition.description?.value && isGoodDescription(edition.description.value)) return edition.description.value;
    // Try notes field
    if (edition.notes && typeof edition.notes === "string" && edition.notes.length > 50) return edition.notes;
    return null;
  } catch { return null; }
}

/**
 * Validates that an Open Library cover URL actually returns an image.
 * Uses the .json endpoint to check without downloading the full image.
 * Returns true if the cover exists.
 */
export async function validateCoverUrl(coverUrl: string): Promise<boolean> {
  try {
    // Extract the cover ID from the URL
    // Format: https://covers.openlibrary.org/b/id/{coverId}-L.jpg
    // or:     https://covers.openlibrary.org/b/isbn/{isbn}-L.jpg
    const idMatch = coverUrl.match(/\/b\/id\/(\d+)-/);
    const isbnMatch = coverUrl.match(/\/b\/isbn\/([^/]+)-/);
    const olidMatch = coverUrl.match(/\/b\/olid\/([^/]+)-/);

    if (idMatch) {
      // Use the .json endpoint for /b/id/ URLs
      const jsonUrl = `https://covers.openlibrary.org/b/id/${idMatch[1]}.json`;
      const res = await fetch(jsonUrl, { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        const data = await res.json();
        return !!(data && typeof data === 'object' && 'url' in (data as object));
      }
      return false;
    }

    // For ISBN and OLID URLs, do a lightweight HEAD request
    if (isbnMatch || olidMatch) {
      const res = await fetch(coverUrl, { method: 'HEAD', signal: AbortSignal.timeout(4000) });
      return res.ok && res.headers.get('content-type')?.startsWith('image/');
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Given ISBNs and/or OLIDs, tries to find a valid cover URL.
 * Tests each candidate until one works.
 */
export async function findValidCoverUrl(
  isbns: string[],
  olids?: string[],
): Promise<string | null> {
  const candidates: string[] = [];

  // Build candidates from ISBNs (most reliable)
  for (const isbn of isbns) {
    if (isbn && isbn.length >= 10) {
      candidates.push(`https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`);
    }
  }

  // Build candidates from OLIDs
  if (olids) {
    for (const olid of olids) {
      if (olid) {
        candidates.push(`https://covers.openlibrary.org/b/olid/${olid}-L.jpg`);
      }
    }
  }

  // Try each candidate (max 3 to avoid delays)
  const toTry = candidates.slice(0, 3);
  for (const url of toTry) {
    if (await validateCoverUrl(url)) {
      return url;
    }
  }

  return null;
}

/**
 * Searches Open Library for a book and returns the best match with full metadata.
 */
export async function lookupOpenLibrary(query: string): Promise<OpenLibraryResult | null> {
  console.log(`[OL] Searching: "${query}"`);
  const docs = await searchOL(query);
  if (!docs.length) { console.log(`[OL] No results for "${query}"`); return null; }

  // Pick best result by title similarity
  const queryClean = query.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  let bestDoc = docs[0], bestSim = 0;
  for (const doc of docs) {
    const sim = titleSimilarity(queryClean, doc.title);
    if (sim > bestSim) { bestSim = sim; bestDoc = doc; }
  }

  const author = bestDoc.author_name?.[0] || "Autor desconocido";
  const subjects = bestDoc.subject || [];
  const { categoryName, categoryConfidence } = mapSubjectsToCategory(subjects);

  // Fetch description — try work first, then edition
  let desc = await getWorkDesc(bestDoc.key);
  if (!desc && bestDoc.edition_key?.[0]) {
    desc = await getEditionDesc(`/books/${bestDoc.edition_key[0]}`);
  }
  console.log(`[OL] Best match: "${bestDoc.title}" by ${author} [${categoryName}]${desc ? ' ✓desc' : ' ✗no-desc'}`);

  // Build cover URL from ISBN or edition key
  let coverUrl = '';
  if (bestDoc.isbn?.[0]) {
    coverUrl = `https://covers.openlibrary.org/b/isbn/${bestDoc.isbn[0]}-L.jpg`;
  } else if (bestDoc.edition_key?.[0]) {
    coverUrl = `https://covers.openlibrary.org/b/olid/${bestDoc.edition_key[0]}-L.jpg`;
  }

  return {
    title: bestDoc.title,
    author,
    description: desc || '',  // Empty string if no good description — will be enriched later
    publisher: bestDoc.publisher?.[0] || "",
    yearPublished: bestDoc.first_publish_year || 0,
    isbn: bestDoc.isbn?.[0] || "",
    allIsbns: bestDoc.isbn || [],
    pages: bestDoc.number_of_pages_median || 0,
    subjects: subjects.slice(0, 10),
    language: guessLanguage(bestDoc.language),
    categoryName,
    categoryConfidence,
    coverUrl,
  };
}
