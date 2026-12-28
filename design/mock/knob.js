// The live app's knob drawing. value is 0 to 1; word is the optional small line under the name.
function knobHTML({ label, value, word = "", moving = false }) {
  const at = (deg) => { const a = (deg * Math.PI) / 180; return `${24 + 18 * Math.cos(a)} ${24 + 18 * Math.sin(a)}`; };
  const arc = (v) => `M ${at(135)} A 18 18 0 ${v * 270 > 180 ? 1 : 0} 1 ${at(135 + v * 270)}`;
  return `<div class="knob${moving ? " moving" : ""}"><svg viewBox="0 0 48 48"><path d="${arc(1)}"/>${value > 0.01 ? `<path class="value" d="${arc(value)}"/>` : ""}<text x="24" y="24">${Math.round(value * 100)}</text></svg>${label}<small>${word}</small></div>`;
}
