/**
 * Lists of ideas with no last page. A rule changes one thing about a part. The plainest way of every rule comes first,
 * then their other ways, and between those and after them rules on top of each other: two, then three, and so on.
 */
export type Rule<T> = {
  id: string;
  name: string;
  /** What it does, in a few words. */
  why: string;
  /** Null when it has nothing to change. */
  make: (from: T) => T | null;
};
/** One rule in all its ways, the plainest first. */
export type Family<T> = Rule<T>[];
export type Deep<T> = {
  id: string;
  name: string;
  why: string;
  made: T;
  /** How many rules it took. */
  depth: number;
};
type Found<T> = Deep<T> & { families: number[] };

/** How many single rules come between two that are made of several, once each has shown its plainest way. */
const SINGLES_BETWEEN = 2;
/** With this many tries in a row that bring nothing new, there is nothing left to find. */
const MOST_TRIES = 3000;

/** The first way of every family, then the second of each, and so on. */
const inTurn = <T>(families: Family<T>[]) =>
  Array.from({ length: Math.max(0, ...families.map(({ length }) => length)) }, (_, way) =>
    families.flatMap((family, at) => (family[way] ? [{ rule: family[way], family: at }] : [])),
  ).flat();

/**
 * Everything the rules make of a part, each once. `soundOf` gives the same text for two that sound the same, and null for
 * one that can't be used. `more` has rules that only come on top of the others. A try that brings nothing new gives null, so that a page can draw in between.
 */
export function* deepen<T>(
  from: T,
  families: Family<T>[],
  soundOf: (made: T) => string | null,
  more: Family<T>[] = [],
): Generator<Deep<T> | null> {
  const singles = inTurn(families);
  const onTop = [...singles, ...inTurn(more).map((each) => ({ ...each, family: each.family + families.length }))];
  const plainest = families.filter(({ length }) => length).length;
  const known = new Set<string | null>([soundOf(from), null]);
  const found: Found<T>[] = [];
  const tryRule = (base: Found<T> | null, { rule, family }: (typeof singles)[number]): Found<T> | null => {
    const made = rule.make(base ? base.made : from);
    const sound = made && soundOf(made);
    if (!made || known.has(sound)) return null;
    known.add(sound);
    const own = { made, depth: (base?.depth ?? 0) + 1, families: [...(base?.families ?? []), family] };
    const idea = base
      ? { id: `${base.id} + ${rule.id}`, name: `${base.name} + ${rule.name}`, why: `${base.why}, then ${rule.why}` }
      : { id: rule.id, name: rule.name, why: rule.why };
    found.push({ ...idea, ...own });
    return found.at(-1)!;
  };

  // Every rule on top of everything that was found, those near the start of both lists first.
  let [sum, at] = [0, 0];
  function* nextOnTop(): Generator<Found<T> | null, boolean> {
    for (let tries = 0; tries < MOST_TRIES; tries++) {
      if (at > sum) [sum, at] = [sum + 1, 0];
      if (sum > found.length + onTop.length) return false;
      const base = found[at];
      const single = onTop[sum - at];
      at++;
      if (!base || !single || base.families.at(-1) === single.family) continue;
      const made = tryRule(base, single);
      yield made;
      if (made) return true;
    }
    return false;
  }

  for (const [i, single] of singles.entries()) {
    yield tryRule(null, single);
    if (i >= plainest && (i - plainest) % SINGLES_BETWEEN === 0) yield* nextOnTop();
  }
  while (yield* nextOnTop());
}

/** A list that grows as far as someone looks. */
export type DeepList<T> = {
  found: Deep<T>[];
  /** Whether there is nothing left to find. */
  isDone: boolean;
  /** Looks for more until there are `count` in all, or for so many milliseconds. */
  find: (count: number, ms?: number) => void;
};
export function deepList<T>(...from: Parameters<typeof deepen<T>>): DeepList<T> {
  const tries = deepen(...from);
  const list: DeepList<T> = {
    found: [],
    isDone: false,
    find(count, ms = Infinity) {
      const end = performance.now() + ms;
      while (!list.isDone && list.found.length < count && performance.now() < end) {
        const { done, value } = tries.next();
        if (done) list.isDone = true;
        else if (value) list.found.push(value);
      }
    },
  };
  return list;
}
