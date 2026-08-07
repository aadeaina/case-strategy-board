# Case Board

A configurable strategy board for mapping entities and how they relate — the same visual language as a detective's "murder board" (suspects, evidence, connections), generalized so any team can repurpose it for their own domain.

Each board has its own entity types and relationship types — a sales war room and a writers' room can coexist with completely different vocabularies, side by side.

## Features

- **Board view** — infinite canvas, draggable entity cards, drag-to-connect with a relationship-labeling modal
- **Timeline view** — the same entities laid out chronologically, grouped by date
- **Inspector panel** — edit any entity or connection, including type-specific custom fields
- **Fully configurable, per board** — define your own entity types (name, color, icon, custom fields) and relationship types (name, color, dashed/solid, directional) from the settings panel; nothing is hardcoded
- **Templates** — six starter presets defined in YAML (`src/presets/*.yaml`): Investigation Board, Product Discovery, Account-Based Sales War Room, Incident Postmortem, Program & Dependency Risk Map, and Writers' Room Story Bible. Pick one when creating a board, or start blank
- **Attribution metadata** — every entity/connection is stamped with the creating user and timestamp
- **Board export/import** — a board (with its entities, connections, and type config) round-trips to JSON
- **Light/dark theme**
- **Extract from text** — paste a report or transcript and get candidate entities/connections proposed from plain pattern matching (names, dates, amounts, addresses, co-occurrence). Zero network calls, zero API key; you review and map every suggestion to your board's actual types before anything is added
- **Live collaboration (opt-in, self-hosted)** — point two or more browsers at the same [`server/sync-server.mjs`](server/sync-server.mjs) and a board's entities/connections sync in real time, with presence badges and a highlight ring showing what teammates have selected. No third-party service — you run the relay yourself (`npm run server`, or via Docker)

## Self-hosting

```bash
docker compose up --build
```

This starts two containers: the app (static build, served on `:4173`) and the sync relay (`:1234`). Open the app, then in **Settings → Preferences** turn on **Live collaboration** and point it at `ws://localhost:1234` (or wherever you exposed the sync-server container). Board state in the relay lives in memory for the life of the process — set `YPERSISTENCE` to a mounted volume path (and add `y-leveldb` as a dependency) if you want it to survive restarts.

Without Docker:

```bash
npm run build && npm run serve:dist   # the app, on :4173
npm run server                        # the sync relay, on :1234
```

## Adding your own template

Drop a new YAML file in `src/presets/` following the shape of the existing ones (`id`, `name`, `description`, `entityTypes`, `relationshipTypes`), then register it in `src/lib/presets.ts`. It will show up in the "New board" template picker automatically.

## Stack

React + TypeScript + Vite, [@xyflow/react](https://reactflow.dev/) for the canvas, Zustand (with localStorage persistence) for state, Tailwind CSS v4 for styling, js-yaml for preset parsing.

## Getting started

```bash
npm install
npm run dev
```
