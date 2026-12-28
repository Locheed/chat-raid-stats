#!/usr/bin/env node
// Builds the whole site into site/: the newest season as the front page, each earlier one as season-N.html.
// Usage: node build-all.mjs
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';

const run = (script, season) => execFileSync(process.execPath, [script], { stdio: 'inherit', env: { ...process.env, SEASON: season } });
const build = (season, page) => {
  run('track-drops.mjs', season);
  run('build-stats.mjs', season);
  copyFileSync('stats.html', `site/${page}`);
};

mkdirSync('site', { recursive: true });
build('', 'index.html');
const { seasons } = JSON.parse(readFileSync('events.json', 'utf8'));
for (const n of seasons.slice(0, -1)) build(String(n), `season-${n}.html`);
