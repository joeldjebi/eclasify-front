import { getLanguage } from '@/i18n';

/** Livres de la Bible (noms usuels de la Louis Segond), pour l'aide à la saisie des versets. */
const BIBLE_BOOKS_FR = [
  'Genèse', 'Exode', 'Lévitique', 'Nombres', 'Deutéronome', 'Josué', 'Juges', 'Ruth',
  '1 Samuel', '2 Samuel', '1 Rois', '2 Rois', '1 Chroniques', '2 Chroniques', 'Esdras', 'Néhémie',
  'Esther', 'Job', 'Psaumes', 'Proverbes', 'Ecclésiaste', 'Cantique des cantiques', 'Ésaïe', 'Jérémie',
  'Lamentations', 'Ézéchiel', 'Daniel', 'Osée', 'Joël', 'Amos', 'Abdias', 'Jonas', 'Michée', 'Nahum',
  'Habacuc', 'Sophonie', 'Aggée', 'Zacharie', 'Malachie',
  'Matthieu', 'Marc', 'Luc', 'Jean', 'Actes', 'Romains', '1 Corinthiens', '2 Corinthiens', 'Galates',
  'Éphésiens', 'Philippiens', 'Colossiens', '1 Thessaloniciens', '2 Thessaloniciens', '1 Timothée',
  '2 Timothée', 'Tite', 'Philémon', 'Hébreux', 'Jacques', '1 Pierre', '2 Pierre', '1 Jean', '2 Jean',
  '3 Jean', 'Jude', 'Apocalypse',
];

/** Mêmes livres, noms anglais usuels (King James / NIV), dans le même ordre. */
const BIBLE_BOOKS_EN = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth',
  '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah',
  'Esther', 'Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Songs', 'Isaiah', 'Jeremiah',
  'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum',
  'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi',
  'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians',
  'Ephesians', 'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy',
  '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James', '1 Peter', '2 Peter', '1 John', '2 John',
  '3 John', 'Jude', 'Revelation',
];

/** Livres de la Bible dans la langue de l'interface. */
export const bibleBooks = (): string[] => (getLanguage() === 'en' ? BIBLE_BOOKS_EN : BIBLE_BOOKS_FR);

/**
 * Livres de la Bible dans la langue de l'interface, lus au moment de l'usage
 * (garde la forme d'un tableau pour les appels existants ; préférer `bibleBooks()`).
 */
export const BIBLE_BOOKS: string[] = new Proxy([] as string[], {
  get: (_target, property) => Reflect.get(bibleBooks(), property),
  has: (_target, property) => Reflect.has(bibleBooks(), property),
  ownKeys: () => Reflect.ownKeys(bibleBooks()),
  getOwnPropertyDescriptor: (_target, property) => {
    const descriptor = Reflect.getOwnPropertyDescriptor(bibleBooks(), property);
    return descriptor && property !== 'length' ? { ...descriptor, configurable: true } : descriptor;
  },
});
