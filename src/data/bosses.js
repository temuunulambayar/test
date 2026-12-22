export const BOSSES = {
  orca: { n: 'Legendäre Orca', layer: 'b_orca', anim: 'orca', len: 860, h: 0.28, hp: 620, sp: 1.15, coins: 350, col: '#ffcf4a', pat: ['sonar', 'rush', 'tailwave'], line: 'Ihr Lied bringt den Ozean zum Beben.' },
  squid: { n: 'Riesenkalmar der Tiefe', layer: 'b_squid', anim: 'squid', len: 1150, h: 0.22, hp: 850, sp: 0.85, coins: 500, col: '#d070ff', pat: ['tentacles', 'ink', 'lunge', 'tentacles'], line: 'Zehn Arme greifen aus der Dunkelheit.' },
  abyssal: { n: 'Abyssaler Hai', layer: 'b_abyssal', anim: 'greatwhite', len: 1150, h: 0.28, hp: 1050, sp: 1.1, coins: 650, col: '#48f0ff', pat: ['vanish', 'mines', 'rush'], line: 'Du siehst ihn erst, wenn es zu spät ist.' },
  megalodon: { n: 'Megalodon', layer: 'b_megalodon', anim: 'megalodon', len: 1500, h: 0.34, hp: 1500, sp: 1.05, coins: 900, col: '#ff5a30', pat: ['rush', 'rush', 'tailwave', 'roar'], line: 'Zwanzig Meter Zorn aus der Urzeit.' },
  serpent: { n: 'Urzeitliche Seeschlange', layer: 'b_serpent', anim: 'serpent', len: 2300, h: 0.12, hp: 1700, sp: 1.2, coins: 1100, col: '#5affd0', pat: ['bolts', 'coil', 'lunge', 'bolts'], line: 'Älter als die Kontinente.' },
};
export const BOSS_IDS = Object.keys(BOSSES);
