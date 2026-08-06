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

## Adding your own template

Drop a new YAML file in `src/presets/` following the shape of the existing ones (`id`, `name`, `description`, `entityTypes`, `relationshipTypes`), then register it in `src/lib/presets.ts`. It will show up in the "New board" template picker automatically.

## Stack

React + TypeScript + Vite, [@xyflow/react](https://reactflow.dev/) for the canvas, Zustand (with localStorage persistence) for state, Tailwind CSS v4 for styling, js-yaml for preset parsing.

## Getting started

```bash
npm install
npm run dev
```
