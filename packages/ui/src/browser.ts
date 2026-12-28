import { createElement, type ComponentType } from "react";
import { createRoot } from "react-dom/client";

export * from "./index.ts";

/** Draws a component into a page that has no React of its own. Call the result to draw it again with new props. */
export const mount = <Props extends object>(element: Element, component: ComponentType<Props>, props: Props) => {
  const root = createRoot(element);
  const update = (next: Props) => root.render(createElement(component, next));
  update(props);
  return update;
};
