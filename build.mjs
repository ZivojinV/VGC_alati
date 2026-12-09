import fs from 'fs';
const team = fs.readFileSync('team.txt','utf8');
const meta = fs.readFileSync('meta-sets.txt','utf8');
const metaMD = fs.readFileSync('meta-sets-md.txt','utf8');
const metaMDold = ['meta-sets-md-v1.txt','meta-sets-md-v2.txt','meta-sets-md-v3.txt'].map((f) => fs.readFileSync(f,'utf8'));
const speedXMD = fs.readFileSync('speed-extra-md.txt','utf8');
const teamFacts = fs.readFileSync('team-facts.txt','utf8');
const rosterMD = fs.readFileSync('roster-md.txt','utf8');
const itemsMD = fs.readFileSync('items-md.txt','utf8');
let html = fs.readFileSync('app.html','utf8');
const workerSrc = fs.readFileSync('worker-src.js','utf8')
  .replace('/*LOGIC*/', () => fs.readFileSync('logic.js','utf8'))
  .replace('/*CALCCORE*/', () => fs.readFileSync('calc-core.js','utf8'))
  .replace('/*SOLVER*/', () => fs.readFileSync('solver.js','utf8'));
html = html.replace('/*PREFS*/', () => fs.readFileSync('prefs.js','utf8'))
  .replace('/*CALCCORE*/', () => fs.readFileSync('calc-core.js','utf8'))
  .replace('/*LOGIC*/', () => fs.readFileSync('logic.js','utf8'))
  .replace('/*REPLAY*/', () => fs.readFileSync('replay.js','utf8'))
  .replace('/*REPLAYUI*/', () => fs.readFileSync('replay-ui.js','utf8'))
  .replace('/*SOLVER*/', () => fs.readFileSync('solver.js','utf8'))
  .replace('/*SOLVERUI*/', () => fs.readFileSync('solver-ui.js','utf8'))
  .replace('/*TRAINERUI*/', () => fs.readFileSync('trainer-ui.js','utf8'))
  .replace('/*PLANSUI*/', () => fs.readFileSync('plans-ui.js','utf8'))
  .replace('/*TESTERUI*/', () => fs.readFileSync('tester-ui.js','utf8'))
  .replace('/*CHECKLISTUI*/', () => fs.readFileSync('checklist-ui.js','utf8'))
  .replace('/*DISAGREEUI*/', () => fs.readFileSync('disagree-ui.js','utf8'))
  .replace('/*LIBRARYUI*/', () => fs.readFileSync('library-ui.js','utf8'))
  .replace('/*POSITIONUI*/', () => fs.readFileSync('position-ui.js','utf8'))
  .replace('/*DRILLUI*/', () => fs.readFileSync('drill-ui.js','utf8'))
  .replace('/*TEAMDRILLUI*/', () => fs.readFileSync('team-drill-ui.js','utf8'))
  .replace('/*SHEETUI*/', () => fs.readFileSync('sheet-ui.js','utf8'))
  .replace('/*TEAM*/', () => JSON.stringify(team))
  .replace('/*METAMDOLD*/', () => JSON.stringify(metaMDold))
  .replace('/*METAMD*/', () => JSON.stringify(metaMD))
  .replace('/*SPEEDXMD*/', () => JSON.stringify(speedXMD))
  .replace('/*TEAMFACTS*/', () => JSON.stringify(teamFacts))
  .replace('/*ROSTERMD*/', () => JSON.stringify(rosterMD))
  .replace('/*ITEMSMD*/', () => JSON.stringify(itemsMD))
  .replace('/*META*/', () => JSON.stringify(meta))
  .replace('/*WORKERSRC*/', () => JSON.stringify(workerSrc).replace(/<\//g, '<\\/'));
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html', html);
console.log('built', html.length);
