(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CESamples = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function csvEscape(v) {
    var s = String(v == null ? '' : v);
    if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function toCSV(rows) {
    var headers = ['Name', 'Position', 'Team', 'Salary', 'Projected', 'Ceiling', 'Floor', 'ProjOwn', 'DFS_ID', 'VersusStr', 'VegasImplied', 'Game'];
    var lines = [headers.join(',')];
    rows.forEach(function (r) {
      lines.push(headers.map(function (h) { return csvEscape(r[h]); }).join(','));
    });
    return lines.join('\n');
  }

  function player(name, pos, team, opp, salary, proj, own, id, implied, homeAway) {
    var ceil = Math.round(proj * 1.55 * 10) / 10;
    var floor = Math.max(0, Math.round(proj * 0.42 * 10) / 10);
    return {
      Name: name, Position: pos, Team: team, Salary: salary, Projected: proj,
      Ceiling: ceil, Floor: floor, ProjOwn: own, DFS_ID: id,
      VersusStr: (homeAway === 'away' ? '@' : 'vs ') + opp,
      VegasImplied: implied, Game: team < opp ? team + '@' + opp : opp + '@' + team
    };
  }

  var NBA = [
    player('Jayson Tatum', 'SF/F', 'BOS', 'NYK', 9800, 46.2, 22, 10101, 118.5, 'home'),
    player('Jaylen Brown', 'SG/SF', 'BOS', 'NYK', 8200, 38.4, 16, 10102, 118.5, 'home'),
    player('Derrick White', 'PG/SG', 'BOS', 'NYK', 6400, 29.1, 12, 10103, 118.5, 'home'),
    player('Jrue Holiday', 'PG/SG', 'BOS', 'NYK', 6100, 27.4, 10, 10104, 118.5, 'home'),
    player('Kristaps Porzingis', 'PF/C', 'BOS', 'NYK', 7000, 31.8, 11, 10105, 118.5, 'home'),
    player('Al Horford', 'C', 'BOS', 'NYK', 4200, 18.6, 6, 10106, 118.5, 'home'),
    player('Payton Pritchard', 'PG', 'BOS', 'NYK', 3900, 16.8, 5, 10107, 118.5, 'home'),
    player('Jalen Brunson', 'PG', 'NYK', 'BOS', 9100, 43.5, 24, 10201, 114.0, 'away'),
    player('Karl-Anthony Towns', 'C', 'NYK', 'BOS', 8600, 40.1, 18, 10202, 114.0, 'away'),
    player('OG Anunoby', 'SF/PF', 'NYK', 'BOS', 6800, 30.2, 11, 10203, 114.0, 'away'),
    player('Mikal Bridges', 'SG/SF', 'NYK', 'BOS', 6500, 28.8, 10, 10204, 114.0, 'away'),
    player('Josh Hart', 'SG/SF', 'NYK', 'BOS', 5200, 26.4, 9, 10205, 114.0, 'away'),
    player('Miles McBride', 'PG/SG', 'NYK', 'BOS', 3800, 15.2, 4, 10206, 114.0, 'away'),
    player('Precious Achiuwa', 'PF/C', 'NYK', 'BOS', 3600, 14.8, 3, 10207, 114.0, 'away'),
    player('Luka Doncic', 'PG/SG', 'LAL', 'GSW', 11200, 54.8, 31, 10301, 121.0, 'home'),
    player('LeBron James', 'SF/PF', 'LAL', 'GSW', 8900, 41.2, 19, 10302, 121.0, 'home'),
    player('Austin Reaves', 'SG/SF', 'LAL', 'GSW', 6700, 30.6, 13, 10303, 121.0, 'home'),
    player('Rui Hachimura', 'PF', 'LAL', 'GSW', 5100, 22.4, 7, 10304, 121.0, 'home'),
    player('Jaxson Hayes', 'C', 'LAL', 'GSW', 4000, 17.1, 5, 10305, 121.0, 'home'),
    player('Dorian Finney-Smith', 'SF/PF', 'LAL', 'GSW', 3700, 15.6, 4, 10306, 121.0, 'home'),
    player('Stephen Curry', 'PG', 'GSW', 'LAL', 9600, 45.9, 26, 10401, 117.5, 'away'),
    player('Jonathan Kuminga', 'SF/PF', 'GSW', 'LAL', 6200, 27.8, 9, 10402, 117.5, 'away'),
    player('Draymond Green', 'PF/C', 'GSW', 'LAL', 5400, 24.6, 8, 10403, 117.5, 'away'),
    player('Andrew Wiggins', 'SF', 'GSW', 'LAL', 5300, 23.9, 7, 10404, 117.5, 'away'),
    player('Buddy Hield', 'SG', 'GSW', 'LAL', 4500, 20.4, 6, 10405, 117.5, 'away'),
    player('Trayce Jackson-Davis', 'C', 'GSW', 'LAL', 4100, 18.2, 5, 10406, 117.5, 'away'),
    player('Brandin Podziemski', 'PG/SG', 'GSW', 'LAL', 4400, 19.7, 6, 10407, 117.5, 'away'),
    player('Giannis Antetokounmpo', 'PF/C', 'MIL', 'PHI', 10800, 52.4, 28, 10501, 116.0, 'home'),
    player('Damian Lillard', 'PG', 'MIL', 'PHI', 8400, 38.8, 17, 10502, 116.0, 'home'),
    player('Khris Middleton', 'SF/PF', 'MIL', 'PHI', 5800, 25.1, 8, 10503, 116.0, 'home'),
    player('Brook Lopez', 'C', 'MIL', 'PHI', 4700, 21.3, 6, 10504, 116.0, 'home'),
    player('Bobby Portis', 'PF/C', 'MIL', 'PHI', 4600, 20.8, 6, 10505, 116.0, 'home'),
    player('Gary Trent Jr.', 'SG', 'MIL', 'PHI', 3900, 16.4, 4, 10506, 116.0, 'home'),
    player('Joel Embiid', 'C', 'PHI', 'MIL', 10400, 50.6, 25, 10601, 113.5, 'away'),
    player('Tyrese Maxey', 'PG/SG', 'PHI', 'MIL', 8300, 38.1, 16, 10602, 113.5, 'away'),
    player('Paul George', 'SF/PF', 'PHI', 'MIL', 7200, 32.4, 12, 10603, 113.5, 'away'),
    player('Kelly Oubre Jr.', 'SG/SF', 'PHI', 'MIL', 4800, 21.6, 6, 10604, 113.5, 'away'),
    player('Caleb Martin', 'SF', 'PHI', 'MIL', 4000, 17.2, 4, 10605, 113.5, 'away'),
    player('Andre Drummond', 'C', 'PHI', 'MIL', 3500, 16.8, 5, 10606, 113.5, 'away'),
    player('Nikola Jokic', 'C', 'DEN', 'DAL', 11500, 56.2, 33, 10701, 119.0, 'home'),
    player('Jamal Murray', 'PG', 'DEN', 'DAL', 7800, 35.6, 14, 10702, 119.0, 'home'),
    player('Michael Porter Jr.', 'SF/PF', 'DEN', 'DAL', 6600, 29.4, 11, 10703, 119.0, 'home'),
    player('Aaron Gordon', 'PF', 'DEN', 'DAL', 5500, 24.8, 8, 10704, 119.0, 'home'),
    player('Christian Braun', 'SG/SF', 'DEN', 'DAL', 4300, 18.9, 5, 10705, 119.0, 'home'),
    player('Russell Westbrook', 'PG', 'DEN', 'DAL', 4100, 19.4, 6, 10706, 119.0, 'home'),
    player('Luka Doncic DAL', 'PG', 'DAL', 'DEN', 3000, 8.0, 1, 10800, 115.5, 'away'),
    player('Kyrie Irving', 'PG/SG', 'DAL', 'DEN', 8700, 39.6, 18, 10801, 115.5, 'away'),
    player('Anthony Davis', 'PF/C', 'DAL', 'DEN', 9200, 43.8, 20, 10802, 115.5, 'away'),
    player('Klay Thompson', 'SG/SF', 'DAL', 'DEN', 5600, 24.2, 8, 10803, 115.5, 'away'),
    player('P.J. Washington', 'PF', 'DAL', 'DEN', 5000, 22.1, 7, 10804, 115.5, 'away'),
    player('Daniel Gafford', 'C', 'DAL', 'DEN', 4400, 20.6, 6, 10805, 115.5, 'away'),
    player('Dereck Lively II', 'C', 'DAL', 'DEN', 4200, 19.1, 5, 10806, 115.5, 'away'),
    player('Naji Marshall', 'SF', 'DAL', 'DEN', 3600, 15.4, 3, 10807, 115.5, 'away')
  ].filter(function (p) { return p.Name !== 'Luka Doncic DAL'; });

  function cbbPlayer(name, pos, team, opp, salary, proj, own, id, implied, ha) {
    return player(name, pos, team, opp, salary, proj, own, id, implied, ha);
  }

  var CBB = [
    cbbPlayer('Johni Broome', 'F', 'AUB', 'DUKE', 9200, 38.4, 21, 20101, 78.5, 'away'),
    cbbPlayer('Chad Baker-Mazara', 'F', 'AUB', 'DUKE', 6100, 24.1, 9, 20102, 78.5, 'away'),
    cbbPlayer('Tahaad Pettiford', 'G', 'AUB', 'DUKE', 6800, 27.6, 12, 20103, 78.5, 'away'),
    cbbPlayer('Denver Jones', 'G', 'AUB', 'DUKE', 5400, 21.8, 8, 20104, 78.5, 'away'),
    cbbPlayer('Chaney Johnson', 'F', 'AUB', 'DUKE', 4700, 18.9, 6, 20105, 78.5, 'away'),
    cbbPlayer('Miles Kelly', 'G', 'AUB', 'DUKE', 4500, 17.6, 5, 20106, 78.5, 'away'),
    cbbPlayer('Cooper Flagg', 'F', 'DUKE', 'AUB', 9800, 42.8, 28, 20201, 81.0, 'home'),
    cbbPlayer('Kon Knueppel', 'G', 'DUKE', 'AUB', 7600, 31.4, 16, 20202, 81.0, 'home'),
    cbbPlayer('Tyrese Proctor', 'G', 'DUKE', 'AUB', 6400, 25.8, 11, 20203, 81.0, 'home'),
    cbbPlayer('Sion James', 'G', 'DUKE', 'AUB', 5200, 20.6, 7, 20204, 81.0, 'home'),
    cbbPlayer('Khaman Maluach', 'F', 'DUKE', 'AUB', 5800, 23.2, 9, 20205, 81.0, 'home'),
    cbbPlayer('Maliq Brown', 'F', 'DUKE', 'AUB', 4100, 16.4, 4, 20206, 81.0, 'home'),
    cbbPlayer('Mark Sears', 'G', 'ALA', 'HOU', 8400, 34.6, 18, 20301, 74.0, 'away'),
    cbbPlayer('Grant Nelson', 'F', 'ALA', 'HOU', 6200, 25.1, 10, 20302, 74.0, 'away'),
    cbbPlayer('Labaron Philon', 'G', 'ALA', 'HOU', 5900, 23.8, 9, 20303, 74.0, 'away'),
    cbbPlayer('Clifford Omoruyi', 'F', 'ALA', 'HOU', 5100, 21.4, 7, 20304, 74.0, 'away'),
    cbbPlayer('Latrell Wrightsell', 'G', 'ALA', 'HOU', 4300, 16.8, 5, 20305, 74.0, 'away'),
    cbbPlayer('Jarin Stevenson', 'F', 'ALA', 'HOU', 4000, 15.6, 4, 20306, 74.0, 'away'),
    cbbPlayer('LJ Cryer', 'G', 'HOU', 'ALA', 7800, 31.8, 15, 20401, 72.5, 'home'),
    cbbPlayer('J\'Wan Roberts', 'F', 'HOU', 'ALA', 6600, 27.2, 12, 20402, 72.5, 'home'),
    cbbPlayer('Milos Uzan', 'G', 'HOU', 'ALA', 6100, 24.6, 10, 20403, 72.5, 'home'),
    cbbPlayer('Joseph Tugler', 'F', 'HOU', 'ALA', 4800, 19.4, 6, 20404, 72.5, 'home'),
    cbbPlayer('Emanuel Sharp', 'G', 'HOU', 'ALA', 5000, 20.1, 7, 20405, 72.5, 'home'),
    cbbPlayer('Ja\'Vier Francis', 'F', 'HOU', 'ALA', 3900, 15.2, 4, 20406, 72.5, 'home'),
    cbbPlayer('Walter Clayton Jr.', 'G', 'FLA', 'TENN', 8600, 35.4, 19, 20501, 76.5, 'home'),
    cbbPlayer('Alijah Martin', 'G', 'FLA', 'TENN', 6400, 25.6, 11, 20502, 76.5, 'home'),
    cbbPlayer('Alex Condon', 'F', 'FLA', 'TENN', 6000, 24.2, 9, 20503, 76.5, 'home'),
    cbbPlayer('Thomas Haugh', 'F', 'FLA', 'TENN', 5200, 21.1, 7, 20504, 76.5, 'home'),
    cbbPlayer('Will Richard', 'G', 'FLA', 'TENN', 5500, 22.4, 8, 20505, 76.5, 'home'),
    cbbPlayer('Rueben Chinyelu', 'F', 'FLA', 'TENN', 4200, 17.1, 5, 20506, 76.5, 'home'),
    cbbPlayer('Chaz Lanier', 'G', 'TENN', 'FLA', 7400, 30.2, 14, 20601, 73.0, 'away'),
    cbbPlayer('Zakai Zeigler', 'G', 'TENN', 'FLA', 7100, 29.4, 13, 20602, 73.0, 'away'),
    cbbPlayer('Igor Milicic', 'F', 'TENN', 'FLA', 5300, 21.6, 7, 20603, 73.0, 'away'),
    cbbPlayer('Felix Okpara', 'F', 'TENN', 'FLA', 4900, 19.8, 6, 20604, 73.0, 'away'),
    cbbPlayer('Jahmai Mashack', 'G', 'TENN', 'FLA', 4400, 17.4, 5, 20605, 73.0, 'away'),
    cbbPlayer('Cade Phillips', 'F', 'TENN', 'FLA', 3800, 14.8, 3, 20606, 73.0, 'away'),
    cbbPlayer('Kam Jones', 'G', 'MARQ', 'CONN', 8000, 33.1, 16, 20701, 75.0, 'away'),
    cbbPlayer('David Joplin', 'F', 'MARQ', 'CONN', 5800, 23.4, 8, 20702, 75.0, 'away'),
    cbbPlayer('Stevie Mitchell', 'G', 'MARQ', 'CONN', 5100, 20.8, 7, 20703, 75.0, 'away'),
    cbbPlayer('Ben Gold', 'F', 'MARQ', 'CONN', 4700, 18.6, 5, 20704, 75.0, 'away'),
    cbbPlayer('Chase Ross', 'G', 'MARQ', 'CONN', 4500, 17.9, 5, 20705, 75.0, 'away'),
    cbbPlayer('Royce Parham', 'F', 'MARQ', 'CONN', 3900, 15.1, 3, 20706, 75.0, 'away'),
    cbbPlayer('Liam McNeeley', 'G', 'CONN', 'MARQ', 7700, 31.6, 15, 20801, 77.5, 'home'),
    cbbPlayer('Solo Ball', 'G', 'CONN', 'MARQ', 6200, 25.2, 10, 20802, 77.5, 'home'),
    cbbPlayer('Alex Karaban', 'F', 'CONN', 'MARQ', 7000, 28.8, 13, 20803, 77.5, 'home'),
    cbbPlayer('Samson Johnson', 'F', 'CONN', 'MARQ', 5000, 20.4, 6, 20804, 77.5, 'home'),
    cbbPlayer('Hassan Diarra', 'G', 'CONN', 'MARQ', 4300, 16.9, 4, 20805, 77.5, 'home'),
    cbbPlayer('Tarris Reed Jr.', 'F', 'CONN', 'MARQ', 4600, 18.8, 5, 20806, 77.5, 'home')
  ];

  var CFB = [
    player('Quinn Ewers', 'QB', 'TEX', 'UGA', 8200, 22.4, 14, 30101, 27.5, 'away'),
    player('Jaydon Blue', 'RB', 'TEX', 'UGA', 6400, 16.8, 11, 30102, 27.5, 'away'),
    player('Quintrevion Wisner', 'RB', 'TEX', 'UGA', 5200, 13.1, 7, 30103, 27.5, 'away'),
    player('Isaiah Bond', 'WR', 'TEX', 'UGA', 6100, 15.6, 10, 30104, 27.5, 'away'),
    player('Matthew Golden', 'WR', 'TEX', 'UGA', 5800, 14.8, 9, 30105, 27.5, 'away'),
    player('Silas Bolden', 'WR', 'TEX', 'UGA', 4300, 10.2, 5, 30106, 27.5, 'away'),
    player('Gunnar Helm', 'TE', 'TEX', 'UGA', 4100, 9.8, 4, 30107, 27.5, 'away'),
    player('Carson Beck', 'QB', 'UGA', 'TEX', 8000, 21.6, 13, 30201, 26.0, 'home'),
    player('Trevor Etienne', 'RB', 'UGA', 'TEX', 6800, 17.4, 12, 30202, 26.0, 'home'),
    player('Nate Frazier', 'RB', 'UGA', 'TEX', 5000, 12.4, 6, 30203, 26.0, 'home'),
    player('Arian Smith', 'WR', 'UGA', 'TEX', 5400, 13.6, 8, 30204, 26.0, 'home'),
    player('Colbie Young', 'WR', 'UGA', 'TEX', 4900, 12.2, 6, 30205, 26.0, 'home'),
    player('Dillon Bell', 'WR', 'UGA', 'TEX', 4500, 11.1, 5, 30206, 26.0, 'home'),
    player('Oscar Delp', 'TE', 'UGA', 'TEX', 3800, 8.6, 3, 30207, 26.0, 'home'),
    player('Will Howard', 'QB', 'OSU', 'ORE', 8600, 23.8, 16, 30301, 29.0, 'home'),
    player('Quinshon Judkins', 'RB', 'OSU', 'ORE', 7600, 19.6, 15, 30302, 29.0, 'home'),
    player('TreVeyon Henderson', 'RB', 'OSU', 'ORE', 7200, 18.4, 13, 30303, 29.0, 'home'),
    player('Emeka Egbuka', 'WR', 'OSU', 'ORE', 7400, 18.9, 14, 30304, 29.0, 'home'),
    player('Jeremiah Smith', 'WR', 'OSU', 'ORE', 7000, 17.8, 12, 30305, 29.0, 'home'),
    player('Carnell Tate', 'WR', 'OSU', 'ORE', 5100, 12.6, 7, 30306, 29.0, 'home'),
    player('Dillon Gabriel', 'QB', 'ORE', 'OSU', 8400, 23.1, 15, 30401, 28.0, 'away'),
    player('Jordan James', 'RB', 'ORE', 'OSU', 6500, 16.6, 10, 30402, 28.0, 'away'),
    player('Noah Whittington', 'RB', 'ORE', 'OSU', 4800, 11.8, 5, 30403, 28.0, 'away'),
    player('Tez Johnson', 'WR', 'ORE', 'OSU', 6900, 17.2, 12, 30404, 28.0, 'away'),
    player('Evan Stewart', 'WR', 'ORE', 'OSU', 6200, 15.4, 9, 30405, 28.0, 'away'),
    player('Traeshon Holden', 'WR', 'ORE', 'OSU', 4400, 10.6, 4, 30406, 28.0, 'away'),
    player('Jalen Milroe', 'QB', 'ALA', 'LSU', 8800, 24.6, 18, 30501, 30.5, 'away'),
    player('Justice Haynes', 'RB', 'ALA', 'LSU', 6000, 15.2, 9, 30502, 30.5, 'away'),
    player('Jam Miller', 'RB', 'ALA', 'LSU', 5100, 12.8, 6, 30503, 30.5, 'away'),
    player('Ryan Williams', 'WR', 'ALA', 'LSU', 7100, 18.1, 13, 30504, 30.5, 'away'),
    player('Germie Bernard', 'WR', 'ALA', 'LSU', 5600, 13.9, 8, 30505, 30.5, 'away'),
    player('Kendrick Law', 'WR', 'ALA', 'LSU', 4200, 9.9, 4, 30506, 30.5, 'away'),
    player('Garrett Nussmeier', 'QB', 'LSU', 'ALA', 7900, 21.8, 12, 30601, 28.5, 'home'),
    player('Kaleb Jackson', 'RB', 'LSU', 'ALA', 5400, 13.6, 7, 30602, 28.5, 'home'),
    player('Caden Durham', 'RB', 'LSU', 'ALA', 4700, 11.6, 5, 30603, 28.5, 'home'),
    player('Kyren Lacy', 'WR', 'LSU', 'ALA', 6700, 16.8, 11, 30604, 28.5, 'home'),
    player('Chris Hilton Jr.', 'WR', 'LSU', 'ALA', 5000, 12.1, 6, 30605, 28.5, 'home'),
    player('Aaron Anderson', 'WR', 'LSU', 'ALA', 4600, 11.2, 5, 30606, 28.5, 'home'),
    player('Drew Allar', 'QB', 'PSU', 'ND', 7700, 20.9, 11, 30701, 25.5, 'home'),
    player('Nicholas Singleton', 'RB', 'PSU', 'ND', 7000, 17.8, 12, 30702, 25.5, 'home'),
    player('Kaytron Allen', 'RB', 'PSU', 'ND', 5800, 14.4, 8, 30703, 25.5, 'home'),
    player('Harrison Wallace III', 'WR', 'PSU', 'ND', 5300, 13.1, 7, 30704, 25.5, 'home'),
    player('Omari Evans', 'WR', 'PSU', 'ND', 4400, 10.4, 4, 30705, 25.5, 'home'),
    player('Tyler Warren', 'TE', 'PSU', 'ND', 6200, 15.6, 10, 30706, 25.5, 'home'),
    player('Riley Leonard', 'QB', 'ND', 'PSU', 7500, 20.4, 10, 30801, 24.0, 'away'),
    player('Jeremiyah Love', 'RB', 'ND', 'PSU', 7300, 18.6, 14, 30802, 24.0, 'away'),
    player('Jadarian Price', 'RB', 'ND', 'PSU', 4900, 12.1, 6, 30803, 24.0, 'away'),
    player('Beaux Collins', 'WR', 'ND', 'PSU', 5200, 12.8, 6, 30804, 24.0, 'away'),
    player('Jaden Greathouse', 'WR', 'ND', 'PSU', 4800, 11.6, 5, 30805, 24.0, 'away'),
    player('Mitchell Evans', 'TE', 'ND', 'PSU', 4500, 10.8, 4, 30806, 24.0, 'away')
  ];

  var NFL = [
    player('Josh Allen', 'QB', 'BUF', 'KC', 8200, 24.6, 18, 40101, 27.5, 'home'),
    player('James Cook', 'RB', 'BUF', 'KC', 6800, 17.2, 14, 40102, 27.5, 'home'),
    player('Ray Davis', 'RB', 'BUF', 'KC', 4800, 10.4, 5, 40103, 27.5, 'home'),
    player('Khalil Shakir', 'WR', 'BUF', 'KC', 5400, 13.1, 8, 40104, 27.5, 'home'),
    player('Keon Coleman', 'WR', 'BUF', 'KC', 5000, 12.2, 7, 40105, 27.5, 'home'),
    player('Dalton Kincaid', 'TE', 'BUF', 'KC', 4600, 11.4, 6, 40106, 27.5, 'home'),
    player('Curtis Samuel', 'WR', 'BUF', 'KC', 3800, 8.6, 3, 40107, 27.5, 'home'),
    player('Buffalo DST', 'DST', 'BUF', 'KC', 3200, 7.4, 6, 40108, 27.5, 'home'),
    player('Patrick Mahomes', 'QB', 'KC', 'BUF', 7800, 22.8, 16, 40201, 24.0, 'away'),
    player('Isiah Pacheco', 'RB', 'KC', 'BUF', 6200, 15.1, 10, 40202, 24.0, 'away'),
    player('Kareem Hunt', 'RB', 'KC', 'BUF', 5000, 11.6, 6, 40203, 24.0, 'away'),
    player('Xavier Worthy', 'WR', 'KC', 'BUF', 5600, 13.8, 9, 40204, 24.0, 'away'),
    player('Rashee Rice', 'WR', 'KC', 'BUF', 6400, 15.6, 12, 40205, 24.0, 'away'),
    player('Travis Kelce', 'TE', 'KC', 'BUF', 5800, 14.2, 11, 40206, 24.0, 'away'),
    player('Hollywood Brown', 'WR', 'KC', 'BUF', 4200, 9.4, 4, 40207, 24.0, 'away'),
    player('Kansas City DST', 'DST', 'KC', 'BUF', 3000, 6.8, 5, 40208, 24.0, 'away'),
    player('Lamar Jackson', 'QB', 'BAL', 'CIN', 8000, 23.9, 17, 40301, 26.5, 'away'),
    player('Derrick Henry', 'RB', 'BAL', 'CIN', 7600, 19.4, 18, 40302, 26.5, 'away'),
    player('Justice Hill', 'RB', 'BAL', 'CIN', 4500, 9.8, 4, 40303, 26.5, 'away'),
    player('Zay Flowers', 'WR', 'BAL', 'CIN', 6100, 14.6, 10, 40304, 26.5, 'away'),
    player('Rashod Bateman', 'WR', 'BAL', 'CIN', 4700, 10.8, 5, 40305, 26.5, 'away'),
    player('Mark Andrews', 'TE', 'BAL', 'CIN', 5200, 12.4, 8, 40306, 26.5, 'away'),
    player('Baltimore DST', 'DST', 'BAL', 'CIN', 3400, 7.8, 7, 40307, 26.5, 'away'),
    player('Joe Burrow', 'QB', 'CIN', 'BAL', 7600, 22.1, 14, 40401, 25.0, 'home'),
    player('Chase Brown', 'RB', 'CIN', 'BAL', 6400, 15.8, 11, 40402, 25.0, 'home'),
    player('Zack Moss', 'RB', 'CIN', 'BAL', 4600, 9.6, 4, 40403, 25.0, 'home'),
    player('Ja\'Marr Chase', 'WR', 'CIN', 'BAL', 8100, 20.4, 22, 40404, 25.0, 'home'),
    player('Tee Higgins', 'WR', 'CIN', 'BAL', 6300, 15.2, 11, 40405, 25.0, 'home'),
    player('Mike Gesicki', 'TE', 'CIN', 'BAL', 3900, 8.8, 3, 40406, 25.0, 'home'),
    player('Cincinnati DST', 'DST', 'CIN', 'BAL', 2800, 6.2, 4, 40407, 25.0, 'home'),
    player('Jalen Hurts', 'QB', 'PHI', 'DAL', 7900, 23.2, 15, 40501, 25.5, 'home'),
    player('Saquon Barkley', 'RB', 'PHI', 'DAL', 8400, 21.6, 24, 40502, 25.5, 'home'),
    player('Kenneth Gainwell', 'RB', 'PHI', 'DAL', 4400, 9.2, 3, 40503, 25.5, 'home'),
    player('A.J. Brown', 'WR', 'PHI', 'DAL', 7200, 17.4, 14, 40504, 25.5, 'home'),
    player('DeVonta Smith', 'WR', 'PHI', 'DAL', 6500, 15.6, 12, 40505, 25.5, 'home'),
    player('Dallas Goedert', 'TE', 'PHI', 'DAL', 4300, 10.1, 5, 40506, 25.5, 'home'),
    player('Philadelphia DST', 'DST', 'PHI', 'DAL', 3600, 8.1, 8, 40507, 25.5, 'home'),
    player('Dak Prescott', 'QB', 'DAL', 'PHI', 7000, 20.4, 11, 40601, 22.0, 'away'),
    player('Rico Dowdle', 'RB', 'DAL', 'PHI', 5700, 13.8, 8, 40602, 22.0, 'away'),
    player('Ezekiel Elliott', 'RB', 'DAL', 'PHI', 4300, 8.9, 3, 40603, 22.0, 'away'),
    player('CeeDee Lamb', 'WR', 'DAL', 'PHI', 7800, 18.8, 19, 40604, 22.0, 'away'),
    player('Jalen Tolbert', 'WR', 'DAL', 'PHI', 4000, 8.7, 3, 40605, 22.0, 'away'),
    player('Jake Ferguson', 'TE', 'DAL', 'PHI', 4100, 9.6, 4, 40606, 22.0, 'away'),
    player('Dallas DST', 'DST', 'DAL', 'PHI', 2700, 5.9, 3, 40607, 22.0, 'away')
  ];

  var MLB = [
    player('Gerrit Cole', 'SP', 'NYY', 'BOS', 10200, 19.4, 18, 50101, 4.6, 'home'),
    player('Carlos Rodon', 'SP', 'NYY', 'BOS', 8600, 15.8, 11, 50102, 4.6, 'home'),
    player('Aaron Judge', 'OF', 'NYY', 'BOS', 6200, 11.6, 22, 50103, 5.1, 'home'),
    player('Juan Soto', 'OF', 'NYY', 'BOS', 5800, 10.8, 18, 50104, 5.1, 'home'),
    player('Anthony Rizzo', '1B', 'NYY', 'BOS', 4100, 7.6, 8, 50105, 5.1, 'home'),
    player('Gleyber Torres', '2B', 'NYY', 'BOS', 3900, 7.2, 7, 50106, 5.1, 'home'),
    player('Anthony Volpe', 'SS', 'NYY', 'BOS', 4300, 7.8, 9, 50107, 5.1, 'home'),
    player('Jazz Chisholm', '3B', 'NYY', 'BOS', 4500, 8.1, 10, 50108, 5.1, 'home'),
    player('Austin Wells', 'C', 'NYY', 'BOS', 3400, 6.4, 5, 50109, 5.1, 'home'),
    player('Alex Verdugo', 'OF', 'NYY', 'BOS', 3600, 6.8, 6, 50110, 5.1, 'home'),
    player('Brayan Bello', 'SP', 'BOS', 'NYY', 8400, 15.2, 10, 50201, 4.2, 'away'),
    player('Tanner Houck', 'SP', 'BOS', 'NYY', 8000, 14.6, 9, 50202, 4.2, 'away'),
    player('Rafael Devers', '3B', 'BOS', 'NYY', 5400, 10.1, 16, 50203, 4.8, 'away'),
    player('Triston Casas', '1B', 'BOS', 'NYY', 4200, 7.9, 8, 50204, 4.8, 'away'),
    player('Trevor Story', 'SS', 'BOS', 'NYY', 3800, 7.1, 6, 50205, 4.8, 'away'),
    player('Jarren Duran', 'OF', 'BOS', 'NYY', 5100, 9.4, 14, 50206, 4.8, 'away'),
    player('Wilyer Abreu', 'OF', 'BOS', 'NYY', 4000, 7.4, 7, 50207, 4.8, 'away'),
    player('Connor Wong', 'C', 'BOS', 'NYY', 3200, 6.1, 4, 50208, 4.8, 'away'),
    player('Vaughn Grissom', '2B', 'BOS', 'NYY', 3300, 6.3, 4, 50209, 4.8, 'away'),
    player('Masataka Yoshida', 'OF', 'BOS', 'NYY', 3700, 6.9, 5, 50210, 4.8, 'away'),
    player('Zack Wheeler', 'SP', 'PHI', 'ATL', 10800, 20.2, 20, 50301, 4.1, 'home'),
    player('Aaron Nola', 'SP', 'PHI', 'ATL', 9000, 16.4, 12, 50302, 4.1, 'home'),
    player('Bryce Harper', '1B', 'PHI', 'ATL', 5600, 10.4, 17, 50303, 4.9, 'home'),
    player('Trea Turner', 'SS', 'PHI', 'ATL', 5000, 9.2, 13, 50304, 4.9, 'home'),
    player('Kyle Schwarber', 'OF', 'PHI', 'ATL', 4800, 8.8, 12, 50305, 4.9, 'home'),
    player('Nick Castellanos', 'OF', 'PHI', 'ATL', 4100, 7.6, 7, 50306, 4.9, 'home'),
    player('Alec Bohm', '3B', 'PHI', 'ATL', 4000, 7.5, 7, 50307, 4.9, 'home'),
    player('Bryson Stott', '2B', 'PHI', 'ATL', 3700, 7.0, 6, 50308, 4.9, 'home'),
    player('J.T. Realmuto', 'C', 'PHI', 'ATL', 3900, 7.2, 6, 50309, 4.9, 'home'),
    player('Brandon Marsh', 'OF', 'PHI', 'ATL', 3500, 6.6, 5, 50310, 4.9, 'home'),
    player('Chris Sale', 'SP', 'ATL', 'PHI', 10400, 19.6, 19, 50401, 4.4, 'away'),
    player('Max Fried', 'SP', 'ATL', 'PHI', 9400, 17.1, 13, 50402, 4.4, 'away'),
    player('Ronald Acuna Jr.', 'OF', 'ATL', 'PHI', 6000, 11.2, 21, 50403, 4.7, 'away'),
    player('Matt Olson', '1B', 'ATL', 'PHI', 5200, 9.6, 14, 50404, 4.7, 'away'),
    player('Austin Riley', '3B', 'ATL', 'PHI', 4900, 9.0, 12, 50405, 4.7, 'away'),
    player('Ozzie Albies', '2B', 'ATL', 'PHI', 4400, 8.2, 9, 50406, 4.7, 'away'),
    player('Marcell Ozuna', 'OF', 'ATL', 'PHI', 4600, 8.5, 10, 50407, 4.7, 'away'),
    player('Michael Harris II', 'OF', 'ATL', 'PHI', 4300, 8.0, 8, 50408, 4.7, 'away'),
    player('Orlando Arcia', 'SS', 'ATL', 'PHI', 3400, 6.4, 4, 50409, 4.7, 'away'),
    player('Travis d\'Arnaud', 'C', 'ATL', 'PHI', 3100, 5.9, 3, 50410, 4.7, 'away')
  ];

  var NHL = [
    player('Auston Matthews', 'C', 'TOR', 'BOS', 8600, 18.4, 20, 60101, 3.4, 'home'),
    player('Mitch Marner', 'W', 'TOR', 'BOS', 7400, 16.2, 16, 60102, 3.4, 'home'),
    player('William Nylander', 'W', 'TOR', 'BOS', 7000, 15.4, 14, 60103, 3.4, 'home'),
    player('John Tavares', 'C', 'TOR', 'BOS', 5600, 12.1, 9, 60104, 3.4, 'home'),
    player('Morgan Rielly', 'D', 'TOR', 'BOS', 5000, 10.6, 8, 60105, 3.4, 'home'),
    player('Jake McCabe', 'D', 'TOR', 'BOS', 3200, 6.4, 3, 60106, 3.4, 'home'),
    player('Joseph Woll', 'G', 'TOR', 'BOS', 7800, 14.8, 12, 60107, 3.4, 'home'),
    player('Max Domi', 'W', 'TOR', 'BOS', 3800, 8.1, 4, 60108, 3.4, 'home'),
    player('David Pastrnak', 'W', 'BOS', 'TOR', 8000, 17.2, 18, 60201, 3.1, 'away'),
    player('Brad Marchand', 'W', 'BOS', 'TOR', 6800, 14.6, 13, 60202, 3.1, 'away'),
    player('Charlie Coyle', 'C', 'BOS', 'TOR', 4200, 9.1, 5, 60203, 3.1, 'away'),
    player('Pavel Zacha', 'C', 'BOS', 'TOR', 4000, 8.6, 4, 60204, 3.1, 'away'),
    player('Charlie McAvoy', 'D', 'BOS', 'TOR', 5400, 11.4, 9, 60205, 3.1, 'away'),
    player('Hampus Lindholm', 'D', 'BOS', 'TOR', 3600, 7.4, 4, 60206, 3.1, 'away'),
    player('Jeremy Swayman', 'G', 'BOS', 'TOR', 8000, 15.1, 13, 60207, 3.1, 'away'),
    player('Elias Lindholm', 'C', 'BOS', 'TOR', 3900, 8.4, 4, 60208, 3.1, 'away'),
    player('Nathan MacKinnon', 'C', 'COL', 'DAL', 9000, 19.6, 24, 60301, 3.6, 'home'),
    player('Mikko Rantanen', 'W', 'COL', 'DAL', 7800, 16.8, 17, 60302, 3.6, 'home'),
    player('Cale Makar', 'D', 'COL', 'DAL', 7600, 16.1, 16, 60303, 3.6, 'home'),
    player('Casey Mittelstadt', 'C', 'COL', 'DAL', 4400, 9.4, 5, 60304, 3.6, 'home'),
    player('Artturi Lehkonen', 'W', 'COL', 'DAL', 4100, 8.8, 4, 60305, 3.6, 'home'),
    player('Devon Toews', 'D', 'COL', 'DAL', 4300, 9.0, 5, 60306, 3.6, 'home'),
    player('Alexandar Georgiev', 'G', 'COL', 'DAL', 7600, 14.2, 10, 60307, 3.6, 'home'),
    player('Jonathan Drouin', 'W', 'COL', 'DAL', 3500, 7.6, 3, 60308, 3.6, 'home'),
    player('Roope Hintz', 'C', 'DAL', 'COL', 6200, 13.4, 11, 60401, 3.2, 'away'),
    player('Jason Robertson', 'W', 'DAL', 'COL', 7200, 15.6, 15, 60402, 3.2, 'away'),
    player('Joe Pavelski', 'C', 'DAL', 'COL', 4800, 10.2, 6, 60403, 3.2, 'away'),
    player('Wyatt Johnston', 'W', 'DAL', 'COL', 5400, 11.6, 8, 60404, 3.2, 'away'),
    player('Miro Heiskanen', 'D', 'DAL', 'COL', 5800, 12.2, 10, 60405, 3.2, 'away'),
    player('Esa Lindell', 'D', 'DAL', 'COL', 3400, 7.1, 3, 60406, 3.2, 'away'),
    player('Jake Oettinger', 'G', 'DAL', 'COL', 8200, 15.6, 14, 60407, 3.2, 'away'),
    player('Mason Marchment', 'W', 'DAL', 'COL', 3700, 8.0, 4, 60408, 3.2, 'away')
  ];

  var PGA = [
    player('Scottie Scheffler', 'G', 'SCO', 'FLD', 11200, 92.4, 28, 70101, 0, 'home'),
    player('Rory McIlroy', 'G', 'ROR', 'FLD', 10400, 84.1, 22, 70102, 0, 'home'),
    player('Xander Schauffele', 'G', 'XAN', 'FLD', 9800, 78.6, 18, 70103, 0, 'home'),
    player('Collin Morikawa', 'G', 'COL', 'FLD', 9000, 72.2, 14, 70104, 0, 'home'),
    player('Ludvig Aberg', 'G', 'LUD', 'FLD', 8800, 70.4, 13, 70105, 0, 'home'),
    player('Viktor Hovland', 'G', 'VIK', 'FLD', 8600, 68.8, 12, 70106, 0, 'home'),
    player('Patrick Cantlay', 'G', 'PAT', 'FLD', 8400, 67.1, 11, 70107, 0, 'home'),
    player('Wyndham Clark', 'G', 'WYN', 'FLD', 8000, 63.4, 9, 70108, 0, 'home'),
    player('Sahith Theegala', 'G', 'SAH', 'FLD', 7800, 61.8, 8, 70109, 0, 'home'),
    player('Tommy Fleetwood', 'G', 'TOM', 'FLD', 7600, 60.2, 8, 70110, 0, 'home'),
    player('Hideki Matsuyama', 'G', 'HID', 'FLD', 7400, 58.6, 7, 70111, 0, 'home'),
    player('Tony Finau', 'G', 'TON', 'FLD', 7200, 57.1, 6, 70112, 0, 'home'),
    player('Sungjae Im', 'G', 'SUN', 'FLD', 7000, 55.4, 6, 70113, 0, 'home'),
    player('Russell Henley', 'G', 'RUS', 'FLD', 6800, 53.8, 5, 70114, 0, 'home'),
    player('Shane Lowry', 'G', 'SHA', 'FLD', 6600, 52.2, 5, 70115, 0, 'home'),
    player('Corey Conners', 'G', 'COR', 'FLD', 6400, 50.6, 4, 70116, 0, 'home')
  ];

  var MMA = [
    player('Islam Makhachev', 'F', 'MAK', 'ARM', 9400, 98.2, 26, 80101, 0, 'home'),
    player('Arman Tsarukyan', 'F', 'ARM', 'MAK', 8200, 72.4, 14, 80102, 0, 'away'),
    player('Dricus Du Plessis', 'F', 'DDP', 'STR', 9000, 90.1, 20, 80201, 0, 'home'),
    player('Sean Strickland', 'F', 'STR', 'DDP', 8400, 76.8, 15, 80202, 0, 'away'),
    player('Alex Pereira', 'F', 'PER', 'HILL', 9600, 102.4, 30, 80301, 0, 'home'),
    player('Jamahal Hill', 'F', 'HILL', 'PER', 7800, 64.2, 10, 80302, 0, 'away'),
    player('Ilia Topuria', 'F', 'TOP', 'VOLK', 9200, 94.6, 22, 80401, 0, 'home'),
    player('Alexander Volkanovski', 'F', 'VOLK', 'TOP', 8600, 80.1, 16, 80402, 0, 'away'),
    player('Merab Dvalishvili', 'F', 'MER', 'UMAR', 8800, 88.4, 18, 80501, 0, 'home'),
    player('Umar Nurmagomedov', 'F', 'UMAR', 'MER', 8000, 70.6, 12, 80502, 0, 'away'),
    player('Tom Aspinall', 'F', 'ASP', 'BLA', 9100, 96.8, 21, 80601, 0, 'home'),
    player('Curtis Blaydes', 'F', 'BLA', 'ASP', 7600, 62.4, 9, 80602, 0, 'away')
  ];

  var WNBA = NBA.slice(0, 36).map(function (p, i) {
    return Object.assign({}, p, { DFS_ID: 90000 + i, Team: p.Team, Position: p.Position.indexOf('C') >= 0 ? 'F' : (p.Position.indexOf('P') >= 0 || p.Position.indexOf('G') >= 0 ? 'G' : 'F') });
  });

  var SLATES = { NBA: NBA, CBB: CBB, CFB: CFB, NFL: NFL, MLB: MLB, NHL: NHL, PGA: PGA, MMA: MMA, WNBA: WNBA };

  function sampleCSV(sport) {
    return toCSV(SLATES[sport] || NBA);
  }

  function sampleShowdownCSV() {
    return toCSV(NBA.filter(function (p) { return p.Team === 'BOS' || p.Team === 'NYK'; }));
  }

  var CBB_GAMES = [
    { sport: 'CBB', away: 'Houston', home: 'Illinois', marketTotal: 160.5, spread: -6.5, site: 'home', odds: -110 },
    { sport: 'CBB', away: 'Duke', home: 'Kansas', marketTotal: 156.5, spread: 1.5, site: 'home', odds: -110 },
    { sport: 'CBB', away: 'Connecticut', home: 'Florida', marketTotal: 151.5, spread: -3.5, site: 'home', odds: -110 },
    { sport: 'CBB', away: 'Kentucky', home: 'Gonzaga', marketTotal: 155.5, spread: 2.5, site: 'neutral', odds: -110 }
  ];

  var CFB_GAMES = [
    {
      sport: 'CFB', away: 'Texas', home: 'Georgia', marketTotal: 57.5, spread: -3.5, site: 'home', odds: -110,
      awayPlays: 68, homePlays: 66, awayOff: 6.4, awayDef: 4.9, homeOff: 6.1, homeDef: 4.7,
      awayRZ: 0.64, homeRZ: 0.62, weather: 'clear', wind: 6, precip: 0
    },
    {
      sport: 'CFB', away: 'Oregon', home: 'Ohio St.', marketTotal: 61.5, spread: -2.5, site: 'home', odds: -110,
      awayPlays: 72, homePlays: 67, awayOff: 6.7, awayDef: 5.1, homeOff: 6.5, homeDef: 4.8,
      awayRZ: 0.66, homeRZ: 0.68, weather: 'clear', wind: 8, precip: 0
    },
    {
      sport: 'CFB', away: 'Alabama', home: 'LSU', marketTotal: 56.5, spread: 1.5, site: 'home', odds: -110,
      awayPlays: 70, homePlays: 71, awayOff: 6.6, awayDef: 5.3, homeOff: 6.8, homeDef: 5.4,
      awayRZ: 0.63, homeRZ: 0.65, weather: 'rain', wind: 12, precip: 0.4
    }
  ];

  return {
    SLATES: SLATES,
    sampleCSV: sampleCSV,
    sampleShowdownCSV: sampleShowdownCSV,
    CBB_GAMES: CBB_GAMES,
    CFB_GAMES: CFB_GAMES,
    toCSV: toCSV
  };
});
