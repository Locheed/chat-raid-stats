#!/usr/bin/env node
// Collects every drop of Chat Raiders from the git history of the data branch.
// The game keeps only the last 10 drops in the file, but each save is a commit.
// Usage: node track-drops.mjs        (needs git and Node 18+)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const REPO = 'https://github.com/taxfree007/chat-raid-heroes';
const BRANCH = 'chat-raid-data';
const FILE = 'characters-season1.json';
const DIR = 'crh-data.git';
const OUT = 'drops.json';

const git = (args, input) => execFileSync('git', args, { input, maxBuffer: 2 ** 31 - 1 });

if (!existsSync(DIR)) git(['clone', '--bare', '--single-branch', '--branch', BRANCH, REPO, DIR]);
else git(['-C', DIR, 'fetch', 'origin', `+${BRANCH}:${BRANCH}`]);

// Oldest first, so a later copy of the same drop wins.
const revs = git(['-C', DIR, 'rev-list', '--reverse', BRANCH]).toString().trim().split('\n');
const out = git(['-C', DIR, 'cat-file', '--batch'], revs.map(r => `${r}:${FILE}\n`).join(''));

const key = d => `${d.t}|${d.login}|${d.item.name}`;
// Merge with earlier results, so nothing is lost if the history is ever rewritten.
const seen = new Map((existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : []).map(d => [key(d), d]));

let pos = 0, previous = new Set(), gaps = 0;
while (pos < out.length) {
  const eol = out.indexOf(10, pos);
  const header = out.toString('utf8', pos, eol);
  pos = eol + 1;
  if (header.endsWith(' missing')) continue;
  const size = Number(header.split(' ')[2]);
  const body = out.toString('utf8', pos, pos + size);
  pos += size + 1;
  let drops;
  try { drops = (JSON.parse(body).drops ?? []).filter(d => d?.item); } catch { continue; }
  if (!drops.length) continue;
  // A full list sharing nothing with the previous one means drops may have been missed.
  if (drops.length >= 10 && previous.size && !drops.some(d => previous.has(key(d)))) gaps++;
  previous = new Set(drops.map(key));
  for (const d of drops) seen.set(key(d), d);
}

const all = [...seen.values()].sort((a, b) => a.t - b.t);
writeFileSync(OUT, JSON.stringify(all, null, 1));

const table = field => {
  const rows = {};
  for (const d of all) {
    const row = (rows[field(d)] ??= { total: 0 });
    row.total++;
    row[d.item.rarity] = (row[d.item.rarity] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(rows).sort((a, b) => b[1].total - a[1].total));
};

console.log(`${all.length} drops, ${new Date(all[0].t).toLocaleString('fi-FI')} - ${new Date(all.at(-1).t).toLocaleString('fi-FI')}, possible gaps: ${gaps}`);
console.log('\nBy class'); console.table(table(d => d.cls));
// Who has won the most: players ranked by total drops, with the class or classes they won them on.
const players = Object.entries(table(d => d.name ?? d.login)).map(([player, row], i) => {
  const classes = [...new Set(all.filter(d => (d.name ?? d.login) === player).map(d => d.cls))].join(', ');
  const mine = all.filter(d => (d.name ?? d.login) === player);
  const best = mine.reduce((x, d) => (d.item.ilvl > x.item.ilvl ? d : x));
  return { rank: i + 1, player, class: classes, ...row, bestIlvl: best.item.ilvl, bestItem: `${best.item.name} (${best.item.rarity})` };
});
console.log(`\nMost drops: ${players[0].player} (${players[0].total})`);
console.log('\nBy player');
console.table(players, ['rank', 'player', 'class', 'total', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'unique', 'bestIlvl', 'bestItem']);

// Which armour group the winnable items were for. An item's `classes` lists who can use it,
// so class weapons and specials count towards their class's group.
const GROUPS = {
  'warrior, paladin, shaman': ['warrior', 'paladin', 'shaman'],
  'priest, mage, warlock': ['priest', 'mage', 'warlock'],
  'hunter, rogue, druid': ['hunter', 'rogue', 'druid'],
};
const groupOf = d => Object.keys(GROUPS).find(g => d.item.classes.every(c => GROUPS[g].includes(c))) ?? 'any class (pets)';
console.log('\nBy armour group'); console.table(table(groupOf));
