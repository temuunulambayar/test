// Die fünf Ozean-Gebiete liegen nebeneinander; der Meeresboden fällt zu jedem Gebiet weiter ab.
// Farben: top/mid/bot = Wasser, ray = Lichtstrahlen, sun/amb/rim = Objektlicht, g1/g2 = Boden.
export const WORLD_H = 4300;
export const ZONES = [
  { id: 'reef', n: 'Tropical Reef', de: 'Farbenfrohes Korallenriff', w: 6800, stage: 0, size: [2, 44], floor: 3350, boss: null,
    top: '#6af6e0', mid: '#06bcdc', bot: '#1458c4', ray: '#fff0c0', rays: 0.95, surf: 1100, stars: 0, sun: '#fff2d0', sunK: 0.98, amb: '#7fb8d8', ambK: 0.62, rim: '#7ff4ff', rimK: 0.6, caus: 1, caveK: 0.5, caveP: 0.15, caveG: 0, caveR: 0, glow: '#ffe08a', g1: '#e8d3a0', g2: '#7a86a0',
    fish: { clown: 5, guppy: 4, tropical: 5, tang: 4, sardine: 3, neon: 2, seahorse: 2, angelfish: 2.2, puffer: 1.6, parrot: 1.6, turtle: 0.5, barracuda: 0.6, moray: 0.5, reefshark: 0.35 },
    life: [['turtle', 120, 2], ['ray', 190, 2]],
    deco: { reefA: 7, reefB: 7, lettuce: 4, tubes: 3, bluebrain: 3, staghorn: 5, branching: 5, thick: 4, fan: 4, table: 4, brain: 3, sponge: 4, barrel: 2, anemone: 4, kelp: 2, grass: 4, leafy: 3, bush: 4, rockA: 2, rockB: 3, star: 2, clam: 1.2, pearls: 1 }, far: ['pillar', 'pillar', 'arch'], big: ['arch'], dens: 1.25, music: [0, 3, 7, 10, 14] },
  { id: 'open', n: 'Open Ocean', de: 'Weite, Schwärme und schnelle Jäger', w: 8200, stage: 2, size: [6, 190], floor: 3800, boss: 'orca',
    top: '#6fe0ff', mid: '#0a80f0', bot: '#1430a4', ray: '#dff4ff', rays: 0.8, surf: 1000, stars: 0, sun: '#eaf6ff', sunK: 0.92, amb: '#5f9ed8', ambK: 0.6, rim: '#5cc8ff', rimK: 0.65, caus: 0.75, caveK: 0.55, caveP: 0.5, caveG: 0, caveR: 0, glow: '#8af0ff', g1: '#b8b290', g2: '#465a80',
    fish: { sardine: 7, tuna: 3, barracuda: 2.6, swordfish: 1.8, ray: 1.6, bigcuda: 1.2, reefshark: 1.8, turtle: 0.8, tropical: 1.5, tang: 1.5, parrot: 1, hammerhead: 0.7, orca: 0.25, jelly: 0.6, whaleshark: 0.2 },
    life: [['whaleshark', 520, 1], ['ray', 220, 3], ['orca', 250, 2]],
    deco: { reefB: 2.5, reefA: 1.5, lettuce: 1, kelp: 6, grass: 5, rockA: 4, rockB: 4, rockC: 2, bush: 2, brain: 1.5, sponge: 1.5, leafy: 2, anchor: 0.8, amphora: 1, star: 1.5, staghorn: 1.5, fan: 1.5 }, far: ['arch', 'pillar'], big: ['wreck', 'arch'], dens: 0.85, music: [0, 2, 7, 9, 14] },
  { id: 'deep', n: 'Deep Ocean', de: 'Dunkel, kalt und voller Leuchtquallen', w: 8000, stage: 3, size: [18, 420], floor: 4000, boss: 'squid',
    top: '#2a74e0', mid: '#2436b4', bot: '#1c0e64', ray: '#8fd0ff', rays: 0.5, surf: 0, stars: 0.35, sun: '#a8d4ff', sunK: 0.6, amb: '#4a5fc8', ambK: 0.55, rim: '#8a7bff', rimK: 0.95, caus: 0.25, caveK: 0.85, caveP: 0.35, caveG: 0.5, caveR: 0.7, glow: '#8a5aff', g1: '#4a6088', g2: '#1a2a50',
    fish: { lantern: 5, jelly: 4, viper: 2.6, hammerhead: 1.8, angler: 1.3, squid: 0.7, moray: 1.4, bigcuda: 1.6, tuna: 1.6, greatwhite: 0.6, orca: 0.4, whaleshark: 0.4, ray: 1.2 },
    life: [['squid', 520, 1], ['whaleshark', 560, 1], ['hammerhead', 230, 3]],
    deco: { reefB: 1.5, bluebrain: 2, shrooms: 4, worms: 3, thick: 2.5, fan: 2.5, sponge: 2, spire: 3, rockA: 4, rockB: 3, rockC: 4, bush: 1.5, anemone: 1.5, amphora: 1, anchor: 0.6 }, far: ['temple', 'arch', 'pillar'], big: ['temple', 'arch', 'wreck'], dens: 0.95, music: [0, 3, 5, 10, 12] },
  { id: 'abyss', n: 'Abyss', de: 'Wo kein Licht mehr hinkommt', w: 7600, stage: 4, size: [50, 700], floor: 4060, boss: 'abyssal',
    top: '#0e4a86', mid: '#0c1c64', bot: '#0a0630', ray: '#3f7fd0', rays: 0.16, surf: 0, stars: 1, sun: '#5a8ad8', sunK: 0.42, amb: '#2c569c', ambK: 0.62, rim: '#28b8e8', rimK: 0.7, caus: 0, caveK: 0.95, caveP: 0.9, caveG: 0.9, caveR: 1, glow: '#10e0c8', g1: '#1c2a48', g2: '#0a1024',
    fish: { angler: 3, viper: 3.4, lantern: 4, jelly: 3.4, squid: 2, moray: 1, greatwhite: 1, hammerhead: 0.8, megalodon: 0.2, whaleshark: 0.2 },
    life: [['squid', 640, 1], ['angler', 240, 2], ['viper', 190, 2]],
    deco: { shrooms: 7, worms: 5, vent: 2.4, spire: 5, rockA: 3, rockC: 4, crystals: 1.4, thick: 1.5 }, far: ['ribs', 'throne'], big: ['ribs', 'throne', 'temple'], dens: 0.95, music: [0, 1, 7, 8, 12] },
  { id: 'legend', n: 'Legendary Ocean', de: 'Kristallpaläste der Ozeanlegenden', w: 8400, stage: 5, size: [90, 1300], floor: 3950, boss: 'megalodon', boss2: 'serpent',
    top: '#a45cff', mid: '#5a1cc8', bot: '#1e0858', ray: '#ffd88a', rays: 0.75, surf: 0, stars: 0.65, sun: '#ffe2b8', sunK: 0.62, amb: '#6a5ad8', ambK: 0.55, rim: '#ff9ae8', rimK: 0.9, caus: 0.35, caveK: 0.8, caveP: 1, caveG: 0.8, caveR: 0.25, glow: '#ff6ae0', g1: '#6a5a9c', g2: '#241c58',
    fish: { greatwhite: 2.4, orca: 2.4, megalodon: 1, squid: 2, hammerhead: 2, whaleshark: 1, swordfish: 1.8, ray: 1.6, tuna: 3, bigcuda: 1.6, jelly: 1.6, angler: 1 },
    life: [['whaleshark', 700, 1], ['megalodon', 560, 1], ['ray', 260, 3]],
    deco: { crystals: 7, crystalBig: 5, shrooms: 2.5, thick: 2, fan: 1.5, spire: 2, rockC: 3, rockA: 2, pearls: 1.5, amphora: 1, bush: 1.5 }, far: ['crystalArch', 'throne', 'temple'], big: ['crystalArch', 'throne', 'temple'], dens: 1.05, music: [0, 4, 7, 11, 14] },
];
let acc = 0;
for (const z of ZONES) { z.x0 = acc; acc += z.w; z.x1 = acc; }
export const WORLD_W = acc;
