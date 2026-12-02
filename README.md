# A Long Road — GTA VI 100% Map, Checklist & Fastest Route

**Live Site:** [https://pescovisck.github.io/ALongRoad/](https://pescovisck.github.io/ALongRoad/)

**A Long Road** is an interactive map of Leonida for *Grand Theft Auto VI* combined with a **step-by-step "Fastest Route to 100%"** planner, ordered Easter egg walkthroughs, and an official weight-matched 100% completion checklist.

## Features

- **8-Phase Fastest Route to 100%**: Guided roadmap from `0%` to `100%` (Story & Passive Habits -> Robberies & Fencing -> Ocean & Kenton's Treasures -> Aerial Sweep for Fast Stunts -> 4 Combined Regional Ground Sweeps -> Racing & Drones -> Sports, Shooting Ranges & Bret's Hunts -> Final Cleanup).
- **Secrets & Ordered Easter Eggs**: Dedicated Secrets tab preserving exact multi-step puzzle order (e.g., *Vice City Portal — Malibu Club & Kent Paul*, *Ghost Ship & Cursed Knife*, keypad/lever/time cues in the HUD) plus bonus collectible routes.
- **TSP Shortest-Path & Smart Quota Optimizer**: Automatically skips remote outliers for partial requirements (e.g., 50/91 Stick Ups, 100/125 Cocaine Flamingos, 90/100 Basketball Hoops, 30/34 deduplicated Magazines/Books, the 15 smallest Collectible Card Sets, and 202 Under the Bridges + Knife Flights + Base Jumps before Stunt Jumps) and plots Nearest-Neighbor + 2-Opt routes directly on the map.
- **4 Combined Regional Ground Sweeps**: Knock out Cards, Flamingos, Hoops, WAiNK spots, Magazines/Books, and Styles in one shortest loop per region instead of crisscrossing Leonida 6 times.
- **Floating Step Navigator HUD**: Shows stop number, remaining distance, compass bearing, location hint, clickable lightbox screenshot preview, and keyboard shortcuts (`Space` to complete & advance, `Left`/`Right` arrows to step).
- **Quick Search (`Ctrl+K` / `⌘K`)**: Instant command palette to jump to any marker, ordered Easter egg, checklist route, or map layer toggle.
- **Weight-Matched 100% Checklist**: Tracks Story (`50%`, 108 missions across Chapters 1–5), Tasks & Robberies (`27%`), Exploration & Activities (`20%`), and Discovery (`3%`) in browser `localStorage`, with JSON backup export/import.
- **Full Interactive Explore Mode**: Day/Night Leonida PMTiles map, instant search, category toggles, personal pins, custom route start points, and optional lazy loading for 398 vehicle spawn categories.

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Credits & References

This project builds upon two fantastic community resources:

- **[Grand Theft Auto VI - Interactive Map by Jean Ropke](https://jeanropke.github.io/GTAVIMap/)** — Inspiration for the interactive map layout and source of the publicly reusable Leonida marker datasets, icons, and map tile assets (loaded at runtime per their stated data usage notice; this repository's source code is written independently from scratch).
- **[GTA 6 100% Completion Guide & Interactive Checklist by GTABase](https://www.gtabase.com/articles/gta-6/gta-6-100-completion-guide-interactive-checklist)** — Reference for all official 100% completion requirements, category percentage weights, mission list, and time-saving tips.
- **Rockstar Games** — *Grand Theft Auto VI* and Leonida map imagery.
