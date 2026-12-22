// Spielmodi & Herausforderungen. zone = feste Arena im Stil dieses Gebiets, sonst die ganze Welt.
export const MODES = {
  classic: { n: 'Classic Survival', d: 'Überleben, fressen, wachsen. Fünf Gebiete, fünf Bosse, ein Ozean.', col: '#2fd0ff', rivals: 11, npc: 52, bosses: true, gates: true, start: 5 },
  endless: { n: 'Endless Ocean', d: 'Alle Gebiete offen. Jede Welle macht die Gegner schneller und gieriger.', col: '#4affc0', rivals: 9, npc: 54, start: 5, waves: true },
  bosshunt: { n: 'Boss Hunt', d: 'Fünf Giganten nacheinander. Zähne zeigen.', col: '#ff5a5a', rivals: 0, npc: 16, zone: 1, w: 5600, start: 170, hunt: ['orca', 'squid', 'abyssal', 'megalodon', 'serpent'], themes: [1, 2, 3, 4, 4], noThreat: true },
  coinrush: { n: 'Coin Rush', d: '120 Sekunden. Der ganze Ozean voller Gold.', col: '#ffc62e', rivals: 6, npc: 30, zone: 0, w: 5200, start: 14, time: 120, rush: true },
  arena: { n: 'Arena', d: '20 Rivalen, ein schrumpfender Ring. Nur einer bleibt.', col: '#c86aff', rivals: 19, npc: 26, zone: 1, w: 5600, start: 22, ring: true, noRespawn: true, noThreat: true },
  challenge: { n: 'Challenge Mode', d: 'Acht Spezialaufträge mit eigenen Regeln und Belohnungen.', col: '#ff8a3a', list: true },
};
// goal: [Statistik, Ziel] · fail: Zeit abgelaufen → verloren (außer bei surviveTime)
export const CHALLENGES = [
  { id: 'c_fins', n: 'Flinke Flosse', d: 'Friss 30 Fische in 90 Sekunden.', reward: 250, zone: 0, w: 5200, start: 14, time: 90, npc: 60, rivals: 0, goal: ['eaten', 30] },
  { id: 'c_glass', n: 'Aus Glas', d: 'Überlebe 60 Sekunden. Jeder Treffer ist tödlich.', reward: 350, zone: 1, w: 5600, start: 20, time: 60, npc: 46, rivals: 0, hp: 1, threat: 0.45, goal: ['surviveTime', 60] },
  { id: 'c_dive', n: 'Goldtaucher', d: 'Öffne 5 Schatztruhen in 2 Minuten.', reward: 400, zone: 0, w: 6800, start: 24, time: 120, npc: 40, rivals: 3, chests: 6, goal: ['chests', 5] },
  { id: 'c_grow', n: 'Vom Winzling zum Jäger', d: 'Erreiche Größe 60 in 3½ Minuten.', reward: 500, zone: 1, w: 6800, start: 6, time: 210, npc: 60, rivals: 4, goal: ['size', 60] },
  { id: 'c_shark', n: 'Haijagd', d: 'Erlege 3 Haie in 3 Minuten.', reward: 650, zone: 1, w: 6400, start: 190, time: 180, npc: 40, rivals: 0, sharks: true, goal: ['sharks', 3] },
  { id: 'c_jelly', n: 'Quallenballett', d: 'Sammle 40 Münzen zwischen hungrigen Quallen – in 100 Sekunden.', reward: 550, zone: 2, w: 4600, start: 12, time: 100, npc: 44, rivals: 0, only: ['jelly', 'lantern'], rush: true, jelly: true, goal: ['coins', 40] },
  { id: 'c_dark', n: 'Blackout', d: 'Überlebe 2 Minuten in völliger Finsternis.', reward: 700, zone: 3, w: 6000, start: 110, time: 120, npc: 44, rivals: 0, dark: 0.92, threat: 0.32, goal: ['surviveTime', 120] },
  { id: 'c_goliath', n: 'David gegen Goliath', d: 'Besiege den Megalodon mit Startgröße 200.', reward: 1500, zone: 4, w: 5600, start: 200, npc: 18, rivals: 0, hunt: ['megalodon'], themes: [4], noThreat: true, goal: ['bosses', 1] },
];
