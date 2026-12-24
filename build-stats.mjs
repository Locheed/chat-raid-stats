#!/usr/bin/env node
// Builds stats.html (self-contained) from drops.json, laid out like the game's hero page:
// tabs on top, then three columns of cards.
// Usage: node track-drops.mjs && node build-stats.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const rows = JSON.parse(readFileSync('drops.json', 'utf8')).map(d => ({
  t: d.t, p: d.name ?? d.login, c: d.cls, r: d.item.rarity, s: d.item.slot, g: d.item.classes,
  n: d.item.name, l: d.item.ilvl, i: d.item.icon, f: d.from ?? '', o: d.roll ?? 0, e: d.item.set ?? '',
}));
const events = JSON.parse(readFileSync('events.json', 'utf8'));
// Enchant id: name and tier.
const ENCH = {
  emberglow: ["Emberglow", 'minor'],
  frostweave: ["Frostweave", 'minor'],
  vigor: ["Blessing of Vigor", 'minor'],
  nightstep: ["Nightstep", 'minor'],
  focus: ["Arcane Focus", 'minor'],
  viper: ["Viper's Bite", 'minor'],
  stormcharge: ["Stormcharged", 'minor'],
  bloodbound: ["Bloodbound", 'minor'],
  inferno: ["Inferno Brand", 'greater'],
  glacial: ["Glacial Bulwark", 'greater'],
  seraph: ["Seraph's Grace", 'greater'],
  assassin: ["Assassin's Mark", 'greater'],
  runic: ["Runic Clarity", 'greater'],
  plague: ["Plaguebloom", 'greater'],
  tempest: ["Tempest Step", 'greater'],
  crimson: ["Crimson Fury", 'greater'],
  dragonstorm: ["Heart of the Dragonstorm", 'legendary'],
  firstdawn: ["Aegis of the First Dawn", 'legendary'],
  voidwoven: ["Voidwoven Mind", 'legendary'],
  eclipse: ["Sanguine Eclipse", 'legendary'],
};
// Escape "<" so no value from the data can close the script element.
const json = JSON.stringify(rows).replace(/</g, '\\u003c');

const html = `<!DOCTYPE html>
<html lang="fi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Chat Raiders: drop-tilastot</title>
<meta name="claude:search" content="Unofficial drop statistics for the Chat Raiders game. Tabs rank players, classes, armour groups, slots, bosses, rolls and luck, and list rare finds, raid set progress, altar sacrifices with corrupted items, enchants, repeated items charts of the leaders' race and rarity by source, duel records, damage, healing and damage taken, a gear check for each hero, and map votes with their loot; a player opens to their own view; side cards show the latest and best drops, rarity totals and drops per hour.">
<style>
/* Colours and fonts follow the game page's default "tavern" theme and "classic" font. */
:root{color-scheme:dark;--bg:#14100c;--bg2:#2b2118;--edge:#b8923f;--edge2:#6d5a2f;--edge3:#5b4a2c;--gold:#f0cf7a;--on-gold:#1a130b;--fg:#f3e9d2;--mut:#d8c9a8;--mut2:#a8997a;--btn:#5a4520;--btn3:#2a2118;--head:Georgia,"Palatino Linotype",serif}
*{box-sizing:border-box}
html{background:var(--bg)}
body{margin:0;min-height:100vh;color:var(--fg);font:14px/1.3 "Segoe UI",system-ui,sans-serif;background:radial-gradient(ellipse at top,var(--bg2),var(--bg) 70%) fixed}
h1,h2{font-family:var(--head);color:var(--gold);margin:0}
header{text-align:center;padding:8px 8px 0}
header h1{font-size:30px;letter-spacing:1px}
header p{margin:0;color:var(--mut2);font-size:12px}
#age.stale{color:#ff9a2e;font-weight:700}
button{font:inherit;cursor:pointer;color:#fff;background:var(--btn);border:1px solid var(--edge);border-radius:5px;padding:4px 10px}
button:focus-visible,input:focus-visible{outline:2px solid var(--gold);outline-offset:1px}
nav{display:flex;justify-content:center;flex-wrap:wrap;gap:4px;padding:8px 6px 0;border-bottom:2px solid var(--edge2)}
nav button{font:700 14px var(--head);padding:6px 8px;color:var(--mut);background:var(--btn3);border-color:var(--edge2);border-bottom:none;border-radius:8px 8px 0 0}
nav button[aria-pressed=true]{color:var(--on-gold);background:var(--gold);border-color:var(--gold)}
.page{display:grid;grid-template-columns:296px minmax(0,420px) 296px;justify-content:center;align-items:start;gap:14px;padding:12px 10px}
.col{display:grid;gap:10px;min-width:0}
.card{border:2px solid var(--edge);border-radius:10px;padding:10px;background:linear-gradient(rgba(48,37,26,.97),rgba(22,17,12,.97));box-shadow:0 0 0 1px #000,inset 0 0 24px rgba(0,0,0,.55)}
.card h2{font-size:15px;padding-bottom:6px}
input{width:100%;background:#0d0a08;color:#fff;border:1px solid var(--edge2);border-radius:5px;padding:6px 8px;font:inherit}
.seg{display:flex;gap:4px;margin-top:8px}
.seg button{flex:1;font-size:12px;padding:4px;background:var(--btn3);border-color:var(--edge2)}
.seg button[aria-pressed=true]{background:#6f5628;border-color:var(--gold)}
.row{display:grid;gap:8px;align-items:center;padding:5px 2px;border-top:1px solid var(--edge3)}
.rank{grid-template-columns:24px minmax(0,1fr) auto}
.pos{color:var(--mut2)}
.name{font-weight:700}
.sub{display:block;color:var(--mut);font-size:11.5px}
.sub span{display:inline-block;margin-right:8px;white-space:nowrap}
.num{text-align:right;font-weight:700}
.num small{font-weight:400;color:var(--mut2)}
.drop{grid-template-columns:40px minmax(0,1fr)}
.hours{display:flex;align-items:flex-end;gap:2px;height:80px}
.hours div{flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:100%}
.hours i{display:block;border-radius:2px 2px 0 0}
.axis{display:flex;justify-content:space-between;color:var(--mut2);font-size:11px;margin-top:4px}
.note{margin:0 0 6px;color:var(--mut2);font-size:11.5px}
.icon{width:40px;height:40px;border:2px solid;border-radius:6px;background:#0d0a08;display:grid;place-items:center;font-size:19px}
.bar{display:grid;grid-template-columns:76px 1fr 34px;gap:6px;align-items:center;font-size:12.5px;padding:2px 0}
.bar i{display:block;height:8px;border-radius:2px}
.bar em{font-style:normal;text-align:right}
#more{margin-top:8px;width:100%}
.recap{max-width:920px;margin:10px auto 0;padding:8px 12px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.recap b{display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.recap span{display:block;color:var(--mut2);font-size:11.5px}
.share{margin-left:6px}
.curve{display:block;width:100%;height:auto;margin:4px 0}
.curve text{fill:var(--mut2);font-size:11px}
.legend{display:flex;flex-wrap:wrap;gap:2px 10px;font-size:12px;margin:2px 0 6px}
.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px}
.heat{width:100%;border-collapse:separate;border-spacing:2px;table-layout:fixed;font-size:11.5px}
.heat th{font-weight:400;color:var(--mut);text-align:center;overflow:hidden}
.heat th:first-child{text-align:left;white-space:nowrap;text-overflow:ellipsis}
.heat td{text-align:center;height:22px;border-radius:3px}
@media (max-width:1750px){nav button{font-size:12px;padding:6px 7px}}
@media (max-width:1050px){.recap{margin:10px 10px 0;grid-template-columns:repeat(2,minmax(0,1fr))}.page{grid-template-columns:minmax(0,480px)}#main{order:-1}header h1{font-size:22px}nav button{font-size:12px;padding:5px 8px}}
</style></head><body>
<header><h1>Chat Raiders: drop-tilastot</h1><p><span id="info"></span> · <span id="age"></span></p></header>
<nav id="tabs"></nav>
<section class="card recap" id="recap" aria-label="Viime session yhteenveto"></section>
<div class="page">
  <div class="col">
    <section class="card"><input id="who" placeholder="Hae Twitch-nimellä" aria-label="Hae Twitch-nimellä"><div class="seg" id="ranges"></div></section>
    <section class="card"><h2>Latest drops</h2><div id="latest"></div></section>
  </div>
  <div class="col" id="main"><section class="card"><h2 id="heading"></h2><p class="note" id="note"></p><div id="list"></div><button id="more"></button></section></div>
  <div class="col">
    <section class="card"><h2>Harvinaisuudet</h2><div id="rarity"></div></section>
    <section class="card"><h2>Droppeja tunneittain</h2><div id="hours" class="hours"></div><div class="axis" id="axis"></div><p class="note">Punainen osa = Mythic tai Unique. Tyhjät tunnit on jätetty pois.</p></section>
    <section class="card"><h2>Paras loot</h2><div id="best"></div></section>
  </div>
</div>
<script>
const D = ${json};
const BUILT = ${Date.now()};
const EV = ${JSON.stringify(events).replace(/</g, '\\u003c')};
// Enchant names and tiers, from ENCHANTS in the game's heroart.js.
const ENCH = ${JSON.stringify(ENCH).replace(/</g, '\\u003c')};
// Rarity upgrades and corrupted items were added to the altar at this time.
const ALTAR_NEW = Date.parse('2026-12-24T19:26:41+02:00');
const R = [['uncommon','Uncommon','#3fcf5a'],['rare','Rare','#3d9bff'],['epic','Epic','#b55cff'],['legendary','Legendary','#ff9a2e'],['mythic','Mythic','#ff3b5c'],['unique','Unique','#2ff5c4']];
const CLASS = {warrior:['Warrior','#d0453a'],paladin:['Paladin','#f5c542'],hunter:['Hunter','#4caf50'],rogue:['Rogue','#8d7fa8'],priest:['Priest','#f2f2f2'],shaman:['Shaman','#2bb3a3'],mage:['Mage','#4aa3ff'],warlock:['Warlock','#a05cd6'],druid:['Druid','#a3c644']};
const GROUPS = {'Plate':['warrior','paladin','shaman'],'Cloth':['priest','mage','warlock'],'Leather':['hunter','rogue','druid']};
const VIEWS = {
  '🏆 Pelaajat': ['Eniten droppeja', d => d.p],
  '⚔️ Classit': ['Classit', d => (CLASS[d.c] || [d.c])[0]],
  '🛡️ Armor-ryhmät': ['Armor-ryhmät', d => d.s === 'pet' ? 'Petit' : Object.keys(GROUPS).find(g => d.g.every(c => GROUPS[g].includes(c))) || 'Muut'],
  '💍 Slotit': ['Slotit', d => d.s],
  '🐉 Bossit': ['Mistä dropit tulevat', d => d.f || 'Muu'],
  '🎲 Rollit': ['Korkein keskimääräinen voittoroll', d => d.p, 'Vähintään 10 rollattua droppia. Luku on vain voittaneista heitoista.'],
  '🍀 Onni': ['Mythic + Unique -osuus dropeista', d => d.p, 'Vähintään 10 droppia valitulta ajalta.'],
  '📈 Mythic %': ['Bossien Mythic + Unique -osuus', d => d.f || 'Muu', 'Vähintään 10 droppia valitulta ajalta. Lähteinä myös arkut ja trial.'],
  '💎 Löydöt': ['Harvinaiset löydöt', null, 'Uniquet, settipalat ja petit, uusin ensin.'],
  '🔥 Alttari': ['Alttarin uhraukset', null, 'Nousu ja Corrupted ovat mahdollisia 24.12. klo 19.26 alkaen.'],
  '✨ Enchantit': ['Enchantit', null, 'Enchantit, jotka ovat näkyneet jonkun itemissä.'],
  '🤺 Duelit': ['Duelit', null, 'Voitot ja tappiot valitulta ajalta.'],
  '💥 DPS': ['DPS, healing ja damage taken', null, 'Per sekunti maailmanboss-taisteluista, vähintään 5 min taisteluaikaa. Aikasuodatin ei vaikuta. Damage taken on tulkinta datasta.'],
  '🧭 Hahmo': ['Hahmotarkistus', null, 'Valitse pelaaja. Näet heikoimmat slotit, puuttuvat enchantit ja mistä niihin on pudonnut parempaa.'],
  '🗺️ Mapit': ['Mappien äänet ja loot', null, 'Loot = dropit mapin valinnasta seuraavaan valintaan, enintään 20 min.'],
  '🧩 Setit': ['Settien keräily', null, 'Koko kauden dropit, aikasuodatin ei vaikuta. Muualta saadut osat eivät näy.'],
  '📊 Chartit': ['Kärjen kisa', null, 'Viiden eniten droppeja saaneen kertymä. Vaaka-akseli etenee droppi kerrallaan, joten tauot eivät näy.'],
  '🔁 Toistot': ['Sama itemi useammin kuin kerran', d => d.p + '\\n' + d.n, 'Sama pelaaja ja sama itemin nimi. Statsit voivat erota.'],
};
const isTop = d => d.r === 'mythic' || d.r === 'unique';
const last = D.length ? D[D.length - 1].t : 0;
// "Latest session" starts after the newest break of 3 hours or more.
let start = D.length ? D[0].t : 0;
for (let i = D.length - 1; i > 0; i--) if (D[i].t - D[i - 1].t > 3 * 36e5) { start = D[i].t; break; }
const RANGES = { 'Koko kausi': 0, 'Viime sessio': start, 'Viimeiset 2 h': last - 2 * 36e5 };
const state = { view: '🏆 Pelaajat', range: 'Viime sessio', all: false, who: '', player: '', metric: 'DPS' };
// Remember the selection over reloads; storage may be unavailable.
try { Object.assign(state, JSON.parse(sessionStorage.getItem('crh3') || '{}')); } catch {}
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const colored = (tag, cls, text, color) => { const e = el(tag, cls, text); e.style.color = color; return e; };
const when = t => new Date(t).toLocaleString('fi-FI', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

function buttons(box, names, key) {
  box.replaceChildren(...names.map(n => {
    const b = el('button', '', n); b.setAttribute('aria-pressed', n === state[key]);
    b.onclick = () => { state[key] = n; state.all = false; if (key === 'view') state.player = ''; draw(); }; return b;
  }));
}
function bar(label, n, max, color) {
  const row = el('div', 'bar'), track = el('span'), fill = el('i');
  fill.style.width = (max ? 100 * n / max : 0) + '%'; fill.style.background = color; track.append(fill);
  row.append(colored('span', '', label, color), track, el('em', '', n)); return row;
}
function dropRow(d) {
  const color = (R.find(r => r[0] === d.r) || R[0])[2];
  const row = el('div', 'row drop'), icon = el('div', 'icon', d.i), txt = el('div'), sub = el('span', 'sub');
  icon.style.borderColor = color; icon.title = 'Item level ' + d.l;
  sub.append(colored('b', '', d.p, (CLASS[d.c] || [0, '#fff'])[1]), document.createTextNode((d.o ? ' · 🎲 ' + d.o : '') + ' · ' + d.f + ' · ilvl ' + d.l + ' · ' + when(d.t)));
  txt.append(colored('span', 'name', d.n, color), sub); row.append(icon, txt); return row;
}
// Sessions are runs of drops with no break of 3 hours or more.
const SESSIONS = [];
for (const d of D) {
  const current = SESSIONS[SESSIONS.length - 1];
  if (current && d.t - current[current.length - 1].t <= 3 * 36e5) current.push(d);
  else SESSIONS.push([d]);
}

// Summary of the latest session, compared with the one before it. Ignores the time filter.
function recap() {
  const now = SESSIONS[SESSIONS.length - 1], before = SESSIONS[SESSIONS.length - 2];
  if (!now) return;
  const leader = items => {
    const n = new Map();
    for (const d of items) n.set(d.p, (n.get(d.p) || 0) + 1);
    const max = Math.max(0, ...n.values());
    return { max, names: [...n].filter(x => x[1] === max).map(x => x[0]) };
  };
  const joined = l => l.names.slice(0, 2).join(', ') + (l.names.length > 2 ? ' +' + (l.names.length - 2) : '');
  const tops = now.filter(isTop), all = leader(now), rare = leader(tops);
  const rank = d => R.findIndex(r => r[0] === d.r);
  const best = [...now].sort((a, b) => rank(b) - rank(a) || b.l - a.l || b.t - a.t)[0];
  const tile = (label, value, detail, color) => {
    const box = el('div'), strong = colored('b', '', value, color || '#f3e9d2');
    strong.title = value;
    box.append(el('span', '', label), strong, el('span', '', detail));
    return box;
  };
  const versus = before ? ' · edellinen ' + before.length + ' / ' + before.filter(isTop).length : '';
  $('recap').replaceChildren(
    tile('Viime sessio ' + when(now[0].t), now.length + ' droppia', tops.length + ' Mythic/Unique' + versus),
    tile('Eniten droppeja', joined(all), all.max + ' droppia'),
    tile('Eniten Mythic/Unique', rare.max ? joined(rare) : '–', rare.max + ' kpl'),
    tile('Session paras itemi', best.n, best.p + ' · ilvl ' + best.l, R[rank(best)][2]),
  );
}

// A player's view has its own address, #p-<name>, so it can be shared.
const PAGES_URL = 'https://locheed.github.io/chat-raid-stats/';
const inClaude = /claude/.test(location.hostname);
function setHash() {
  const hash = state.player ? '#p-' + encodeURIComponent(state.player) : '';
  if (location.hash === hash) return;
  try { history.replaceState(null, '', hash || location.pathname + location.search); } catch {}
}
function readHash() {
  if (!location.hash.startsWith('#p-')) return;
  let name = '';
  try { name = decodeURIComponent(location.hash.slice(3)).toLowerCase(); } catch { return; }
  const found = D.find(d => d.p.toLowerCase() === name);
  if (!found || found.p === state.player) return;
  // A shared link shows the whole season, so the player is never empty.
  Object.assign(state, { view: '🏆 Pelaajat', range: 'Koko kausi', player: found.p, who: '', all: false });
}
function shareButton(name) {
  const b = el('button', 'share', 'Kopioi linkki');
  const base = inClaude || location.protocol === 'file:' ? PAGES_URL : location.href.split('#')[0];
  const url = base + '#p-' + encodeURIComponent(name);
  b.onclick = async () => {
    try { await navigator.clipboard.writeText(url); b.textContent = 'Kopioitu'; }
    catch { b.replaceWith(el('p', 'note', url)); }
  };
  return b;
}
// The game's three raid sets, six pieces each (RAID_SETS in the game's heroart.js).
const SLOTS = ['head', 'shoulders', 'chest', 'gloves', 'belt', 'legs'];
const SETS = {
  oathsworn: ['Oathsworn', ['Greathelm', 'Pauldrons', 'Breastplate', 'Gauntlets', 'Girdle', 'Legplates']],
  nightglass: ['Nightglass', ['Hood', 'Mantle', 'Jerkin', 'Grips', 'Sash', 'Leggings']],
  starbound: ['Starbound', ['Cowl', 'Mantle', 'Robe', 'Handwraps', 'Cord', 'Leggings']],
};

// One row for each player and set, the most complete first.
function setRows(q) {
  const map = new Map();
  for (const d of D) {
    if (!SETS[d.e]) continue;
    const key = d.p + '|' + d.e;
    if (!map.has(key)) map.set(key, { player: d.p, set: d.e, cls: d.c, slots: new Set() });
    map.get(key).slots.add(d.s);
  }
  return [...map.values()]
    .sort((a, b) => b.slots.size - a.slots.size || a.player.localeCompare(b.player))
    .map((r, i) => ({ ...r, pos: i + 1 }))
    .filter(r => !q || r.player.toLowerCase().includes(q));
}
function setRow(r) {
  const [word, pieces] = SETS[r.set], missing = pieces.filter((_, i) => !r.slots.has(SLOTS[i]));
  const row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub');
  sub.append(el('span', '', word), el('span', '', missing.length ? 'Puuttuu: ' + missing.join(', ') : 'Kaikki osat saatu'));
  sub.lastChild.style.whiteSpace = 'normal';
  mid.append(colored('span', 'name', r.player, (CLASS[r.cls] || [0, '#f3e9d2'])[1]), sub);
  const num = el('div', 'num', r.slots.size + ' '); num.append(el('small', '', '/ 6'));
  row.append(el('span', 'pos', r.pos), mid, num);
  return opens(row, r.player);
}
// Makes a row open a player's own view.
function opens(row, player) {
  row.tabIndex = 0; row.setAttribute('role', 'button'); row.style.cursor = 'pointer';
  row.onclick = () => { state.player = player; draw(); };
  row.onkeydown = e => { if (e.key === 'Enter') row.click(); };
  return row;
}

// Highest item level a player has won so far, as a step line over their drops (whole season).
function curve(name) {
  const items = D.filter(d => d.p === name);
  let best = 0;
  const points = items.map(d => { best = Math.max(best, d.l); return { t: d.t, v: best }; });
  const W = 390, H = 96, left = 28, right = 30, t0 = points[0].t, span = points[points.length - 1].t - t0;
  const x = t => left + (span ? (t - t0) / span : 1) * (W - left - right);
  const y = v => 8 + (1 - v / Math.max(best, 1)) * (H - 28);
  const node = (tag, attrs, text) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const svg = node('svg', { class: 'curve', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Korkein saatu item level: ' + best });
  let path = 'M' + x(t0) + ' ' + y(points[0].v);
  for (const p of points.slice(1)) path += 'H' + x(p.t) + 'V' + y(p.v);
  svg.append(
    node('line', { x1: left, x2: W - right, y1: y(0), y2: y(0), stroke: '#3d3120' }),
    node('path', { d: path, fill: 'none', stroke: '#f0cf7a', 'stroke-width': 2 }),
    node('circle', { cx: x(points[points.length - 1].t), cy: y(best), r: 4, fill: '#f0cf7a' }),
    node('text', { x: W - right + 8, y: y(best) + 4 }, best),
    node('text', { x: 0, y: y(0) + 4 }, '0'),
    node('text', { x: left, y: H - 4 }, when(t0)),
    node('text', { x: W - right, y: H - 4, 'text-anchor': 'end' }, when(t0 + span)),
  );
  // A wider invisible target on each new record, to read its value.
  points.filter((p, i) => !i || p.v > points[i - 1].v).forEach(p => {
    const dot = node('circle', { cx: x(p.t), cy: y(p.v), r: 9, fill: 'transparent' });
    dot.append(node('title', {}, when(p.t) + ': ilvl ' + p.v)); svg.append(dot);
  });
  return svg;
}

function playerView(name, list) {
  const items = list.filter(d => d.p === name);
  const back = el('button', '', '← Takaisin');
  back.onclick = () => { state.player = ''; draw(); };
  const line = (title, key, limit) => {
    const n = new Map();
    for (const d of items) n.set(key(d), (n.get(key(d)) || 0) + 1);
    const sub = el('span', 'sub');
    for (const [k, v] of [...n].sort((a, b) => b[1] - a[1]).slice(0, limit)) sub.append(el('span', '', k + ' ' + v));
    const row = el('div', 'row'); row.append(el('b', '', title), sub); return row;
  };
  const rar = el('span', 'sub');
  for (const [key, label, color] of R) {
    const n = items.filter(d => d.r === key).length;
    if (n) rar.append(colored('span', '', label + ' ' + n, color));
  }
  const rank = d => R.findIndex(r => r[0] === d.r);
  const best = [...items].sort((a, b) => rank(b) - rank(a) || b.l - a.l || b.t - a.t);
  const check = el('button', 'share', 'Hahmotarkistus');
  check.onclick = () => { state.view = '🧭 Hahmo'; draw(); };
  const actions = el('div'); actions.append(back, shareButton(name), check);
  return [actions, el('p', 'note', items.length + ' droppia valitulta ajalta'), rar,
    line('Classit', d => (CLASS[d.c] || [d.c])[0], 9), line('Slotit', d => d.s, 12), line('Bossit', d => d.f || 'Muu', 6),
    el('b', '', 'Kehityskäyrä (korkein saatu ilvl, koko kausi)'), curve(name),
    el('h2', '', 'Parhaat itemit'), ...best.slice(0, Math.max(2, Math.floor((innerHeight - 780) / 62))).map(dropRow)];
}
// A player's row on the altar and enchant tabs; it opens their view if they have drops.
function statRow(pos, name, parts, value, unit) {
  const items = D.filter(d => d.p === name), cls = items.length ? CLASS[items[items.length - 1].c] : null;
  const row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub');
  sub.append(...parts);
  mid.append(colored('span', 'name', name, cls ? cls[1] : '#f3e9d2'), sub);
  const num = el('div', 'num', value + ' '); num.append(el('small', '', unit));
  row.append(el('span', 'pos', pos), mid, num);
  return items.length ? opens(row, name) : row;
}
const byPlayer = list => {
  const map = new Map();
  for (const x of list) { if (!map.has(x.p)) map.set(x.p, []); map.get(x.p).push(x); }
  return [...map].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
};
const rarityColor = key => (R.find(r => r[0] === key) || R[0])[2];
function altarRows(q) {
  const all = EV.altar.filter(a => a.t >= RANGES[state.range]);
  const fresh = all.filter(a => a.t >= ALTAR_NEW), up = a => a.from && a.r !== a.from;
  const share = n => n + ' / ' + fresh.length + (fresh.length ? ' (' + Math.round(100 * n / fresh.length) + ' %)' : '');
  const total = el('div', 'row'), sums = el('span', 'sub');
  sums.append(el('span', '', all.length + ' uhrausta'), el('span', '', 'Rarity nousi ' + share(fresh.filter(up).length)),
    colored('span', '', 'Corrupted ' + share(fresh.filter(a => a.cor).length), '#b8f02e'));
  total.append(sums);
  const corrupted = all.filter(a => a.cor && (!q || a.p.toLowerCase().includes(q))).reverse().map(a => {
    const row = el('div', 'row'), sub = el('span', 'sub');
    sub.append(el('span', '', a.p), el('span', '', 'ilvl ' + a.l), el('span', '', when(a.t)));
    const effect = el('span', 'sub', a.effect);
    row.append(colored('span', 'name', a.n, '#b8f02e'), sub, effect); return row;
  });
  const players = byPlayer(all).map(([name, items], i) => ({ name, items, pos: i + 1 }))
    .filter(r => !q || r.name.toLowerCase().includes(q)).map(r => {
      const parts = [el('span', '', 'Nousi ' + r.items.filter(up).length),
        colored('span', '', 'Corrupted ' + r.items.filter(a => a.cor).length, '#b8f02e')];
      for (const [key, label, color] of R) {
        const n = r.items.filter(a => a.r === key).length;
        if (n) parts.push(colored('span', '', label + ' ' + n, color));
      }
      return statRow(r.pos, r.name, parts, r.items.length, 'uhrausta');
    });
  return [total, ...corrupted, ...players];
}
function enchantRows(q) {
  const all = EV.enchants.filter(x => x.t >= RANGES[state.range]);
  const color = key => ({ minor: '#3d9bff', greater: '#b55cff', legendary: '#ff9a2e' })[(ENCH[key] || [])[1]] || '#d8c9a8';
  const counts = items => {
    const n = new Map();
    for (const x of items) n.set(x.e, (n.get(x.e) || 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).map(([k, v]) => colored('span', '', (ENCH[k] || [k])[0] + ' ' + v, color(k)));
  };
  const total = el('div', 'row'), sums = el('span', 'sub');
  sums.append(el('span', '', all.length + ' enchanttausta'), ...counts(all));
  total.append(sums);
  return [total, ...byPlayer(all).map(([name, items], i) => ({ name, items, pos: i + 1 }))
    .filter(r => !q || r.name.toLowerCase().includes(q))
    .map(r => statRow(r.pos, r.name, counts(r.items), r.items.length, 'kpl'))];
}

// Cumulative drops of the five players with the most drops in the chosen time, one step per drop.
const LINES = ['#3987e5', '#008300', '#d55181', '#c98500', '#199e70'];
function race(list) {
  const top = byPlayer(list).slice(0, 5).map(x => x[0]);
  if (!top.length) return [el('p', 'note', 'Ei droppeja valitulta ajalta.')];
  const series = top.map(name => { let n = 0; return { name, v: list.map(d => d.p === name ? ++n : n) }; });
  const W = 396, H = 210, left = 26, right = 30, max = Math.max(...series.map(s => s.v[s.v.length - 1]));
  const x = i => left + (list.length > 1 ? i / (list.length - 1) : 1) * (W - left - right);
  const y = v => 8 + (1 - v / max) * (H - 30);
  const node = (tag, attrs, text) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const svg = node('svg', { class: 'curve', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Kärjen kertyneet dropit' });
  for (const v of [0, Math.round(max / 2), max]) svg.append(
    node('line', { x1: left, x2: W - right, y1: y(v), y2: y(v), stroke: '#3d3120' }),
    node('text', { x: 0, y: y(v) + 4 }, v));
  // End values are spread out so that close players stay readable.
  let below = -99;
  const labels = series.map((s, i) => ({ s, i, at: y(s.v[s.v.length - 1]) })).sort((a, b) => a.at - b.at)
    .map(l => { below = Math.max(l.at, below + 12); return { ...l, at: below }; });
  series.forEach((s, i) => svg.append(node('path', { d: 'M' + s.v.map((v, k) => x(k).toFixed(1) + ' ' + y(v).toFixed(1)).join('L'),
    fill: 'none', stroke: LINES[i], 'stroke-width': 2, 'stroke-linejoin': 'round' })));
  for (const l of labels) svg.append(node('text', { x: W - right + 6, y: l.at + 4 }, l.s.v[l.s.v.length - 1]));
  const cross = node('line', { y1: 8, y2: y(0), stroke: '#a8997a', visibility: 'hidden' });
  svg.append(cross, node('text', { x: left, y: H - 4 }, when(list[0].t)),
    node('text', { x: W - right, y: H - 4, 'text-anchor': 'end' }, when(list[list.length - 1].t)));
  // Pointing at the chart shows the standings at that moment.
  const tip = el('p', 'note', 'Osoita käyrää nähdäksesi tilanteen.');
  svg.onpointermove = svg.onpointerdown = e => {
    const box = svg.getBoundingClientRect(), px = (e.clientX - box.left) * W / box.width;
    const k = Math.max(0, Math.min(list.length - 1, Math.round((px - left) / (W - left - right) * (list.length - 1))));
    cross.setAttribute('x1', x(k)); cross.setAttribute('x2', x(k)); cross.setAttribute('visibility', 'visible');
    tip.textContent = when(list[k].t) + ': ' + [...series].sort((a, b) => b.v[k] - a.v[k]).map(s => s.name + ' ' + s.v[k]).join(', ');
  };
  const legend = el('div', 'legend');
  series.forEach((s, i) => {
    const item = el('span'), mark = el('i'); mark.style.background = LINES[i];
    item.append(mark, document.createTextNode(s.name)); opens(item, s.name); legend.append(item);
  });
  return [legend, svg, tip];
}
// Share of each rarity among the drops of one source; the strongest Mythic + Unique sources first.
const HEAT = () => R.slice(2);
// Short time ranges have few drops per source.
const heatMin = list => list.length < 200 ? 5 : 10;
function heatRows(list) {
  const map = new Map();
  for (const d of list) { const k = d.f || 'Muu'; if (!map.has(k)) map.set(k, []); map.get(k).push(d); }
  const share = items => items.filter(isTop).length / items.length;
  return [...map].filter(x => x[1].length >= heatMin(list)).sort((a, b) => share(b[1]) - share(a[1]) || b[1].length - a[1].length);
}
function heatmap(rows) {
  const table = el('table', 'heat'), head = el('tr'), first = el('th', '', 'Lähde (dropit)');
  first.style.width = '40%'; head.append(first);
  HEAT().forEach(([, label, color]) => { const th = colored('th', '', label, color); th.style.fontSize = '11px'; th.title = label; head.append(th); });
  table.append(head);
  const max = Math.max(0.01, ...rows.flatMap(([, items]) => HEAT().map(r => items.filter(d => d.r === r[0]).length / items.length)));
  for (const [source, items] of rows) {
    const tr = el('tr'), name = el('th', '', source + ' (' + items.length + ')'); name.title = source; tr.append(name);
    for (const [key, label] of HEAT()) {
      const n = items.filter(d => d.r === key).length, part = n / items.length;
      const td = el('td', '', n ? Math.round(100 * part) + '%' : '');
      td.style.background = 'rgba(240,207,122,' + (n ? 0.1 + 0.9 * part / max : 0.04) + ')';
      td.style.color = part / max > 0.5 ? '#1a130b' : '#f3e9d2';
      td.title = source + ', ' + label + ': ' + n + ' / ' + items.length;
      tr.append(td);
    }
    table.append(tr);
  }
  return table;
}

function duelRows(q) {
  const all = EV.duels.filter(d => d.t >= RANGES[state.range]), map = new Map();
  for (const d of all) d.p.forEach((name, side) => {
    const r = map.get(name) || { name, won: 0, lost: 0, against: new Map() };
    r[d.w === side ? 'won' : 'lost']++;
    const other = d.p[1 - side]; r.against.set(other, (r.against.get(other) || 0) + 1);
    map.set(name, r);
  });
  const total = el('div', 'row'), sums = el('span', 'sub');
  sums.append(el('span', '', all.length + ' duelia')); total.append(sums);
  return [total, ...[...map.values()].sort((a, b) => b.won - a.won || a.lost - b.lost)
    .map((r, i) => ({ ...r, pos: i + 1 })).filter(r => !q || r.name.toLowerCase().includes(q)).map(r => {
      const rival = [...r.against].sort((a, b) => b[1] - a[1])[0];
      return statRow(r.pos, r.name, [el('span', '', 'Voittoprosentti ' + Math.round(100 * r.won / (r.won + r.lost)) + ' %'),
        el('span', '', 'Useimmin vastassa ' + rival[0] + ' (' + rival[1] + ')')], r.won + '–' + r.lost, '');
    })];
}
// Per second in world boss fights, with the season totals under the name.
const METRICS = { DPS: ['dmg', 'DPS'], Healing: ['heal', 'HPS'], 'Damage taken': ['taken', '/ s'] };
const big = n => n >= 1e6 ? (n / 1e6).toLocaleString('fi-FI', { maximumFractionDigits: 1 }) + ' milj.' : n.toLocaleString('fi-FI');
function combatRows(q) {
  const [key, unit] = METRICS[state.metric] || METRICS.DPS;
  const picker = el('div', 'seg'); picker.style.margin = '0 0 6px';
  buttons(picker, Object.keys(METRICS), 'metric');
  const rows = EV.combat.filter(r => r.secs >= 300 && r[key] > 0).sort((a, b) => b[key] / b.secs - a[key] / a.secs)
    .map((r, i) => ({ ...r, pos: i + 1 })).filter(r => !q || r.p.toLowerCase().includes(q)).map(r => {
      const parts = [el('span', '', 'Bosseissa ' + big(r[key]))];
      if (key === 'dmg') parts.push(el('span', '', 'Koko kausi ' + big(r.allDmg)));
      if (key === 'heal') parts.push(el('span', '', 'Koko kausi ' + big(r.allHeal)));
      if (key === 'taken') parts.push(el('span', '', 'Kaatumisia koko kaudella ' + r.falls));
      return statRow(r.pos, r.p, parts, Math.round(r[key] / r.secs).toLocaleString('fi-FI'), unit);
    });
  return [picker, ...rows];
}

// Gear slots in the game; the two ring slots take the same items. Pets and special items are left out.
const GEAR = ['weapon', 'head', 'shoulders', 'back', 'chest', 'gloves', 'belt', 'legs', 'ring1', 'ring2', 'trinket'];
const average = h => Math.round(GEAR.reduce((sum, s) => sum + (h.g[s] ? h.g[s][0] : 0), 0) / GEAR.length);
function heroRows(q) {
  return [...EV.gear].sort((a, b) => average(b) - average(a)).map((h, i) => ({ ...h, pos: i + 1 }))
    .filter(h => !q || h.p.toLowerCase().includes(q)).map(h => {
      const bare = GEAR.filter(s => h.g[s] && !h.g[s][2]).length;
      const row = statRow(h.pos, h.p, [el('span', '', (CLASS[h.c] || [h.c])[0]), el('span', '', bare + ' itemiä ilman enchanttia')], average(h), 'ilvl ka.');
      return opens(row, h.p);
    });
}
function checkView(name) {
  const hero = EV.gear.find(h => h.p === name);
  const back = el('button', '', '← Takaisin');
  back.onclick = () => { state.player = ''; draw(); };
  if (!hero) return [back, el('p', 'note', 'Hahmon varusteita ei löydy datasta.')];
  const level = s => hero.g[s] ? hero.g[s][0] : 0;
  const weakest = [...GEAR].sort((a, b) => level(a) - level(b)).slice(0, 4);
  const rows = weakest.map(s => {
    const slot = s.replace(/[12]$/, ''), sources = new Map();
    // Drops of this slot that the class can use and that beat the worn item.
    for (const d of D) {
      if (d.s !== slot || d.l <= level(s) || !d.g.includes(hero.c) || !d.f) continue;
      const x = sources.get(d.f) || { n: 0, best: 0 }; x.n++; x.best = Math.max(x.best, d.l); sources.set(d.f, x);
    }
    const row = el('div', 'row'), sub = el('span', 'sub'), where = el('span', 'sub');
    sub.append(el('span', '', hero.g[s] ? hero.g[s][1] + ' · ilvl ' + level(s) : 'Tyhjä slotti'));
    const top = [...sources].sort((a, b) => b[1].n - a[1].n || b[1].best - a[1].best).slice(0, 3);
    for (const [source, x] of top) where.append(el('span', '', source + ': ' + x.n + ' kpl, max ilvl ' + x.best));
    if (!top.length) where.append(el('span', '', 'Parempaa ei ole vielä nähty dropeissa.'));
    where.style.color = '#f0cf7a';
    row.append(el('b', '', s), sub, where); return row;
  });
  const bare = GEAR.filter(s => hero.g[s] && !hero.g[s][2]);
  return [back, el('p', 'note', 'Keskimääräinen ilvl ' + average(hero)), el('h2', '', 'Heikoimmat slotit'), ...rows,
    el('h2', '', 'Ilman enchanttia'), el('p', 'note', bare.length ? bare.join(', ') : 'Kaikissa on enchant.')];
}
function mapRows() {
  const since = RANGES[state.range], map = new Map();
  const get = name => { if (!map.has(name)) map.set(name, { name, votes: 0, runs: 0, items: [] }); return map.get(name); };
  for (const v of EV.votes) if (v.t >= since) get(v.m).votes++;
  EV.chosen.forEach((c, i) => {
    if (c.t < since) return;
    const end = Math.min(EV.chosen[i + 1] ? EV.chosen[i + 1].t : Infinity, c.t + 20 * 6e4);
    const r = get(c.m); r.runs++; r.items.push(...D.filter(d => d.t > c.t && d.t <= end));
  });
  return [...map.values()].sort((a, b) => b.votes - a.votes || b.runs - a.runs).map((r, i) => {
    const row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub'), loot = el('span', 'sub');
    sub.append(el('span', '', 'Valittu ' + r.runs + ' kertaa'));
    if (r.items.length) sub.append(el('span', '', r.items.length + ' droppia, ilvl ' + Math.min(...r.items.map(d => d.l)) + '–' + Math.max(...r.items.map(d => d.l))));
    for (const [key, label, color] of R) {
      const n = r.items.filter(d => d.r === key).length;
      if (n) loot.append(colored('span', '', label + ' ' + Math.round(100 * n / r.items.length) + ' %', color));
    }
    mid.append(el('span', 'name', r.name), sub, loot);
    const num = el('div', 'num', r.votes + ' '); num.append(el('small', '', 'ääntä'));
    row.append(el('span', 'pos', i + 1), mid, num); return row;
  });
}

// How old the built page is. The schedule runs every 10 minutes but is often late.
function showAge() {
  const min = Math.floor((Date.now() - BUILT) / 6e4), stale = min >= 30;
  const ago = min < 1 ? 'juuri nyt' : min < 60 ? min + ' min sitten' : Math.floor(min / 60) + ' h ' + (min % 60) + ' min sitten';
  $('age').textContent = 'Päivitetty ' + ago + (stale ? ' – data voi olla vanhentunutta' : '');
  $('age').className = stale ? 'stale' : '';
}
setInterval(showAge, 30000);
function draw() {
  showAge();
  try { sessionStorage.setItem('crh3', JSON.stringify(state)); } catch {}
  setHash();
  recap();
  buttons($('tabs'), Object.keys(VIEWS), 'view');
  buttons($('ranges'), Object.keys(RANGES), 'range');
  const list = D.filter(d => d.t >= RANGES[state.range]);
  const q = state.who.trim().toLowerCase();
  $('info').textContent = 'Epävirallinen · ' + list.length + ' droppia' + (list.length ? ' · ' + when(list[0].t) + ' – ' + when(list[list.length - 1].t) : '');

  const [title, keyOf, note] = VIEWS[state.view];
  $('heading').textContent = title;
  $('note').textContent = note || '';
  if (state.player && state.view === '🧭 Hahmo') {
    $('heading').textContent = state.player;
    $('note').textContent = '';
    $('list').replaceChildren(...checkView(state.player));
    $('more').hidden = true;
  } else if (state.player) {
    $('heading').textContent = state.player;
    $('note').textContent = '';
    $('list').replaceChildren(...playerView(state.player, list));
    $('more').hidden = true;
  } else if (state.view === '🔥 Alttari' || state.view === '✨ Enchantit') {
    const rows = state.view === '🔥 Alttari' ? altarRows(q) : enchantRows(q);
    const n = Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 66) / 66));
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? 'Näytä vähemmän' : 'Näytä kaikki (' + byPlayer((state.view === '🔥 Alttari' ? EV.altar : EV.enchants).filter(x => x.t >= RANGES[state.range] && x.p.toLowerCase().includes(q))).length + ' pelaajaa)';
  } else if (state.view === '📊 Chartit') {
    const rows = heatRows(list);
    $('list').replaceChildren(...race(list), el('h2', '', 'Mistä harvinaiset tulevat'),
      el('p', 'note', 'Rarityn osuus lähteen dropeista (Uncommon ja Rare jätetty pois). Vähintään ' + heatMin(list) + ' droppia, järjestys: Mythic + Unique.'));
    const n = Math.max(4, Math.floor((innerHeight - $('list').getBoundingClientRect().bottom - 90) / 24));
    $('list').append(heatmap(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? 'Näytä vähemmän' : 'Näytä kaikki (' + rows.length + ')';
  } else if (state.view === '🤺 Duelit' || state.view === '💥 DPS') {
    const rows = state.view === '💥 DPS' ? combatRows(q) : duelRows(q);
    const n = Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 90) / 52));
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? 'Näytä vähemmän' : 'Näytä kaikki (' + (rows.length - 1) + ' pelaajaa)';
  } else if (state.view === '🧭 Hahmo' || state.view === '🗺️ Mapit') {
    const rows = state.view === '🧭 Hahmo' ? heroRows(q) : mapRows();
    const n = Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 66) / (state.view === '🧭 Hahmo' ? 52 : 72)));
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? 'Näytä vähemmän' : 'Näytä kaikki (' + rows.length + ')';
  } else if (state.view === '🧩 Setit') {
    const rows = setRows(q);
    const n = Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 66) / 60));
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)).map(setRow));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? 'Näytä vähemmän' : 'Näytä kaikki (' + rows.length + ')';
  } else if (!keyOf) {
    const rare = list.filter(d => (d.r === 'unique' || d.e || d.s === 'pet') && (!q || d.p.toLowerCase().includes(q))).reverse();
    const n = Math.max(4, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 66) / 62));
    $('list').replaceChildren(...(state.all ? rare : rare.slice(0, n)).map(dropRow));
    $('more').hidden = rare.length <= n;
    $('more').textContent = state.all ? 'Näytä vähemmän' : 'Näytä kaikki (' + rare.length + ')';
  } else {
  const map = new Map();
  for (const d of list) { const k = keyOf(d); if (!map.has(k)) map.set(k, []); map.get(k).push(d); }
  const rolls = state.view === '🎲 Rollit', luck = state.view === '🍀 Onni';
  const players = rolls || luck || state.view === '🏆 Pelaajat';
  const bossShare = state.view === '📈 Mythic %', repeats = state.view === '🔁 Toistot';
  let ranked = [...map].map(([name, items]) => {
    const r = { name, items, score: items.length, value: items.length, unit: 'droppia' };
    if (rolls) {
      const v = items.filter(d => d.o).map(d => d.o);
      r.score = v.length < 10 ? null : v.reduce((x, y) => x + y, 0) / v.length;
      if (r.score !== null) Object.assign(r, { value: r.score.toFixed(1), unit: 'ka.', extra: ['Paras ' + Math.max(...v), v.length + ' rollia'] });
    }
    if (luck) {
      const n = items.filter(isTop).length, lastTop = items.map(isTop).lastIndexOf(true);
      r.score = items.length < 10 ? null : n / items.length;
      if (r.score !== null) Object.assign(r, { value: Math.round(100 * r.score), unit: '%', extra: [n + ' / ' + items.length + ' droppia',
        lastTop < 0 ? 'ei yhtään Mythicia' : (items.length - 1 - lastTop) + ' droppia viimeisimmän jälkeen'] });
    }
    if (bossShare) {
      const n = items.filter(isTop).length;
      r.score = items.length < 10 ? null : n / items.length;
      if (r.score !== null) Object.assign(r, { value: Math.round(100 * r.score), unit: '%', extra: [n + ' / ' + items.length + ' droppia'] });
    }
    if (repeats) {
      const [player, item] = name.split('\\n');
      r.score = items.length < 2 ? null : items.length;
      Object.assign(r, { name: item, player, unit: '×', extra: [player, R.find(x => x[0] === items[0].r)[1]] });
    }
    return r;
  }).filter(r => r.score !== null).sort((a, b) => b.score - a.score || b.items.length - a.items.length);
  ranked.forEach((r, i) => { r.pos = i + 1; });
  if ((players || repeats) && q) ranked = ranked.filter(r => (r.player || r.name).toLowerCase().includes(q));
  const fit = Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 66) / 60));
  $('list').replaceChildren(...(state.all ? ranked : ranked.slice(0, fit)).map(r => {
    const row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub');
    const cls = players || repeats ? CLASS[r.items[r.items.length - 1].c] : Object.values(CLASS).find(c => c[0] === r.name);
    if (r.extra) for (const text of r.extra) sub.append(el('span', '', text));
    else for (const [key, label, color] of R) {
      const n = r.items.filter(d => d.r === key).length;
      if (n) sub.append(colored('span', '', label + ' ' + n, color));
    }
    mid.append(colored('span', 'name', r.name, cls ? cls[1] : '#f3e9d2'), sub);
    const num = el('div', 'num', r.value + ' '); num.append(el('small', '', r.unit));
    row.append(el('span', 'pos', r.pos), mid, num);
    // A player's row opens that player's own view.
    const player = r.player || (players ? r.name : '');
    if (player) {
      row.tabIndex = 0; row.setAttribute('role', 'button'); row.style.cursor = 'pointer';
      row.onclick = () => { state.player = player; draw(); };
      row.onkeydown = e => { if (e.key === 'Enter') row.click(); };
    }
    return row;
  }));
  $('more').hidden = ranked.length <= fit;
  $('more').textContent = state.all ? 'Näytä vähemmän' : 'Näytä kaikki (' + ranked.length + ')';
  }

  const recent = list.filter(d => state.player ? d.p === state.player : !q || d.p.toLowerCase().includes(q)).slice(-Math.max(3, Math.min(10, Math.floor((innerHeight - 370) / 68)))).reverse();
  $('latest').replaceChildren(...recent.map(dropRow));

  const rar = R.map(([key, label, color]) => [label, list.filter(d => d.r === key).length, color]);
  $('rarity').replaceChildren(...rar.map(([label, n, color]) => bar(label, n, Math.max(...rar.map(x => x[1])), color)));

  // The latest 24 clock hours that had drops.
  const hours = new Map();
  for (const d of list) { const h = Math.floor(d.t / 36e5); if (!hours.has(h)) hours.set(h, []); hours.get(h).push(d); }
  const shown = [...hours].slice(-24), max = Math.max(1, ...shown.map(h => h[1].length));
  $('hours').replaceChildren(...shown.map(([h, items]) => {
    const col = el('div'), n = items.filter(isTop).length, hi = el('i'), lo = el('i');
    hi.style.cssText = 'background:#ff3b5c;height:' + 100 * n / max + '%';
    lo.style.cssText = 'background:#f0cf7a;height:' + 100 * (items.length - n) / max + '%';
    col.title = when(h * 36e5) + ': ' + items.length + ' droppia, ' + n + ' Mythic/Unique';
    col.append(hi, lo); return col;
  }));
  $('axis').replaceChildren(...(shown.length ? [el('span', '', when(shown[0][0] * 36e5)), el('span', '', 'max ' + max + ' / h'), el('span', '', when(shown[shown.length - 1][0] * 36e5))] : []));

  // Rarest first, then highest item level, then newest.
  const rank = d => R.findIndex(r => r[0] === d.r);
  const best = [...list].sort((a, b) => rank(b) - rank(a) || b.l - a.l || b.t - a.t).slice(0, innerHeight > 950 ? 4 : 3);
  $('best').replaceChildren(...best.map(dropRow));
}
$('more').onclick = () => { state.all = !state.all; draw(); };
readHash();
addEventListener('hashchange', () => { readHash(); draw(); });
$('who').value = state.who;
$('who').oninput = e => { state.who = e.target.value; state.player = ''; draw(); };
addEventListener('resize', draw);
draw();
// Reload to pick up the rebuilt file, except in the Claude artifact, which is a fixed snapshot.
if (!inClaude) setTimeout(() => location.reload(), 60000);
</script></body></html>`;

writeFileSync('stats.html', html);
console.log(`stats.html written (${rows.length} drops)`);
