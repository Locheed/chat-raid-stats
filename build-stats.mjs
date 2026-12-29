#!/usr/bin/env node
// Builds stats.html (self-contained) from drops.json, laid out like the game's hero page:
// tabs on top, then three columns of cards.
// Usage: node track-drops.mjs && node build-stats.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const events = JSON.parse(readFileSync('events.json', 'utf8'));
const { season = 1, seasons = [1] } = events;
const rows = JSON.parse(readFileSync(season === 1 ? 'drops.json' : `drops-season${season}.json`, 'utf8')).map(d => ({
  t: d.t, p: d.name ?? d.login, c: d.cls, r: d.item.rarity, s: d.item.slot, g: d.item.classes,
  n: d.item.name, l: d.item.ilvl, i: d.item.icon, f: d.from ?? '', o: d.roll ?? 0, e: d.item.set ?? '', ls: d.item.lset ?? '',
}));

// Enchant id: name and tier.
// Mounts from the game's heroart.js: id -> [name, gold price, boss that drops it, achievement, bonus].
const MOUNTS = {
  pony: ["Shaggy Pony", 100, "", "", "+1% Haste"],
  wolf: ["Dire Wolf", 200, "", "", "+1% chance to crit"],
  ram: ["Mountain Ram", 200, "", "", "+1 Armour"],
  raptor: ["Swift Raptor", 300, "", "", "+1.5% Attack and Cast Speed"],
  warhorse: ["Armored Warhorse", 450, "", "", "+3% health"],
  sabercat: ["Frost Sabercat", 600, "", "", "+10% Crit Damage"],
  gryphon: ["Gryphon", 800, "", "Raider: 60 raid clears", "+5% XP from bosses"],
  drake: ["Ember Drake", 1000, "", "Monster Hunter: 57 different bosses beaten", "+1.5% Attack and Spell Power"],
  deathcharger: ["Deathcharger", 0, "Malgrim the Lich-Lord", "", "+5% health"],
  shadowfang: ["Shadowfang", 0, "Umbrak the Night Stalker", "", "+1.5% chance to crit"],
  frostmane: ["Frostmane Ram", 0, "Grumblefrost the Snow Tyrant", "", "+1.5 Armour"],
  stormwing: ["Stormwing Gryphon", 0, "Nethrax the Sky Tyrant", "", "+1.5% Haste"],
  cinderwing: ["Cinderwing Drake", 0, "Ignaroth the Undying Phoenix", "", "+2.5% Attack and Spell Power"],
  moonsaber: ["Moonshadow Saber", 0, "Morvaen the Hollow Moon", "", "+15% Crit Damage"],
};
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
// Recipes, from ENCHANTS in the game's heroart.js.
const RECIPES = {"emberglow": ["weapon", {"cdmg": 10}, {"fire": 4}], "frostweave": ["armor", {"armor": 0.6}, {"frost": 4}], "vigor": ["armor", {"hp": 2}, {"holy": 4}], "nightstep": ["armor", {"speed": 1}, {"shadow": 4}], "focus": ["jewel", {"haste": 1}, {"arcane": 4}], "viper": ["weapon", {"crit": 0.7}, {"venom": 4}], "stormcharge": ["weapon", {"power": 1.2}, {"thunder": 4}], "bloodbound": ["jewel", {"main": 1.5}, {"blood": 4}], "inferno": ["weapon", {"cdmg": 20, "crit": 1}, {"fire": 10, "thunder": 5}], "glacial": ["armor", {"armor": 1.2, "hp": 3}, {"frost": 10, "holy": 5}], "seraph": ["jewel", {"haste": 1.5, "power": 1.5}, {"holy": 10, "arcane": 5}], "assassin": ["weapon", {"crit": 1.2, "hit": 0.5}, {"shadow": 10, "venom": 5}], "runic": ["armor", {"power": 2, "haste": 1}, {"arcane": 10, "frost": 5}], "plague": ["armor", {"main": 3}, {"venom": 10, "blood": 5}], "tempest": ["armor", {"speed": 2, "crit": 0.5}, {"thunder": 10, "shadow": 5}], "crimson": ["weapon", {"main": 3, "cdmg": 10}, {"blood": 10, "fire": 5}], "dragonstorm": ["weapon", {"main": 6, "cdmg": 25, "crit": 1.5}, {"fire": 20, "thunder": 12, "starheart": 3}], "firstdawn": ["armor", {"hp": 8, "armor": 2}, {"holy": 20, "frost": 12, "starheart": 3}], "voidwoven": ["jewel", {"haste": 3, "power": 3, "main": 3}, {"shadow": 20, "arcane": 12, "voidheart": 2}], "eclipse": ["weapon", {"main": 5, "hp": 5, "crit": 1.5}, {"blood": 20, "shadow": 12, "voidheart": 2, "starheart": 2}]};
// Escape "<" so no value from the data can close the script element.
const json = JSON.stringify(rows).replace(/</g, '\\u003c');

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Chat Raiders: drop stats</title>
<meta name="claude:search" content="Unofficial drop statistics for the Chat Raiders game. Grouped tabs rank players, classes, armour groups, slots, bosses, rolls and luck, and list rare finds, raid set progress, altar sacrifices with corrupted items, enchants, repeated items charts of the leaders' race and rarity by source, duel records, damage, healing and damage taken, a gear check for each hero, a loot fairness view comparing got and expected drops, raid clears and wipes, mount ownership, and map votes with their loot; a player opens to their own view; side cards show the latest and best drops, rarity totals and drops per hour.">
<style>
/* Colours and fonts follow the game page's default "tavern" theme and "classic" font. */
:root{color-scheme:dark;--bg:#14100c;--bg2:#2b2118;--edge:#b8923f;--edge2:#6d5a2f;--edge3:#5b4a2c;--gold:#f0cf7a;--on-gold:#1a130b;--fg:#f3e9d2;--mut:#d8c9a8;--mut2:#a8997a;--btn:#5a4520;--btn3:#2a2118;--head:Georgia,"Palatino Linotype",serif}
*{box-sizing:border-box}
html{background:var(--bg)}
body{margin:0;min-height:100vh;color:var(--fg);font:14px/1.3 "Segoe UI",system-ui,sans-serif;background:radial-gradient(ellipse at top,var(--bg2),var(--bg) 70%) fixed}
h1,h2{font-family:var(--head);color:var(--gold);margin:0}
header{text-align:center;padding:8px 8px 0}
header h1{font-size:30px;letter-spacing:1px}
#peek{position:fixed;z-index:20;min-width:210px;padding:10px 12px;background:#1d1712;border:1px solid var(--gold);border-radius:8px;box-shadow:0 8px 24px #000a;pointer-events:none;font-size:13px}
#peek .note{margin:2px 0 6px}.peekrow{display:flex;justify-content:space-between;gap:16px;padding:1px 0}.peekrow span{color:#b9ad97}
#season{position:absolute;top:8px;left:10px;width:auto;margin:0}
#lang{position:absolute;top:8px;right:10px;display:flex;gap:4px}
#lang button{display:grid;padding:3px;background:var(--btn3);border-color:var(--edge2);opacity:.55}
#lang button[aria-pressed=true]{opacity:1;border-color:var(--gold)}
#lang svg{width:26px;height:17px}
header p{margin:0;color:var(--mut2);font-size:12px}
#age.stale{color:#ff9a2e;font-weight:700}
/* Everything that opens a player's view lights up under the pointer. */
[role=button]{cursor:pointer;transition:background .12s}
.row[role=button]:hover,.row[role=button]:focus-visible{background:rgba(240,207,122,.12)}
[role=button]:hover .name,[role=button]:focus-visible .name,b[role=button]:hover,b[role=button]:focus-visible,span[role=button]:hover,span[role=button]:focus-visible{text-decoration:underline;text-underline-offset:2px}
button{font:inherit;cursor:pointer;color:#fff;background:var(--btn);border:1px solid var(--edge);border-radius:5px;padding:4px 10px}
button:focus-visible,input:focus-visible{outline:2px solid var(--gold);outline-offset:1px}
nav{display:flex;justify-content:center;flex-wrap:wrap;gap:4px;padding:8px 6px 0;border-bottom:2px solid var(--edge2)}
nav button{font:700 14px var(--head);padding:6px 14px;color:var(--mut);background:var(--btn3);border-color:var(--edge2);border-bottom:none;border-radius:8px 8px 0 0}
nav button[aria-pressed=true]{color:var(--on-gold);background:var(--gold);border-color:var(--gold)}
#subtabs{display:flex;justify-content:center;flex-wrap:wrap;gap:4px;padding:8px 6px 0}
#subtabs:empty{display:none}
#subtabs button{font-size:12.5px;background:var(--btn3);border-color:var(--edge2);color:var(--mut)}
#subtabs button[aria-pressed=true]{background:#6f5628;border-color:var(--gold);color:#fff}
.page{display:grid;grid-template-columns:296px minmax(0,420px) 296px;justify-content:center;align-items:start;gap:14px;padding:12px 10px}
.col{display:grid;gap:10px;min-width:0}
.card{border:2px solid var(--edge);border-radius:10px;padding:10px;background:linear-gradient(rgba(48,37,26,.97),rgba(22,17,12,.97));box-shadow:0 0 0 1px #000,inset 0 0 24px rgba(0,0,0,.55)}
.card h2{font-size:15px;padding-bottom:6px}
select{width:100%;margin-top:6px;background:#0d0a08;color:#fff;border:1px solid var(--edge2);border-radius:5px;padding:5px 6px;font:inherit;font-size:12px}
select[hidden]{display:none}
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
.row.hl{grid-template-columns:38px minmax(0,1fr);font-size:12.5px}
.row.hl .sub b{margin-right:8px}
#morehighlights{margin-top:8px;width:100%}
#morehighlights[hidden]{display:none}
.herotop{display:flex;align-items:center;gap:12px}
.herotop>div{flex:1;min-width:0}
.portrait{display:block;width:240px;height:304px;margin:-20px 40px 0 0}
@media (max-width:600px){.herotop{flex-direction:column-reverse;align-items:stretch;gap:0}.portrait{width:180px;height:228px;margin:-30px auto 0}}
.seen{float:right;margin-left:10px;font:400 11px system-ui,sans-serif;color:#b9ad97}
.setinfo{font-size:11px;color:#b9ad97}
.geartabs{margin:8px 0}
.gearlist{border:1px solid #c9a14a;border-radius:8px;padding:4px 10px 8px;margin-bottom:10px;background:#0000002e}
.gearlist h3{font-size:13px;margin:10px 0 2px;color:#f0cf7a}
.item{display:grid;grid-template-columns:72px minmax(0,1fr) auto;gap:8px;padding:7px 0;border-top:1px solid #ffffff1f;font-size:12px}
.item .slot{color:#8d8274;text-transform:capitalize;padding-top:1px}
.item .side{display:flex;align-items:center;gap:8px}
.item .wear{margin:0;padding:3px 8px;font-size:11px;min-width:48px}
.item .effect{display:flex;flex-direction:column;align-items:flex-end;gap:2px;white-space:nowrap;font-variant-numeric:tabular-nums}
@media (max-width:600px){.item{grid-template-columns:64px minmax(0,1fr)}.item .side{grid-column:2;justify-content:space-between}.item .effect{flex-direction:row;flex-wrap:wrap;gap:2px 10px;align-items:baseline}}
.item .name{font-size:13px;font-weight:600}
.bar.share-of{grid-template-columns:80px minmax(0,1fr) 96px}.bar.share-of em{white-space:nowrap}
.seg.parts{flex-wrap:wrap}.seg.parts button{flex:1 1 auto}
.item .meta{display:flex;flex-wrap:wrap;gap:2px 10px;color:#b9ad97}
.item.up{border-left:3px solid #3fcf5a;padding-left:8px;background:#3fcf5a12}
.item.up.locked{border-left-color:#8d8274;background:#ffffff0a}
.item .change{display:flex;flex-direction:column;align-items:flex-start;gap:3px;margin-top:4px}
.item .change .old{color:#b9ad97}
.item .change .share{margin-left:0}
.part .head{display:flex;justify-content:space-between;align-items:center;gap:8px}
.part .head button{font-size:12px;padding:2px 8px}
.part .row{grid-template-columns:minmax(0,1fr)}.part .sub span{white-space:normal}.part .sub b{margin-right:8px}
.part .row .share{justify-self:start}
.part .row.drop{grid-template-columns:40px minmax(0,1fr)}.part svg{max-width:420px;height:auto}
.part .curve{margin:8px 0}.part .row .sub+.sub{color:var(--mut2)}
.set{display:flex;flex-direction:column;gap:2px;margin:6px 0;font-size:12px}.set .sub{justify-content:flex-start;text-align:left}.set .sub span{margin-right:8px}
.bar{display:grid;grid-template-columns:76px 1fr 34px;gap:6px;align-items:center;font-size:12.5px;padding:2px 0}
.bar i{display:block;height:8px;border-radius:2px}
.bar em{font-style:normal;text-align:right}
#more{margin-top:8px;width:100%}
.recap{max-width:1040px;margin:10px auto 0;padding:8px 12px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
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
@media (max-width:1050px){#season{position:static;display:block;margin:0 0 6px}#lang{position:static;justify-content:flex-end}.recap{margin:10px 10px 0;grid-template-columns:repeat(2,minmax(0,1fr))}.recap>:first-child{grid-column:1/-1}.page{grid-template-columns:minmax(0,480px)}#main{order:-1}header h1{font-size:22px}nav button{font-size:12px;padding:5px 8px}}
/* The hero and combat views are not about drops, so the drop cards are left out. */
body.solo #recap,body.solo #latestcard,body.solo.notime #ranges,body.solo.notime #session,body.solo .page>.col:last-child{display:none}
body.solo .page{grid-template-columns:minmax(0,480px)}
body.solo #main{order:0}
/* A hero's gear check: two columns side by side, one under the other on narrow screens. */
body.check .page{grid-template-columns:minmax(0,900px)}




@media (max-width:700px){}
</style></head><body>
<header><select id="season" aria-label="Season">${[...seasons].reverse().map(n => `<option value="${n === seasons.at(-1) ? './' : `season-${n}.html`}"${n === season ? ' selected' : ''}>Season ${n}</option>`).join('')}</select><div id="lang"><button data-lang="en" title="English" aria-label="English"><svg viewBox="0 0 60 30" preserveAspectRatio="none" aria-hidden="true"><path fill="#012169" d="M0 0h60v30H0z"/><path stroke="#fff" stroke-width="6" d="M0 0l60 30M60 0L0 30"/><path stroke="#c8102e" stroke-width="2.5" d="M0 0l60 30M60 0L0 30"/><path stroke="#fff" stroke-width="10" d="M30 0v30M0 15h60"/><path stroke="#c8102e" stroke-width="6" d="M30 0v30M0 15h60"/></svg></button><button data-lang="fi" title="Suomi" aria-label="Suomi"><svg viewBox="0 0 18 11" aria-hidden="true"><path fill="#fff" d="M0 0h18v11H0z"/><path fill="#003580" d="M5 0h3v11H5z M0 4h18v3H0z"/></svg></button></div><h1 data-t="Chat Raiders: drop-tilastot">Chat Raiders: drop stats</h1><p><span id="info"></span> · <span id="age"></span></p></header>
<nav id="tabs"></nav>
<div id="subtabs"></div>
<section class="card recap" id="recap" aria-label="Viime session yhteenveto"></section>
<div class="page">
  <div class="col">
    <section class="card"><input id="who" placeholder="Search by Twitch name" aria-label="Search by Twitch name"><div class="seg" id="ranges"></div><select id="session" aria-label="Earlier sessions"></select></section>
    <section class="card" id="latestcard"><h2 data-t="Latest drops">Latest drops</h2><div id="latest"></div></section>
  </div>
  <div class="col" id="main"><section class="card"><h2 id="heading"></h2><p class="note" id="note"></p><div id="list"></div><button id="more"></button></section></div>
  <div class="col">
    <section class="card"><h2 data-t="Illan kohokohdat">Highlights</h2><div id="highlights"></div><button id="morehighlights"></button></section>
    <section class="card"><h2 data-t="Harvinaisuudet">Rarities</h2><div id="rarity"></div></section>
    <section class="card"><h2 data-t="Paras loot">Best loot</h2><div id="best"></div></section>
    <section class="card"><h2 data-t="Droppeja tunneittain">Drops per hour</h2><div id="hours" class="hours"></div><div class="axis" id="axis"></div><p class="note" data-t="Punainen osa = Mythic tai Unique. Tyhjät tunnit on jätetty pois.">Red = Mythic or Unique. Empty hours are left out.</p></section>
  </div>
</div>
<script>
/* Hero drawing code from taxfree007/chat-raid-heroes (heroart.js), pinned to a reviewed commit. */
(function () {
${existsSync('heroart.pinned.js') ? readFileSync('heroart.pinned.js', 'utf8').replace(/<\/script/gi, '<\\/script') : ''}
})();
</script>
<script>
const D = ${json};
const BUILT = ${Date.now()};
const EV = ${JSON.stringify(events).replace(/</g, '\\u003c')};
// Enchant names and tiers, from ENCHANTS in the game's heroart.js.
const MOUNTS = ${JSON.stringify(MOUNTS).replace(/</g, '\\u003c')};
const ENCH = ${JSON.stringify(ENCH).replace(/</g, '\\u003c')};
const RECIPES = ${JSON.stringify(RECIPES)};
// Rarity upgrades and corrupted items were added to the altar at this time.
const ALTAR_NEW = Date.parse('2026-12-24T19:26:41+02:00');
const R = [['uncommon','Uncommon','#3fcf5a'],['rare','Rare','#3d9bff'],['epic','Epic','#b55cff'],['legendary','Legendary','#ff9a2e'],['mythic','Mythic','#ff3b5c'],['unique','Unique','#2ff5c4']];
const CLASS = {warrior:['Warrior','#d0453a'],paladin:['Paladin','#f5c542'],hunter:['Hunter','#4caf50'],rogue:['Rogue','#8d7fa8'],priest:['Priest','#f2f2f2'],shaman:['Shaman','#2bb3a3'],mage:['Mage','#4aa3ff'],warlock:['Warlock','#a05cd6'],druid:['Druid','#a3c644']};
const GROUPS = {'Plate':['warrior','paladin','shaman'],'Cloth':['priest','mage','warlock'],'Leather':['hunter','rogue','druid']};
const VIEWS = {
  '🏅 Ennätykset': ['Kauden ennätykset', null, 'Koko kauden ennätykset, aikasuodatin ei vaikuta. Tasatilanteessa ennätys pysyy sillä, joka teki sen ensin. Raidiennätyksissä vain raidit, joiden osallistujat näkyvät pelin lokissa. Setit lasketaan vain dropeista.'],
  '🏆 Pelaajat': ['Eniten droppeja', d => d.p, 'Kuka on saanut eniten droppeja ja minkä tasoisia. Tasatilanteessa paremmat dropit ensin. Klikkaa pelaajaa nähdäksesi tarkemmin.'],
  '⚔️ Classit': ['Classit', d => (CLASS[d.c] || [d.c])[0], 'Paljonko droppeja kukin class on saanut ja osuus kaikista. Määrään vaikuttaa myös se, moniko pelaa classia.'],
  '🛡️ Armor-ryhmät': ['Armor-ryhmät', d => d.s === 'pet' ? tr('Petit') : Object.keys(GROUPS).find(g => d.g.every(c => GROUPS[g].includes(c))) || tr('Muut'), 'Mille armor-ryhmälle (plate, leather, cloth) dropit ovat sopineet. Osuudet ilman petejä.'],
  '💍 Slotit': ['Slotit', d => d.s, 'Mihin varustepaikkaan dropit menevät.'],
  '🐉 Bossit': ['Mistä dropit tulevat', d => d.f || tr('Muu'), 'Mitä kukin bossi on pudottanut, raideittain. Muut lähteet napin takana.'],
  '🎲 Rollit': ['Korkein keskimääräinen voittoroll', d => d.p, 'Vähintään 10 rollattua droppia. Luku on vain voittaneista heitoista.'],
  '🍀 Onni': ['Mythic + Unique -osuus dropeista', d => d.p, 'Vähintään 10 droppia valitulta ajalta.'],
  '📈 Mythic %': ['Bossien Mythic + Unique -osuus', d => d.f || tr('Muu'), 'Vähintään 10 droppia valitulta ajalta. Lähteinä myös arkut ja trial.'],
  '💎 Löydöt': ['Harvinaiset löydöt', null, 'Harvinaisimmat löydöt: Uniquet, settipalat ja petit, uusin ensin.'],
  '🔥 Uhraus': ['Alttarin uhraukset', null, 'Nousu ja Corrupted ovat mahdollisia 24.12. klo 19.26 alkaen.'],
  '✨ Enchantit': ['Enchantit', null, 'Enchantit, jotka ovat näkyneet jonkun itemissä.'],
  '🤺 Duelit': ['Duelit', null, 'Voitot ja tappiot valitulta ajalta.'],
  '💥 DPS': ['DPS, healing ja damage taken', null, 'Per sekunti maailmanboss-taisteluista. Taisteluaikaa vaaditaan vähintään 1 min, koko kauden listalla 5 min. Damage taken on tulkinta datasta.'],
  '🧭 Hahmo': ['Hahmotarkistus', null, 'Valitse pelaaja nähdäksesi varusteet ja ehdotukset. Listat on laskettu kuin pelin Top players -sivulla: item level ja level parhaalta hahmolta, muut kaikilta hahmoilta yhteensä.'],
  '🗺️ Mapit': ['Mappien äänet ja loot', null, 'Loot = dropit mapin valinnasta seuraavaan valintaan, enintään 20 min.'],
  '⚖️ Reiluus': ['Saatu vs odotettu', null, 'Saiko joku enemmän kuin osallistumisensa perusteella kuuluisi? **Vain raidit**, joiden osallistujat näkyvät pelin lokissa. Oletus: jokaisen dropin voi saada tasan yhtä todennäköisesti kuka tahansa osallistuja, jonka class voi käyttää sitä.'],
  '🏰 Raidit': ['Raidien tulokset', null, '**Vain raidit**, joiden osallistujat näkyvät pelin lokissa. Läpäisy = viimeinen boss kaatui.'],
  '🐎 Mountit': ['Mountit', null, 'Mitä mountteja on, miten ne saa ja kenellä ne ovat. Tämän hetken tilanne.'],
  '🎁 Huutokaupat': ['Mystery Box ja huutokaupat', null, 'Kuka on voittanut ja millä hinnalla. Koko kauden tiedot, aikasuodatin ei vaikuta.'],
  '🛍️ Ostajat': ['Kuka ostaa ja myy', null, 'Käytetty kulta: kauppa, mountit, Mystery Box ja huutokaupat valitulta ajalta. Luvut ovat pelin lokista, joten osa tapahtumista voi puuttua.'],
  '📦 Myynti': ['Mitä kaupasta ostetaan', null, 'Ostetut / tarjolla olleet itemit valitulta ajalta. Yksi paikka voi vaihtua ennen kuin sivu ehtii nähdä sen.'],
  '📜 Questit': ['Päivän questit', null, 'Kuka on tehnyt päivän kolme questia. Aikasuodatin ei vaikuta.'],
  '💪 Voimakoe': ['Strength trial', null, 'Jokainen koe: kuinka pitkään raid kesti ja kuka sai palkinnon. Koko kauden tiedot, aikasuodatin ei vaikuta.'],
  '☠️ Bossitapot': ['Puuttuvat bossitapot', null, 'Tappo lasketaan pelaajalle, millä tahansa herolla se on tehty. Klikkaa riviä nähdäksesi listan. Tämän hetken tilanne.'],
  '🧩 Setit': ['Settien keräily', null, 'Kuinka monta palaa kustakin setistä kullakin on nyt, päällä tai bagissa. Aikasuodatin ei vaikuta.'],
  '📊 Chartit': ['Kärjen kisa', null, 'Kärjen kertymä droppi kerrallaan (tauot eivät näy) sekä mistä harvinaiset tulevat.'],
  '🔁 Toistot': ['Sama itemi useammin kuin kerran', d => d.p + '\\n' + d.n, 'Kenelle sama item on pudonnut useammin kuin kerran. Statsit voivat erota.'],
};
// The views grouped under the main tabs.
const TABS = {
  '🎁 Loot': ['🏆 Pelaajat', '⚖️ Reiluus', '⚔️ Classit', '🛡️ Armor-ryhmät', '💍 Slotit', '🐉 Bossit', '💎 Löydöt', '🏅 Ennätykset', '🧩 Setit', '🐎 Mountit', '🔁 Toistot', '📊 Chartit'],
  '🍀 Tuuri': ['🎲 Rollit', '🍀 Onni', '📈 Mythic %', '🔥 Uhraus', '✨ Enchantit'],
  '💥 Taistelu': ['🏰 Raidit', '💥 DPS', '🤺 Duelit', '💪 Voimakoe', '☠️ Bossitapot', '🗺️ Mapit'],
  '🛒 Kauppa': ['🛍️ Ostajat', '📦 Myynti', '🎁 Huutokaupat'],
  '🧭 Oma hahmo': ['🧭 Hahmo', '📜 Questit'],
};
const lastView = {};
function navigation() {
  const current = Object.keys(TABS).find(g => TABS[g].includes(state.view));
  lastView[current] = state.view;
  const button = (label, pressed, view) => {
    const b = el('button', '', tr(label)); b.setAttribute('aria-pressed', pressed);
    b.onclick = () => { state.view = view; state.all = false; state.player = ''; state.from = ''; draw(); }; return b;
  };
  $('tabs').replaceChildren(...Object.keys(TABS).map(g => button(g, g === current, lastView[g] || TABS[g][0])));
  $('subtabs').replaceChildren(...(TABS[current].length > 1 ? TABS[current].map(v => button(v, v === state.view, v)) : []));
}
const isTop = d => d.r === 'mythic' || d.r === 'unique';
// Orders two sets of drops with the better loot first: more of the highest rarity, then of the next one, and so on; after that the higher item levels.
function betterLoot(a, b) {
  for (let i = R.length - 1; i >= 0; i--) {
    const diff = b.filter(d => d.r === R[i][0]).length - a.filter(d => d.r === R[i][0]).length;
    if (diff) return diff;
  }
  const levels = list => list.map(d => d.l).sort((x, y) => y - x);
  const x = levels(a), y = levels(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return y[i] - x[i];
  return 0;
}
const last = D.length ? D[D.length - 1].t : 0;
// "Latest session" starts after the newest break of 3 hours or more.
let start = D.length ? D[0].t : 0;
for (let i = D.length - 1; i > 0; i--) if (D[i].t - D[i - 1].t > 3 * 36e5) { start = D[i].t; break; }
const RANGES = { 'Koko kausi': 0, 'Viime sessio': start, 'Viimeiset 2 h': last - 2 * 36e5 };
const state = { view: '🏆 Pelaajat', questBy: 'Päivä', trialBy: 'Kokeet', slayBy: 'Pelaajat', slayOpen: '', questDay: 0, range: 'Viime sessio', all: false, who: '', player: '', metric: 'DPS', fair: 'Classit', mountBy: 'Mountit', raidBy: 'Raidit', combatBy: 'Pelaajat', end: 'Onnekkaimmat', cls: '', heroTab: 'Enchanttaa nyt', topBy: 'Item level', alt: '', from: '', lang: 'en' };
// Remember the selection over reloads; storage may be unavailable.
try {
  const saved = JSON.parse(sessionStorage.getItem('crh3') || '{}');
  // The time range survives only the automatic reload; opening the page starts from the last session.
  if (!sessionStorage.getItem('crh-auto')) delete saved.range;
  sessionStorage.removeItem('crh-auto');
  Object.assign(state, saved);
} catch {}
const $ = id => document.getElementById(id);
try { state.lang = localStorage.getItem('crh-lang') || state.lang; } catch {}
// The Finnish text is the key; EN holds the English for it.
const EN = {"Onnekkaimmat": "Luckiest", "Epäonnisimmat": "Unluckiest", "koko kausi": "whole season", "Eri bossit": "Different bosses", "Kultaa": "Gold", "Viimeksi nähty": "Last seen", "Item level": "Item level", "☠️ Bossitapot": "☠️ Boss kills", "Puuttuvat bossitapot": "Missing boss kills", "Tappo lasketaan pelaajalle, millä tahansa herolla se on tehty. Klikkaa riviä nähdäksesi listan. Tämän hetken tilanne.": "A kill counts for the player, whichever hero made it. Click a row to see the list. As things are now.", "Kaikki ovat tappaneet": "Everyone has beaten it", "Kaikki bossit tapettu": "All bosses beaten", "Näytä keneltä puuttuu": "Show who is missing it", "Näytä puuttuvat": "Show missing", "💪 Voimakoe": "💪 Trial", "Jokainen koe: kuinka pitkään raid kesti ja kuka sai palkinnon. Koko kauden tiedot, aikasuodatin ei vaikuta.": "Every trial: how long the raid held and who got the prize. Whole season; the time filter does not apply.", "Kokeet": "Runs", "Palkintoja ": "Prizes ", "koetta": "trials", "📜 Questit": "📜 Quests", "Päivän questit": "Daily quests", "Kuka on tehnyt päivän kolme questia. Aikasuodatin ei vaikuta.": "Who has done the three quests of the day. The time filter does not apply.", "Päivä": "Day", "Täysiä päiviä (3/3) ": "Full days (3/3) ", "questia": "quests", " tehnyt": " done", "🛒 Kauppa": "🛒 Shop", "Kauppa": "Shop", "🎁 Huutokaupat": "🎁 Auctions", "🛍️ Ostajat": "🛍️ Shoppers", "📦 Myynti": "📦 Sales", "Mystery Box ja huutokaupat": "Mystery Box and auctions", "Kuka on voittanut ja millä hinnalla. Koko kauden tiedot, aikasuodatin ei vaikuta.": "Who has won and for how much. Whole season; the time filter does not apply.", "Kuka ostaa ja myy": "Who buys and sells", "Käytetty kulta: kauppa, mountit, Mystery Box ja huutokaupat valitulta ajalta. Luvut ovat pelin lokista, joten osa tapahtumista voi puuttua.": "Gold spent in the shop, on mounts, on the Mystery Box and at auctions in the chosen time. The numbers come from the game's log, so some events may be missing.", "Mitä kaupasta ostetaan": "What gets bought", "Ostetut / tarjolla olleet itemit valitulta ajalta. Yksi paikka voi vaihtua ennen kuin sivu ehtii nähdä sen.": "Items bought out of items offered in the chosen time. A shelf can change before this page has seen it.", "Kaupassa ei ole nyt mitään.": "The shop is empty right now.", "Kaupan valikoima ": "Shop stock from ", " alkaen, vaihtuu ": ", restocks every ", " min välein. Sinulla on ": " min. You have ", " kultaa.": " gold.", "Valikoima on todennäköisesti jo vaihtunut. Tarkista pelin Shop-välilehti.": "This stock has probably changed already. Check the game's Shop tab.", "kultaa": "gold", "Myyty: ": "Sold to ", "Ei sovi classillesi": "Not for your class", "Vaatii avaimen ": "Needs the key ", "Käytetty yhteensä ": "Spent in total ", "Saatu myymällä ": "Earned by selling ", "Ostoja ": "Purchases ", "Myyty ": "Sold ", " kpl, +": " items, +", "Kultaa nyt ": "Gold now ", "Ei tietoja valitulta ajalta.": "No data for the chosen time.", "Kaikki": "All", "Rarityn mukaan": "By rarity", "Classin mukaan": "By class", "Kuinka moni classille sopivista itemeistä ostettiin (kuka tahansa).": "How many of the items a class can use were bought (by anyone).", "Slotin mukaan": "By slot", "Huutokaupat": "Auctions", " voittoa · keskihinta ": " wins · average price ", " kultaa · kallein ": " gold · highest ", "Eniten voittoja: ": "Most wins: ", " tarjousta": " bids", "Nähty viimeksi: ": "Last seen: ", "Dropit": "Drops", "Ottaa pois setin palan: ": "Takes off a set piece: ", " päällä)": " worn)", "Listalla on tavarat, joilla roolisi päämittari (warrior ja paladin kestävyys, priest parannus, muut vahinko) paranee enemmän kuin toinen heikkenee. Arvio pelin statsikaavoilla, ei laske itemien tai settien erikoisefektejä.": "Listed when your role's main measure (toughness for warrior and paladin, healing for priest, damage for others) gains more than the other one loses. An estimate with the game's stat formulas; special item and set effects are not counted.", "käytössä": "active", "Komennot näkyvät vain käytössä olevalla hahmolla. Vaihda ensin tähän hahmoon pelissä.": "Commands are shown only for the active hero. Switch to this hero in the game first.", "Seuraava bonus: ": "Next bonus: ", " palaa päällä (nyt ": " pieces worn (now ", "tippunut: ": "seen from: ", "ei vielä nähty dropeissa": "not seen in drops yet", "Vaatii levelin ": "Needs level ", "Valitse pelaaja nähdäksesi varusteet ja ehdotukset. Listat on laskettu kuin pelin Top players -sivulla: item level ja level parhaalta hahmolta, muut kaikilta hahmoilta yhteensä.": "Pick a player to see their gear and suggestions. The lists are counted like the game's Top players: item level and level from the best hero, the rest from all heroes together.", "👑 Top": "👑 Top", "Top pelaajat": "Top players", "Samat listat kuin pelin Top players -sivulla. Item level ja level ovat pelaajan parhaalta hahmolta, bossitapot, duelivoitot ja raidit kaikilta hahmoilta yhteensä. Aikasuodatin ei vaikuta.": "The same lists as the game's Top players. Item level and level come from the player's best hero; boss kills, duels won and raid clears from all their heroes together. The time filter does not apply.", "Bossitapot": "Boss kills", "Duelivoitot": "Duels", "Raidivoitot": "Raids", "bossia": "boss kills", "voittoa": "duels won", "raidia": "raid clears", " hahmoa": " heroes", "Bagissa": "Bag", "Päällä olevat varusteet": "Worn gear", "Vaihtaisi pois: ": "Would replace: ", "Paremmat statsit kuin päällä": "Better stats than worn", "Muut bagissa": "Other items in the bag", "Bagissa olevat": "In the bag", "Näytä päällä olevat": "Show worn gear", "Piilota päällä olevat": "Hide worn gear", "Bagissa on itemeitä, joiden statsit ovat roolillesi paremmat kuin päällä olevan: ": "Bag items with better stats for your role than what you wear: ", "Päällä": "Worn", "Parempi kuin ": "Better than ", "tyhjä slotti": "an empty slot", "Rikkoo setti-bonuksen": "Breaks a set bonus", "Enchant jää vanhaan itemiin": "The enchant stays on the old item", "Vertailu on arvio pelin statsikaavoilla. Se ei laske itemien tai settien erikoisefektejä.": "An estimate with the game's stat formulas. Special item and set effects are not counted.", "Pelaajia ": "Players ", "Paras: ": "Best: ", "Kaikki mountit on jo hankittu.": "Every mount is already yours.", "boss jo kaadettu": "boss already beaten", "bossia ei vielä kaadettu": "boss not beaten yet", "Kaupasta, sinulla kultaa: ": "In the shop, your gold: ", "Kaatamatta: ": "Not beaten: ", " mounttia hankittu. Puuttuvat:": " mounts owned. Missing:", "Kehitys": "Progress", "Kehitys näkyy, kun hahmolta on vähintään kaksi sessiota.": "Progress shows once the hero has at least two sessions.", "Item level jokaisen session lopussa, nykyisellä classilla. Viimeisin muutos ylimpänä.": "Item level at the end of each session, on the current class. Newest change first.", "päällä": "worn", "bagissa": "in bag", "puuttuu": "missing", "Raid-setti: ": "Raid set: ", "Hero-setti: ": "Hero set: ", "Uhrauksesta: ": "From sacrifice: ", "Enchantattu: ": "Enchanted: ", "Uhraa nyt": "Sacrifice", "Kolme saman rarityn itemiä palaa ja tilalle tulee yksi satunnainen. 15 %: rarity nousee (enintään Mythic). 15 %: Corrupted. Ehdotuksissa ei ole puettua parempia, enchantattuja, Corrupted- tai tarinaitemeitä eikä settipaloja.": "Three items of one rarity burn and one random item comes back. 15%: a rarity higher (Mythic at most). 15%: corrupted. Suggestions leave out anything better than what is worn, enchanted, corrupted or storied items, and set pieces.", " ylimääräistä": " spare", ", ei classillesi": ", not for your class", "Bagissa ei ole kolmea ylimääräistä saman rarityn itemiä.": "The bag does not hold three spare items of one rarity.", "Tarkista itemit ennen lähettämistä: poltettuja ei saa takaisin. Jos vaihdat classia tai haluat pitää jonkin, älä käytä komentoa.": "Check the items before sending: burnt ones are gone. If you switch class or want to keep one of them, do not use the command.", "Piilota Corrupted-itemit": "Hide Corrupted items", "Näytä Corrupted-itemit": "Show Corrupted items", "Bagi on tyhjä.": "The bag is empty.", "Piilota bagi": "Hide bag", "Näytä bagi": "Show bag", "Illan kohokohdat": "Highlights", "Unique putosi": "Unique dropped", "Illan ensimmäinen Unique": "First Unique of the night", "Uusi ennätys: korkein item level": "New record: highest item level", "Uusi ennätys: droppeja yhdessä sessiossa": "New record: drops in one session", "Illan ensimmäinen wipe": "First wipe of the night", " läpäisyä putkeen": " clears in a row", "Ei vielä kohokohtia.": "No highlights yet.", "Taisteluaikaa ": "Fight time ", "Valitulla ajalla ei ollut maailmanbossia.": "No world boss was fought in the chosen time.", "Aiemmat sessiot": "Earlier sessions", "Sessio ": "Session ", ": ensimmäinen täysi setti": ": first full set", ": lähimpänä täyttä settiä": ": closest to a full set", "osaa": "pieces", "🏅 Ennätykset": "🏅 Records", "Kauden ennätykset": "Season records", "Koko kauden ennätykset, aikasuodatin ei vaikuta. Tasatilanteessa ennätys pysyy sillä, joka teki sen ensin. Raidiennätyksissä vain raidit, joiden osallistujat näkyvät pelin lokissa. Setit lasketaan vain dropeista.": "Records of the whole season; the time filter has no effect. A tie stays with whoever set the record first. Raid records count only raids whose participants show in the game log. Sets count drops only.", "Uusi": "New", "Porukka yhdessä": "Everyone together", "Korkein item level": "Highest item level", "Eniten Mythic/Unique yhdessä sessiossa": "Most Mythic/Unique in one session", "Eniten droppeja yhdessä sessiossa": "Most drops in one session", "Eniten raideja": "Most raids", "raidia": "raids", "Pisin läpäisyputki": "Longest clear streak", "Eniten droppeja yhdessä raidissa": "Most drops in one raid", "Valitulta ajalta kenelläkään ei ole vielä 10 droppia.": "Nobody has 10 drops in the chosen time yet.", "Näytä koko kausi": "Show the whole season", "Saajia": "Got loot", " pelaajaa": " players", " sai vähintään 3": " got at least 3", " % kaikista": "% of all", "Kuka on saanut eniten droppeja ja minkä tasoisia. Tasatilanteessa paremmat dropit ensin. Klikkaa pelaajaa nähdäksesi tarkemmin.": "Who got the most drops, and of which rarity. Ties go to the better drops. Click a player for details.", "Paljonko droppeja kukin class on saanut ja osuus kaikista. Määrään vaikuttaa myös se, moniko pelaa classia.": "Drops each class has got and its share of all drops. How many play the class affects the number too.", "Mille armor-ryhmälle (plate, leather, cloth) dropit ovat sopineet. Osuudet ilman petejä.": "Which armour group (plate, leather, cloth) the drops have fit. Shares leave out pets.", "Mihin varustepaikkaan dropit menevät.": "Which gear slot the drops were for.", "Mitä kukin bossi on pudottanut, raideittain. Muut lähteet napin takana.": "What each boss dropped, grouped by raid. Other sources are behind the button.", "Harvinaisimmat löydöt: Uniquet, settipalat ja petit, uusin ensin.": "The rarest finds: Uniques, set pieces and pets, newest first.", "Kuinka monta palaa kustakin setistä kullakin on nyt, päällä tai bagissa. Aikasuodatin ei vaikuta.": "How many pieces of each set each player has now, worn or in the bag. The time filter has no effect.", "Mitä mountteja on, miten ne saa ja kenellä ne ovat. Tämän hetken tilanne.": "Which mounts there are, how to get them and who has them. As things stand now.", "Kenelle sama item on pudonnut useammin kuin kerran. Statsit voivat erota.": "Who got the same item more than once. The stats can differ.", "Kärjen kertymä droppi kerrallaan (tauot eivät näy) sekä mistä harvinaiset tulevat.": "The leaders' running totals drop by drop (breaks are not shown), and where rare drops come from.", "Saiko joku enemmän kuin osallistumisensa perusteella kuuluisi? **Vain raidit**, joiden osallistujat näkyvät pelin lokissa. Oletus: jokaisen dropin voi saada tasan yhtä todennäköisesti kuka tahansa osallistuja, jonka class voi käyttää sitä.": "Did anyone get more than their part in the raids would give? **Only raids** whose participants show in the game log. Assumes each drop is equally likely to go to any participant whose class can use it.", "Ei raidattu valitulla ajalla.": "Not raided in the chosen time.", "Muut lähteet": "Other sources", "Muut lähteet (": "Other sources (", "Classisi on tankki, eikä tämä lisää kestävyyttä.": "Your class is a tank, and this adds no toughness.", "Älä tee": "Don't", "Vain item level nousee: statsit ovat jo ylärajalla.": "Only item level rises: the stats are already capped.", "Ei juuri auta roolissasi.": "Does little for your role.", "Yläraja vie hyödyn (osin tai kokonaan): ": "A cap eats the gain (partly or fully): ", "Arvio (ei tarkka): ": "Estimated (not fully accurate): ", "parannus ": "healing ", "vahinko ": "damage ", "kestävyys ": "toughness ", "Statsit on laskettu pelin omalla kaavalla; vahinko- ja kestävyysprosentit ovat arvioita.": "Stats use the game's own formula; damage and toughness percentages are estimates.", "Säästä": "Save up", "Harkitse": "Consider", "Kannattaa": "Worth it", "Tämän jälkeen et enää voi tehdä parempaa: ": "After this you can no longer make the better one: ", "Vie aineksia paremmalta, josta sinulla on jo yli kolme neljäsosaa: ": "Uses materials of a better one you are over three quarters of the way to: ", "Kohde on heikoimpia itemeitäsi. Jos vaihdat sen, enchant jää vanhaan.": "The target is one of your weakest items. If you replace it, the enchant stays on the old one.", "Korvaa vanhan enchantin, joten item level nousee vain erotuksen verran.": "Replaces the old enchant, so item level rises only by the difference.", "Itemissä ei ole vielä enchantia.": "The item has no enchant yet.", "Jää: ": "Left after: ", "Näin teet: paina Kopioi komento, liitä Twitch-chattiin ja lähetä. Saman voi tehdä pelin hahmosivun enchant-pöydässä. Elementaalit kuluvat.": "How: press Copy command, paste it into Twitch chat and send. You can also do it at the enchant table on the game's hero page. The elementals are used up.", "🐎 Mountit": "🐎 Mounts", "Mountit": "Mounts", "Tämän hetken tilanne. Luku = omistajat.": "As things stand now. Number = owners.", "Ratsastaa: ": "Riding: ", "Droppaa: ": "Drops from ", "Saavutus: ": "Achievement: ", " kultaa": " gold", "Ratsastaa nyt: ": "Riding now: ", "omistajaa": "owners", " pelaajalla on mountti": " players have a mount", "🏰 Raidit": "🏰 Raids", "Raidit": "Raids", "Raidien tulokset": "Raid results", "**Vain raidit**, joiden osallistujat näkyvät pelin lokissa. Läpäisy = viimeinen boss kaatui.": "**Only raids** whose participants show in the game log. A clear means the last boss died.", "Wipet ": "Wipes ", "Droppeja/raidi ": "Drops per raid ", "Läpäisy keskimäärin ": "Average clear ", "Wipet: ": "Wiped at: ", "huone ": "room ", " läpi, ": " cleared, ", " wipea · luku = läpäisyt / yritykset": " wipes · number = clears / attempts", "⚖️ Reiluus": "⚖️ Fairness", "Saatu vs odotettu": "Got vs expected", "**Vain raidit**, joiden osallistujat näkyvät pelin lokissa. Oletus: jokaisen dropin voi saada tasan yhtä todennäköisesti kuka tahansa osallistuja, jonka class voi käyttää sitä.": "**Only raids** whose participants show in the game log. Assumes each drop is equally likely to go to any participant whose class can use it.", "Liian vähän dataa": "Too little data", "Selvästi odotettua enemmän": "Clearly more than expected", "Selvästi odotettua vähemmän": "Clearly less than expected", "Normaalia tuuria": "Normal luck", "Pelaajat": "Players", " raidia, ": " raids, ", "Raideja ": "Raids ", "Osallistumisia ": "Hero raids ", "Ei raideja valitulta ajalta.": "No raids in the chosen time.", "Enchanttaa nyt": "Enchant now", "Hinta: ": "Cost: ", "Itemiin: ": "Onto: ", " · korvaa ": " · replaces ", "Kopioi komento": "Copy command", "Jokainen vaihtoehto on laskettu erikseen: samoja elementaaleja ei voi käyttää kahdesti.": "Each option is counted on its own: the same elementals cannot be spent twice.", "Elementaalit eivät juuri nyt riitä mihinkään parannukseen.": "The elementals do not pay for any improvement right now.", "🏆 Pelaajat": "🏆 Players", "⚔️ Classit": "⚔️ Classes", "🛡️ Armor-ryhmät": "🛡️ Armor groups", "💍 Slotit": "💍 Slots", "🐉 Bossit": "🐉 Bosses", "🎲 Rollit": "🎲 Rolls", "🍀 Onni": "🍀 Luck", "💎 Löydöt": "💎 Rare finds", "🔥 Uhraus": "🔥 Sacrifice", "✨ Enchantit": "✨ Enchants", "🤺 Duelit": "🤺 Duels", "🧭 Hahmo": "🧭 Hero", "🗺️ Mapit": "🗺️ Maps", "🧩 Setit": "🧩 Sets", "📊 Chartit": "📊 Charts", "🔁 Toistot": "🔁 Repeats", "🍀 Tuuri": "🍀 Fortune", "💥 Taistelu": "💥 Combat", "🧭 Oma hahmo": "🧭 My hero", "Koko kausi": "Whole season", "Viime sessio": "Last session", "Viimeiset 2 h": "Last 2 h", "Eniten droppeja": "Most drops", "Classit": "Classes", "Armor-ryhmät": "Armor groups", "Slotit": "Slots", "Bossit": "Bosses", "Mistä dropit tulevat": "Where drops come from", "Korkein keskimääräinen voittoroll": "Highest average winning roll", "Vähintään 10 rollattua droppia. Luku on vain voittaneista heitoista.": "At least 10 rolled drops. Only winning rolls count.", "Mythic + Unique -osuus dropeista": "Mythic + Unique share of drops", "Vähintään 10 droppia valitulta ajalta.": "At least 10 drops in the chosen time.", "Bossien Mythic + Unique -osuus": "Mythic + Unique share by boss", "Vähintään 10 droppia valitulta ajalta. Lähteinä myös arkut ja trial.": "At least 10 drops in the chosen time. Chests and trials count as sources too.", "Harvinaiset löydöt": "Rare finds", "Uniquet, settipalat ja petit, uusin ensin.": "Uniques, set pieces and pets, newest first.", "Alttarin uhraukset": "Sacrifices", "Nousu ja Corrupted ovat mahdollisia 24.12. klo 19.26 alkaen.": "Upgrades and Corrupted are possible since 24 Dec 19:26.", "Enchantit": "Enchants", "Enchantit, jotka ovat näkyneet jonkun itemissä.": "Enchants that have been seen on someone\u2019s item.", "Duelit": "Duels", "Voitot ja tappiot valitulta ajalta.": "Wins and losses in the chosen time.", "DPS, healing ja damage taken": "DPS, healing and damage taken", "Per sekunti maailmanboss-taisteluista. Taisteluaikaa vaaditaan vähintään 1 min, koko kauden listalla 5 min. Damage taken on tulkinta datasta.": "Per second in world boss fights. At least 1 min of fighting is needed, 5 min for the whole season. Damage taken is inferred from the data.", "Hahmotarkistus": "Gear check", "Valitse pelaaja. Näet heikoimmat slotit, puuttuvat enchantit ja mistä niihin on pudonnut parempaa.": "Pick a player to see the weakest slots, missing enchants and where better items have dropped.", "Mappien äänet ja loot": "Map votes and loot", "Loot = dropit mapin valinnasta seuraavaan valintaan, enintään 20 min.": "Loot = drops from the map being picked until the next pick, at most 20 min.", "Settien keräily": "Set collection", "Koko kauden dropit, aikasuodatin ei vaikuta. Muualta saadut osat eivät näy.": "Drops of the whole season; the time filter does not apply. Pieces gained elsewhere are not shown.", "Kärjen kisa": "Race for the lead", "Viiden eniten droppeja saaneen kertymä. Vaaka-akseli etenee droppi kerrallaan, joten tauot eivät näy.": "Running totals of the top five. The x axis moves one drop at a time, so breaks do not show.", "Sama itemi useammin kuin kerran": "Same item more than once", "Sama pelaaja ja sama itemin nimi. Statsit voivat erota.": "Same player and item name. Stats may differ.", "Petit": "Pets", "Muut": "Others", "Muu": "Other", "Chat Raiders: drop-tilastot": "Chat Raiders: drop stats", "Viime session yhteenveto": "Last session summary", "Hae Twitch-nimellä": "Search by Twitch name", "Harvinaisuudet": "Rarities", "Droppeja tunneittain": "Drops per hour", "Punainen osa = Mythic tai Unique. Tyhjät tunnit on jätetty pois.": "Red = Mythic or Unique. Empty hours are left out.", "Paras loot": "Best loot", "Latest drops": "Latest drops", " · edellinen ": " · previous ", "Viime sessio ": "Last session ", " droppia": " drops", "Eniten Mythic/Unique": "Most Mythic/Unique", " kpl": " pcs", "Session paras itemi": "Best item of the session", "Kopioi linkki": "Copy link", "Kopioitu": "Copied", "Puuttuu: ": "Missing: ", "Kaikki osat saatu": "All pieces found", "Korkein saatu item level: ": "Highest item level won: ", "← Takaisin": "← Back", " droppia valitulta ajalta": " drops in the chosen time", "Kehityskäyrä (korkein saatu ilvl, koko kausi)": "Progression (highest ilvl won, whole season)", "Parhaat itemit": "Best items", " uhrausta": " sacrifices", "uhrausta": "sacrifices", "Rarity nousi ": "Rarity went up ", "Nousi ": "Upgraded ", " enchanttausta": " enchants", "kpl": "pcs", "Ei droppeja valitulta ajalta.": "No drops in the chosen time.", "Kärjen kertyneet dropit": "Running drop totals of the leaders", "Osoita käyrää nähdäksesi tilanteen.": "Point at the chart to see the standings.", "Mistä harvinaiset tulevat": "Where the rare items come from", "Rarityn osuus lähteen dropeista (Uncommon ja Rare jätetty pois). Vähintään ": "Share of each rarity among a source\u2019s drops (Uncommon and Rare left out). At least ", " droppia, järjestys: Mythic + Unique.": " drops, ordered by Mythic + Unique.", "Lähde (dropit)": "Source (drops)", " duelia": " duels", "Voittoprosentti ": "Win rate ", "Useimmin vastassa ": "Most often against ", "Bosseissa ": "World bosses ", "Koko kausi ": "Season ", "Kaatumisia koko kaudella ": "Falls this season ", " milj.": " million", " itemiä ilman enchanttia": " without enchant", "Hahmon varusteita ei löydy datasta.": "No gear found for this hero.", "Tyhjä slotti": "Empty slot", " kpl, max ilvl ": " drops, max ilvl ", "Parempaa ei ole vielä nähty dropeissa.": "Nothing better has been seen in drops yet.", "Heikoimmat slotit": "Weakest slots", "Ilman enchanttia": "Without an enchant", "Kaikissa on enchant.": "Everything is enchanted.", "Valittu ": "Picked ", " kertaa": " times", "ääntä": "votes", "droppia": "drops", "ka.": "avg", " droppia, ilvl ": " drops, ilvl ", "Paras ": "Best ", " rollia": " rolls", "ei yhtään Mythicia": "no Mythic yet", " droppia viimeisimmän jälkeen": " drops since the last one", "Näytä vähemmän": "Show less", "Näytä kaikki (": "Show all (", " pelaajaa)": " players)", "juuri nyt": "just now", " min sitten": " min ago", "Päivitetty ": "Updated ", " – data voi olla vanhentunutta": " – data may be out of date", "Epävirallinen · ": "Unofficial · "};
const tr = s => state.lang === 'fi' ? s : EN[s] ?? s;
const locale = () => state.lang === 'fi' ? 'fi-FI' : 'en-GB';
function language() {
  document.documentElement.lang = state.lang;
  document.title = tr('Chat Raiders: drop-tilastot');
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = tr(e.dataset.t);
  $('who').placeholder = tr('Hae Twitch-nimellä'); $('who').setAttribute('aria-label', $('who').placeholder);
  $('recap').setAttribute('aria-label', tr('Viime session yhteenveto'));
  for (const b of document.querySelectorAll('#lang button')) b.setAttribute('aria-pressed', b.dataset.lang === state.lang);
}
// Another season is another page; the view stays the same.
$('season').onchange = () => { location.href = $('season').value + location.hash; };
for (const b of document.querySelectorAll('#lang button')) b.onclick = () => {
  state.lang = b.dataset.lang;
  try { localStorage.setItem('crh-lang', state.lang); } catch {}
  draw();
};
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const colored = (tag, cls, text, color) => { const e = el(tag, cls, text); e.style.color = color; return e; };
const when = t => new Date(t).toLocaleString(locale(), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

function buttons(box, names, key) {
  box.replaceChildren(...names.map(n => {
    const b = el('button', '', tr(n)); b.setAttribute('aria-pressed', n === state[key]);
    b.onclick = () => { state[key] = n; state.all = false; draw(); }; return b;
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
  sub.append(opens(colored('b', '', d.p, (CLASS[d.c] || [0, '#fff'])[1]), d.p), document.createTextNode((d.o ? ' · 🎲 ' + d.o : '') + ' · ' + d.f + ' · ilvl ' + d.l + ' · ' + when(d.t)));
  txt.append(colored('span', 'name', d.n, color), sub); row.append(icon, txt); return row;
}
// Sessions are runs of drops with no break of 3 hours or more.
const SESSIONS = [];
for (const d of D) {
  const current = SESSIONS[SESSIONS.length - 1];
  if (current && d.t - current[current.length - 1].t <= 3 * 36e5) current.push(d);
  else SESSIONS.push([d]);
}

// An earlier session is picked from the list under the time buttons; no button is then pressed.
const picked = () => state.range === '' ? SESSIONS.find(x => x[0].t === state.session) : undefined;
// Raids, votes and duels of a session start a little before its first drop, so the window has a margin.
function inRange(t) {
  const session = picked();
  return session ? t >= session[0].t - 18e5 && t <= session[session.length - 1].t + 18e5 : t >= RANGES[state.range];
}
// Address part of a session: its date in Finnish time, with the start time if that date has several.
function sessionSlug(session) {
  const stamp = x => new Date(x[0].t).toLocaleString('sv-SE', { timeZone: 'Europe/Helsinki' });
  const date = stamp(session).slice(0, 10);
  return SESSIONS.filter(x => stamp(x).startsWith(date)).length > 1 ? date + '-' + stamp(session).slice(11, 16).replace(':', '') : date;
}
function sessionPicker() {
  const box = $('session'), clock = t => new Date(t).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
  const first = el('option', '', tr('Aiemmat sessiot')); first.value = '';
  box.replaceChildren(first, ...SESSIONS.slice(0, -1).reverse().map(x => {
    const day = new Date(x[0].t).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'numeric' });
    const option = el('option', '', day + ' ' + clock(x[0].t) + '–' + clock(x[x.length - 1].t) + ' · ' + x.length + tr(' droppia'));
    option.value = x[0].t; return option;
  }));
  box.value = picked() ? String(state.session) : '';
  box.hidden = SESSIONS.length < 2;
}

// Summary of the latest or the picked session, compared with the one before it. Ignores the other time filters.
function recap() {
  const chosen = picked(), at = chosen ? SESSIONS.indexOf(chosen) : SESSIONS.length - 1;
  const now = SESSIONS[at], before = SESSIONS[at - 1];
  if (!now) return;
  const leader = items => {
    const n = new Map();
    for (const d of items) n.set(d.p, (n.get(d.p) || 0) + 1);
    const max = Math.max(0, ...n.values());
    const own = name => items.filter(d => d.p === name);
    return { max, names: [...n].filter(x => x[1] === max).map(x => x[0]).sort((a, b) => betterLoot(own(a), own(b))) };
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
  // How widely the loot spread, so the top name is not read on its own.
  const counts = new Map();
  for (const d of now) counts.set(d.p, (counts.get(d.p) || 0) + 1);
  const receivers = [...counts.values()];
  const versus = before ? tr(' · edellinen ') + before.length + ' / ' + before.filter(isTop).length : '';
  $('recap').replaceChildren(
    tile(tr(chosen ? 'Sessio ' : 'Viime sessio ') + when(now[0].t), now.length + tr(' droppia'), tops.length + ' Mythic/Unique' + versus),
    tile(tr('Saajia'), receivers.length + tr(' pelaajaa'), receivers.filter(n => n >= 3).length + tr(' sai vähintään 3')),
    tile(tr('Eniten droppeja'), joined(all), all.max + tr(' droppia') + ' · ' + Math.round(100 * all.max / now.length) + tr(' % kaikista')),
    tile(tr('Eniten Mythic/Unique'), rare.max ? joined(rare) : '–', rare.max + tr(' kpl')),
    tile(tr('Session paras itemi'), best.n, best.p + ' · ilvl ' + best.l, R[rank(best)][2]),
  );
}

// Every view has its own address, so it can be copied from the address bar: #<view>/<choices>/<time>. #p-<name> opens a
// player's drops. Old #p-<name> and #s-<day> links keep working.
const PAGES_URL = 'https://locheed.github.io/chat-raid-stats/';
const inClaude = /claude/.test(location.hostname);
const SLUGS = { players: '🏆 Pelaajat', fairness: '⚖️ Reiluus', classes: '⚔️ Classit', armor: '🛡️ Armor-ryhmät', slots: '💍 Slotit',
  bosses: '🐉 Bossit', finds: '💎 Löydöt', records: '🏅 Ennätykset', sets: '🧩 Setit', mounts: '🐎 Mountit', repeats: '🔁 Toistot',
  charts: '📊 Chartit', rolls: '🎲 Rollit', luck: '🍀 Onni', mythic: '📈 Mythic %', sacrifice: '🔥 Uhraus', enchants: '✨ Enchantit',
  raids: '🏰 Raidit', dps: '💥 DPS', duels: '🤺 Duelit', maps: '🗺️ Mapit', hero: '🧭 Hahmo',
  shoppers: '🛍️ Ostajat', sales: '📦 Myynti', auctions: '🎁 Huutokaupat', quests: '📜 Questit', trial: '💪 Voimakoe', kills: '☠️ Bossitapot' };
// The choices inside a view: view -> [state key, { word: value }]. The first value is the default and is left out.
const CHOICES = {
  quests: [['questBy', { day: 'Päivä', season: 'Koko kausi' }]],
  trial: [['trialBy', { runs: 'Kokeet', players: 'Pelaajat' }]],
  rolls: [['end', { lucky: 'Onnekkaimmat', unlucky: 'Epäonnisimmat' }]],
  luck: [['end', { lucky: 'Onnekkaimmat', unlucky: 'Epäonnisimmat' }]],
  kills: [['slayBy', { players: 'Pelaajat', bosses: 'Bossit' }]],
  fairness: [['fair', { classes: 'Classit', players: 'Pelaajat' }]],
  mounts: [['mountBy', { mounts: 'Mountit', players: 'Pelaajat' }]],
  raids: [['raidBy', { raids: 'Raidit', players: 'Pelaajat' }]],
  dps: [['metric', { damage: 'DPS', healing: 'Healing', taken: 'Damage taken' }], ['combatBy', { players: 'Pelaajat', classes: 'Classit' }],
    ['cls', Object.fromEntries([['all', ''], ...Object.keys(CLASS).map(c => [c, c])])]],
  hero: [['heroTab', { enchant: 'Enchanttaa nyt', drops: 'Dropit', weakest: 'Heikoimmat slotit', sacrifice: 'Uhraa nyt', progress: 'Kehitys', mounts: 'Mountit', shop: 'Kauppa' }],
    ['topBy', { ilvl: 'Item level', kills: 'Bossitapot', level: 'Level', duels: 'Duelivoitot', raids: 'Raidivoitot' }]],
};
const TIMES = { season: 'Koko kausi', last: 'Viime sessio', '2h': 'Viimeiset 2 h' };
function setHash() {
  const session = picked(), slug = Object.keys(SLUGS).find(k => SLUGS[k] === state.view) || 'players';
  const own = state.player && slug !== 'hero', parts = [];
  if (own) parts.push('p-' + encodeURIComponent(state.player));
  else {
    parts.push(slug);
    if (state.player) parts.push('p-' + encodeURIComponent(state.player));
    if (slug === 'hero' && other()) parts.push('class-' + other().c);
    for (const [key, words] of CHOICES[slug] || []) {
      // The list order says nothing once a player is open.
      if (key === 'topBy' && state.player) continue;
      const word = Object.keys(words).find(w => words[w] === state[key]);
      if (word && word !== Object.keys(words)[0]) parts.push(word);
    }
  }
  // A player's own view covers the whole season unless the address says otherwise; the other views the last session.
  if (slug !== 'hero' || (state.player && state.heroTab === 'Dropit')) {
    if (session) parts.push('s-' + sessionSlug(session));
    else {
      const word = Object.keys(TIMES).find(w => TIMES[w] === state.range);
      if (word && word !== (own ? 'season' : 'last')) parts.push(word);
    }
  }
  const hash = '#' + parts.join('/');
  if (location.hash === hash) return;
  try { history.replaceState(null, '', hash); } catch {}
}
function readHash() {
  const parts = location.hash.slice(1).split('/').filter(Boolean);
  if (!parts.length) return;
  const slug = SLUGS[parts[0]] ? parts.shift() : '';
  const next = { player: '', who: '', all: false, range: slug ? 'Viime sessio' : parts[0].startsWith('p-') ? 'Koko kausi' : '' };
  if (slug) next.view = SLUGS[slug];
  for (const [key, words] of CHOICES[slug] || []) next[key] = Object.values(words)[0];
  for (const part of parts) {
    if (part.startsWith('p-')) {
      let name = '';
      try { name = decodeURIComponent(part.slice(2)).toLowerCase(); } catch { continue; }
      const found = D.find(d => d.p.toLowerCase() === name) || EV.gear.find(h => h.p.toLowerCase() === name);
      if (!found) continue;
      next.player = found.p;
      next.alt = '';
      if (!slug) Object.assign(next, { view: '🧭 Hahmo', heroTab: 'Dropit' });
    } else if (part.startsWith('class-')) {
      if (next.player) next.alt = next.player + '|' + part.slice(6);
    } else if (part.startsWith('s-')) {
      const session = SESSIONS.find(x => sessionSlug(x) === part.slice(2));
      if (session) Object.assign(next, { range: '', session: session[0].t });
    } else if (TIMES[part]) next.range = TIMES[part];
    else for (const [key, words] of CHOICES[slug] || []) if (Object.hasOwn(words, part)) next[key] = words[part];
  }
  // An old #s-<day> link to a day that is gone changes nothing.
  if (next.range === '' && !next.session) delete next.range;
  Object.assign(state, next);
}
// Copies the address of what is on screen: the player and the chosen part.
function shareButton() {
  const b = el('button', 'share', tr('Kopioi linkki'));
  const base = inClaude || location.protocol === 'file:' ? PAGES_URL : location.href.split('#')[0];
  b.onclick = async () => {
    const url = base + location.hash;
    try { await navigator.clipboard.writeText(url); b.textContent = tr('Kopioitu'); }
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
  return (EV.owned || []).filter(o => SETS[o.set]).map(o => ({ player: o.p, set: o.set, cls: o.c, slots: new Set(o.slots) }))
    .sort((a, b) => b.slots.size - a.slots.size || a.player.localeCompare(b.player))
    .map((r, i) => ({ ...r, pos: i + 1 }))
    .filter(r => !q || r.player.toLowerCase().includes(q));
}
function setRow(r) {
  const [word, pieces] = SETS[r.set], missing = pieces.filter((_, i) => !r.slots.has(SLOTS[i]));
  const row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub');
  sub.append(el('span', '', word), el('span', '', missing.length ? tr('Puuttuu: ') + missing.join(', ') : tr('Kaikki osat saatu')));
  sub.lastChild.style.whiteSpace = 'normal';
  mid.append(colored('span', 'name', r.player, (CLASS[r.cls] || [0, '#f3e9d2'])[1]), sub);
  const num = el('div', 'num', r.slots.size + ' '); num.append(el('small', '', '/ 6'));
  row.append(el('span', 'pos', r.pos), mid, num);
  return opens(row, r.player);
}
// Makes a row open a player's own view.
// From another view the drops come up first; in the gear check the chosen part stays.
function openPlayer(player) {
  if (state.view !== '🧭 Hahmo') Object.assign(state, { from: state.view, view: '🧭 Hahmo', heroTab: 'Dropit' });
  Object.assign(state, { player, alt: '', all: false });
  draw();
}
function opens(row, player) {
  row.dataset.player = player;
  row.tabIndex = 0; row.setAttribute('role', 'button'); row.style.cursor = 'pointer';
  row.onclick = () => openPlayer(player);
  row.onkeydown = e => { if (e.key === 'Enter') row.click(); };
  return row;
}

// A quick look at a player while the mouse is on their name. A click still opens the full page.
function peekCard(name) {
  const top = EV.top.find(x => x.p === name), hero = EV.gear.find(x => x.p === name);
  if (!top && !hero) return null;
  const card = el('div'), mine = D.filter(d => d.p === name), missing = EV.slay?.players.find(([p]) => p === name)?.[1];
  card.id = 'peek'; card.setAttribute('aria-hidden', 'true');
  const [cls, level] = top?.best ?? [hero.c, ''], found = CLASS[cls];
  card.append(colored('b', '', name, found ? found[1] : '#fff'), el('p', 'note', (found ? found[0] : cls) + (level ? ' · level ' + level : '') + (top?.heroes > 1 ? ' · ' + top.heroes + tr(' hahmoa') : '') + ' · ' + tr('koko kausi')));
  const line = (label, value) => { const row = el('div', 'peekrow'); row.append(el('span', '', tr(label)), el('b', '', String(value))); card.append(row); };
  if (top) line('Item level', top.ilvl);
  line('Dropit', mine.length + (mine.length ? ' (mythic ' + mine.filter(d => d.r === 'mythic').length + ', unique ' + mine.filter(d => d.r === 'unique').length + ')' : ''));
  if (missing) line('Eri bossit', (EV.slay.bosses.length - missing.length) + ' / ' + EV.slay.bosses.length);
  if (top) { line('Bossitapot', top.kills); line('Raidit', top.raids); line('Duelit', top.duels); }
  if (hero) line('Kultaa', hero.gold);
  if (hero?.seen) line('Viimeksi nähty', when(hero.seen));
  return card;
}
const unpeek = () => document.getElementById('peek')?.remove();
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const owner = e.target.closest?.('[data-player]');
  // Only the name itself, not the rest of a clickable row.
  if (!owner || e.target.textContent.trim() !== owner.dataset.player) return unpeek();
  if (document.getElementById('peek')) return;
  const card = peekCard(owner.dataset.player);
  if (!card) return;
  document.body.append(card);
  const at = e.target.getBoundingClientRect(), box = card.getBoundingClientRect();
  card.style.left = Math.max(8, Math.min(at.left, innerWidth - box.width - 8)) + 'px';
  card.style.top = (at.bottom + 6 + box.height > innerHeight ? Math.max(8, at.top - box.height - 6) : at.bottom + 6) + 'px';
});
document.addEventListener('click', unpeek, true);
addEventListener('scroll', unpeek, true);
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
  const svg = node('svg', { class: 'curve', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': tr('Korkein saatu item level: ') + best });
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

// The mounts still missing: achievements first, then boss drops, then what the shop sells.
function mountGoals(hero) {
  const left = hero.left || [], all = Object.keys(MOUNTS).length;
  if (!left.length) return [el('p', 'note', tr('Kaikki mountit on jo hankittu.'))];
  const order = { ach: 0, drop: 1, shop: 2 };
  const rows = left.filter(m => m.kind !== 'shop').sort((a, b) => order[a.kind] - order[b.kind] || (b.have / b.need || 0) - (a.have / a.need || 0) || (a.cost || 0) - (b.cost || 0)).map(m => {
    const [name, , , , bonus] = MOUNTS[m.id] || [m.id], row = el('div', 'row'), sub = el('span', 'sub');
    if (bonus) sub.append(el('span', '', bonus));
    if (m.kind === 'ach') sub.append(colored('span', '', m.name + ': ' + m.have + ' / ' + m.need + ' ' + m.text, '#f0cf7a'));
    else sub.append(colored('span', '', tr('Droppaa: ') + m.boss, '#f0cf7a'),
      colored('span', '', m.beaten ? tr('boss jo kaadettu') : tr('bossia ei vielä kaadettu'), m.beaten ? '#7dd87d' : '#ff9a5a'));
    row.append(el('b', '', name), sub);
    if (m.bosses && m.bosses.length) row.append(el('span', 'sub', tr('Kaatamatta: ') + m.bosses.join(', ')));
    return row;
  });
  // The shop's mounts share one row; green ones the hero's gold already pays for.
  const shop = left.filter(m => m.kind === 'shop').sort((a, b) => a.cost - b.cost);
  if (shop.length) {
    const row = el('div', 'row'), sub = el('span', 'sub');
    for (const m of shop) sub.append(colored('span', '', (MOUNTS[m.id] || [m.id])[0] + ' ' + m.cost, m.gold >= m.cost ? '#7dd87d' : '#ff9a5a'));
    row.append(el('b', '', tr('Kaupasta, sinulla kultaa: ') + shop[0].gold), sub);
    rows.push(row);
  }
  return [el('p', 'note', (all - left.length) + ' / ' + all + tr(' mounttia hankittu. Puuttuvat:')), ...rows];
}

// The hero's item level at the end of each session, as a line with one point per session.
function progress(hero) {
  const points = [];
  SESSIONS.forEach((session, i) => {
    const end = SESSIONS[i + 1] ? SESSIONS[i + 1][0].t : Infinity;
    const last = (hero.ilvls || []).filter(x => x[0] < end).pop();
    if (last) points.push({ t: session[0].t, v: last[1], slots: last[2] });
  });
  if (points.length < 2) return [el('p', 'note', tr('Kehitys näkyy, kun hahmolta on vähintään kaksi sessiota.'))];
  // Drawn at about the width it is shown at, so the text stays readable on a phone.
  const W = Math.max(300, Math.min(860, innerWidth - 46)), H = 170, left = 10, right = 10, top = 20, bottom = 22;
  const low = Math.min(...points.map(p => p.v)), high = Math.max(...points.map(p => p.v));
  const x = i => left + 20 + i / (points.length - 1) * (W - left - right - 40);
  const y = v => top + (high === low ? 0.5 : (high - v) / (high - low)) * (H - top - bottom - 8);
  const node = (tag, attrs, text) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const day = t => new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'numeric' });
  const svg = node('svg', { class: 'curve', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Item level ' + points[0].v + ' → ' + points[points.length - 1].v });
  svg.append(node('path', { d: points.map((p, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(p.v)).join(''), fill: 'none', stroke: '#f0cf7a', 'stroke-width': 2 }));
  // Values and dates on as many points as fit, the last one always.
  const step = Math.ceil(points.length / Math.floor(W / 70));
  points.forEach((p, i) => {
    const dot = node('circle', { cx: x(i), cy: y(p.v), r: 4, fill: '#f0cf7a' });
    dot.append(node('title', {}, when(p.t) + ': item level ' + p.v));
    svg.append(dot);
    if ((points.length - 1 - i) % step) return;
    svg.append(node('text', { x: x(i), y: y(p.v) - 9, 'text-anchor': 'middle' }, p.v),
      node('text', { x: x(i), y: H - 5, 'text-anchor': 'middle' }, day(p.t)));
  });
  const rows = points.map((p, i) => ({ ...p, change: i ? p.v - points[i - 1].v : 0, before: i ? points[i - 1].slots : {} })).slice(1).reverse().slice(0, 5).map(p => {
    const row = el('div', 'row'), sub = el('span', 'sub');
    sub.append(el('span', '', when(p.t)), el('span', '', 'item level ' + p.v),
      colored('span', '', (p.change > 0 ? '+' : '') + p.change, p.change > 0 ? '#7dd87d' : p.change < 0 ? '#ff9a5a' : '#8d8274'));
    row.append(sub);
    // Which places changed since the session before, biggest first.
    const moved = [...new Set([...Object.keys(p.before), ...Object.keys(p.slots)])]
      .map(s => [s, p.before[s] || 0, p.slots[s] || 0]).filter(([, a, b]) => a !== b).sort((x, y) => (y[2] - y[1]) - (x[2] - x[1]));
    if (moved.length) {
      const list = el('span', 'sub');
      for (const [s, a, b] of moved) list.append(colored('span', '', s + ' ' + a + ' → ' + b, b > a ? '#f3e9d2' : '#ff9a5a'));
      row.append(list);
    }
    return row;
  });
  return [el('p', 'note', tr('Item level jokaisen session lopussa, nykyisellä classilla. Viimeisin muutos ylimpänä.')), svg, ...rows];
}

// What a bag item would change if put on: the better of the places it fits, when it helps the hero's role.
// What putting it on would change, in each place it fits.
function swapGains(hero, id, map = hero.swap) {
  if (!hero.now) return [];
  const role = ROLE[hero.c] || 'damage', before = strength(hero.now, hero.c);
  return (map?.[id] || []).map(([place, after, lost, need]) => {
    const then = strength(after, hero.c);
    const gain = { out: (then.out / before.out - 1) * 100, tough: (then.tough / before.tough - 1) * 100 };
    return { place, gain, lost, need, role, main: role === 'tank' ? gain.tough : gain.out, side: role === 'tank' ? gain.out : gain.tough };
  }).sort((a, b) => a.lost - b.lost || b.main - a.main);
}
// Worth it only when the role gains, and gains more than the other side loses.
const upgrade = (hero, id, map) => swapGains(hero, id, map).find(u => u.main >= 0.5 && u.main + Math.min(u.side, 0) > 0) || null;
// The change in output and toughness, for the right edge of a bag row.
const effect = u => {
  const box = el('div', 'effect');
  for (const [label, v] of [[u.role === 'healer' ? 'parannus ' : 'vahinko ', u.gain.out], ['kestävyys ', u.gain.tough]])
    box.append(colored('b', '', tr(label) + percent(v), v >= 0.05 ? '#3fcf5a' : v <= -0.05 ? '#ff6b6b' : '#8d8274'));
  return box;
};
const gearTags = (rarity, place, level) => {
  const found = R.find(r => r[0] === rarity);
  return [...(found ? [colored('span', '', found[1], found[2])] : []), el('span', '', place), el('span', '', 'ilvl ' + level)];
};
// What the hero wears and what is in the bag as it is now. Closed until asked for, and one open at a time.
const capital = c => c.charAt(0).toUpperCase() + c.slice(1);
function bagSection(hero) {
  if (!hero || !hero.bag) return [];
  const better = new Map(hero.bag.map(i => [i[4], upgrade(hero, i[4])]).filter(([, u]) => u));
  const worn = GEAR.filter(s => hero.g[s]);
  const tabs = el('div', 'seg geartabs');
  for (const [key, label, count] of [['worn', 'Päällä', worn.length], ['bag', 'Bagissa', hero.bag.length]]) {
    const b = el('button', '', tr(label) + ' (' + count + ')');
    b.setAttribute('aria-pressed', state.gearList === key);
    b.onclick = () => { state.gearList = state.gearList === key ? '' : key; draw(); };
    tabs.append(b);
  }
  const out = [tabs];
  const now = [...better.values()].filter(u => !u.need).length;
  if (now) {
    const hint = el('p', 'note', tr('Bagissa on itemeitä, joiden statsit ovat roolillesi paremmat kuin päällä olevan: ') + now + '.');
    hint.style.color = '#3fcf5a';
    out.push(hint);
  }
  const item = (place, name, rarity, level, extra) => {
    const found = R.find(r => r[0] === rarity), card = el('div', 'item'), body = el('div'), meta = el('div', 'meta');
    if (found) meta.append(colored('span', '', found[1], found[2]));
    meta.append(el('span', '', 'ilvl ' + level), ...extra);
    body.append(colored('div', 'name', name, found ? found[2] : '#f3e9d2'), meta);
    card.append(el('span', 'slot', place), body);
    return [card, body];
  };
  const panel = el('div', 'gearlist');
  const heading = (text, count) => panel.append(el('h3', '', tr(text) + (count ? ' (' + count + ')' : '')));
  if (state.gearList === 'worn') {
    heading('Päällä olevat varusteet');
    for (const s of worn) {
      const [level, name, ench, , , rarity] = hero.g[s];
      panel.append(item(s, name, rarity, level, ench ? [el('span', '', tr('Enchantattu: ') + enchName(ench))] : [])[0]);
    }
    return [...out, panel];
  }
  if (state.gearList !== 'bag') return out;
  if (!hero.bag.length) return [...out, el('p', 'note', tr('Bagi on tyhjä.'))];
  const bagItem = ([level, name, rarity, slot, id, , , got, how, , enchAt, ench, set]) => {
    const extra = [];
    if (set) extra.push(colored('span', '', (set[0] === 'raid' ? tr('Raid-setti: ') : tr('Hero-setti: ')) + capital(set[1]), set[0] === 'raid' ? '#ffd76a' : '#ffb45a'));
    if (how === 'altar') extra.push(el('span', '', tr('Uhrauksesta: ') + when(got)));
    if (ench) extra.push(el('span', '', tr('Enchantattu: ') + enchName(ench) + (enchAt ? ' · ' + when(enchAt) : '')));
    const [card, body] = item(slot, name, rarity, level, extra), up = better.get(id), shown = up || swapGains(hero, id)[0];
    if (shown) {
      // The numbers and, for a hero in play that can wear it, a small button that copies the command.
      const side = el('div', 'side');
      side.append(effect(shown));
      if (!shown.need && !hero.off) {
        const command = '!wear ' + id + (shown.place.startsWith('ring') ? ' ' + shown.place.slice(-1) : ''), copy = el('button', 'wear', '!wear');
        copy.title = command;
        copy.setAttribute('aria-label', tr('Kopioi komento') + ': ' + command);
        copy.onclick = async () => {
          try { await navigator.clipboard.writeText(command); copy.textContent = '✓'; setTimeout(() => { copy.textContent = '!wear'; }, 1500); }
          catch { copy.replaceWith(el('p', 'note', command)); }
        };
        side.append(copy);
      }
      card.append(side);
    }
    if (!up) return card;
    const old = hero.g[up.place], change = el('div', 'change'), numbers = el('div', 'meta');
    change.append(el('div', 'old', tr('Vaihtaisi pois: ') + (old ? old[1] + ' · ilvl ' + old[0] : tr('tyhjä slotti')) + ' (' + up.place + ')'));
    // A worn set piece that the new item would take off, unless it is a piece of the same set.
    const off = old?.[6];
    if (off && !(set && set[0] === off[0] && set[1] === off[1])) {
      const n = GEAR.filter(s => hero.g[s]?.[6]?.[0] === off[0] && hero.g[s][6][1] === off[1]).length;
      change.append(colored('div', 'setoff', tr('Ottaa pois setin palan: ') + capital(off[1]) + ' (' + n + ' → ' + (n - 1) + tr(' päällä)'), '#ff9a2e'));
    }
    if (up.lost) numbers.append(colored('span', '', tr('Rikkoo setti-bonuksen'), '#ff9a2e'));
    if (old?.[2] && !ench) numbers.append(el('span', '', tr('Enchant jää vanhaan itemiin')));
    // Not yet wearable: the level it needs in place of the command.
    change.append(numbers, ...(up.need ? [el('b', '', tr('Vaatii levelin ') + up.need)] : []));
    body.append(change);
    card.classList.add('up');
    if (up.need) card.classList.add('locked');
    return card;
  };
  // Upgrades in a group of their own, the biggest first; the rest by rarity and level.
  const rank = key => R.findIndex(r => r[0] === key);
  const ups = hero.bag.filter(i => better.has(i[4])).sort((a, b) => !!better.get(a[4]).need - !!better.get(b[4]).need || better.get(b[4]).main - better.get(a[4]).main);
  const rest = hero.bag.filter(i => !better.has(i[4])).sort((a, b) => rank(b[2]) - rank(a[2]) || b[0] - a[0]);
  if (ups.length) {
    heading('Paremmat statsit kuin päällä', ups.length);
    panel.append(...ups.map(bagItem), el('p', 'note', tr('Listalla on tavarat, joilla roolisi päämittari (warrior ja paladin kestävyys, priest parannus, muut vahinko) paranee enemmän kuin toinen heikkenee. Arvio pelin statsikaavoilla, ei laske itemien tai settien erikoisefektejä.')));
  }
  if (rest.length) { heading(ups.length ? 'Muut bagissa' : 'Bagissa olevat', rest.length); panel.append(...rest.map(bagItem)); }
  return [...out, panel];
}
function dropsPart(name, list) {
  const items = list.filter(d => d.p === name);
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
  return [el('p', 'note', items.length + tr(' droppia valitulta ajalta')), rar,
    line(tr('Classit'), d => (CLASS[d.c] || [d.c])[0], 9), line(tr('Slotit'), d => d.s, 12), line(tr('Bossit'), d => d.f || tr('Muu'), 6),
    el('b', '', tr('Kehityskäyrä (korkein saatu ilvl, koko kausi)')), curve(name),
    el('h2', '', tr('Parhaat itemit')), ...best.slice(0, Math.max(2, Math.floor((innerHeight - 830) / 62))).map(dropRow)];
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
  const all = EV.altar.filter(a => inRange(a.t));
  const fresh = all.filter(a => a.t >= ALTAR_NEW), up = a => a.from && a.r !== a.from;
  const share = n => n + ' / ' + fresh.length + (fresh.length ? ' (' + Math.round(100 * n / fresh.length) + ' %)' : '');
  const total = el('div', 'row'), sums = el('span', 'sub');
  sums.append(el('span', '', all.length + tr(' uhrausta')), el('span', '', tr('Rarity nousi ') + share(fresh.filter(up).length)),
    colored('span', '', 'Corrupted ' + share(fresh.filter(a => a.cor).length), '#b8f02e'));
  total.append(sums);
  const corrupted = all.filter(a => a.cor && (!q || a.p.toLowerCase().includes(q))).reverse().map(a => {
    const row = el('div', 'row cor'), sub = el('span', 'sub');
    const rarity = R.find(r => r[0] === a.r);
    sub.append(el('span', '', a.p));
    if (rarity) sub.append(colored('span', '', rarity[1], rarity[2]));
    sub.append(el('span', '', 'ilvl ' + a.l), el('span', '', when(a.t)));
    const effect = el('span', 'sub', a.effect);
    row.append(colored('span', 'name', a.n, '#b8f02e'), sub, effect); return row;
  });
  const players = byPlayer(all).map(([name, items], i) => ({ name, items, pos: i + 1 }))
    .filter(r => !q || r.name.toLowerCase().includes(q)).map(r => {
      const parts = [], raised = r.items.filter(up).length, tainted = r.items.filter(a => a.cor).length;
      if (raised) parts.push(el('span', '', tr('Nousi ') + raised));
      if (tainted) parts.push(colored('span', '', 'Corrupted ' + tainted, '#b8f02e'));
      for (const [key, label, color] of R) {
        const n = r.items.filter(a => a.r === key).length;
        if (n) parts.push(colored('span', '', label + ' ' + n, color));
      }
      return statRow(r.pos, r.name, parts, r.items.length, tr('uhrausta'));
    });
  if (corrupted.length) {
    const toggle = el('button', 'share', (state.cor ? tr('Piilota Corrupted-itemit') : tr('Näytä Corrupted-itemit')) + ' (' + corrupted.length + ')');
    toggle.style.marginLeft = '0';
    toggle.onclick = () => { state.cor = !state.cor; draw(); };
    total.append(toggle);
  }
  return [total, ...(state.cor ? corrupted : []), ...players];
}
function enchantRows(q) {
  const all = EV.enchants.filter(x => inRange(x.t));
  const color = key => ({ minor: '#3d9bff', greater: '#b55cff', legendary: '#ff9a2e' })[(ENCH[key] || [])[1]] || '#d8c9a8';
  const counts = items => {
    const n = new Map();
    for (const x of items) n.set(x.e, (n.get(x.e) || 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).map(([k, v]) => colored('span', '', (ENCH[k] || [k])[0] + ' ' + v, color(k)));
  };
  const total = el('div', 'row'), sums = el('span', 'sub');
  sums.append(el('span', '', all.length + tr(' enchanttausta')), ...counts(all));
  total.append(sums);
  return [total, ...byPlayer(all).map(([name, items], i) => ({ name, items, pos: i + 1 }))
    .filter(r => !q || r.name.toLowerCase().includes(q))
    .map(r => statRow(r.pos, r.name, counts(r.items), r.items.length, tr('kpl')))];
}

// Cumulative drops of the five players with the most drops in the chosen time, one step per drop.
const LINES = ['#3987e5', '#008300', '#d55181', '#c98500', '#199e70'];
function race(list) {
  const top = byPlayer(list).slice(0, 5).map(x => x[0]);
  if (!top.length) return [el('p', 'note', tr('Ei droppeja valitulta ajalta.'))];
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
  const svg = node('svg', { class: 'curve', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': tr('Kärjen kertyneet dropit') });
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
  const tip = el('p', 'note', tr('Osoita käyrää nähdäksesi tilanteen.'));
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
  for (const d of list) { const k = d.f || tr('Muu'); if (!map.has(k)) map.set(k, []); map.get(k).push(d); }
  const share = items => items.filter(isTop).length / items.length;
  return [...map].filter(x => x[1].length >= heatMin(list)).sort((a, b) => share(b[1]) - share(a[1]) || b[1].length - a[1].length);
}
function heatmap(rows) {
  const table = el('table', 'heat'), head = el('tr'), first = el('th', '', tr('Lähde (dropit)'));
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
  const all = EV.duels.filter(d => inRange(d.t)), map = new Map();
  for (const d of all) d.p.forEach((name, side) => {
    const r = map.get(name) || { name, won: 0, lost: 0, against: new Map() };
    r[d.w === side ? 'won' : 'lost']++;
    const other = d.p[1 - side]; r.against.set(other, (r.against.get(other) || 0) + 1);
    map.set(name, r);
  });
  const total = el('div', 'row'), sums = el('span', 'sub');
  sums.append(el('span', '', all.length + tr(' duelia'))); total.append(sums);
  return [total, ...[...map.values()].sort((a, b) => b.won - a.won || a.lost - b.lost)
    .map((r, i) => ({ ...r, pos: i + 1 })).filter(r => !q || r.name.toLowerCase().includes(q)).map(r => {
      const rival = [...r.against].sort((a, b) => b[1] - a[1])[0];
      return statRow(r.pos, r.name, [el('span', '', tr('Voittoprosentti ') + Math.round(100 * r.won / (r.won + r.lost)) + ' %'),
        el('span', '', tr('Useimmin vastassa ') + rival[0] + ' (' + rival[1] + ')')], r.won + '–' + r.lost, '');
    })];
}
// Per second in world boss fights, with the season totals under the name.
const METRICS = { DPS: ['dmg', 'DPS'], Healing: ['heal', 'HPS'], 'Damage taken': ['taken', '/ s'] };
const big = n => n >= 1e6 ? (n / 1e6).toLocaleString(locale(), { maximumFractionDigits: 1 }) + tr(' milj.') : n.toLocaleString(locale());
// A world boss belongs to the session it was fought in; it may appear well before the first drop.
function bossShown(t) {
  if (state.range === 'Koko kausi') return true;
  if (state.range === 'Viimeiset 2 h') return inRange(t);
  const session = picked() || SESSIONS[SESSIONS.length - 1];
  return !!session && t >= session[0].t - 3 * 36e5 && t <= session[session.length - 1].t;
}
// What happened in the shown session, newest first: Uniques, broken season records, clear streaks, the first wipe and set progress.
function highlights() {
  const session = picked() || SESSIONS[SESSIONS.length - 1];
  if (!session) return [];
  const from = session[0].t - 18e5, to = session[session.length - 1].t + 18e5, past = D.filter(d => d.t < session[0].t);
  const events = [];
  const add = (t, icon, title, detail, player) => events.push({ t, icon, title, detail, player });
  const who = d => [colored('b', '', d.p, (CLASS[d.c] || [0, '#fff'])[1])];
  const item = d => colored('span', '', d.n, (R.find(r => r[0] === d.r) || R[0])[2]);

  session.filter(d => d.r === 'unique').forEach((d, i) =>
    add(d.t, '💎', tr(i ? 'Unique putosi' : 'Illan ensimmäinen Unique'), [...who(d), item(d)], d.p));

  // Records count only against earlier sessions, so the very first evening breaks none.
  if (past.length) {
    const top = Math.max(...past.map(d => d.l)), best = session.reduce((a, d) => d.l > a.l ? d : a);
    if (best.l > top) add(best.t, '🏅', tr('Uusi ennätys: korkein item level'), [...who(best), el('span', '', String(best.l))], best.p);
    const counts = new Map();
    for (const night of SESSIONS.filter(x => x[0].t < session[0].t)) {
      const n = new Map();
      for (const d of night) n.set(d.p, (n.get(d.p) || 0) + 1);
      for (const [p, v] of n) counts.set(p, Math.max(v, counts.get(p) || 0));
    }
    const most = Math.max(0, ...counts.values()), n = new Map();
    let holder = null;
    for (const d of session) {
      n.set(d.p, (n.get(d.p) || 0) + 1);
      if (n.get(d.p) > most && (!holder || n.get(d.p) > n.get(holder.d.p))) holder = { d: holder && holder.d.p === d.p ? holder.d : d };
    }
    if (holder) add(holder.d.t, '🏅', tr('Uusi ennätys: droppeja yhdessä sessiossa'), [...who(holder.d), el('span', '', n.get(holder.d.p) + ' ' + tr('droppia'))], holder.d.p);
  }

  // Every fifth clear in a row, and the first wipe of the night.
  let run = 0, wiped = false;
  for (const raid of EV.raids.filter(r => r.t >= from && r.t <= to).sort((a, b) => a.t - b.t)) {
    if (raid.ok === false) {
      if (!wiped) add(raid.t, '💀', tr('Illan ensimmäinen wipe'), [el('span', '', raid.name + (raid.room ? ' · ' + tr('huone ') + raid.room : ''))]);
      wiped = true; run = 0;
    } else if (raid.ok && ++run % 5 === 0) add(raid.t + raid.secs * 1000, '🏰', run + tr(' läpäisyä putkeen'), []);
  }

  // Four or more pieces of a raid set, reached tonight.
  const owned = new Map();
  for (const d of D) {
    if (d.t > to) break;
    if (!SETS[d.e]) continue;
    const key = d.p + '|' + d.e;
    if (!owned.has(key)) owned.set(key, new Set());
    const slots = owned.get(key), before = slots.size;
    slots.add(d.s);
    if (slots.size > before && slots.size >= 4 && d.t >= from)
      add(d.t, '🧩', SETS[d.e][0] + ' ' + slots.size + ' / ' + SLOTS.length, who(d), d.p);
  }
  return events.sort((a, b) => b.t - a.t);
}

let allHighlights = false;
function highlightRows() {
  const events = highlights(), more = $('morehighlights');
  more.hidden = events.length <= 3;
  more.textContent = allHighlights ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + events.length + ')';
  more.onclick = () => { allHighlights = !allHighlights; draw(); };
  if (!events.length) return [el('p', 'note', tr('Ei vielä kohokohtia.'))];
  return events.slice(0, allHighlights ? events.length : 3).map(e => {
    const row = el('div', 'row hl'), mid = el('div'), sub = el('span', 'sub');
    sub.append(...e.detail);
    mid.append(el('b', '', e.icon + ' ' + e.title), sub);
    row.append(el('span', 'pos', new Date(e.t).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })), mid);
    return e.player ? opens(row, e.player) : row;
  });
}

function combatRows(q) {
  const [key, unit] = METRICS[state.metric] || METRICS.DPS;
  const picker = el('div', 'seg'); picker.style.margin = '0 0 6px';
  buttons(picker, Object.keys(METRICS), 'metric');
  const whole = state.range === 'Koko kausi', least = whole ? 300 : 60;
  const by = el('div', 'seg'); by.style.margin = '0 0 6px';
  buttons(by, ['Pelaajat', 'Classit'], 'combatBy');
  if (state.combatBy === 'Classit') return [picker, by, ...classFights(key, unit, least)];
  if (state.cls) {
    const clear = el('button', '', (CLASS[state.cls] || [state.cls])[0] + ' ✕');
    clear.onclick = () => { state.cls = ''; state.all = false; draw(); };
    by.append(clear);
  }
  // Sum the world bosses of the chosen time for each hero.
  const sums = new Map(), season = new Map(EV.combat.map(r => [r.p, r]));
  for (const boss of EV.bosses.filter(b => bossShown(b.t))) {
    for (const [p, [dmg, heal, taken, secs, cls]] of Object.entries(boss.c)) {
      if (state.cls && cls !== state.cls) continue;
      const r = sums.get(p) || { p, dmg: 0, heal: 0, taken: 0, secs: 0 };
      r.dmg += dmg; r.heal += heal; r.taken += taken; r.secs += secs; sums.set(p, r);
    }
  }
  const rows = [...sums.values()].filter(r => r.secs >= least && r[key] > 0).sort((a, b) => b[key] / b.secs - a[key] / a.secs)
    .map((r, i) => ({ ...r, pos: i + 1 })).filter(r => !q || r.p.toLowerCase().includes(q)).map(r => {
      const parts = [el('span', '', tr('Bosseissa ') + big(r[key]))], all = season.get(r.p);
      if (!whole) parts.push(el('span', '', tr('Taisteluaikaa ') + Math.floor(r.secs / 60) + ':' + String(Math.round(r.secs % 60)).padStart(2, '0')));
      else if (all) parts.push(el('span', '', key === 'dmg' ? tr('Koko kausi ') + big(all.allDmg) : key === 'heal' ? tr('Koko kausi ') + big(all.allHeal) : tr('Kaatumisia koko kaudella ') + all.falls));
      const row = statRow(r.pos, r.p, parts, Math.round(r[key] / r.secs).toLocaleString(locale()), unit);
      // With one class picked, the name wears that class's colour.
      if (state.cls) row.querySelector('.name').style.color = (CLASS[state.cls] || [0, '#f3e9d2'])[1];
      return row;
    });
  if (!sums.size) {
    rows.push(el('p', 'note', tr('Valitulla ajalla ei ollut maailmanbossia.')));
    if (!whole) {
      const b = el('button', '', tr('Näytä koko kausi'));
      b.onclick = () => { state.range = 'Koko kausi'; state.all = false; draw(); };
      rows.push(b);
    }
  }
  return [picker, by, ...rows];
}

// Each class's rate over its heroes' fights; a row opens that class's players.
function classFights(key, unit, least) {
  const heroes = new Map();
  for (const boss of EV.bosses.filter(b => bossShown(b.t))) {
    for (const [p, [dmg, heal, taken, secs, cls]] of Object.entries(boss.c)) {
      const r = heroes.get(p + '|' + cls) || { p, cls, dmg: 0, heal: 0, taken: 0, secs: 0 };
      r.dmg += dmg; r.heal += heal; r.taken += taken; r.secs += secs; heroes.set(p + '|' + cls, r);
    }
  }
  const classes = new Map();
  for (const r of heroes.values()) {
    if (r.secs < least || !(r[key] > 0) || !CLASS[r.cls]) continue;
    const c = classes.get(r.cls) || { cls: r.cls, sum: 0, secs: 0, n: 0, best: null };
    c.sum += r[key]; c.secs += r.secs; c.n++;
    if (!c.best || r[key] / r.secs > c.best[key] / c.best.secs) c.best = r;
    classes.set(r.cls, c);
  }
  if (!classes.size) return [el('p', 'note', tr('Valitulla ajalla ei ollut maailmanbossia.'))];
  return [...classes.values()].sort((a, b) => b.sum / b.secs - a.sum / a.secs).map((c, i) => {
    const row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub');
    sub.append(el('span', '', tr('Pelaajia ') + c.n),
      el('span', '', tr('Paras: ') + c.best.p + ' ' + Math.round(c.best[key] / c.best.secs).toLocaleString(locale())));
    mid.append(colored('span', 'name', CLASS[c.cls][0], CLASS[c.cls][1]), sub);
    const num = el('div', 'num', Math.round(c.sum / c.secs).toLocaleString(locale()) + ' '); num.append(el('small', '', unit));
    row.append(el('span', 'pos', i + 1), mid, num);
    row.tabIndex = 0; row.setAttribute('role', 'button'); row.style.cursor = 'pointer';
    row.onclick = () => { state.cls = c.cls; state.combatBy = 'Pelaajat'; state.all = false; draw(); };
    row.onkeydown = e => { if (e.key === 'Enter') row.click(); };
    return row;
  });
}

// Gear slots in the game; the two ring slots take the same items. Pets and special items are left out.
const GEAR = ['weapon', 'head', 'shoulders', 'back', 'chest', 'gloves', 'belt', 'legs', 'ring1', 'ring2', 'trinket'];
// Item level as the game counts it: every worn item added up, plus what its enchant adds.
const ENCH_LEVELS = { minor: 2, greater: 3, legendary: 5 };
const itemLevel = h => Object.values(h.g).reduce((sum, [level, , ench]) =>
  sum + level + (ENCH_LEVELS[String(ENCH[ench]?.[1]).toLowerCase()] || 0), 0);
const TOP = { 'Item level': ['ilvl', 'ilvl'], 'Bossitapot': ['kills', 'bossia'], 'Level': ['level', 'level'],
  'Duelivoitot': ['duels', 'voittoa'], 'Raidivoitot': ['raids', 'raidia'] };
function heroRows(q) {
  const [key, unit] = TOP[state.topBy] || TOP['Item level'];
  const picker = el('div', 'seg'); picker.style.margin = '6px 0';
  buttons(picker, Object.keys(TOP), 'topBy');
  const rows = (EV.top || []).filter(x => x[key] > 0).sort((a, b) => b[key] - a[key] || b.ilvl - a.ilvl || a.p.localeCompare(b.p))
    .map((x, i) => ({ ...x, pos: i + 1 })).filter(x => !q || x.p.toLowerCase().includes(q)).map(x => {
      const [cls, level] = key === 'level' ? x.high : x.best;
      const parts = [el('span', '', (CLASS[cls] || [cls])[0]), el('span', '', 'level ' + level)];
      if (x.heroes > 1) parts.push(el('span', '', x.heroes + tr(' hahmoa')));
      const row = statRow(x.pos, x.p, parts, x[key].toLocaleString('fi-FI'), tr(unit));
      row.querySelector('.name').style.color = (CLASS[cls] || [, '#f3e9d2'])[1];
      // Every player here has a gear check, drops or not.
      const hero = EV.gear.find(h => h.p === x.p);
      if (!hero) return row;
      if (key === 'ilvl') row.querySelector('.sub').append(el('span', '', GEAR.filter(s => hero.g[s] && !hero.g[s][2]).length + tr(' itemiä ilman enchanttia')));
      return opens(row, x.p);
    });
  return [picker, ...rows];
}
// Enchants the realm knows that the hero's elementals pay for, each with the worn item it would improve most.
// The game takes enchant tiers Minor, Greater and Legendary, and weapon, armour or ring and trinket recipes.
const TIERS = { minor: [1, '#1eff00', 'Minor'], greater: [2, '#4aa3ff', 'Greater'], legendary: [3, '#ff8000', 'Legendary'] };
const ON = { weapon: ['weapon'], armor: ['head', 'shoulders', 'chest', 'legs', 'back', 'gloves', 'belt'], jewel: ['ring', 'trinket'] };
const FX = { crit: 'Crit', cdmg: 'Crit Damage', haste: 'Haste', speed: 'Speed', hit: 'Hit', armor: 'Armor', power: 'Power', main: 'main stat', hp: 'Health' };
const tierOf = id => TIERS[(ENCH[id] || [])[1]] || [0, '#d8c9a8', ''];
// Effects in the game's words. Main stat, power and speed are named after the hero's class.
function effects(fx, cls) {
  const stat = { warrior: 'Strength', paladin: 'Strength', shaman: 'Strength', hunter: 'Agility', rogue: 'Agility', druid: 'Agility' }[cls] || 'Intellect';
  const names = { main: stat, hp: 'Health', crit: 'Crit', cdmg: 'Crit Damage', power: stat === 'Intellect' ? 'Spell Power' : 'Attack Power',
    speed: stat === 'Intellect' ? 'Cast Speed' : 'Attack Speed', haste: 'Haste', hit: 'Hit', armor: 'Armour' };
  return Object.entries(fx).map(([k, v]) => '+' + v + '% ' + (names[k] || k)).join(', ');
}
const enchName = id => (ENCH[id] || [id])[0];
const elements = o => Object.entries(o).map(([k, n]) => n + ' ' + k[0].toUpperCase() + k.slice(1)).join(', ');
// Advice from facts only: what the item gains, and what paying for it takes away from a better enchant.
// The worn item an enchant would go on. Items with no enchant come first, then the highest item level; never one with
// an equal or better tier.
const targetFor = (hero, id, on) => GEAR.map(s => hero.g[s]).filter(x => x && ON[on].includes(x[4]) && tierOf(x[2])[0] < tierOf(id)[0])
  .sort((a, b) => !!a[2] - !!b[2] || b[0] - a[0])[0];
function advise(option, hero, known) {
  // A higher tier is worth saving for only if it fits a worn item and does more for the hero's role than this one.
  const own = outcome(hero, option);
  const beats = (id, on, fx) => {
    const target = targetFor(hero, id, on);
    if (!target) return false;
    const other = outcome(hero, { id, fx, target });
    return !own || !other || other.main > own.main + 0.05;
  };
  const rank = id => tierOf(id)[0];
  const left = k => (hero.elem[k] || 0) - (option.cost[k] || 0);
  const affords = (cost, have) => Object.entries(cost).every(([k, n]) => have(k) >= n);
  for (const [id, [on, fx, cost]] of known) {
    if (rank(id) <= rank(option.id) || !Object.keys(cost).some(k => option.cost[k]) || !beats(id, on, fx)) continue;
    const now = affords(cost, k => hero.elem[k] || 0);
    if (now && !affords(cost, left)) return [2, tr('Säästä'), tr('Tämän jälkeen et enää voi tehdä parempaa: ') + enchName(id)];
    const total = Object.values(cost).reduce((a, b) => a + b, 0);
    const got = Object.entries(cost).reduce((a, [k, n]) => a + Math.min(n, hero.elem[k] || 0), 0);
    // Spending only sets it back if what is left no longer covers its share of that element.
    const eats = Object.entries(cost).some(([k, n]) => option.cost[k] && left(k) < n);
    if (!now && eats && got * 4 >= total * 3) return [2, tr('Säästä'), tr('Vie aineksia paremmalta, josta sinulla on jo yli kolme neljäsosaa: ') + enchName(id)];
  }
  const worn = GEAR.filter(s => hero.g[s]).map(s => hero.g[s][0]).sort((a, b) => a - b);
  if (option.target[0] <= worn[2]) return [1, tr('Harkitse'), tr('Kohde on heikoimpia itemeitäsi. Jos vaihdat sen, enchant jää vanhaan.')];
  if (option.target[2]) return [1, tr('Harkitse'), tr('Korvaa vanhan enchantin, joten item level nousee vain erotuksen verran.')];
  return [0, tr('Kannattaa'), tr('Itemissä ei ole vielä enchantia.')];
}
// Order of the numbers in hero.now and hero.after.
const STATS = ['main', 'hp', 'crit', 'cdmg', 'haste', 'speed', 'power', 'armor', 'hit'];
const ROLE = { warrior: 'tank', paladin: 'tank', priest: 'healer' };
// A rough model of output and toughness. The raid rules are not public, so half of the output is assumed
// to come from skills (Haste) and half from automatic attacks (Attack or Cast Speed).
function strength(values, cls) {
  const v = Object.fromEntries(STATS.map((k, i) => [k, values[i]]));
  const caster = ['priest', 'mage', 'warlock'].includes(cls), crit = v.crit / 100;
  const autos = (1 + v.speed / 100) * (caster ? 1 : 1 + v.power / 100);
  const skills = (1 + v.haste / 100) * (caster ? 1 + v.power / 100 : 1);
  return {
    out: v.main * (1 + crit * (v.cdmg / 100 - 1)) * (autos + skills) / 2 * (1 + v.hit / 100),
    tough: v.hp / (1 - v.armor / 100),
  };
}
// What this enchant changes for this hero, and which of its effects a cap swallows.
function outcome(hero, option) {
  const after = hero.after?.[option.id]?.[option.target[3]];
  if (!hero.now || !after) return null;
  const old = option.target[2] ? RECIPES[option.target[2]]?.[1] || {} : {};
  const capped = Object.entries(option.fx).filter(([k, v]) => {
    const i = STATS.indexOf(k);
    return i > 1 && v - (old[k] || 0) - (after[i] - hero.now[i]) > 0.05;
  }).map(([k]) => k);
  const before = strength(hero.now, hero.c), then = strength(after, hero.c);
  const gain = { out: (then.out / before.out - 1) * 100, tough: (then.tough / before.tough - 1) * 100 };
  const changed = STATS.map((k, i) => ({ k, from: hero.now[i], to: after[i] })).filter(x => Math.abs(x.to - x.from) > 0.001);
  const role = ROLE[hero.c] || 'damage';
  return { gain, changed, capped, role, main: role === 'tank' ? gain.tough : gain.out };
}
const statName = (k, cls) => k === 'hp' ? 'Health' : effects({ [k]: 0 }, cls).replace('+0% ', '');
const percent = v => (v >= 0 ? '+' : '') + v.toFixed(1) + ' %';
function enchantNow(hero) {
  const start = ['emberglow', 'frostweave', 'vigor'];
  const known = Object.entries(RECIPES).filter(([id]) => start.includes(id) || EV.known.includes(id));
  const options = known
    .filter(([, [, , cost]]) => Object.entries(cost).every(([k, n]) => (hero.elem[k] || 0) >= n))
    .map(([id, [on, fx, cost]]) => {
      const target = targetFor(hero, id, on);
      return { id, fx, cost, target };
    }).filter(o => o.target).map(o => {
      const result = outcome(hero, o);
      let advice = advise(o, hero, known);
      if (result && !result.changed.length) advice = [3, tr('Älä tee'), tr('Vain item level nousee: statsit ovat jo ylärajalla.')];
      else if (result && result.main < 0.05 && advice[0] === 0) advice = [1, tr('Harkitse'), tr(result.role === 'tank' ? 'Classisi on tankki, eikä tämä lisää kestävyyttä.' : 'Ei juuri auta roolissasi.')];
      return { ...o, result, advice };
    }).sort((a, b) => a.advice[0] - b.advice[0] || (b.result?.main || 0) - (a.result?.main || 0) || tierOf(b.id)[0] - tierOf(a.id)[0]);
  const have = el('span', 'sub');
  for (const [k, n] of Object.entries(hero.elem).sort((a, b) => b[1] - a[1])) if (n) have.append(el('span', '', elements({ [k]: n })));
  const rows = options.map(o => {
    const [, color, tier] = tierOf(o.id), row = el('div', 'row'), sub = el('span', 'sub'), where = el('span', 'sub'), price = el('span', 'sub');
    const levels = ENCH_LEVELS[tier.toLowerCase()] || 0;
    const before = o.target[2] ? ENCH_LEVELS[tierOf(o.target[2])[2].toLowerCase()] || 0 : 0;
    const [verdict, word, why] = o.advice;
    sub.append(el('span', '', tier), el('span', '', effects(o.fx, hero.c)), el('b', '', '+' + (levels - before) + ' item level'));
    const place = GEAR.find(s => hero.g[s] === o.target), rarity = R.find(r => r[0] === o.target[5]);
    where.append(el('span', '', tr('Itemiin: ') + o.target[1]), el('b', '', place));
    if (rarity) where.append(colored('b', '', rarity[1], rarity[2]));
    where.append(el('span', '', 'ilvl ' + o.target[0] + (o.target[2] ? tr(' · korvaa ') + enchName(o.target[2]) : '')));
    where.style.color = '#f0cf7a';
    price.append(el('span', '', tr('Hinta: ') + elements(o.cost)),
      el('span', '', tr('Jää: ') + elements(Object.fromEntries(Object.entries(o.cost).map(([k, n]) => [k, (hero.elem[k] || 0) - n])))));
    const advice = el('span', 'sub');
    advice.append(colored('b', '', word, ['#3fcf5a', '#f0cf7a', '#ff9a2e', '#ff3b5c'][verdict]), el('span', '', why));
    const command = '!enchant ' + o.target[3] + ' ' + o.id, copy = el('button', '', tr('Kopioi komento'));
    copy.title = command;
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(command); copy.textContent = tr('Kopioitu'); }
      catch { copy.replaceWith(el('p', 'note', command)); }
    };
    const head = el('div', 'head'); head.append(colored('span', 'name', enchName(o.id), color), ...(hero.off ? [] : [copy]));
    row.append(head, sub, where, price);
    if (o.result) {
      const { gain, changed, capped, role } = o.result, stats = el('span', 'sub'), guess = el('span', 'sub');
      const round = v => Math.round(v * 10) / 10;
      for (const x of changed) stats.append(el('span', '', statName(x.k, hero.c) + ' ' + round(x.from) + ' → ' + round(x.to)));
      if (capped.length) stats.append(colored('span', '', tr('Yläraja vie hyödyn (osin tai kokonaan): ') + capped.map(k => statName(k, hero.c)).join(', '), '#ff9a2e'));
      guess.append(el('span', '', tr('Arvio (ei tarkka): ') + tr(role === 'healer' ? 'parannus ' : 'vahinko ') + percent(gain.out)),
        el('span', '', tr('kestävyys ') + percent(gain.tough)));
      row.append(stats, guess);
    }
    row.append(advice); return row;
  });
  const fit = Math.max(2, Math.floor((innerHeight - 450) / 160));
  const toggle = el('button', '', state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + rows.length + ')');
  toggle.onclick = () => { state.all = !state.all; draw(); };
  return [el('h2', '', tr('Enchanttaa nyt')),
    ...(hero.off ? [] : [el('p', 'note', tr('Näin teet: paina Kopioi komento, liitä Twitch-chattiin ja lähetä. Saman voi tehdä pelin hahmosivun enchant-pöydässä. Elementaalit kuluvat.'))]),
    have,
    el('p', 'note', rows.length ? tr('Jokainen vaihtoehto on laskettu erikseen: samoja elementaaleja ei voi käyttää kahdesti.') + ' ' + tr('Statsit on laskettu pelin omalla kaavalla; vahinko- ja kestävyysprosentit ovat arvioita.') : tr('Elementaalit eivät juuri nyt riitä mihinkään parannukseen.')),
    ...(state.all ? rows : rows.slice(0, fit)), ...(rows.length > fit ? [toggle] : [])];
}
// Which three items a hero could burn at once, for each rarity that has enough spares.
function sacrificeNow(hero) {
  const out = [el('h2', '', tr('Uhraa nyt')), el('p', 'note', tr('Kolme saman rarityn itemiä palaa ja tilalle tulee yksi satunnainen. 15 %: rarity nousee (enintään Mythic). 15 %: Corrupted. Ehdotuksissa ei ole puettua parempia, enchantattuja, Corrupted- tai tarinaitemeitä eikä settipaloja.'))];
  const rows = [];
  for (const [key, label, color] of R) {
    // Items the class cannot wear go first, then the weakest.
    const spares = (hero.bag || []).filter(i => i[2] === key && i[5]).sort((a, b) => a[6] - b[6] || a[0] - b[0]);
    if (spares.length < 3) continue;
    const three = spares.slice(0, 3), row = el('div', 'row'), head = el('b', '', label + ' · ' + spares.length + tr(' ylimääräistä'));
    head.style.color = color;
    const list = el('span', 'sub');
    for (const i of three) list.append(el('span', '', i[1] + ' (' + i[3] + ', ilvl ' + i[0] + (i[6] ? '' : tr(', ei classillesi')) + ')'));
    const command = '!sacrifice ' + three.map(i => i[4]).join(' '), copy = el('button', 'share', tr('Kopioi komento'));
    copy.style.marginLeft = '0';
    copy.title = command;
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(command); copy.textContent = tr('Kopioitu'); }
      catch { copy.replaceWith(el('p', 'note', command)); }
    };
    row.append(head, list, ...(hero.off ? [] : [copy])); rows.push(row);
  }
  if (!rows.length) return [...out, el('p', 'note', tr('Bagissa ei ole kolmea ylimääräistä saman rarityn itemiä.'))];
  return [...out, ...(hero.off ? [] : [el('p', 'note', tr('Tarkista itemit ennen lähettämistä: poltettuja ei saa takaisin. Jos vaihdat classia tai haluat pitää jonkin, älä käytä komentoa.'))]), ...rows];
}
// The shop's shelves for one hero: what each item would change, its price and whether the hero can buy it. Upgrades first.
function shopFor(hero) {
  const M = EV.market;
  if (!M?.now.length) return [el('p', 'note', tr('Kaupassa ei ole nyt mitään.'))];
  const age = Date.now() - M.at, out = [];
  const info = el('p', 'note', tr('Kaupan valikoima ') + when(M.at) + tr(' alkaen, vaihtuu ') + M.minutes + tr(' min välein. Sinulla on ') + hero.gold + tr(' kultaa.'));
  out.push(info);
  if (age > M.minutes * 60000) out.push(colored('p', 'note', tr('Valikoima on todennäköisesti jo vaihtunut. Tarkista pelin Shop-välilehti.'), '#ff9a2e'));
  const rows = M.now.map(i => {
    const fits = !i.classes || i.classes.includes(hero.c), up = fits && !i.sold ? upgrade(hero, i.id, hero.shopSwap) : null;
    return { i, fits, up, shown: up || (fits && !i.sold ? swapGains(hero, i.id, hero.shopSwap)[0] : null) };
  }).sort((a, b) => !!a.i.sold - !!b.i.sold || !!b.up - !!a.up || b.fits - a.fits);
  for (const { i, fits, up, shown } of rows) {
    const found = R.find(r => r[0] === i.rarity), card = el('div', 'item' + (up ? ' up' + (up.need ? ' locked' : '') : '')), body = el('div'), meta = el('div', 'meta');
    const key = i.key === null ? null : M.keys[i.key], locked = key && (hero.keys?.[i.key] ?? 0) < key[1], short = hero.gold < i.price;
    if (found) meta.append(colored('span', '', found[1], found[2]));
    meta.append(el('span', '', 'ilvl ' + i.ilvl), colored('span', '', i.price + tr(' kultaa'), short ? '#ff6b6b' : '#ffd76a'));
    if (i.sold) meta.append(el('span', '', tr('Myyty: ') + i.sold));
    else if (!fits) meta.append(el('span', '', tr('Ei sovi classillesi')));
    if (locked) meta.append(el('span', '', tr('Vaatii avaimen ') + key[0] + ' (' + Math.min(hero.keys?.[i.key] ?? 0, key[1]) + '/' + key[1] + ')'));
    if (up?.need) meta.append(el('span', '', tr('Vaatii levelin ') + up.need));
    body.append(colored('div', 'name', i.name, found ? found[2] : '#f3e9d2'), meta);
    if (up) { const old = hero.g[up.place]; body.append(colored('div', '', tr('Vaihtaisi pois: ') + (old ? old[1] + ' · ilvl ' + old[0] : tr('tyhjä slotti')), '#b9ad97')); }
    card.append(el('span', 'slot', i.slot), body);
    if (shown) {
      const side = el('div', 'side');
      side.append(effect(shown));
      if (!hero.off && !locked && !short) {
        const command = '!buy ' + i.id, copy = el('button', 'wear', '!buy');
        copy.title = command;
        copy.setAttribute('aria-label', tr('Kopioi komento') + ': ' + command);
        copy.onclick = async () => {
          try { await navigator.clipboard.writeText(command); copy.textContent = '✓'; setTimeout(() => { copy.textContent = '!buy'; }, 1500); }
          catch { copy.replaceWith(el('p', 'note', command)); }
        };
        side.append(copy);
      }
      card.append(side);
    }
    if (i.sold || !fits) card.style.opacity = '.55';
    out.push(card);
  }
  return out;
}
// Gold spent and earned per player, biggest spenders first.
function shopperRows(q) {
  const M = EV.market, map = new Map();
  const get = p => map.get(p) || map.set(p, { p, spent: 0, items: 0, earned: 0, sold: 0 }).get(p);
  for (const [t, p, kind, , gold] of M.trades) {
    if (!inRange(t)) continue;
    const r = get(p);
    if (kind === 'sell') { r.sold++; r.earned += gold; } else { r.items++; r.spent += gold; }
  }
  for (const w of M.boxes) if (inRange(w.t)) { const r = get(w.p); r.items++; r.spent += w.gold; }
  const rows = [...map.values()].sort((a, b) => b.spent - a.spent || b.earned - a.earned).map((r, n) => ({ ...r, pos: n + 1 }));
  const total = el('div', 'row'), sums = el('span', 'sub');
  sums.append(el('span', '', tr('Käytetty yhteensä ') + rows.reduce((s, r) => s + r.spent, 0) + tr(' kultaa')),
    el('span', '', tr('Saatu myymällä ') + rows.reduce((s, r) => s + r.earned, 0) + tr(' kultaa')));
  total.append(sums);
  return [total, ...rows.filter(r => !q || r.p.toLowerCase().includes(q)).map(r => {
    const hero = EV.gear.find(h => h.p === r.p);
    return statRow(r.pos, r.p, [el('span', '', tr('Ostoja ') + r.items), el('span', '', tr('Myyty ') + r.sold + tr(' kpl, +') + r.earned + tr(' kultaa')),
      ...(hero ? [el('span', '', tr('Kultaa nyt ') + hero.gold)] : [])], r.spent, tr('kultaa'));
  })];
}
// How much of what the shop offered was bought, by rarity, class and slot.
function salesRows() {
  const list = EV.market.offered.filter(i => inRange(i.t));
  if (!list.length) return [el('p', 'note', tr('Ei tietoja valitulta ajalta.'))];
  const share = (label, items, color) => {
    const sold = items.filter(i => i.p).length, row = bar(label, sold, items.length, color);
    row.lastChild.textContent = sold + ' / ' + items.length + ' · ' + Math.round(100 * sold / items.length) + ' %';
    row.classList.add('share-of');
    return row;
  };
  const slots = [...new Set(list.map(i => i.s))].map(s => [s, list.filter(i => i.s === s)]).sort((a, b) => b[1].length - a[1].length);
  return [share(tr('Kaikki'), list, '#f0cf7a'),
    el('h2', '', tr('Rarityn mukaan')), ...R.filter(([k]) => list.some(i => i.r === k)).map(([k, label, color]) => share(label, list.filter(i => i.r === k), color)),
    el('h2', '', tr('Classin mukaan')), el('p', 'note', tr('Kuinka moni classille sopivista itemeistä ostettiin (kuka tahansa).')),
    ...Object.entries(CLASS).map(([k, [label, color]]) => [label, list.filter(i => i.g.includes(k)), color]).filter(x => x[1].length).map(x => share(...x)),
    el('h2', '', tr('Slotin mukaan')), ...slots.map(([s, items]) => share(capital(s), items, '#f0cf7a'))];
}
// The quests of one day with each player's progress, or the season's count per player.
function questRows(q) {
  const Q = EV.quests, seg = el('div', 'seg');
  buttons(seg, ['Päivä', 'Koko kausi'], 'questBy');
  const out = [seg];
  if (!Q?.days.length) return [...out, el('p', 'note', tr('Ei tietoja valitulta ajalta.'))];
  const row = (pos, name, parts, value, unit) => statRow(pos, name, parts, value, unit);
  if (state.questBy === 'Koko kausi') {
    const full = new Map();
    for (const d of Q.days) for (const [p, n] of d.done) if (d.list.every(([, need], i) => n[i] >= need)) full.set(p, (full.get(p) || 0) + 1);
    const ranked = [...Q.total].sort((a, b) => b[1] - a[1] || (full.get(b[0]) || 0) - (full.get(a[0]) || 0) || a[0].localeCompare(b[0]));
    return [...out, ...ranked.map(([p, n], i) => [i + 1, p, n]).filter(([, p]) => !q || p.toLowerCase().includes(q))
      .map(([pos, p, n]) => row(pos, p, [el('span', '', tr('Täysiä päiviä (3/3) ') + (full.get(p) || 0))], n, tr('questia')))];
  }
  const day = Q.days.find(d => d.t === state.questDay) || Q.days[0];
  const pick = el('select');
  pick.setAttribute('aria-label', tr('Päivä'));
  pick.replaceChildren(...Q.days.map(d => {
    const option = el('option', '', new Date(d.t).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'numeric' }));
    option.value = d.t; return option;
  }));
  pick.value = day.t;
  pick.onchange = () => { state.questDay = +pick.value; state.all = false; draw(); };
  out.push(pick);
  const count = n => day.list.filter(([, need], i) => (n[i] || 0) >= need).length;
  day.list.forEach(([text, need], i) => out.push(el('p', 'note', (i + 1) + '. ' + text + ' – ' + day.done.filter(([, n]) => n[i] >= need).length + tr(' tehnyt'))));
  const ranked = [...day.done].sort((a, b) => count(b[1]) - count(a[1]) || a[0].localeCompare(b[0]));
  return [...out, ...ranked.map(([p, n], i) => [i + 1, p, n]).filter(([, p]) => !q || p.toLowerCase().includes(q)).map(([pos, p, n]) =>
    row(pos, p, day.list.map(([, need], i) => colored('span', '', (i + 1) + ': ' + (n[i] >= need ? '✓' : (n[i] || 0) + '/' + need), n[i] >= need ? '#7dd87d' : '#8d8274')), count(n) + '/' + day.list.length, ''))];
}
// Strength trial runs and what was won, or how each player has done in them.
function trialRows(q) {
  const T = EV.trials, seg = el('div', 'seg');
  buttons(seg, ['Kokeet', 'Pelaajat'], 'trialBy');
  if (!T?.runs.length) return [seg, el('p', 'note', tr('Ei tietoja valitulta ajalta.'))];
  const time = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  if (state.trialBy === 'Pelaajat') {
    const map = new Map(T.fought.map(([p, n]) => [p, { p, n, mvp: 0, wins: 0 }]));
    const get = p => map.get(p) || map.set(p, { p, n: 0, mvp: 0, wins: 0 }).get(p);
    for (const r of T.runs) { get(r.mvp).mvp++; get(r.p).wins++; }
    const ranked = [...map.values()].sort((a, b) => b.n - a.n || b.wins - a.wins || b.mvp - a.mvp || a.p.localeCompare(b.p)).map((r, i) => ({ ...r, pos: i + 1 }));
    return [seg, ...ranked.filter(r => !q || r.p.toLowerCase().includes(q)).map(r =>
      statRow(r.pos, r.p, [el('span', '', tr('Palkintoja ') + r.wins), el('span', '', 'MVP ' + r.mvp)], r.n, tr('koetta')))];
  }
  const best = Math.max(...T.runs.map(r => r.secs));
  return [seg, ...T.runs.filter(r => !q || r.p.toLowerCase().includes(q) || r.mvp.toLowerCase().includes(q)).map(r => {
    const found = R.find(x => x[0] === r.r), row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub'), win = el('span', 'sub'), who = el('span');
    who.append(opens(el('b', '', r.p), r.p));
    win.append(who, colored('span', '', r.n + (found ? ' (' + found[1] + ')' : ''), found ? found[2] : '#f3e9d2'));
    sub.append(el('span', '', when(r.t)), el('span', '', r.heroes + tr(' hahmoa')), el('span', '', tr('vahinko ') + big(r.dmg)), el('span', '', 'MVP ' + r.mvp));
    mid.append(win, sub);
    const num = el('div', 'num', time(r.secs) + ' '); num.append(el('small', '', 'Might ' + r.might));
    row.append(el('span', 'pos', r.secs === best ? '🏅' : '💪'), mid, num);
    return row;
  })];
}
// Who has not beaten which boss: by player, or by boss. A click on a row shows the list behind its number.
function slayRows(q) {
  const S = EV.slay, seg = el('div', 'seg');
  buttons(seg, ['Pelaajat', 'Bossit'], 'slayBy');
  if (!S?.bosses.length) return [seg, el('p', 'note', tr('Ei tietoja valitulta ajalta.'))];
  const byBoss = state.slayBy === 'Bossit', total = S.bosses.length;
  const list = byBoss
    ? S.bosses.map((name, i) => ({ name, missing: S.players.filter(([p, m]) => m.includes(i) && (!q || p.toLowerCase().includes(q))).map(([p]) => p) }))
        .sort((a, b) => b.missing.length - a.missing.length || a.name.localeCompare(b.name))
    : S.players.filter(([p]) => !q || p.toLowerCase().includes(q)).map(([name, m]) => ({ name, missing: m.map(i => S.bosses[i]) }))
        .sort((a, b) => !a.missing.length - !b.missing.length || a.missing.length - b.missing.length || a.name.localeCompare(b.name));
  return [seg, ...list.map((x, i) => {
    const key = state.slayBy + ':' + x.name, open = state.slayOpen === key || (!byBoss && q && list.length === 1);
    const row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub');
    mid.append(el('span', 'name', x.name), sub);
    if (!x.missing.length) sub.append(colored('span', '', tr(byBoss ? 'Kaikki ovat tappaneet' : 'Kaikki bossit tapettu'), '#7dd87d'));
    else if (open) for (const name of x.missing) sub.append(el('span', '', name));
    else sub.append(el('span', '', tr(byBoss ? 'Näytä keneltä puuttuu' : 'Näytä puuttuvat')));
    const num = el('div', 'num', (byBoss ? x.missing.length : total - x.missing.length) + ' ');
    num.append(el('small', '', byBoss ? tr('puuttuu') : '/ ' + total));
    row.append(el('span', 'pos', i + 1), mid, num);
    if (x.missing.length) {
      row.setAttribute('role', 'button'); row.tabIndex = 0; row.setAttribute('aria-expanded', !!open);
      row.onclick = () => { state.slayOpen = open ? '' : key; draw(); };
      row.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); row.click(); } };
    }
    return row;
  })];
}
// Mystery Box and auction wins over the whole season, newest first.
function auctionRows(q) {
  const M = EV.market;
  const all = [...M.boxes.map(w => ({ ...w, box: true })), ...M.trades.filter(x => x[2] === 'auction').map(([t, p, , n, gold]) => ({ t, p, n, gold, box: false }))].sort((a, b) => b.t - a.t);
  const out = [];
  for (const [isBox, title] of [[true, 'Mystery Box'], [false, 'Huutokaupat']]) {
    const list = all.filter(w => w.box === isBox);
    if (!list.length) continue;
    const sum = list.reduce((s, w) => s + w.gold, 0), sums = el('p', 'note', list.length + tr(' voittoa · keskihinta ') + Math.round(sum / list.length) + tr(' kultaa · kallein ') + Math.max(...list.map(w => w.gold)));
    const wins = byPlayer(list).slice(0, 5).map(([p, x]) => p + ' ' + x.length + ' (' + x.reduce((s, w) => s + w.gold, 0) + ' ' + tr('kultaa') + ')').join(', ');
    out.push(el('h2', '', tr(title)), sums);
    if (byPlayer(list)[0][1].length > 1) out.push(el('p', 'note', tr('Eniten voittoja: ') + wins));
    for (const w of list.filter(w => !q || w.p.toLowerCase().includes(q))) {
      const found = R.find(r => r[0] === w.r), row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub');
      const who = el('span'); who.append(opens(el('b', '', w.p), w.p));
      sub.append(who, el('span', '', when(w.t)), ...(isBox ? [el('span', '', w.bids + tr(' tarjousta')), el('span', '', 'ilvl ' + w.l)] : []));
      mid.append(colored('span', 'name', w.n, found ? found[2] : '#f3e9d2'), sub);
      const num = el('div', 'num', w.gold + ' '); num.append(el('small', '', tr('kultaa')));
      row.append(el('span', 'pos', isBox ? '🎁' : '🔨'), mid, num);
      out.push(row);
    }
  }
  return out;
}
// The hero picked in the gear check when it is not the one in play; the pick belongs to one player.
function other() {
  const [player, cls] = state.alt.split('|');
  if (player !== state.player) return null;
  const hero = EV.gear.find(h => h.p === player)?.others.find(h => h.c === cls);
  return hero ? { ...hero, off: true } : null;
}
// The hero as the game draws it, moving unless the viewer asks for less motion.
function portrait(hero) {
  const art = window.ChatRaidArt, d = hero.art;
  if (!art || !d) return [];
  const cv = el('canvas', 'portrait'); cv.width = 300; cv.height = 380; cv.setAttribute('aria-hidden', 'true');
  const mount = d.mounts?.includes(d.mount) ? art.MOUNTS[d.mount] : null, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shown = false;
  const paint = ts => {
    if (shown && !cv.isConnected) return;
    shown = shown || cv.isConnected;
    try { art.paintHero(cv, d, ts, mount); } catch { cv.remove(); return; }
    if (!still) requestAnimationFrame(paint);
  };
  requestAnimationFrame(paint);
  return [cv];
}
function checkView(name, list) {
  const main = EV.gear.find(h => h.p === name), hero = other() || main;
  const back = el('button', '', tr('← Takaisin'));
  back.onclick = () => { Object.assign(state, { player: '', view: state.from || state.view, from: '' }); draw(); };
  if (!hero) return [back, shareButton(), el('p', 'note', tr('Hahmon varusteita ei löydy datasta.')), ...dropsPart(name, list)];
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
    sub.append(el('span', '', hero.g[s] ? hero.g[s][1] + ' · ilvl ' + level(s) : tr('Tyhjä slotti')));
    const top = [...sources].sort((a, b) => b[1].n - a[1].n || b[1].best - a[1].best).slice(0, 3);
    for (const [source, x] of top) where.append(el('span', '', source + ': ' + x.n + tr(' kpl, max ilvl ') + x.best));
    if (!top.length) where.append(el('span', '', tr('Parempaa ei ole vielä nähty dropeissa.')));
    where.style.color = '#f0cf7a';
    row.append(el('b', '', s), sub, where); return row;
  });
  const bare = GEAR.filter(s => hero.g[s] && !hero.g[s][2]);
  // One part at a time, picked from the buttons.
  const picker = el('div', 'seg parts'); picker.style.margin = '8px 0';
  buttons(picker, ['Dropit', 'Enchanttaa nyt', 'Heikoimmat slotit', 'Uhraa nyt', 'Kehitys', 'Mountit', 'Kauppa'], 'heroTab');
  const part = state.heroTab === 'Dropit' ? dropsPart(name, list)
    : state.heroTab === 'Mountit' ? mountGoals(hero)
    : state.heroTab === 'Kauppa' ? shopFor(hero)
    : state.heroTab === 'Kehitys' ? progress(hero)
    : state.heroTab === 'Uhraa nyt' ? sacrificeNow(hero).slice(1)
    : state.heroTab === 'Heikoimmat slotit' ? [...rows, el('h2', '', tr('Ilman enchanttia')), el('p', 'note', bare.length ? bare.join(', ') : tr('Kaikissa on enchant.'))]
    : enchantNow(hero).slice(1);
  const box = el('div', 'part'); box.append(...part);
  const setList = (hero.sets || []).map(x => {
    const box = el('div', 'set'), sub = el('span', 'sub'), color = x.kind === 'raid' ? '#ffd76a' : '#ffb45a';
    for (const [slot, where] of x.pieces) {
      const text = slot + ': ' + (where === 'worn' ? tr('päällä') : where === 'bag' ? tr('bagissa') : tr('puuttuu'));
      sub.append(colored('span', '', text, where === 'worn' ? '#7dd87d' : where === 'bag' ? '#f3e9d2' : '#8d8274'));
    }
    box.append(colored('b', '', (x.kind === 'raid' ? tr('Raid-setti: ') : tr('Hero-setti: ')) + capital(x.id) + ' ' + x.have + '/' + x.of, color), sub);
    const on = x.pieces.filter(([, where]) => where === 'worn').length, next = (x.kind === 'raid' ? [2, 4, 6] : [2, 4]).find(n => n > on);
    if (next) box.append(el('div', 'setinfo', tr('Seuraava bonus: ') + next + tr(' palaa päällä (nyt ') + on + ')'));
    for (const [slot, where] of x.pieces) {
      if (where) continue;
      const seen = new Map();
      for (const d of D) if (d.s === slot && (x.kind === 'raid' ? d.e : d.ls) === x.id) {
        const from = d.f || tr('Muu'); seen.set(from, (seen.get(from) || 0) + 1);
      }
      const list = [...seen].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([from, n]) => from + ' (' + n + ')').join(', ');
      box.append(el('div', 'setinfo', slot + ': ' + (list ? tr('tippunut: ') + list : tr('ei vielä nähty dropeissa'))));
    }
    return box;
  });
  const heroes = [];
  if (main.others.length) {
    const tabs = el('div', 'seg'); tabs.style.margin = '8px 0';
    for (const h of [main, ...[...main.others].sort((a, b) => itemLevel(b) - itemLevel(a))]) {
      const b = el('button', '', (CLASS[h.c] || [h.c])[0] + ' · ' + itemLevel(h) + (h === main ? ' · ' + tr('käytössä') : ''));
      b.setAttribute('aria-pressed', h.c === hero.c);
      b.onclick = () => { state.alt = h === main ? '' : name + '|' + h.c; state.all = false; draw(); };
      tabs.append(b);
    }
    heroes.push(tabs);
  }
  if (hero.off) heroes.push(el('p', 'note', tr('Komennot näkyvät vain käytössä olevalla hahmolla. Vaihda ensin tähän hahmoon pelissä.')));
  // Sets on the left, the hero on the right; on a narrow screen the hero comes first.
  const top = el('div', 'herotop'), facts = el('div');
  facts.append(...setList);
  top.append(facts, ...portrait(hero));
  const actions = el('div'); actions.append(back, shareButton());
  return [actions, ...heroes, top, ...bagSection(hero), picker, box];
}
function mapRows() {
  const map = new Map();
  const get = name => { if (!map.has(name)) map.set(name, { name, votes: 0, runs: 0, items: [] }); return map.get(name); };
  for (const v of EV.votes) if (inRange(v.t)) get(v.m).votes++;
  EV.chosen.forEach((c, i) => {
    if (!inRange(c.t)) return;
    const end = Math.min(EV.chosen[i + 1] ? EV.chosen[i + 1].t : Infinity, c.t + 20 * 6e4);
    const r = get(c.m); r.runs++; r.items.push(...D.filter(d => d.t > c.t && d.t <= end));
  });
  return [...map.values()].sort((a, b) => b.votes - a.votes || b.runs - a.runs).map((r, i) => {
    const row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub'), loot = el('span', 'sub');
    sub.append(el('span', '', tr('Valittu ') + r.runs + tr(' kertaa')));
    if (r.items.length) sub.append(el('span', '', r.items.length + tr(' droppia, ilvl ') + Math.min(...r.items.map(d => d.l)) + '–' + Math.max(...r.items.map(d => d.l))));
    for (const [key, label, color] of R) {
      const n = r.items.filter(d => d.r === key).length;
      if (n) loot.append(colored('span', '', label + ' ' + Math.round(100 * n / r.items.length) + ' %', color));
    }
    mid.append(el('span', 'name', r.name), sub, loot);
    const num = el('div', 'num', r.votes + ' '); num.append(el('small', '', tr('ääntä')));
    row.append(el('span', 'pos', i + 1), mid, num); return row;
  });
}

// What each class or player got in raids, against an equal share for everyone who took part.
function fairness() {
  const known = new Map(EV.gear.map(h => [h.p, h.c]));
  const byClass = new Map(), byPlayer = new Map();
  const add = (map, key, expected, got, cls) => {
    const r = map.get(key) || { name: key, cls, expected: 0, got: 0, raids: 0 };
    r.expected += expected; r.got += got; r.raids++; map.set(key, r);
  };
  // Most items fit only some classes, so each drop is shared among the participants who could use it.
  let raids = 0, total = 0;
  for (const raid of EV.raids) {
    if (!inRange(raid.t)) continue;
    const who = new Set(raid.who), drops = D.filter(d => d.t > raid.t && d.t <= raid.end && who.has(d.p));
    if (!drops.length) continue;
    raids++; total += drops.length;
    const members = [...who].map(name => {
      const mine = drops.filter(d => d.p === name);
      return { name, mine: mine.length, cls: mine.length ? mine[0].c : known.get(name), expected: 0 };
    });
    for (const d of drops) {
      const able = members.filter(m => d.g.includes(m.cls));
      for (const m of able) m.expected += 1 / able.length;
    }
    for (const m of members) {
      add(byPlayer, m.name, m.expected, m.mine, m.cls);
      add(byClass, m.cls, m.expected, m.mine, m.cls);
    }
  }
  return { raids, total, classes: [...byClass.values()], players: [...byPlayer.values()] };
}
// Chance alone moves a count by about the square root of the expected one; two of those is a clear difference.
function verdict(r) {
  if (r.expected < 10) return ['Liian vähän dataa', '#a8997a'];
  const z = (r.got - r.expected) / Math.sqrt(r.expected);
  if (z >= 2) return ['Selvästi odotettua enemmän', '#ff9a2e'];
  if (z <= -2) return ['Selvästi odotettua vähemmän', '#3d9bff'];
  return ['Normaalia tuuria', '#3fcf5a'];
}
const className = key => (CLASS[key] || [key || '?'])[0];
function fairRows(q) {
  const f = fairness(), players = state.fair === 'Pelaajat';
  const picker = el('div', 'seg'); picker.style.margin = '0 0 6px';
  buttons(picker, ['Classit', 'Pelaajat'], 'fair');
  const info = el('p', 'note', f.raids + tr(' raidia, ') + f.total + tr(' droppia'));
  const rows = (players ? f.players : f.classes).sort((a, b) => b.got - a.got || b.expected - a.expected)
    .map((r, i) => ({ ...r, pos: i + 1 })).filter(r => !q || r.name && String(r.name).toLowerCase().includes(q)).map(r => {
      const [word, color] = verdict(r), row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub');
      sub.append(colored('span', '', tr(word), color), el('span', '', (players ? tr('Raideja ') : tr('Osallistumisia ')) + r.raids));
      mid.append(colored('span', 'name', players ? r.name : className(r.cls), (CLASS[r.cls] || [0, '#f3e9d2'])[1]), sub);
      const num = el('div', 'num', r.got + ' '); num.append(el('small', '', '/ ' + r.expected.toFixed(1)));
      row.append(el('span', 'pos', r.pos), mid, num);
      return players ? opens(row, r.name) : row;
    });
  return [picker, info, ...(rows.length ? rows : [el('p', 'note', tr('Ei raideja valitulta ajalta.'))])];
}

// Clears and wipes, per raid or per player.
// Season records. A tie stays with whoever set the mark first; 'Uusi' marks one set in the latest session.
function recordRows() {
  const latest = SESSIONS.length ? SESSIONS[SESSIONS.length - 1][0].t : Infinity;
  const day = t => new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'numeric' });
  const rows = [];
  const add = (title, holder, cls, value, unit, detail, setAt) => {
    const row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub');
    const head = el('span', 'sub', tr(title));
    if (setAt >= latest) head.append(' ', colored('b', '', tr('Uusi'), '#f0cf7a'));
    sub.append(...detail);
    mid.append(head, colored('span', 'name', holder || tr('Porukka yhdessä'), holder ? (CLASS[cls] || [0, '#fff'])[1] : '#f3e9d2'), sub);
    const num = el('div', 'num', value + ' '); num.append(el('small', '', unit));
    row.append(el('span', 'pos', '🏅'), mid, num);
    rows.push(holder ? opens(row, holder) : row);
  };
  const itemText = d => [colored('span', '', d.n, (R.find(r => r[0] === d.r) || R[0])[2]), el('span', '', d.f + ' · ' + day(d.t))];
  const first = (list, key) => list.reduce((best, x) => !best || key(x) > key(best) ? x : best, null);
  const level = first(D, d => d.l);
  if (level) add('Korkein item level', level.p, level.c, level.l, 'ilvl', itemText(level), level.t);
  const nights = [];
  for (const session of SESSIONS) {
    const n = new Map();
    for (const d of session) {
      const r = n.get(d.p) || { p: d.p, c: d.c, n: 0, top: 0, t: session[0].t };
      r.n++; r.top += isTop(d); r.c = d.c; n.set(d.p, r);
    }
    nights.push(...n.values());
  }
  const night = first(nights, x => x.n);
  if (night) add('Eniten droppeja yhdessä sessiossa', night.p, night.c, night.n, tr('droppia'), [el('span', '', day(night.t))], night.t);
  const rare = first(nights, x => x.top);
  if (rare && rare.top) add('Eniten Mythic/Unique yhdessä sessiossa', rare.p, rare.c, rare.top, tr('kpl'), [el('span', '', day(rare.t))], rare.t);
  const raids = [...EV.raids].sort((a, b) => a.t - b.t), seen = new Map();
  for (const raid of raids) for (const p of raid.who) seen.set(p, (seen.get(p) || 0) + 1);
  const regular = first([...seen], x => x[1]);
  if (regular) {
    const own = D.filter(d => d.p === regular[0]);
    add('Eniten raideja', regular[0], own.length ? own[own.length - 1].c : '', regular[1], tr('raidia'), [el('span', '', tr('Koko kausi'))], 0);
  }
  // A wipe or a break of 3 hours ends a clear streak; a raid with no known result changes nothing.
  let run = 0, streak = null, previous = 0;
  for (const raid of raids) {
    if (previous && raid.t - previous > 3 * 36e5) run = 0;
    previous = raid.t;
    if (raid.ok === false) run = 0;
    if (!raid.ok) continue;
    run++;
    if (!streak || run > streak.n) streak = { n: run, t: raid.t };
  }
  if (streak) add('Pisin läpäisyputki', '', '', streak.n, tr('raidia'), [el('span', '', day(streak.t))], streak.t);
  const hauls = raids.map(raid => ({ raid, n: D.filter(d => d.t > raid.t && d.t <= raid.end && raid.who.includes(d.p)).length }));
  const haul = first(hauls, x => x.n);
  if (haul && haul.n) add('Eniten droppeja yhdessä raidissa', '', '', haul.n, tr('droppia'), [el('span', '', haul.raid.name + ' · ' + day(haul.raid.t))], haul.raid.t);
  // Who got all six pieces of each raid set first; until someone does, who has come closest.
  for (const [id, [word]] of Object.entries(SETS)) {
    // The same pieces as on the Sets tab: what players have, not only what the drop log shows.
    const holders = (EV.owned || []).filter(o => o.set === id);
    const winner = first(holders.filter(o => o.full), o => -o.full);
    const best = winner || first(holders, o => o.slots.length * 1e13 - o.at);
    if (!best) continue;
    const closest = { p: best.p, c: best.c, n: winner ? SLOTS.length : best.slots.length, t: winner ? winner.full : best.at };
    add(word + tr(winner ? ': ensimmäinen täysi setti' : ': lähimpänä täyttä settiä'), closest.p, closest.c, closest.n + ' / ' + SLOTS.length, tr('osaa'),
      [el('span', '', day(closest.t))], winner ? winner.t : 0);
  }
  return rows;
}

function raidRows(q) {
  const players = state.raidBy === 'Pelaajat', map = new Map();
  const picker = el('div', 'seg'); picker.style.margin = '0 0 6px';
  buttons(picker, ['Raidit', 'Pelaajat'], 'raidBy');
  const list = EV.raids.filter(r => inRange(r.t));
  for (const raid of list) {
    const drops = D.filter(d => d.t > raid.t && d.t <= raid.end && raid.who.includes(d.p));
    for (const name of players ? raid.who : [raid.name]) {
      const r = map.get(name) || { name, tries: 0, clears: 0, wipes: 0, secs: 0, drops: 0, rooms: {} };
      r.tries++;
      r.drops += players ? drops.filter(d => d.p === name).length : drops.length;
      if (raid.ok) { r.clears++; r.secs += raid.secs; }
      if (raid.ok === false) {
        const at = (raid.boss ? raid.boss + ', ' : '') + tr('huone ') + raid.room;
        r.wipes++; r.rooms[at] = (r.rooms[at] || 0) + 1;
      }
      map.set(name, r);
    }
  }
  const clock = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  const rows = [...map.values()].sort((a, b) => b.tries - a.tries || b.clears - a.clears)
    .map((r, i) => ({ ...r, pos: i + 1 })).filter(r => !players || !q || r.name.toLowerCase().includes(q)).map(r => {
      const row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub');
      sub.append(colored('span', '', tr('Wipet ') + r.wipes, r.wipes ? '#ff3b5c' : '#3fcf5a'),
        el('span', '', tr('Droppeja/raidi ') + (r.drops / r.tries).toFixed(1)));
      if (!players && r.clears) sub.append(el('span', '', tr('Läpäisy keskimäärin ') + clock(r.secs / r.clears)));
      if (!players && r.wipes) sub.append(el('span', '', tr('Wipet: ') +
        Object.entries(r.rooms).map(([at, n]) => at + ' (' + n + '×)').join(' · ')));
      mid.append(colored('span', 'name', r.name, '#f3e9d2'), sub);
      const num = el('div', 'num', r.clears + ' '); num.append(el('small', '', '/ ' + r.tries));
      row.append(el('span', 'pos', r.pos), mid, num);
      return players ? opens(row, r.name) : row;
    });
  const info = el('p', 'note', list.length + tr(' raidia, ') + list.filter(r => r.ok).length + tr(' läpi, ') +
    list.filter(r => r.ok === false).length + tr(' wipea · luku = läpäisyt / yritykset'));
  return [picker, info, ...(rows.length ? rows : [el('p', 'note', tr('Ei raideja valitulta ajalta.'))])];
}

// Who owns and rides which mount.
function mountRows(q) {
  const players = state.mountBy === 'Pelaajat';
  const picker = el('div', 'seg'); picker.style.margin = '0 0 6px';
  buttons(picker, ['Mountit', 'Pelaajat'], 'mountBy');
  const owners = EV.mounts.filter(m => m.own.length);
  const line = (pos, name, parts, value, unit) => {
    const row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub');
    sub.append(...parts); mid.append(colored('span', 'name', name, '#f3e9d2'), sub);
    const num = el('div', 'num', value + ' '); num.append(el('small', '', unit));
    row.append(el('span', 'pos', pos), mid, num);
    return row;
  };
  const rows = players
    ? [...owners].sort((a, b) => b.own.length - a.own.length || a.p.localeCompare(b.p)).map((m, i) => ({ ...m, pos: i + 1 }))
      .filter(m => !q || m.p.toLowerCase().includes(q)).map(m => {
        const row = line(m.pos, m.p, [el('span', '', m.own.map(id => (MOUNTS[id] || [id])[0]).join(' · ')),
          el('span', '', tr('Ratsastaa: ') + (m.ride ? (MOUNTS[m.ride] || [m.ride])[0] : '–'))], m.own.length, '/ ' + Object.keys(MOUNTS).length);
        return D.some(d => d.p === m.p) ? opens(row, m.p) : row;
      })
    : Object.entries(MOUNTS).map(([id, [name, cost, boss, goal, bonus]]) => ({ name, cost, boss, goal, bonus,
      own: owners.filter(m => m.own.includes(id)).length, ride: EV.mounts.filter(m => m.ride === id).length }))
      .sort((a, b) => b.own - a.own || b.ride - a.ride).map((m, i) => line(i + 1, m.name, [
        el('span', '', m.boss ? tr('Droppaa: ') + m.boss : m.goal ? tr('Saavutus: ') + m.goal : m.cost + tr(' kultaa')),
        el('span', '', m.bonus),
        el('span', '', tr('Ratsastaa nyt: ') + m.ride),
      ], m.own, tr('omistajaa')));
  const info = el('p', 'note', owners.length + ' / ' + EV.mounts.length + tr(' pelaajalla on mountti'));
  return [picker, info, ...rows];
}

// Each raid's bosses in the order they are met.
const RAID_BOSSES = {
  'The Hall of Legends': ['MysteryRat', 'iqipi', 'nepijau'],
  'Harrowfield Farm': ['Gristlesnout', 'Harrowjack'],
  'The Cathedral of Vaelmont': ['Mother Candelaine', 'Maestro Dirgemont', 'Precentor Mallis', "Vael'Sorrow"],
  'Wyrmhollow Keep': ['Vorgrim', 'Ruukar', 'Dravaxis'],
  'Vintermoor Manor': ['Ma Hobbs', 'Mr. Thistlewick', 'Lord Vintermoor'],
};
function sourceRow(name, items) {
  const row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub');
  for (const [key, label, color] of R) {
    const n = items.filter(d => d.r === key).length;
    if (n) sub.append(colored('span', '', label + ' ' + n, color));
  }
  mid.append(colored('span', 'name', name, '#f3e9d2'), sub);
  const num = el('div', 'num', items.length + ' '); num.append(el('small', '', tr('droppia')));
  row.append(el('span', 'pos', ''), mid, num);
  return row;
}
// Drops by boss, each raid's bosses together; every other source is behind the button.
function bossRows(list) {
  const map = new Map();
  for (const d of list) { const k = d.f || tr('Muu'); if (!map.has(k)) map.set(k, []); map.get(k).push(d); }
  const rows = [];
  for (const [raid, bosses] of Object.entries(RAID_BOSSES)) {
    const got = bosses.filter(b => map.has(b));
    rows.push(el('h2', '', raid + ' · ' + got.reduce((n, b) => n + map.get(b).length, 0) + ' ' + tr('droppia')));
    for (const b of got) { rows.push(sourceRow(b, map.get(b))); map.delete(b); }
    if (!got.length) rows.push(el('p', 'note', tr('Ei raidattu valitulla ajalla.')));
  }
  const others = [...map].sort((a, b) => b[1].length - a[1].length);
  return { rows, others: others.length ? [el('h2', '', tr('Muut lähteet')), ...others.map(([name, items]) => sourceRow(name, items))] : [] };
}

// How old the built page is. The schedule runs every 10 minutes but is often late.
function showAge() {
  const min = Math.floor((Date.now() - BUILT) / 6e4), stale = min >= 30;
  const ago = min < 1 ? tr('juuri nyt') : min < 60 ? min + tr(' min sitten') : Math.floor(min / 60) + ' h ' + (min % 60) + tr(' min sitten');
  $('age').textContent = tr('Päivitetty ') + ago + (stale ? tr(' – data voi olla vanhentunutta') : '');
  $('age').className = stale ? 'stale' : '';
}
setInterval(showAge, 30000);
function draw() {
  document.body.classList.toggle('solo', ['🧭 Hahmo', '🐎 Mountit', '🏰 Raidit', '💥 DPS', '🤺 Duelit', '🗺️ Mapit', '🛍️ Ostajat', '📦 Myynti', '🎁 Huutokaupat', '📜 Questit', '💪 Voimakoe', '☠️ Bossitapot'].includes(state.view));
  // These two do not use the time filter.
  if (state.player) state.view = '🧭 Hahmo';
  document.body.classList.toggle('notime', ['🧭 Hahmo', '🐎 Mountit', '🏅 Ennätykset', '🎁 Huutokaupat', '📜 Questit', '💪 Voimakoe', '☠️ Bossitapot'].includes(state.view) && !(state.player && state.heroTab === 'Dropit'));
  document.body.classList.toggle('check', state.view === '🧭 Hahmo' && !!state.player);
  language();
  showAge();
  try { sessionStorage.setItem('crh3', JSON.stringify(state)); } catch {}
  setHash();
  recap();
  if (!VIEWS[state.view]) state.view = '🏆 Pelaajat';
  navigation();
  if (state.range === '' && !picked()) state.range = 'Viime sessio';
  buttons($('ranges'), Object.keys(RANGES), 'range');
  sessionPicker();
  const list = D.filter(d => inRange(d.t));
  const q = state.who.trim().toLowerCase();
  $('info').textContent = tr('Epävirallinen · ') + list.length + tr(' droppia') + (list.length ? ' · ' + when(list[0].t) + ' – ' + when(list[list.length - 1].t) : '');

  const [title, keyOf, note] = VIEWS[state.view];
  $('heading').textContent = tr(title);
  // **text** in a note is shown in bold.
  $('note').replaceChildren(...tr(note || '').split('**').map((part, i) => i % 2 ? el('b', '', part) : document.createTextNode(part)));
  if (state.player && state.view === '🧭 Hahmo') {
    $('heading').textContent = state.player;
    const cls = CLASS[(other() || EV.gear.find(h => h.p === state.player))?.c];
    if (cls) $('heading').append(' · ', colored('span', '', cls[0], cls[1]));
    const shown = other() || EV.gear.find(h => h.p === state.player);
    if (shown) $('heading').append(' · ', el('span', '', 'Item level ' + itemLevel(shown)));
    if (shown?.seen) $('heading').append(el('span', 'seen', tr('Nähty viimeksi: ') + when(shown.seen)));
    $('note').textContent = '';
    $('list').replaceChildren(...checkView(state.player, list));
    $('more').hidden = true;
  } else if (state.view === '🔥 Uhraus' || state.view === '✨ Enchantit') {
    const rows = state.view === '🔥 Uhraus' ? altarRows(q) : enchantRows(q);
    // Opened Corrupted items do not take room from the players.
    const n = Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 66) / 66)) + rows.filter(r => r.classList.contains('cor')).length;
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + byPlayer((state.view === '🔥 Uhraus' ? EV.altar : EV.enchants).filter(x => inRange(x.t) && x.p.toLowerCase().includes(q))).length + tr(' pelaajaa)');
  } else if (['🛍️ Ostajat', '📦 Myynti', '🎁 Huutokaupat'].includes(state.view)) {
    const rows = state.view === '🛍️ Ostajat' ? shopperRows(q) : state.view === '📦 Myynti' ? salesRows() : auctionRows(q);
    const n = state.view === '📦 Myynti' ? rows.length : Math.max(6, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 110) / 52));
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + rows.filter(r => r.classList.contains('row')).length + ')';
  } else if (state.view === '📜 Questit') {
    const rows = questRows(q), head = rows.findIndex(r => r.classList.contains('row'));
    const n = head < 0 ? rows.length : head + Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 200) / 52));
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + (rows.length - head) + tr(' pelaajaa)');
  } else if (state.view === '💪 Voimakoe') {
    const rows = trialRows(q), n = 1 + Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 110) / 52));
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + (rows.length - 1) + ')';
  } else if (state.view === '☠️ Bossitapot') {
    const rows = slayRows(q), n = 1 + Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 110) / 52));
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + (rows.length - 1) + ')';
  } else if (state.view === '📊 Chartit') {
    const rows = heatRows(list);
    $('list').replaceChildren(...race(list), el('h2', '', tr('Mistä harvinaiset tulevat')),
      el('p', 'note', tr('Rarityn osuus lähteen dropeista (Uncommon ja Rare jätetty pois). Vähintään ') + heatMin(list) + tr(' droppia, järjestys: Mythic + Unique.')));
    const n = Math.max(4, Math.floor((innerHeight - $('list').getBoundingClientRect().bottom - 90) / 24));
    $('list').append(heatmap(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + rows.length + ')';
  } else if (state.view === '🤺 Duelit' || state.view === '💥 DPS') {
    const rows = state.view === '💥 DPS' ? combatRows(q) : duelRows(q);
    const n = state.view === '💥 DPS' && state.combatBy === 'Classit' ? rows.length : Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 126) / 52));
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + rows.filter(r => r.classList.contains('row')).length + tr(' pelaajaa)');
  } else if (state.view === '🧭 Hahmo' || state.view === '🗺️ Mapit') {
    const all = state.view === '🧭 Hahmo' ? heroRows(q) : mapRows();
    const picker = state.view === '🧭 Hahmo' ? all.slice(0, 1) : [], rows = all.slice(picker.length);
    const n = Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - (state.view === '🧭 Hahmo' ? 110 : 66)) / (state.view === '🧭 Hahmo' ? 52 : 72)));
    $('list').replaceChildren(...picker, ...(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + rows.length + ')';
  } else if (state.view === '⚖️ Reiluus') {
    const rows = fairRows(q), head = 2;
    const n = head + Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 150) / 52));
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + (rows.length - head) + ')';
  } else if (state.view === '🏰 Raidit') {
    const rows = raidRows(q), head = 2;
    const n = head + Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 110) / 52));
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + (rows.length - head) + ')';
  } else if (state.view === '🐎 Mountit') {
    const rows = mountRows(q), head = 2;
    const n = head + Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 110) / 52));
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + (rows.length - head) + ')';
  } else if (state.view === '🐉 Bossit') {
    const { rows, others } = bossRows(list);
    $('list').replaceChildren(...rows, ...(state.all ? others : []));
    $('more').hidden = !others.length;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Muut lähteet (') + (others.length - 1) + ')';
  } else if (state.view === '🏅 Ennätykset') {
    $('list').replaceChildren(...recordRows());
    $('more').hidden = true;
  } else if (state.view === '🧩 Setit') {
    const rows = setRows(q);
    const n = Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 66) / 60));
    $('list').replaceChildren(...(state.all ? rows : rows.slice(0, n)).map(setRow));
    $('more').hidden = rows.length <= n;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + rows.length + ')';
  } else if (!keyOf) {
    const rare = list.filter(d => (d.r === 'unique' || d.e || d.s === 'pet') && (!q || d.p.toLowerCase().includes(q))).reverse();
    const n = Math.max(4, Math.floor((innerHeight - $('list').getBoundingClientRect().top - 66) / 62));
    $('list').replaceChildren(...(state.all ? rare : rare.slice(0, n)).map(dropRow));
    $('more').hidden = rare.length <= n;
    $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + rare.length + ')';
  } else {
  const map = new Map();
  for (const d of list) { const k = keyOf(d); if (!map.has(k)) map.set(k, []); map.get(k).push(d); }
  const rolls = state.view === '🎲 Rollit', luck = state.view === '🍀 Onni';
  const players = rolls || luck || state.view === '🏆 Pelaajat';
  const bossShare = state.view === '📈 Mythic %', repeats = state.view === '🔁 Toistot';
  let ranked = [...map].map(([name, items]) => {
    const r = { name, items, score: items.length, value: items.length, unit: tr('droppia') };
    if (rolls) {
      const v = items.filter(d => d.o).map(d => d.o);
      r.score = v.length < 10 ? null : v.reduce((x, y) => x + y, 0) / v.length;
      if (r.score !== null) Object.assign(r, { value: r.score.toFixed(1), unit: tr('ka.'), extra: [tr('Paras ') + Math.max(...v), v.length + tr(' rollia')] });
    }
    if (luck) {
      const n = items.filter(isTop).length, lastTop = items.map(isTop).lastIndexOf(true);
      r.score = items.length < 10 ? null : n / items.length;
      if (r.score !== null) Object.assign(r, { value: Math.round(100 * r.score), unit: '%', extra: [n + ' / ' + items.length + tr(' droppia'),
        lastTop < 0 ? tr('ei yhtään Mythicia') : (items.length - 1 - lastTop) + tr(' droppia viimeisimmän jälkeen')] });
    }
    if (bossShare) {
      const n = items.filter(isTop).length;
      r.score = items.length < 10 ? null : n / items.length;
      if (r.score !== null) Object.assign(r, { value: Math.round(100 * r.score), unit: '%', extra: [n + ' / ' + items.length + tr(' droppia')] });
    }
    if (repeats) {
      const [player, item] = name.split('\\n');
      r.score = items.length < 2 ? null : items.length;
      Object.assign(r, { name: item, player, unit: '×', extra: [player, R.find(x => x[0] === items[0].r)[1]] });
    }
    return r;
  }).filter(r => r.score !== null).sort((a, b) => b.score - a.score || b.items.length - a.items.length || betterLoot(a.items, b.items));
  // The unlucky end counts from the bottom: the same share over more drops is worse luck.
  const unlucky = (rolls || luck) && state.end === 'Epäonnisimmat';
  if (unlucky) ranked.sort((a, b) => a.score - b.score || b.items.length - a.items.length || betterLoot(b.items, a.items));
  ranked.forEach((r, i) => { r.pos = i + 1; });
  // Each class's and armour group's share of the drops; pets are left out of the armour groups' shares.
  const armour = state.view === '🛡️ Armor-ryhmät';
  if (armour || state.view === '⚔️ Classit') {
    const counted = list.filter(d => !armour || d.s !== 'pet').length;
    for (const r of ranked) if (counted && !(armour && r.name === tr('Petit'))) r.share = (100 * r.items.length / counted).toFixed(1) + ' %';
  }
  if ((players || repeats) && q) ranked = ranked.filter(r => (r.player || r.name).toLowerCase().includes(q));
  const fit = Math.max(5, Math.floor((innerHeight - $('list').getBoundingClientRect().top - (rolls || luck ? 110 : 66)) / 60));
  const ends = el('div', 'seg parts'); ends.style.margin = '8px 0';
  if (rolls || luck) buttons(ends, ['Onnekkaimmat', 'Epäonnisimmat'], 'end');
  $('list').replaceChildren(...(rolls || luck ? [ends] : []), ...(state.all ? ranked : ranked.slice(0, fit)).map(r => {
    const row = el('div', 'row rank'), mid = el('div'), sub = el('span', 'sub');
    const cls = players || repeats ? CLASS[r.items[r.items.length - 1].c] : Object.values(CLASS).find(c => c[0] === r.name);
    if (r.extra) for (const text of r.extra) sub.append(el('span', '', text));
    else for (const [key, label, color] of R) {
      const n = r.items.filter(d => d.r === key).length;
      if (n) sub.append(colored('span', '', label + ' ' + n, color));
    }
    mid.append(colored('span', 'name', r.name, cls ? cls[1] : '#f3e9d2'), sub);
    const num = el('div', 'num', r.value + ' '); num.append(el('small', '', r.unit + (r.share ? ' · ' + r.share : '')));
    row.append(el('span', 'pos', r.pos), mid, num);
    // A player's row opens that player's own view.
    const player = r.player || (players ? r.name : '');
    return player ? opens(row, player) : row;
  }));
  $('more').hidden = ranked.length <= fit;
  $('more').textContent = state.all ? tr('Näytä vähemmän') : tr('Näytä kaikki (') + ranked.length + ')';
  // A short session can leave a list with a minimum number of drops empty; say why.
  if (!ranked.length && !q) {
    const few = rolls || luck || bossShare;
    $('list').append(el('p', 'note', tr(few ? 'Valitulta ajalta kenelläkään ei ole vielä 10 droppia.' : 'Ei droppeja valitulta ajalta.')));
    const whole = Object.keys(RANGES)[0];
    if (state.range !== whole) {
      const b = el('button', '', tr('Näytä koko kausi'));
      b.onclick = () => { state.range = whole; state.all = false; draw(); };
      $('list').append(b);
    }
  }
  }

  const recent = list.filter(d => state.player ? d.p === state.player : !q || d.p.toLowerCase().includes(q)).slice(-Math.max(3, Math.min(10, Math.floor((innerHeight - 370) / 68)))).reverse();
  $('latest').replaceChildren(...recent.map(dropRow));
  $('highlights').replaceChildren(...highlightRows());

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
    col.title = when(h * 36e5) + ': ' + items.length + tr(' droppia') + ', ' + n + ' Mythic/Unique';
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
$('session').onchange = e => {
  Object.assign(state, e.target.value ? { range: '', session: Number(e.target.value) } : { range: 'Viime sessio' }, { all: false });
  draw();
};
$('who').value = state.who;
$('who').oninput = e => { state.who = e.target.value; state.player = ''; draw(); };
addEventListener('resize', draw);
draw();
// Reload to pick up the rebuilt file, except in the Claude artifact, which is a fixed snapshot.
if (!inClaude) setTimeout(() => {
  try { sessionStorage.setItem('crh-auto', '1'); } catch {}
  location.reload();
}, 60000);
</script></body></html>`;

writeFileSync('stats.html', html);
console.log(`stats.html written (${rows.length} drops)`);
