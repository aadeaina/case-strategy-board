# Case Board

A configurable investigation strategy board — the kind of "murder board" detectives use to map suspects, locations, evidence, and events, and how they connect.

## Features

- **Board view** — infinite canvas, draggable entity cards, drag-to-connect with a relationship-labeling modal
- **Timeline view** — the same entities laid out chronologically, grouped by date
- **Inspector panel** — edit any entity or connection, including type-specific custom fields
- **Fully configurable** — define your own entity types (name, color, icon, custom fields) and relationship types (name, color, dashed/solid, directional) from the settings panel; nothing is hardcoded
- **Chain-of-custody metadata** — every entity/connection is stamped with the creating officer and timestamp
- **Case export/import** — a case (with its entities and connections) round-trips to JSON
- **Light/dark theme**

## Stack

React + TypeScript + Vite, [@xyflow/react](https://reactflow.dev/) for the canvas, Zustand (with localStorage persistence) for state, Tailwind CSS v4 for styling.

## Getting started

```bash
npm install
npm run dev
```
