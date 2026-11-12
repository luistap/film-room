// Board list for round 6.
const A = require('./a_sideline');
const B = require('./b_chalk');
const Cf = require('./c_film');
const D = require('./d_scout');
const M = require('./maps');
const Kt = require('./kits');

module.exports = [
  { file: 'Sys-A-Week.dc.html', title: 'Sideline · This Week', families: A.families, body: A.thisWeek() },
  { file: 'Sys-A-Matchup.dc.html', title: 'Sideline · Matchup', families: A.families, body: A.matchup() },
  { file: 'Sys-B-Week.dc.html', title: 'Chalk Talk · This Week', families: B.families, body: B.thisWeek() },
  { file: 'Sys-B-Matchup.dc.html', title: 'Chalk Talk · Matchup', families: B.families, body: B.matchup() },
  { file: 'Sys-C-Week.dc.html', title: 'Film Room · This Week', families: Cf.families, body: Cf.thisWeek() },
  { file: 'Sys-C-Matchup.dc.html', title: 'Film Room · Matchup', families: Cf.families, body: Cf.matchup() },
  { file: 'Sys-D-Week.dc.html', title: 'Scouting Report · This Week', families: D.families, body: D.thisWeek() },
  { file: 'Sys-D-Matchup.dc.html', title: 'Scouting Report · Matchup', families: D.families, body: D.matchup() },
  { file: 'Sys-C-Map.dc.html', title: 'Film Room · League map', families: Cf.families, body: M.filmMap() },
  { file: 'Sys-D-Map.dc.html', title: 'Scouting Report · League map', families: D.families, body: M.scoutMap() },
  { file: 'Sys-A-Kit.dc.html', title: 'Sideline · Kit', families: A.families, ...Kt.kitA() },
  { file: 'Sys-B-Kit.dc.html', title: 'Chalk Talk · Kit', families: B.families.concat(['Kalam:wght@400;700', 'Gochi+Hand', 'Cabin+Sketch:wght@400;700']), ...Kt.kitB() },
  { file: 'Sys-C-Kit.dc.html', title: 'Film Room · Kit', families: Cf.families, ...Kt.kitC() },
  { file: 'Sys-D-Kit.dc.html', title: 'Scouting Report · Kit', families: D.families, ...Kt.kitD() },
];
