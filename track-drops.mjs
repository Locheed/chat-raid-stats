#!/usr/bin/env node
// Collects every drop of Chat Raiders from the git history of the data branch.
// The game keeps only the last 10 drops in the file, but each save is a commit.
// Usage: node track-drops.mjs        (needs git and Node 18+)
// The newest season is collected, or the one given in SEASON.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const REPO = 'https://github.com/taxfree007/chat-raid-heroes';
const BRANCH = 'chat-raid-data';
const DIR = 'crh-data.git';
const EVENTS = 'events.json';   // altar results, enchants, duels and fight numbers

const git = (args, input) => execFileSync('git', args, { input, maxBuffer: 2 ** 31 - 1 });

if (!existsSync(DIR)) git(['clone', '--bare', '--single-branch', '--branch', BRANCH, REPO, DIR]);
else git(['-C', DIR, 'fetch', 'origin', `+${BRANCH}:${BRANCH}`]);

// Each season has its own data file. Old ones are found in the history too, so a removed file is not lost.
const SEASONS = [...new Set(git(['-C', DIR, 'log', '--format=', '--name-only', BRANCH]).toString().split('\n')
  .map(name => +name.match(/^characters-season(\d+)\.json$/)?.[1]).filter(Boolean))].sort((a, b) => a - b);
const SEASON = +process.env.SEASON || SEASONS.at(-1) || 1;
const FILE = `characters-season${SEASON}.json`;
const OUT = SEASON === 1 ? 'drops.json' : `drops-season${SEASON}.json`;

// Oldest first, so a later copy of the same drop wins.
// Each revision with the time it was saved.
const history = git(['-C', DIR, 'log', '--reverse', '--format=%H %ct', BRANCH]).toString().trim().split('\n').map(line => line.split(' '));
const revs = history.map(([hash]) => hash);
const out = git(['-C', DIR, 'cat-file', '--batch'], revs.map(r => `${r}:${FILE}\n`).join(''));

const key = d => `${d.t}|${d.login}|${d.item.name}`;
// Merge with earlier results, so nothing is lost if the history is ever rewritten.
const seen = new Map((existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : []).map(d => [key(d), d]));

let pos = 0, previous = new Set(), gaps = 0;
// The log and the items are also only the current state, so they are collected from every revision too.
const logs = new Map(), enchants = new Map(), duels = new Map(), worlds = new Map();
// The class each hero fought a world boss on.
const fought = new Map();
let chars = {}, known = {};
// The shop as it is now, every item it has offered and every Mystery Box.
let shop = {};
// Each day's quests and the furthest each player got in them.
const questDays = new Map();
// Every strength trial run the game has listed among its records.
const trialRuns = new Map();
const offered = new Map(), boxes = new Map();
// When each item was first seen on its owner, worn or in the bag.
const firstSeen = new Map();
// When each raid set slot was first seen on a player, by player and set.
const setSeen = new Map();
// What each hero (player and class) wore, one entry per change: [time, [[place, item level, power, slot, enchant]]].
const worn = new Map();
let rev = 0;
while (pos < out.length) {
  const eol = out.indexOf(10, pos);
  const header = out.toString('utf8', pos, eol);
  pos = eol + 1;
  const saved = history[rev++][1] * 1000;
  if (header.endsWith(' missing')) continue;
  const size = Number(header.split(' ')[2]);
  const body = out.toString('utf8', pos, pos + size);
  pos += size + 1;
  let data;
  try { data = JSON.parse(body); } catch { continue; }
  for (const entry of data.log ?? []) {
    const text = entry.p.map(x => (typeof x === 'string' ? x : x[0])).join('');
    logs.set(`${entry.t}|${text}`, { t: entry.t, text });
  }
  for (const d of data.duels ?? []) duels.set(d.at, { t: d.at, p: d.n, w: d.w });
  // Per hero in a world boss fight: [damage, healing, damage taken, tries, seconds, ...]. The newest copy of each boss wins.
  if (data.world?.c) {
    worlds.set(data.world.born, data.world.c);
    fought.set(data.world.born, Object.fromEntries(Object.keys(data.world.c).map(login => [login, data.chars?.[login]?.cls])));
  }
  chars = data.chars ?? chars;
  if (data.shop?.items) {
    shop = data.shop;
    for (const i of shop.items) if (i?.id) offered.set(`${shop.at}|${i.id}`, { ...offered.get(`${shop.at}|${i.id}`), ...i, at: shop.at });
  }
  for (const w of data.box?.wins ?? []) boxes.set(w.at, w);
  for (const r of data.trial?.records ?? []) trialRuns.set(r.at, r);
  if (data.quests?.list?.length) {
    const day = questDays.get(data.quests.at) ?? questDays.set(data.quests.at, { done: {} }).get(data.quests.at);
    Object.assign(day, { t: data.quests.at, until: data.quests.until, list: data.quests.list.map(q => [q.text, q.n]) });
  }
  for (const [login, c] of Object.entries(data.chars ?? {})) {
    const day = questDays.get(c.quest?.at);
    if (!day || !Array.isArray(c.quest.n)) continue;
    const best = day.done[login] ?? [];
    day.done[login] = day.list.map((q, i) => Math.max(best[i] ?? 0, +c.quest.n[i] || 0));
  }
  known = data.ench?.known ?? known;
  for (const [login, c] of Object.entries(data.chars ?? {})) {
    const set = Object.entries(c.gear ?? {}).filter(([, i]) => i).map(([place, i]) => [place, i.ilvl ?? 0, i.power ?? 0, i.slot, i.ench ?? '']);
    const hero = `${login}|${c.cls}`, list = worn.get(hero) ?? worn.set(hero, []).get(hero);
    const text = JSON.stringify(set);
    if (list.at(-1)?.[2] !== text) list.push([saved, set, text]);
    for (const item of [...Object.values(c.gear ?? {}), ...(c.bag ?? [])]) {
      if (!item) continue;
      if (!firstSeen.has(`${login}|${item.id}`)) firstSeen.set(`${login}|${item.id}`, saved);
      if (item.set) {
        const key = `${login}|${item.set}`, slots = setSeen.get(key) ?? setSeen.set(key, new Map()).get(key);
        if (!slots.has(item.slot)) slots.set(item.slot, saved);
      }
      if (!item.ench) continue;
      enchants.set(`${login}|${item.id}|${item.ench}|${item.enchAt}`,
        { t: item.enchAt, p: c.name ?? login, e: item.ench, n: item.name, s: item.slot });
    }
  }
  const drops = (data.drops ?? []).filter(d => d?.item);
  if (!drops.length) continue;
  // A full list sharing nothing with the previous one means drops may have been missed.
  if (drops.length >= 10 && previous.size && !drops.some(d => previous.has(key(d)))) gaps++;
  previous = new Set(drops.map(key));
  for (const d of drops) seen.set(key(d), d);
}

const all = [...seen.values()].sort((a, b) => a.t - b.t);
writeFileSync(OUT, JSON.stringify(all, null, 1));

// An altar use is two or three log lines: the offering, the result, and the effect if it came out corrupted.
const altar = [], waiting = new Map();
for (const { t, text } of [...logs.values()].sort((a, b) => a.t - b.t)) {
  let m;
  if ((m = text.match(/^(\S+) lays three (\w+) items on the altar/))) {
    if (!waiting.has(m[1])) waiting.set(m[1], []);
    waiting.get(m[1]).push(m[2].toLowerCase());
  } else if ((m = text.match(/burn away, and (.+?) rises from the ashes for (.+?) \((\w+) .*?item level (\d+)\)/))) {
    altar.push({ t, p: m[2], from: waiting.get(m[2])?.shift() ?? '', r: m[3].toLowerCase(), n: m[1], l: Number(m[4]), cor: m[1].startsWith('Corrupted '), effect: '' });
  } else if ((m = text.match(/Corrupted! Something got into the fire\. (.+)$/))) {
    const item = altar.findLast(a => a.cor && !a.effect);
    if (item) item.effect = m[1];
  }
}
// Map votes, and which map was chosen when.
const votes = [], chosen = [];
for (const { t, text } of [...logs.values()].sort((a, b) => a.t - b.t)) {
  let m;
  if ((m = text.match(/^(\S+) votes for (.+ \(.+\))\.$/))) votes.push({ t, p: m[1], m: m[2] });
  else if ((m = text.match(/Chat chose (.+ \(.+\)) with \d+ votes?\./))) chosen.push({ t, m: m[1] });
}
// The last boss of each raid; its death is the only sign in the log of a clear.
const FINAL = { 'The Hall of Legends': 'nepijau', 'Harrowfield Farm': 'Harrowjack', 'Wyrmhollow Keep': 'Dravaxis', 'Vintermoor Manor': 'Lord Vintermoor', 'The Cathedral of Vaelmont': "Vael'Sorrow" };
// Who was in each raid, from the line that names everyone entering. A raid ends at the next map pick, at most 20 min later.
const raids = [];
for (const { t, text } of [...logs.values()].sort((a, b) => a.t - b.t)) {
  const m = text.match(/^⚔️ (.+?) enter (.+?)\. /);
  if (!m) continue;
  const next = chosen.find(c => c.t > t);
  const end = Math.min(next?.t ?? Infinity, t + 20 * 60000), name = m[2];
  // ok stays null when neither the last boss nor a wipe shows in the log.
  let ok = null, room = 0, secs = 0, boss = '';
  for (const line of [...logs.values()].sort((a, b) => a.t - b.t)) {
    if (line.t <= t || line.t > end) continue;
    // Each boss is introduced by its weakness line, so the newest one is the boss being fought.
    const met = line.text.match(/^(.+?) is weak to /);
    if (met && ok === null) boss = met[1];
    const wipe = line.text.match(/^💀 The raid wiped in (.+?) \(room (\d+) of \d+\)/);
    if (wipe?.[1] === name) { ok = false; room = +wipe[2]; }
    else if (FINAL[name] && line.text.startsWith(`💧 ${FINAL[name]} leaves elementals`)) { ok = true; secs = Math.round((line.t - t) / 1000); }
  }
  raids.push({ t, end, name, ok, room, boss, secs, who: m[1].split(',').map(n => n.trim()) });
}
// Mounts belong to the player, so every hero of theirs has them.
const mounts = Object.entries(chars).map(([login, c]) => ({ p: c.name ?? login, own: c.mounts ?? [], ride: c.mount ?? '' }));
// Items saved before levels were stored get theirs from their power, as the game does it.
const WEIGHT = { shoulders: 0.75, back: 0.65, gloves: 0.65, belt: 0.6, ring: 0.5 };
// The game's own stat formulas, to see what an enchant really gives a hero, caps included.
// Pinned to a reviewed commit, so new code in the game never runs here unread. Bump it when the formulas change.
const CODE_COMMIT = '9754ad886e7c9908eaf51316f6f96fc6a59c60a4';
const CODE_DIR = 'crh-code.git';
function gameRules() {
  try {
    if (!existsSync(CODE_DIR)) git(['clone', '--bare', '--single-branch', '--branch', 'main', REPO, CODE_DIR]);
    const source = git(['-C', CODE_DIR, 'show', `${CODE_COMMIT}:heroart.js`]).toString();
    const window = {};
    vm.runInNewContext(source, { window, document: {} }, { timeout: 5000 });
    writeFileSync('heroart.pinned.js', source);   // the stats page draws the heroes with it
    return window.ChatRaidArt;
  } catch (e) {
    console.warn(`No enchant previews: ${e.message.split('\n')[0]}`);
    return null;
  }
}
const rules = gameRules();
const TIER = { minor: 1, greater: 2, legendary: 3 };
const numbers = c => {
  const s = rules.statsOf(c);
  return [s.main, s.hp, s.critPct, s.critDmgPct, s.hastePct, s.speedPct, s.powerPct, s.armorPct, s.hitPct];
};
// How many set bonuses are on: a raid set gives one at 2, 4 and 6 pieces, a hero set at 2 and 4.
const bonuses = gear => {
  const worn = Object.values(gear).filter(Boolean), n = new Map();
  for (const i of worn) for (const [key, at] of [[i.set && 'raid ' + i.set, rules.SET_AT], [i.lset && 'hero ' + i.lset, rules.LSET_AT]]) {
    if (!key) continue;
    const row = n.get(key) ?? n.set(key, { at, slots: new Set() }).get(key);
    row.slots.add(i.slot);
  }
  return [...n.values()].reduce((sum, { at, slots }) => sum + at.filter(a => slots.size >= a).length, 0);
};
// The hero's stats with each bag item of their class put on: item id -> [[place, numbers, a set bonus is lost, level
// still needed to wear it or 0]].
// Pets and special items are left out, as what they do is not a stat.
function swaps(c) {
  if (!rules) return {};
  try {
    const swap = {}, on = bonuses(c.gear ?? {});
    for (const item of c.bag ?? []) {
      if (!item?.id || item.slot === 'pet' || item.slot === 'special') continue;
      if (item.classes && !item.classes.includes(c.cls)) continue;
      const need = (c.level ?? 1) < rules.itemReq(item) ? rules.itemReq(item) : 0;
      for (const place of item.slot === 'ring' ? ['ring1', 'ring2'] : [item.slot]) {
        const gear = { ...c.gear, [place]: item };
        (swap[item.id] ??= []).push([place, numbers({ ...c, gear }), bonuses(gear) < on, need]);
      }
    }
    return { swap };
  } catch { return {}; }
}
// Stats now, and after each enchant the hero can pay for, on each worn item it could go on.
function preview(c) {
  if (!rules) return {};
  try {
    const after = {};
    // Also the higher tiers that compete for the same elementals, so the advice to save up can compare them.
    const affords = E => Object.entries(E.cost).every(([k, n]) => (c.elem?.[k] ?? 0) >= n);
    const now = Object.values(rules.ENCHANTS).filter(affords);
    for (const [id, E] of Object.entries(rules.ENCHANTS)) {
      if (!affords(E) && !now.some(o => TIER[o.tier] < TIER[E.tier] && Object.keys(E.cost).some(k => o.cost[k]))) continue;
      for (const [slot, item] of Object.entries(c.gear ?? {})) {
        if (!item || !rules.ENCH_ON[E.on].slots.includes(item.slot)) continue;
        if ((TIER[rules.ENCHANTS[item.ench]?.tier] ?? 0) >= TIER[E.tier]) continue;
        (after[id] ??= {})[item.id] = numbers({ ...c, gear: { ...c.gear, [slot]: { ...item, ench: id } } });
      }
    }
    return { now: numbers(c), after };
  } catch { return {}; }
}
const levelOf = i => i.ilvl || Math.max(1, Math.round((i.power || 0) / (WEIGHT[i.slot] || 1)));
// Whether a bag item is one to burn: the game lets it on the altar, it carries nothing special (enchant, corruption, a story name),
// and it is no upgrade on what the hero wears in that place.
function spare(c, i) {
  if (!rules?.altarOK(i) || i.ench || i.corrupt || i.named) return false;
  if (i.classes && !i.classes.includes(c.cls)) return true;
  const places = i.slot === 'ring' ? ['ring1', 'ring2'] : [i.slot];
  return places.every(s => c.gear?.[s] && levelOf(c.gear[s]) >= levelOf(i));
}
// Where a bag item came from: [time, 'drop' or 'altar' or '', drop source, enchant time, enchant].
const dropped = new Map(all.map(d => [`${d.login}|${d.item.id}`, d]));
function origin(login, c, i) {
  const drop = dropped.get(`${login}|${i.id}`), seenAt = firstSeen.get(`${login}|${i.id}`) ?? 0;
  const burnt = !drop && altar.find(a => a.p === (c.name ?? login) && a.n === i.name && Math.abs(a.t - seenAt) < 5 * 60000);
  const got = drop ? [drop.t, 'drop', drop.from ?? ''] : burnt ? [burnt.t, 'altar', ''] : [seenAt, '', ''];
  return [...got, i.ench ? i.enchAt ?? 0 : 0, i.ench ?? ''];
}
// Set pieces the hero owns, worn or in the bag: a piece counts once per slot.
const SET_SLOTS = { raid: ['head', 'shoulders', 'chest', 'gloves', 'belt', 'legs'], hero: ['head', 'chest', 'gloves', 'legs'] };
function sets(c) {
  const worn = Object.values(c.gear ?? {}).filter(Boolean), owned = [...worn, ...(c.bag ?? []).filter(Boolean)];
  const names = new Map();
  for (const i of owned) if (i.set || i.lset) names.set(`${i.set ? 'raid' : 'hero'}:${i.set ?? i.lset}`, [i.set ? 'raid' : 'hero', i.set ?? i.lset]);
  return [...names.values()].map(([kind, id]) => {
    const has = list => new Set(list.filter(i => (kind === 'raid' ? i.set : i.lset) === id).map(i => i.slot));
    const all = has(owned);
    const on = has(worn);
    return { kind, id, have: all.size, of: SET_SLOTS[kind].length, pieces: SET_SLOTS[kind].map(s => [s, on.has(s) ? 'worn' : all.has(s) ? 'bag' : '']) };
  }).sort((a, b) => b.have / b.of - a.have / a.of);
}
// How the hero's item level has moved, counted as the game does: worn levels plus the enchant tiers.
const ENCH_LEVELS = { minor: 2, greater: 3, legendary: 5 };
function levels(login, cls) {
  const out = [];
  for (const [t, set] of worn.get(`${login}|${cls}`) ?? []) {
    const slots = Object.fromEntries(set.map(([place, ilvl, power, slot, ench]) =>
      [place, levelOf({ ilvl, power, slot }) + (ENCH_LEVELS[rules?.ENCHANTS[ench]?.tier] ?? 0)]));
    // The two rings in order of level, so that swapping their places is no change.
    if ((slots.ring1 ?? 0) < (slots.ring2 ?? 0)) [slots.ring1, slots.ring2] = [slots.ring2, slots.ring1];
    const total = Object.values(slots).reduce((sum, level) => sum + level, 0);
    if (JSON.stringify(out.at(-1)?.[2]) !== JSON.stringify(slots)) out.push([t, total, slots]);
  }
  return out;
}
// The mounts the player does not have yet, and how far the hero is from each: a boss drop, an achievement or the shop.
function missingMounts(c) {
  if (!rules?.MOUNTS) return [];
  return Object.entries(rules.MOUNTS).filter(([id]) => !(c.mounts ?? []).includes(id)).map(([id, M]) => {
    if (M.drop) return { id, kind: 'drop', boss: M.from, beaten: Boolean(c.slain?.[M.drop]) };
    if (M.ach) {
      const { A, step } = M.ach, need = A.steps[step - 1];
      return { id, kind: 'ach', name: A.name, text: A.text, have: Math.min(rules.achValue(c, A), need), need,
        bosses: A.id === 'slay' ? rules.SLAY_IDS.filter(b => !c.slain?.[b]).map(b => rules.SLAY_BOSSES[b]) : [] };
    }
    return { id, kind: 'shop', cost: M.cost, gold: c.gold ?? 0 };
  });
}
// What each hero wears now: slot -> [item level, name, has an enchant]; the bag: [item level, name, rarity, slot].
const entry = (login, c) => ({
  // When the game last saved anything about this player.
  seen: c.updated ?? 0,
  // What the game's drawing code needs for the hero's portrait.
  art: Object.fromEntries(['name', 'race', 'cls', 'look', 'level', 'gear', 'founder', 'title', 'ach', 'mount', 'mounts'].map(k => [k, c[k]])),
  p: c.name ?? login, c: c.cls, elem: c.elem ?? {}, sets: sets(c), left: missingMounts(c), ilvls: levels(login, c.cls),
  ...preview(c), ...swaps(c),
  // The shop's items compared the same way, and what the player has for buying them.
  shopSwap: swaps({ ...c, bag: wares.filter(i => !i.sold) }).swap ?? {}, gold: c.gold ?? 0,
  keys: rules?.SHOP_KEYS?.map(K => rules.shopKeyCount(c, K)) ?? [],
  bag: (c.bag ?? []).filter(Boolean).map(i => [levelOf(i), i.name, i.rarity, i.slot, i.id, spare(c, i), !i.classes || i.classes.includes(c.cls), ...origin(login, c, i), i.set ? ['raid', i.set] : i.lset ? ['hero', i.lset] : null]),
  g: Object.fromEntries(Object.entries(c.gear ?? {}).filter(([, i]) => i).map(([slot, i]) => [slot, [levelOf(i), i.name, i.ench ?? '', i.id, i.slot, i.rarity, i.set ? ['raid', i.set] : i.lset ? ['hero', i.lset] : null]])),
});
// What is on the shop's shelves now. The first places are for everyone, each of the rest needs a key.
const free = shop.free || rules?.SHOP_FREE || 3;
const wares = (shop.items ?? []).map((i, n) => ({ ...i, key: n < free ? null : n - free, price: rules?.buyPrice(i) ?? 0 }));
// Who has bought and sold what, from the game's log.
const trades = [];
for (const { t, text } of [...logs.values()].sort((a, b) => a.t - b.t)) {
  let m;
  if ((m = text.match(/^🐎 (\S+) buys the (.+?) for (\d+) gold!/))) trades.push([t, m[1], 'mount', m[2], +m[3]]);
  else if ((m = text.match(/^(\S+) buys (.+?) for (\d+) gold!/))) trades.push([t, m[1], 'buy', m[2], +m[3]]);
  else if ((m = text.match(/^(\S+) sells (.+?) for (\d+) gold and has/))) trades.push([t, m[1], 'sell', m[2], +m[3]]);
  else if ((m = text.match(/^🔨 Sold! (\S+) wins \S+ (.+?) for (\d+) gold!/))) trades.push([t, m[1], 'auction', m[2], +m[3]]);
}
const market = {
  at: shop.at ?? 0, minutes: shop.minutes ?? 30, now: wares, trades,
  offered: [...offered.values()].map(i => ({ t: i.at, r: i.rarity, s: i.slot, g: i.classes ?? [], p: i.sold ?? '', c: i.sold ? chars[i.login]?.cls ?? '' : '' })),
  boxes: [...boxes.values()].sort((a, b) => a.at - b.at).map(w => ({ t: w.at, p: w.name, gold: w.gold, bids: w.bids, day: w.day, cls: w.cls, n: w.item?.name ?? '', r: w.item?.rarity ?? '', l: w.item?.ilvl ?? 0 })),
};
// Each player's hero in play, with their other heroes alongside. A hero has its own gear and bag; the rest of the
// record (elementals, mounts, achievements, gold) belongs to the player.
const gear = Object.entries(chars).map(([login, c]) => ({
  ...entry(login, c),
  others: (c.alts ?? []).filter(a => a?.gear).map(a => entry(login, { ...c, ...a, level: a.level ?? 1, bag: a.bag ?? [] })),
}));
// Raid set pieces each player owns now, worn or in a bag, over all their heroes; a piece counts once per slot.
const owned = Object.entries(chars).flatMap(([login, c]) => {
  const found = new Map();
  for (const hero of [c, ...(c.alts ?? []).filter(Boolean)])
    for (const i of [...Object.values(hero.gear ?? {}), ...(hero.bag ?? [])]) {
      if (!i?.set) continue;
      const row = found.get(i.set) ?? found.set(i.set, { p: c.name ?? login, set: i.set, c: hero.cls, slots: new Set() }).get(i.set);
      row.slots.add(i.slot);
    }
  // at: when the newest slot held now came; full: when all six had first been seen, however long they were kept.
  return [...found.values()].map(r => {
    const seen = setSeen.get(`${login}|${r.set}`) ?? new Map();
    return { ...r, slots: [...r.slots], at: Math.max(0, ...[...r.slots].map(s => seen.get(s) ?? 0)),
      full: seen.size === 6 ? Math.max(...seen.values()) : 0 };
  });
});
// World boss numbers are summed over the bosses; damage, healing and falls of the season come from the achievements.
const world = {};
for (const heroes of worlds.values()) {
  for (const [login, v] of Object.entries(heroes)) {
    const row = (world[login] ??= { dmg: 0, heal: 0, taken: 0, secs: 0 });
    row.dmg += v[0]; row.heal += v[1]; row.taken += v[2]; row.secs += v[4];
  }
}
const combat = Object.entries(chars).map(([login, c]) => ({
  p: c.name ?? login, ...(world[login] ?? { dmg: 0, heal: 0, taken: 0, secs: 0 }),
  allDmg: c.ach?.dmg ?? 0, allHeal: c.ach?.heal ?? 0, falls: c.ach?.fall ?? 0,
}));
// The same per world boss, so that one session can be shown: [damage, healing, damage taken, seconds, class].
const bosses = [...worlds].map(([born, heroes]) => ({ t: born, c: Object.fromEntries(Object.entries(heroes).map(([login, v]) => [chars[login]?.name ?? login, [v[0], v[1], v[2], v[4], fought.get(born)?.[login] ?? chars[login]?.cls]])) }));
// The game's own "Top players", counted as its hall page does: item level and level from the player's best hero,
// boss kills, duels won and raid clears from all their heroes together.
const top = rules ? Object.entries(chars).map(([login, c]) => {
  const heroes = [c, ...(c.alts ?? []).filter(d => d?.gear)];
  const ilvl = d => rules.heroItemLevel(d), sum = key => heroes.reduce((total, d) => total + (+d[key] || 0), 0);
  const best = score => [...heroes].sort((a, b) => score(b) - score(a) || (b.level || 1) - (a.level || 1))[0];
  const strongest = best(ilvl), highest = best(d => (d.level || 1) * 1e6 + ilvl(d));
  return { p: c.name ?? login, ilvl: ilvl(strongest), level: highest.level || 1, kills: sum('kills'), duels: sum('duels'), raids: sum('raids'),
    best: [strongest.cls, strongest.level || 1], high: [highest.cls, highest.level || 1], heroes: heroes.length };
}) : [];
const quests = {
  days: [...questDays.values()].sort((a, b) => b.t - a.t).map(d => ({ t: d.t, until: d.until, list: d.list,
    done: Object.entries(d.done).filter(([, n]) => n.some(Boolean)).map(([login, n]) => [chars[login]?.name ?? login, n]) })),
  total: Object.entries(chars).map(([login, c]) => [chars[login].name ?? login, c.ach?.quest ?? 0]).filter(([, n]) => n),
};
// The prize's rarity is only in the log line that hands it out.
const lucky = [...logs.values()].map(l => l.text.match(/^(\S+) is the lucky one: (.+?) \((Uncommon|Rare|Epic|Legendary|Mythic|Unique) /)).filter(Boolean);
const trials = {
  runs: [...trialRuns.values()].sort((a, b) => b.at - a.at).map(r => ({ t: r.at, might: r.might, secs: r.secs, dmg: r.dmg, heroes: r.heroes, mvp: r.mvp, p: r.winner, n: r.won,
    r: lucky.find(m => m[1] === r.winner && m[2] === r.won)?.[3].toLowerCase() ?? '' })),
  fought: Object.entries(chars).map(([login, c]) => [c.name ?? login, c.ach?.trial ?? 0]).filter(([, n]) => n),
};
// Which bosses each player has yet to beat; the game counts a kill for the player, whichever hero made it.
const slay = {
  bosses: rules?.SLAY_IDS?.map(id => rules.SLAY_BOSSES[id]) ?? [],
  players: Object.entries(chars).map(([login, c]) => [c.name ?? login, (rules?.SLAY_IDS ?? []).flatMap((id, i) => c.slain?.[id] ? [] : [i])]),
};
market.keys = rules?.SHOP_KEYS?.map(K => [K.name, K.n, K.text]) ?? [];
writeFileSync(EVENTS, JSON.stringify({ season: SEASON, seasons: SEASONS, owned, top, market, quests, trials, slay,
  bosses,
  altar, enchants: [...enchants.values()].sort((a, b) => a.t - b.t),
  duels: [...duels.values()].sort((a, b) => a.t - b.t), combat, votes, chosen, raids, mounts, gear, known: Object.keys(known),
}, null, 1));

const table = field => {
  const rows = {};
  for (const d of all) {
    const row = (rows[field(d)] ??= { total: 0 });
    row.total++;
    row[d.item.rarity] = (row[d.item.rarity] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(rows).sort((a, b) => b[1].total - a[1].total));
};

// A season without drops yet has nothing to summarise.
if (!all.length) { console.log('No drops yet.'); process.exit(0); }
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
