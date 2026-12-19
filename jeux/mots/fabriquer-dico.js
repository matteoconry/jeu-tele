/*
 * Fabrique jeux/mots/mots.txt (dictionnaire de « Mots en duel ») à partir de la liste libre
 * an-array-of-french-words (licence MIT, ~336 000 mots, issue de la liste de Letterpress).
 *
 *   npm pack an-array-of-french-words && tar xzf an-array-of-french-words-*.tgz
 *   node jeux/mots/fabriquer-dico.js package/index.json
 *
 * On garde les mots de 2 à 15 lettres sans trait d'union ni apostrophe ni majuscule (pas de noms propres),
 * sans accents et en majuscules. Le fichier est « compressé par préfixe » : chaque ligne commence par le nombre
 * de lettres communes avec le mot précédent (en base 36), suivi de la fin du mot.
 */
const fs = require('fs');
const path = require('path');
const liste = require(path.resolve(process.argv[2]));
// Petits mots courants absents de la liste d'origine
const AJOUTS = 'AA AY BA BE BI DA JA KA OM QI VE WU WOK WOKS QUIZ WEB WEBS BLOG BLOGS SELFIE SELFIES GEEK GEEKS'.split(' ');

const mots = new Set(AJOUTS);
for (const m of liste) {
  if (!/^[a-zàâäçéèêëîïôöùûüÿœæ]+$/.test(m)) continue;
  const s = m.replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  if (s.length >= 2 && s.length <= 15) mots.add(s);
}
let avant = '';
const lignes = [...mots].sort().map(function (m) {
  let p = 0;
  while (p < avant.length && p < m.length && avant[p] === m[p]) p++;
  avant = m;
  return p.toString(36) + m.slice(p);
});
fs.writeFileSync(path.join(__dirname, 'mots.txt'), lignes.join('\n') + '\n');
console.log(mots.size + ' mots');
