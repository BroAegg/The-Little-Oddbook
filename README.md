# The Little Oddbook

A cozy, tactile **Scrapbook & Junk Journal** web game built with **React + TypeScript + Vite + Tailwind CSS + Zustand**.

## Features

- **Open Spiral Notebook:** Cream pages with rounded page-boundary clipping and 13 metallic double-wire spiral rings rendered on top of glued layers.
- **Angled Bookmark Tabs & Slide-Out Drawer:** 4 left-edge bookmark tabs (`Paper`, `Marker`, `Tape`, `Inventory`) with 6 procedural SVG paper patterns (*Lavender Plaid*, *Sage & Blush Stripes*, *Navy Checkerboard*, *Crimson Polka Dots*, *Midnight Stars*, *Buttercup Gingham*).
- **2D Polygon Geometry Engine:**
  - **Crop:** Movable, resizable, freely rotatable dashed marquee using Sutherland–Hodgman convex polygon clipping.
  - **Cut (Scissors):** Adjustable straight dashed cut line that splits paper polygons into 2 independent nudged pieces, plus a bottom-left coral **Trash** drop corner.
  - **Glue (3-Step Tactile Flow):** Select paper → apply translucent wet glue strokes with an angled glue bottle cursor → settle to 100% solid clipped cleanly underneath the spiral rings.
- **Cozy Polish & Extensibility:** Multi-page spreads, Undo/Redo, procedural Web Audio SFX with mute toggle, `Clear page`, and an async `JournalStorageAdapter` (`src/services/journalStorage.ts`) ready for Vercel deployment and future Supabase migration.

## Getting Started

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
```
