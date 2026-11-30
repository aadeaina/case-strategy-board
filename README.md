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

## AI assistant (optional)

Open it with **Assistant** in the toolbar or **⌘K / Ctrl+K**.

- **Ask** a question about the board. The answer highlights the entities and connections it relied on and cites passages from the board's sources.
- **Review board** for missing connections, likely duplicates, gaps and contradictions. Nothing changes until you accept it, and accepted links start as *suspected*.
- **Briefing** opens a printable page (save as PDF from the print dialog) with the timeline, connections by confidence and every entity. With AI on, it adds a summary, key findings, open questions and next steps.
- **Extract from text** (in the ⋮ menu) proposes entities and connections in the board's own types, each with the passage that supports it.

Every quote the model returns is checked against the source text, and quotes not found word for word are flagged. **Sources** (⋮ menu) hold the documents behind a board; entities and connections can cite them, and the assistant retrieves the most relevant passages for each question.

The browser talks to a small relay that holds the model credentials:

```bash
npm run ai-server   # :8787, proxied at /api/ai by the dev server
```

Pick the provider in **Settings → Preferences**:

- **Claude** uses `claude-opus-5-5` and needs `ANTHROPIC_API_KEY` set where the relay runs. Override the model with `CLAUDE_MODEL`.
- **Local (Ollama)** uses any model your Ollama has pulled. Set `OLLAMA_URL` if it isn't at `http://localhost:11434`.

## Board tools

Above the canvas: **Focus** dims everything beyond one or two links of the selected entity. **Path** shows how two entities connect. **Filter** narrows by type, connection confidence, date range or whether an AI suggestion added it, and saves the result as a named view. **Tidy layout** arranges the board left to right and can be undone for 10 seconds. **Frame** adds a labelled frame, and entities inside move with it.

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
