# chat-raid-stats

Unofficial drop statistics for the Twitch chat game
[Chat Raiders](https://github.com/taxfree007/chat-raid-heroes).

The data comes from the git history of the game's `chat-raid-data` branch.
Altar sacrifices come from the game log, enchants from the heroes' items, and duels and world boss fight numbers from their own fields, collected over the same history.
A GitHub Actions workflow rebuilds the page about every 10 minutes and deploys it to GitHub Pages
(enable it under Settings > Pages > Source: "GitHub Actions").

Run locally (git and Node 18+):

```sh
node track-drops.mjs && node build-stats.mjs   # writes stats.html
node build-all.mjs                               # writes site/: every season, as deployed
```
