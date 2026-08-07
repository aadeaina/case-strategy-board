import { useStore } from '../../lib/store';

export interface TourStep {
  id: string;
  title: string;
  body: string;
  target: string | null; // data-tour anchor, or null for a centered card
  placement: 'right' | 'left' | 'bottom' | 'bottom-left' | 'center';
  onEnter?: () => void;
  onExit?: () => void;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to Case Board',
    body: "This is a configurable strategy board — map entities and how they relate, the same visual language as a detective's board, but usable for any kind of relationship mapping. This quick tour covers the basics in under a minute.",
    target: null,
    placement: 'center',
    onEnter: () => useStore.setState({ sidebarCollapsed: false }),
  },
  {
    id: 'boards',
    title: 'Boards',
    body: 'Everything lives inside a board. Each board has its own entity types and relationship types, so a sales war room and a writers’ room can coexist with completely different vocabularies. Click the + to start a new one from a template.',
    target: 'tour-boards',
    placement: 'right',
  },
  {
    id: 'palette',
    title: 'Add entities',
    body: 'These are the entity types configured for the current board. Click any of them to drop a new card onto the canvas.',
    target: 'tour-palette',
    placement: 'right',
  },
  {
    id: 'canvas',
    title: 'The canvas',
    body: 'Drag cards anywhere. To link two of them, drag from the small dot on a card’s edge to another card — you’ll be asked to label the relationship before it’s added.',
    target: null,
    placement: 'center',
  },
  {
    id: 'inspector',
    title: 'Inspector',
    body: 'Click any card or connection to edit its details here — including who logged it and when, for an audit trail.',
    target: 'tour-inspector',
    placement: 'left',
    onEnter: () => {
      const s = useStore.getState();
      const first = s.entities.find((e) => e.caseId === s.activeCaseId);
      if (first) s.selectEntity(first.id);
    },
    onExit: () => useStore.getState().selectEntity(null),
  },
  {
    id: 'views',
    title: 'Board & Timeline',
    body: 'Switch to Timeline to see the same entities laid out chronologically instead of spatially — useful once things have dates attached.',
    target: 'tour-view-toggle',
    placement: 'bottom',
  },
  {
    id: 'more',
    title: 'Extract, export, import',
    body: 'Paste a report or transcript here and get candidate entities proposed automatically — no API key, nothing leaves your browser. This menu also holds board export/import.',
    target: 'tour-more',
    placement: 'bottom-left',
  },
  {
    id: 'settings',
    title: 'Configure the board',
    body: 'Nothing here is hardcoded — define your own entity types (name, color, icon, custom fields) and relationship types from this panel.',
    target: 'tour-settings',
    placement: 'bottom-left',
  },
  {
    id: 'done',
    title: "You're set",
    body: 'That’s the whole app. Reopen this tour anytime from the ? button in the toolbar.',
    target: null,
    placement: 'center',
  },
];
