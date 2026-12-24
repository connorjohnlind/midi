const SVG = "http://www.w3.org/2000/svg";
const SIZE = 48;
const RADIUS = 18;
const START_DEG = 135;
const SWEEP_DEG = 270;
const DRAG_PX = 150;

/** A knob from 0 to 1, shown as 0 to 100. Drag up or down, use the arrow keys, or double-tap to go back to `start`. */
export function createKnob({ label, value, start, onChange }) {
  const knob = document.createElement("div");
  knob.className = "knob";
  knob.tabIndex = 0;
  for (const [name, content] of Object.entries({
    role: "slider",
    "aria-label": label,
    "aria-valuemin": 0,
    "aria-valuemax": 100,
    "aria-orientation": "vertical",
  })) {
    knob.setAttribute(name, content);
  }

  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", `0 0 ${SIZE} ${SIZE}`);
  svg.setAttribute("aria-hidden", "true");
  const track = document.createElementNS(SVG, "path");
  track.setAttribute("d", arc(1));
  const filled = document.createElementNS(SVG, "path");
  filled.setAttribute("class", "value");
  const number = document.createElementNS(SVG, "text");
  number.setAttribute("x", SIZE / 2);
  number.setAttribute("y", SIZE / 2);
  svg.append(track, filled, number);
  knob.append(svg, label);

  let drag = null;
  knob.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    knob.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, y: event.clientY, value };
  });
  knob.addEventListener("pointermove", (event) => {
    if (drag?.id === event.pointerId) set(drag.value + (drag.y - event.clientY) / DRAG_PX);
  });
  knob.addEventListener("lostpointercapture", () => (drag = null));
  knob.addEventListener("dblclick", () => set(start));
  knob.addEventListener("keydown", (event) => {
    const step = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[event.key];
    if (!step) return;
    event.preventDefault();
    set(value + step);
  });
  draw();
  return knob;

  function set(next) {
    value = Math.round(Math.max(0, Math.min(1, next)) * 100) / 100;
    draw();
    onChange(value);
  }

  function draw() {
    const shown = Math.round(value * 100);
    filled.setAttribute("d", value > 0.01 ? arc(value) : "");
    number.textContent = String(shown);
    knob.setAttribute("aria-valuenow", shown);
  }
}

function arc(amount) {
  const point = (deg) => {
    const angle = (deg * Math.PI) / 180;
    return `${SIZE / 2 + RADIUS * Math.cos(angle)} ${SIZE / 2 + RADIUS * Math.sin(angle)}`;
  };
  const sweep = amount * SWEEP_DEG;
  return `M ${point(START_DEG)} A ${RADIUS} ${RADIUS} 0 ${sweep > 180 ? 1 : 0} 1 ${point(START_DEG + sweep)}`;
}
