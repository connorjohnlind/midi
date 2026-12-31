import type { ReactNode } from "react";

/** A titled part of a page of controls. */
export const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="group" aria-label={title}>
    <h2>{title}</h2>
    {children}
  </section>
);
