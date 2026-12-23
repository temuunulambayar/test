import { CREATURES } from './creatures.js';
// Shop-Inhalte. shader = Nummer im Fisch-Shader (render/shaders.js → skin()).
/** Farbskins: Shader über der eigenen Fischart */
export const CLASSIC = [
  { id: 'none', n: 'Natürlich', shader: 0, rar: 'rare', price: 0, d: 'So, wie der Ozean dich schuf.' },
  { id: 'crimson', n: 'Crimson Fish', shader: 11, rar: 'rare', price: 300, d: 'Tiefrot wie glühende Korallen.' },
  { id: 'emerald', n: 'Emerald Fish', shader: 12, rar: 'rare', price: 300, d: 'Geschliffen aus Smaragdwasser.' },
  { id: 'tiger', n: 'Tiger Fish', shader: 13, rar: 'superrare', price: 750, d: 'Gestreift, gefährlich, unübersehbar.' },
  { id: 'shadow', n: 'Shadow Fish', shader: 14, rar: 'superrare', price: 900, d: 'Schwarze Seide mit violettem Schein.' },
  { id: 'toxic', n: 'Toxic Fish', shader: 10, rar: 'superrare', price: 1200, d: 'Blubbert. Nicht anfassen.' },
  { id: 'ice', n: 'Ice Fish', shader: 9, rar: 'epic', price: 2000, d: 'Gefrorenes Licht aus dem Polarmeer.' },
  { id: 'ghost', n: 'Ghost Fish', shader: 7, rar: 'epic', price: 2400, d: 'Halb hier, halb woanders.' },
  { id: 'neon', n: 'Neon Fish', shader: 3, rar: 'epic', price: 2800, d: 'Pulsierende Lichtlinien auf Nachtschwarz.' },
  { id: 'golden', n: 'Golden Fish', shader: 1, rar: 'mythic', price: 4500, d: 'Pures, poliertes Gold.' },
  { id: 'cyber', n: 'Cyber Fish', shader: 8, rar: 'mythic', price: 5000, d: 'Firmware 9.4 – bereit zur Jagd.' },
  { id: 'lava', n: 'Lava Fish', shader: 6, rar: 'mythic', price: 6000, d: 'Unter der Kruste kocht es.' },
  { id: 'diamond', n: 'Diamond Fish', shader: 2, rar: 'mythic', price: 7000, d: 'Tausend Facetten, kein Kratzer.' },
  { id: 'rainbow', n: 'Rainbow Fish', shader: 5, rar: 'legendary', price: 10000, d: 'Alle Farben. Gleichzeitig.' },
  { id: 'galaxy', n: 'Galaxy Fish', shader: 4, rar: 'legendary', price: 14000, d: 'In ihm drehen sich echte Sterne.' },
  { id: 'phoenix', n: 'Phoenix Fish', shader: 15, rar: 'legendary', price: 18000, d: 'Brennt selbst unter Wasser.' },
].map((s) => ({ ...s, grp: 'color', need: [] }));
export const SKINS = [...CLASSIC, ...CREATURES];
export const HATS = [
  { id: 'none', n: 'Kein Kopfschmuck', rar: 'rare', price: 0 },
  { id: 'snorkel', n: 'Schnorchel', rar: 'rare', price: 250 }, { id: 'party', n: 'Partyhut', rar: 'rare', price: 350 }, { id: 'captain', n: 'Kapitänsmütze', rar: 'superrare', price: 800 }, { id: 'pirate', n: 'Piratenhut', rar: 'superrare', price: 1100 },
  { id: 'tophat', n: 'Zylinder', rar: 'superrare', price: 1300 }, { id: 'viking', n: 'Wikingerhelm', rar: 'epic', price: 2200 }, { id: 'halo', n: 'Heiligenschein', rar: 'epic', price: 2600 }, { id: 'crown', n: 'Königskrone', rar: 'mythic', price: 5000 }, { id: 'crystalcrown', n: 'Kristallkrone', rar: 'legendary', price: 11000 },
];
export const FINS = [
  { id: 'none', n: 'Eigene Flossen', rar: 'rare', price: 0 },
  { id: 'coral', n: 'Korallenkamm', rar: 'superrare', price: 900 }, { id: 'dragon', n: 'Drachenflosse', rar: 'epic', price: 2400 }, { id: 'jet', n: 'Turbinen-Flosse', rar: 'mythic', price: 4800 }, { id: 'angel', n: 'Engelsschwinge', rar: 'mythic', price: 5600 }, { id: 'flame', n: 'Flammenflosse', rar: 'legendary', price: 9500 },
];
export const TRAILS = [
  { id: 'none', n: 'Blasenspur', rar: 'rare', price: 0 },
  { id: 'spark', n: 'Sternenstaub', rar: 'superrare', price: 800 }, { id: 'ink', n: 'Tintenwolke', rar: 'superrare', price: 950 }, { id: 'fire', n: 'Feuerschweif', rar: 'epic', price: 2300 }, { id: 'ice', n: 'Frosthauch', rar: 'epic', price: 2300 }, { id: 'rainbow', n: 'Regenbogenband', rar: 'mythic', price: 5200 }, { id: 'void', n: 'Leere', rar: 'legendary', price: 9000 },
];
export const AURAS = [
  { id: 'none', n: 'Keine Aura', rar: 'rare', price: 0 },
  { id: 'glow', n: 'Sanftes Leuchten', rar: 'rare', price: 400, c: '#8ff0ff' }, { id: 'gold', n: 'Goldener Schein', rar: 'epic', price: 2500, c: '#ffc83a' }, { id: 'orbit', n: 'Perlen-Orbit', rar: 'epic', price: 3000, c: '#ffffff' }, { id: 'storm', n: 'Sturm-Aura', rar: 'mythic', price: 6000, c: '#7a9cff' }, { id: 'cosmic', n: 'Kosmische Aura', rar: 'legendary', price: 12000, c: '#c86aff' },
];
export const ABILITIES = {
  dash: { n: 'Dash', key: 'Leertaste', stage: 0, cd: 4.5, dur: 0.32, col: '#7fe8ff', d: 'Kurzer, heftiger Bewegungsschub.' },
  magnet: { n: 'Coin Magnet', key: '1', stage: 1, cd: 22, dur: 7, col: '#ffcf3a', d: 'Zieht Münzen und Futter aus der Nähe an.' },
  shield: { n: 'Shield', key: '2', stage: 2, cd: 28, dur: 4.5, col: '#5ab8ff', d: 'Blockt jeden Angriff, solange es hält.' },
  invis: { n: 'Invisibility', key: '3', stage: 3, cd: 30, dur: 5.5, col: '#c8a8ff', d: 'Gegner verlieren dich aus den Augen.' },
  poison: { n: 'Poison', key: '4', stage: 4, cd: 32, dur: 5, col: '#8aff3a', d: 'Giftwolke: verlangsamt und schwächt Gegner.' },
  speed: { n: 'Speed Boost', key: 'Shift', stage: 0, cd: 0, dur: 0, col: '#ffb03a', d: 'Halten: deutlich schneller, kostet Energie.' },
};
export const UPGRADES = Object.keys(ABILITIES).map((id) => ({ id, n: ABILITIES[id].n, d: id === 'speed' ? '+15 % Energie je Stufe' : '−8 % Abklingzeit und +10 % Dauer je Stufe', max: 5, price: (l) => [250, 600, 1300, 2600, 5000][l] }));
export const CATALOG = { skins: SKINS, hats: HATS, fins: FINS, trails: TRAILS, auras: AURAS };
