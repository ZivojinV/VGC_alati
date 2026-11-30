const phys = ['High Horsepower','Iron Head','Rock Slide','Knock Off','Low Kick','Dire Claw','Close Combat','Fake Out','Grassy Glide','Wood Hammer','Flare Blitz','Darkest Lariat','Kowtow Cleave','Sucker Punch','Last Respects','Wave Crash','Aqua Jet','Flip Turn','Dragon Claw','Earthquake','Stomping Tantrum','Brave Bird','Head Smash','Extreme Speed','Leech Life','Quick Attack'];
const status = ['Protect','Coaching','Trick','Parting Shot','Calm Mind','Wide Guard','Helping Hand','Nasty Plot','Tailwind','Yawn','Detect','Follow Me','Trick Room','Perish Song','Encore','Rage Powder','Aurora Veil','Dragon Dance','Sleep Powder'];
const types = {'High Horsepower':'Ground','Close Combat':'Fighting','Low Kick':'Fighting','Scald':'Water','Rock Slide':'Rock'};
const spread = ['Rock Slide','Hyper Voice','Heat Wave','Icy Wind','Dazzling Gleam','Earthquake','Muddy Water','Blizzard','Make It Rain','Snarl'];
export const Dex = {
  species: { get: (n) => n === 'Nonsense' ? { exists: false } : ({ exists: true, name: n, baseSpecies: n.replace(/-Mega.*/, ''), forme: /-Mega/.test(n) ? 'Mega' : '', types: ['Normal'], weightkg: 50, abilities: { 0: /-Mega/.test(n) ? 'MegaAbil' : 'Pressure' }, baseStats: { hp: 90, atk: 110, def: 90, spa: 100, spd: 90, spe: n === 'Excadrill' ? 88 : 95 } }) },
  items: { get: (n) => ({ exists: !!n, name: n, megaStone: n === 'Charizardite Y' ? { Charizard: 'Charizard-Mega-Y' } : undefined }) },
  moves: { get: (n) => ({ exists: n !== 'Fakemove', name: n, type: types[n] || 'Normal', category: status.includes(n) ? 'Status' : phys.includes(n) ? 'Physical' : 'Special', basePower: 80, target: spread.includes(n) ? 'allAdjacentFoes' : 'normal', flags: {}, priority: 0 }) },
  abilities: { get: (n) => ({ exists: !!n, name: n }) },
};
