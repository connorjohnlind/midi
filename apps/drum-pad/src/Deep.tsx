import { createValue, type Deep, type DeepList } from "@connorjohnlind/midi";
import { type ReactNode, useEffect, useReducer, useRef, useState } from "react";
import { Chips } from "./tabs/drums/Chips.tsx";
import "./deep.css";

/** How many more come each time the end of a list is in view. */
const BATCH = 24;
/** How long the page looks for more before it draws again. */
const SLICE_MS = 24;

/** The end of a list. Whenever it comes into view, more is asked for. */
const End = ({ onSeen }: { onSeen: () => void }) => {
  const mark = useRef<HTMLDivElement>(null);
  const seen = useRef(onSeen);
  seen.current = onSeen;
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && seen.current(),
    );
    observer.observe(mark.current!);
    return () => observer.disconnect();
  }, []);
  return <div ref={mark} className="list-end" aria-hidden="true" />;
};

/** How much of a long list is drawn. It starts over with another list. */
export function useBatches<T>(list: T): { most: number; end: ReactNode } {
  const [shown, setShown] = useState({ list, most: BATCH });
  const most = shown.list === list ? shown.most : BATCH;
  return { most, end: <End key={most} onSeen={() => setShown({ list, most: most + BATCH })} /> };
}

type IdeasProps<T, L extends string> = {
  /** What the list is called while nothing is tried. */
  title: string;
  lanes: Partial<Record<L, string>>;
  lane: L;
  onLane: (lane: L) => void;
  ideas: DeepList<T>;
  triedId?: string;
  onTry: (idea: Deep<T>) => void;
  onKeep: () => void;
  onDrop: () => void;
  /** Why there is nothing in this lane. */
  empty: string;
  draw: (made: T) => ReactNode;
  /** More to choose, over the lanes. */
  children?: ReactNode;
};
/**
 * Ideas in lanes, each a list that goes on for as long as you scroll. A tap plays one in place of what is there, and
 * Keep goes on from it.
 */
export function Ideas<T, L extends string>(props: IdeasProps<T, L>) {
  const { title, lanes, lane, onLane, ideas, triedId, onTry, onKeep, onDrop, empty, draw, children } = props;
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  const { most, end } = useBatches(ideas);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The list scrolls on a laptop, and what is around it on a phone.
    for (const each of [box.current!, box.current!.parentElement!]) each.scrollTop = 0;
  }, [ideas]);
  const isLooking = !ideas.isDone && ideas.found.length < most;
  useEffect(() => {
    if (!isLooking) return;
    const timer = setTimeout(() => {
      ideas.find(most, SLICE_MS);
      redraw();
    });
    return () => clearTimeout(timer);
  });
  const shown = ideas.found.slice(0, most);
  const tried = ideas.found.find(({ id }) => id === triedId);
  const options = (Object.entries(lanes) as [L, string][]).map(([value, label]) => ({ value, label }));
  return (
    <div className="ideas">
      {children}
      <Chips label="What changes" columns={options.length} options={options} value={lane} onChoose={onLane} />
      <header className="one-line">
        <h2>{tried ? tried.name : title}</h2>
        {tried && (
          <>
            <button type="button" className="keep" onClick={onKeep}>
              Keep
            </button>
            <button type="button" className="cancel" onClick={onDrop}>
              Cancel
            </button>
          </>
        )}
      </header>
      <div className="idea-list deep scrolls" ref={box}>
        {shown.map((idea) => (
          <IdeaCard key={idea.id} idea={idea} isTried={idea === tried} onTry={onTry} draw={draw} />
        ))}
        {ideas.isDone && !shown.length && <p>{empty}</p>}
        {!isLooking && !ideas.isDone && end}
      </div>
    </div>
  );
}

type CardProps<T> = { idea: Deep<T>; isTried: boolean; onTry: (idea: Deep<T>) => void; draw: (made: T) => ReactNode };
function IdeaCard<T>({ idea, isTried, onTry, draw }: CardProps<T>) {
  // What an idea looks like never changes.
  const [drawing] = useState(() => draw(idea.made));
  return (
    <button type="button" title={idea.why} aria-pressed={isTried} onClick={() => onTry(idea)}>
      <b>{idea.name}</b>
      {drawing}
    </button>
  );
}

/** The lane that is open on a page. It stays when you look at another tab. */
export const createLane = <L extends string>(first: L) => createValue<L>(first);
