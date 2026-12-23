// stat verweist auf Zähler in save.stats; Maximalwerte (MAXED) werden nicht addiert.
export const MAXED = ['maxTime', 'maxSize', 'maxStage', 'maxCombo', 'zones', 'bestRush', 'maxWave'];
export const DAILY = [
  { id: 'd1', stat: 'small', goal: 50, reward: 150, text: 'Friss 50 kleine Fische' }, { id: 'd2', stat: 'maxTime', goal: 300, reward: 180, text: 'Überlebe 5 Minuten in einer Runde' }, { id: 'd3', stat: 'coins', goal: 500, reward: 200, text: 'Sammle 500 Münzen' },
  { id: 'd4', stat: 'sharks', goal: 1, reward: 200, text: 'Besiege einen Hai' }, { id: 'd5', stat: 'chests', goal: 4, reward: 160, text: 'Öffne 4 Schatztruhen' }, { id: 'd6', stat: 'rivals', goal: 5, reward: 180, text: 'Friss 5 Rivalen' },
  { id: 'd7', stat: 'maxCombo', goal: 12, reward: 170, text: 'Erreiche eine 12er-Kombo' }, { id: 'd8', stat: 'maxSize', goal: 60, reward: 170, text: 'Erreiche Größe 60' }, { id: 'd9', stat: 'abilities', goal: 30, reward: 140, text: 'Setze 30 Fähigkeiten ein' },
  { id: 'd10', stat: 'runs', goal: 4, reward: 130, text: 'Spiele 4 Runden' }, { id: 'd11', stat: 'evolutions', goal: 8, reward: 180, text: 'Entwickle dich 8-mal weiter' }, { id: 'd12', stat: 'bosses', goal: 1, reward: 320, text: 'Besiege einen Boss' },
];
const L = (id, stat, text, goals, rewards) => ({ id, stat, text, goals, rewards });
export const LINES = [
  L('eat', 'eaten', (n) => `Friss insgesamt ${n} Fische`, [50, 250, 1000, 4000], [100, 300, 900, 3000]), L('time', 'maxTime', (n) => `Überlebe ${n / 60} Minuten in einer Runde`, [180, 300, 600, 1200], [120, 250, 700, 2000]),
  L('size', 'maxSize', (n) => `Erreiche Größe ${n}`, [28, 60, 250, 800], [120, 250, 800, 2400]), L('shark', 'sharks', (n) => (n === 1 ? 'Besiege einen Hai' : `Besiege ${n} Haie`), [1, 10, 50, 200], [200, 500, 1500, 4000]),
  L('coin', 'coins', (n) => `Sammle insgesamt ${n} Münzen`, [500, 2500, 10000, 50000], [150, 500, 1500, 5000]), L('zone', 'zones', (n) => (n === 2 ? 'Entdecke ein neues Gebiet' : `Entdecke ${n} Gebiete`), [2, 3, 4, 5], [200, 400, 800, 1500]),
  L('boss', 'bosses', (n) => (n === 1 ? 'Besiege einen Boss' : `Besiege ${n} Bosse`), [1, 5, 20, 60], [400, 1000, 3000, 8000]), L('chest', 'chests', (n) => `Öffne ${n} Schatztruhen`, [3, 15, 60, 200], [120, 350, 1000, 2500]),
  L('rival', 'rivals', (n) => `Friss ${n} Rivalen`, [3, 25, 100, 400], [120, 400, 1200, 3500]), L('wave', 'maxWave', (n) => `Erreiche Welle ${n} in Endless Ocean`, [5, 10, 20, 30], [250, 600, 1600, 4000]),
];
const A = (id, n, text, stat, goal, reward, icon) => ({ id, n, text, stat, goal, reward, icon });
export const ACHIEVEMENTS = [
  A('first', 'Erster Bissen', 'Friss deinen ersten Fisch', 'eaten', 1, 50, 'fish'), A('hunter', 'Unersättlich', 'Friss 500 Fische', 'eaten', 500, 400, 'fish'), A('swarm', 'Schwarmschreck', 'Friss 2 500 Fische', 'eaten', 2500, 1500, 'fish'),
  A('evo4', 'Zähne zeigen', 'Erreiche Stufe 4', 'maxStage', 4, 250, 'evo'), A('evo6', 'Haialarm', 'Erreiche Stufe 6', 'maxStage', 6, 600, 'evo'), A('apex', 'Apex Predator', 'Erreiche Stufe 7', 'maxStage', 7, 1200, 'evo'), A('titan', 'Titan der Meere', 'Erreiche Größe 1000', 'maxSize', 1000, 3000, 'evo'),
  A('combo15', 'Fressrausch', 'Erreiche eine 15er-Kombo', 'maxCombo', 15, 300, 'bolt'), A('combo30', 'Maschine', 'Erreiche eine 30er-Kombo', 'maxCombo', 30, 1200, 'bolt'), A('surv10', 'Zäher Brocken', 'Überlebe 10 Minuten', 'maxTime', 600, 700, 'clock'),
  A('zone3', 'Tiefenrausch', 'Entdecke den Deep Ocean', 'zones', 3, 350, 'map'), A('zone4', 'In den Abgrund', 'Entdecke den Abyss', 'zones', 4, 700, 'map'), A('zone5', 'Legendenland', 'Entdecke den Legendary Ocean', 'zones', 5, 1500, 'map'),
  A('b_orca', 'Verstummtes Lied', 'Besiege die Legendäre Orca', 'b_orca', 1, 500, 'skull'), A('b_squid', 'Zehn Arme weniger', 'Besiege den Riesenkalmar der Tiefe', 'b_squid', 1, 700, 'skull'), A('b_abyssal', 'Licht im Dunkel', 'Besiege den Abyssalen Hai', 'b_abyssal', 1, 900, 'skull'), A('b_megalodon', 'Wieder ausgestorben', 'Besiege den Megalodon', 'b_megalodon', 1, 1300, 'skull'), A('b_serpent', 'Drachentöter', 'Besiege die Urzeitliche Seeschlange', 'b_serpent', 1, 1500, 'skull'),
  A('hunt', 'Großwildjäger', 'Schließe Boss Hunt ab', 'huntWins', 1, 2500, 'skull'), A('arena', 'Letzter im Ring', 'Gewinne eine Arena', 'arenaWins', 1, 800, 'crown'), A('arena5', 'Champion', 'Gewinne 5 Arenen', 'arenaWins', 5, 2500, 'crown'), A('rush', 'Goldrausch', 'Sammle 300 Münzen in Coin Rush', 'bestRush', 300, 600, 'coin'),
  A('chal4', 'Herausforderer', 'Schließe 4 Challenges ab', 'chal', 4, 800, 'star'), A('chal8', 'Perfektionist', 'Schließe alle Challenges ab', 'chal', 8, 3000, 'star'), A('rich', 'Schatzmeister', 'Sammle insgesamt 25 000 Münzen', 'coins', 25000, 2500, 'coin'), A('style', 'Stilikone', 'Besitze 10 Skins oder Accessoires', 'owned', 10, 1000, 'shop'), A('crea1', 'Fremde Wesen', 'Besitze 3 Kreaturen', 'creatures', 3, 400, 'ring'), A('crea2', 'Menagerie', 'Besitze 12 Kreaturen', 'creatures', 12, 2500, 'ring'), A('crea3', 'Hüter der Tiefe', 'Besitze 25 Kreaturen', 'creatures', 25, 8000, 'ring'), A('zoo', 'Artenvielfalt', 'Schalte 10 Fischarten frei', 'species', 10, 2000, 'fish'),
];
