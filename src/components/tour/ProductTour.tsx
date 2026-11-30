import { useEffect, useRef, useState, useLayoutEffect } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { TOUR_STEPS } from './steps';

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 8;
const SETTLE_MS = 260; // matches the app's own width/selection transitions

function measure(target: string | null): Rect | null {
  if (!target) return null;
  const el = document.querySelector(`[data-tour="${target}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 };
}

export function ProductTour({ onFinish }: { onFinish: () => void }) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const step = TOUR_STEPS[index];
  const lastActionAt = useRef(0);

  useLayoutEffect(() => {
    step.onEnter?.();
    const t = setTimeout(() => setRect(measure(step.target)), step.onEnter ? SETTLE_MS : 0);
    return () => {
      clearTimeout(t);
      step.onExit?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => {
    const onResize = () => setRect(measure(step.target));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [step.target]);

  const go = (dir: 1 | -1) => {
    const now = Date.now();
    if (now - lastActionAt.current < 500) return; // guards against double-dispatched clicks
    lastActionAt.current = now;
    const next = index + dir;
    if (next < 0) return;
    if (next >= TOUR_STEPS.length) {
      onFinish();
      return;
    }
    setRect(null);
    setIndex(next);
  };

  const cardStyle = (() => {
    if (!rect) {
      return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' } as const;
    }
    const cardWidth = 320;
    const margin = 14;
    switch (step.placement) {
      case 'right':
        return { top: rect.top, left: rect.left + rect.width + margin };
      case 'left':
        return { top: rect.top, left: Math.max(margin, rect.left - cardWidth - margin) };
      case 'bottom':
        return { top: rect.top + rect.height + margin, left: rect.left };
      case 'bottom-left':
        return { top: rect.top + rect.height + margin, left: Math.max(margin, rect.left + rect.width - cardWidth) };
      default:
        return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' } as const;
    }
  })();

  return (
    <div className="fixed inset-0 z-[100]">
      {rect ? (
        <div
          className="pointer-events-none fixed rounded-lg transition-all duration-200 ease-out"
          style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height, boxShadow: '0 0 0 9999px rgba(15, 15, 20, 0.65)' }}
        />
      ) : (
        <div className="fixed inset-0 bg-black/60" />
      )}

      <div
        className="cb-modal cb-tour absolute w-80 rounded-xl border border-neutral-200 bg-white p-4 shadow-2xl transition-all duration-200 ease-out dark:border-neutral-700 dark:bg-neutral-900"
        style={cardStyle}
      >
        <div className="mb-2 flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">{step.title}</h3>
          <button
            onClick={onFinish}
            aria-label="Close tour"
            title="Close tour"
            className="shrink-0 rounded p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 dark:hover:bg-neutral-800"
          >
            <X size={15} />
          </button>
        </div>
        <p className="mb-4 text-[13px] leading-relaxed text-neutral-500 dark:text-neutral-400">{step.body}</p>

        <div className="flex items-center justify-between">
          <div className="flex gap-1">
            {TOUR_STEPS.map((s, i) => (
              <span
                key={s.id}
                className={`h-1.5 w-1.5 rounded-full ${i === index ? 'bg-neutral-800 dark:bg-neutral-200' : 'bg-neutral-200 dark:bg-neutral-700'}`}
              />
            ))}
          </div>
          <div className="flex items-center gap-1">
            {index > 0 && (
              <button
                onClick={() => go(-1)}
                className="flex items-center gap-0.5 rounded-md px-2 py-1 text-xs font-medium text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <ChevronLeft size={13} /> Back
              </button>
            )}
            <button
              onClick={() => go(1)}
              className="flex items-center gap-0.5 rounded-md bg-neutral-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-neutral-700 dark:bg-white dark:text-neutral-900"
            >
              {index === TOUR_STEPS.length - 1 ? 'Done' : 'Next'} <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
