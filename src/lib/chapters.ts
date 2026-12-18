import type { Locale } from '@/i18n';
import { withBase } from './url';
import { books } from '@/config/books';

// The 3D reader has a cover and an index before the ten spreads.
export const mathBook = books.find(book => book.kind === 'interactive')!;
export const chapters = [
  ['Le nombre d’or', 'The golden ratio', 'φ = (1 + √5) / 2', 'Dans un rectangle d’or, retirer un carré laisse un rectangle de mêmes proportions.', 'Removing a square from a golden rectangle leaves a rectangle with the same proportions.'],
  ['Les solides de Platon', 'The Platonic solids', 'V − E + F = 2', 'Comptez les sommets, les arêtes et les faces d’un icosaèdre. Avec 12 sommets, 30 arêtes et 20 faces, la formule d’Euler donne 2.', 'Count the vertices, edges and faces of an icosahedron. With 12 vertices, 30 edges and 20 faces, Euler’s formula gives 2.'],
  ['L’ensemble de Mandelbrot', 'The Mandelbrot set', 'zₙ₊₁ = zₙ² + c', 'Partez de zéro et répétez la formule. Les valeurs complexes de c pour lesquelles la suite reste bornée forment l’ensemble de Mandelbrot.', 'Start at zero and iterate. The complex values of c for which the sequence stays bounded form the Mandelbrot set.'],
  ['Le tesseract', 'The tesseract', '2⁴ = 16', 'Reliez deux cubes identiques dans une quatrième dimension. Les 16 sommets ainsi obtenus dessinent un hypercube à huit cellules cubiques.', 'Join two identical cubes along a fourth dimension. The resulting 16 vertices define a hypercube with eight cubic cells.'],
  ['Le hasard', 'Chance', 'P(X = 6) = 1/6', 'Lancez un dé équilibré. À mesure que les lancers indépendants se multiplient, la fréquence des six tend vers un sixième.', 'Roll a fair die. As the number of independent rolls grows, the frequency of sixes tends to one sixth.'],
  ['Les ondes', 'Waves', 'y = A sin(ωt + φ)', 'Modifiez l’amplitude pour changer la hauteur des crêtes. La phase décale la courbe dans le temps.', 'Change the amplitude to raise the peaks. The phase shifts the wave in time.'],
  ['La tangente', 'The tangent', 'f(x) = x²  ·  f′(x) = 2x', 'Faites glisser un point sur une parabole. La pente de la tangente devient nulle au sommet, puis change de signe.', 'Slide a point along a parabola. The slope of its tangent reaches zero at the vertex and changes sign.'],
  ['L’intégrale', 'The integral', '∫₀¹ x² dx = 1/3', 'Approchez l’aire sous une parabole avec des rectangles. Des tranches de plus en plus fines font converger la somme vers l’intégrale.', 'Approximate the area under a parabola with rectangles. As the slices get thinner, their sum converges to the integral.'],
  ['Les transformations', 'Transformations', '(x, y) ↦ (−y, x)', 'Un quart de tour dans le sens inverse des aiguilles d’une montre échange les coordonnées et inverse un signe. Les distances restent les mêmes.', 'A quarter turn counterclockwise swaps the coordinates and reverses one sign. Distances stay the same.'],
  ['L’infini', 'Infinity', 'n ↦ 2n', 'Associez chaque entier naturel à son double. Chaque nombre pair a un unique partenaire, alors que les impairs sont absents de la liste des doubles.', 'Pair each natural number with its double. Every even number has exactly one partner, even though no odd number appears among the doubles.'],
] as const;

export function chapterList(locale: Locale) {
  return chapters.map(([fr, en, formula, frText, enText], i) => ({
    number: i + 1,
    title: locale === 'fr' ? fr : en,
    text: locale === 'fr' ? frText : enText,
    formula,
    url: readerUrl(locale, i + 1),
  }));
}

export function readerUrl(locale: Locale, chapter?: number) {
  return withBase(mathBook.demo!) + 'index.html?lang=' + locale + (chapter ? '&chapter=' + chapter : '');
}
