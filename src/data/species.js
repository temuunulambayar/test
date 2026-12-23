// Biologie & Balancing aller Arten. Das Aussehen steht in render/fishspecs.js.
// S = Größenwert (die Zahl über dem Fisch).
export const STAGES = [
  { s: 5, name: 'Winziger Fisch' }, { s: 12, name: 'Kleiner Tropenfisch' }, { s: 28, name: 'Mittelgroßer Fisch' }, { s: 60, name: 'Schneller Raubfisch' },
  { s: 125, name: 'Großer Meeresjäger' }, { s: 250, name: 'Hai' }, { s: 480, name: 'Apex Predator' },
];
export const stageOf = (S) => { let i = 0; while (i < STAGES.length - 1 && S >= STAGES[i + 1].s) i++; return i; };
/** Körperlänge in Welteinheiten. */
export const lengthOf = (S) => 27 * S ** 0.55;

/** Sechs Seltenheitsstufen, aufsteigend. c/c2 = Leitfarben, d = Kurzbeschreibung im Shop */
export const RARITY = {
  rare: { n: 'Selten', c: '#4ab4ff', c2: '#2a6ae8', d: 'Eigenwillige Bewohner der Riffe und Schelfmeere' },
  superrare: { n: 'Super Rare', c: '#3dffb0', c2: '#0aa88a', d: 'Sonderbare Geschöpfe mit eigenen Tricks' },
  epic: { n: 'Episch', c: '#c46aff', c2: '#6a2ae0', d: 'Leuchtende Jäger aus der Dunkelheit' },
  mythic: { n: 'Mythisch', c: '#ff5ab4', c2: '#3ad8ff', d: 'Wesen aus Licht, Strömung und Magie' },
  legendary: { n: 'Legendär', c: '#ffb52e', c2: '#ff5a1a', d: 'Von ihnen erzählen sich selbst Haie Geschichten' },
  superlegendary: { n: 'Superlegendär', c: '#fff0b8', c2: '#b06aff', d: 'Es gibt nur vier. Das Meer verstummt, wenn sie kommen' },
};

// tier = Evolutionsstufe (1–7) · range = natürliche Größe · next = Form nach der Weiterentwicklung
// h = Körperhöhe relativ zur Länge · k = Längenfaktor · ai = bevorzugte Persönlichkeiten
const D = {
  // klein
  clown: { n: 'Clownfisch', tier: 1, range: [3, 14], sp: 1, turn: 1.1, h: 0.36, ai: ['timid', 'nimble'], next: 'tang', price: 0, rar: 'rare', perk: ['regen', 'Heilt 50 % schneller'], txt: 'Klein, zäh und mit großem Herz. Der perfekte Start.' },
  sardine: { n: 'Sardine', tier: 1, range: [2, 9], sp: 1.08, turn: 1.1, h: 0.2, ai: ['school'], next: 'tuna', price: 250, rar: 'rare', perk: ['speed', '+6 % Tempo'], txt: 'Im Schwarm stark, allein blitzschnell.' },
  guppy: { n: 'Guppy', tier: 1, range: [2, 8], sp: 0.96, turn: 1.3, h: 0.24, ai: ['school', 'nimble'], next: 'tropical', price: 200, rar: 'rare', perk: ['turn', '+20 % Wendigkeit'], txt: 'Schillernder Schweif, unfassbar wendig.' },
  tropical: { n: 'Feenbarsch', tier: 1, range: [3, 16], sp: 1.02, turn: 1.15, h: 0.3, ai: ['nimble', 'timid', 'school'], next: 'angelfish', price: 350, rar: 'rare', perk: ['coins', '+10 % Münzen'], txt: 'Violett-goldener Riffbewohner mit Glück.' },
  tang: { n: 'Doktorfisch', tier: 2, range: [5, 24], sp: 1.04, turn: 1.1, h: 0.36, ai: ['timid', 'nimble', 'school'], next: 'angelfish', price: 600, rar: 'superrare', perk: ['dash', 'Dash lädt 20 % schneller'], txt: 'Mit Skalpell am Schwanzstiel.' },
  neon: { n: 'Neonfisch', tier: 1, range: [2, 7], sp: 1.1, turn: 1.25, h: 0.22, ai: ['school'], next: 'tropical', price: 400, rar: 'superrare', perk: ['energy', '+25 % Energie'], txt: 'Ein lebender Leuchtstreifen.' },
  lantern: { n: 'Laternenfisch', tier: 2, range: [8, 40], sp: 1.02, turn: 1.15, h: 0.26, ai: ['school', 'timid'], next: 'viper', price: 900, rar: 'superrare', perk: ['light', 'Leuchtet in der Tiefsee'], txt: 'Trägt sein eigenes Sternenbild.' },
  // mittel
  puffer: { n: 'Kugelfisch', tier: 2, range: [10, 46], sp: 0.86, turn: 1, h: 0.46, ai: ['timid', 'territorial'], next: 'parrot', price: 1100, rar: 'superrare', perk: ['armor', '−25 % Schaden'], txt: 'Stachelig, giftig, schlecht gelaunt.' },
  angelfish: { n: 'Kaiserfisch', tier: 3, range: [12, 55], sp: 1, turn: 1.12, h: 0.42, ai: ['territorial', 'nimble'], next: 'barracuda', price: 1400, rar: 'superrare', perk: ['coins', '+15 % Münzen'], txt: 'Majestät des Riffs.' },
  parrot: { n: 'Papageifisch', tier: 3, range: [14, 62], sp: 0.96, turn: 1, h: 0.34, ai: ['timid', 'opportunist'], next: 'bigcuda', price: 1500, rar: 'superrare', perk: ['growth', '+10 % Wachstum'], txt: 'Knabbert Korallen zu Sand.' },
  seahorse: { n: 'Seepferdchen', tier: 2, range: [6, 26], sp: 0.72, turn: 1.3, h: 0.5, k: 0.95, ai: ['timid'], next: 'angelfish', price: 1200, rar: 'epic', perk: ['stealth', 'Raubfische sehen dich später'], txt: 'Langsam, stolz und kaum zu entdecken.' },
  barracuda: { n: 'Barrakuda', tier: 4, range: [28, 110], sp: 1.14, turn: 0.95, h: 0.16, k: 1.25, ai: ['aggressive', 'ambush'], next: 'tuna', price: 2200, rar: 'epic', perk: ['bite', '+20 % Bissschaden'], txt: 'Silberner Speer mit Zähnen.' },
  moray: { n: 'Muräne', tier: 4, range: [30, 130], sp: 0.92, turn: 1.25, h: 0.13, k: 1.45, ai: ['ambush'], next: 'bigcuda', price: 2400, rar: 'epic', perk: ['bite', '+25 % Bissschaden'], txt: 'Lauert im Fels und schlägt blitzartig zu.' },
  // groß
  tuna: { n: 'Thunfisch', tier: 5, range: [50, 210], sp: 1.16, turn: 0.95, h: 0.3, ai: ['school', 'nimble'], next: 'reefshark', price: 3200, rar: 'epic', perk: ['speed', '+10 % Tempo'], txt: 'Reiner Muskel, gebaut für Geschwindigkeit.' },
  swordfish: { n: 'Schwertfisch', tier: 5, range: [70, 290], sp: 1.24, turn: 0.82, h: 0.18, k: 1.3, ai: ['aggressive', 'nimble'], next: 'hammerhead', price: 4200, rar: 'mythic', perk: ['pierce', 'Dash-Treffer +50 % Schaden'], txt: 'Der schnellste Fechter der Meere.' },
  ray: { n: 'Manta', tier: 5, range: [70, 320], sp: 0.98, turn: 1, h: 0.42, k: 1.1, ai: ['timid', 'opportunist'], next: 'orca', price: 3800, rar: 'epic', perk: ['magnet', 'Dauerhafter Mini-Magnet'], txt: 'Gleitet wie ein Schatten durchs Blau.' },
  bigcuda: { n: 'Riesenbarrakuda', tier: 5, range: [90, 340], sp: 1.14, turn: 0.9, h: 0.2, k: 1.28, ai: ['aggressive', 'ambush'], next: 'reefshark', price: 4000, rar: 'mythic', perk: ['bite', '+30 % Bissschaden'], txt: 'Doppelt so groß, dreimal so wütend.' },
  reefshark: { n: 'Riffhai', tier: 6, shark: 1, range: [70, 380], sp: 1.08, turn: 0.95, h: 0.22, k: 1.15, ai: ['aggressive', 'territorial', 'opportunist'], next: 'greatwhite', price: 5500, rar: 'mythic', perk: ['smell', 'Beute wird markiert'], txt: 'Patrouille mit schwarzen Flossenspitzen.' },
  // besonders
  hammerhead: { n: 'Hammerhai', tier: 6, shark: 1, range: [140, 560], sp: 1.06, turn: 1.05, h: 0.24, k: 1.18, ai: ['aggressive', 'opportunist'], next: 'greatwhite', price: 7500, rar: 'mythic', perk: ['smell', 'Beute wird markiert'], txt: 'Sieht alles. Vergisst nichts.' },
  greatwhite: { n: 'Weißer Hai', tier: 7, shark: 1, range: [220, 850], sp: 1.08, turn: 0.9, h: 0.28, k: 1.15, ai: ['aggressive', 'territorial'], next: null, price: 12000, rar: 'mythic', perk: ['bite', '+35 % Bissschaden'], txt: 'Der König der Haie.' },
  whaleshark: { n: 'Walhai', tier: 7, shark: 1, range: [300, 950], sp: 0.8, turn: 0.7, h: 0.27, k: 1.3, ai: ['gentle'], next: null, price: 9500, rar: 'mythic', perk: ['armor', '−40 % Schaden'], txt: 'Sanfter Riese unter Sternenpunkten.' },
  orca: { n: 'Orca', tier: 7, range: [240, 900], sp: 1.12, turn: 0.95, h: 0.28, k: 1.12, ai: ['aggressive', 'opportunist'], next: null, price: 14000, rar: 'mythic', perk: ['dash', 'Dash lädt 35 % schneller'], txt: 'Klüger als alles, was er jagt.' },
  squid: { n: 'Riesenkalmar', tier: 7, range: [200, 850], sp: 1.02, turn: 1.1, h: 0.2, k: 1.35, ai: ['ambush', 'aggressive'], next: null, price: 16000, rar: 'legendary', perk: ['poison', 'Giftwolke doppelt so stark'], txt: 'Acht Arme, zwei Tentakel, null Gnade.' },
  megalodon: { n: 'Megalodon', tier: 7, shark: 1, range: [450, 1300], sp: 1.04, turn: 0.8, h: 0.34, k: 1.2, ai: ['aggressive'], next: null, price: 30000, rar: 'legendary', perk: ['bite', '+60 % Bissschaden'], txt: 'Ausgestorben? Niemand hat es ihm gesagt.' },
  angler: { n: 'Anglerfisch', tier: 5, range: [60, 380], sp: 0.88, turn: 1, h: 0.42, ai: ['ambush'], next: 'squid', price: 4500, rar: 'epic', perk: ['light', 'Leuchtet in der Tiefsee'], txt: 'Folge nicht dem Licht.' },
  viper: { n: 'Viperfisch', tier: 4, range: [35, 260], sp: 1.1, turn: 1.1, h: 0.16, k: 1.25, ai: ['aggressive', 'ambush'], next: 'angler', price: 2800, rar: 'epic', perk: ['bite', '+25 % Bissschaden'], txt: 'Mehr Zahn als Fisch.' },
  // neutral
  jelly: { n: 'Leuchtqualle', tier: 3, neutral: 'jelly', range: [16, 160], sp: 0.28, turn: 1, h: 0.45, k: 0.9, ai: ['drift'], txt: 'Schön. Schmerzhaft.' },
  turtle: { n: 'Meeresschildkröte', tier: 4, range: [50, 240], sp: 0.7, turn: 0.9, h: 0.3, ai: ['gentle'], txt: 'Hat es nie eilig.' },
};
export const ANIM = { orca: 1, whaleshark: 0, moray: 2, serpent: 2, ray: 3, squid: 4, jelly: 5, seahorse: 6, turtle: 3 };
export const TEETH = { barracuda: 1, moray: 1, bigcuda: 1.1, reefshark: 1, hammerhead: 1, greatwhite: 1.15, orca: 0.8, megalodon: 1.3, angler: 1.6, viper: 1.7, serpent: 1.3, abyssal: 1.4 };
for (const id in D) { const s = D[id]; s.id = id; s.k = s.k || 1; s.upright = id === 'jelly' || id === 'seahorse'; }
export const SPECIES = D;
export const PLAYABLE = Object.keys(D).filter((k) => D[k].price !== undefined);

/** Aktuelle Körperform: Startart, bis die Evolutionsstufe sie überholt – dann die nächste Form der Linie. */
export function formAt(start, stage) {
  let id = start;
  while (D[id].next && stage + 1 > D[id].tier) id = D[id].next;
  return id;
}
export function evoLine(start) { const l = [start]; while (D[l[l.length - 1]].next) l.push(D[l[l.length - 1]].next); return l; }
