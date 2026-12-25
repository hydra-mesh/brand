export { tokens, token } from "./tokens.js";
export const heads = Object.freeze([
  "flap",
  "tand",
  "loom",
  "snuf",
  "prik",
  "snor",
  "dop",
  "kroon",
  "spikkel",
  "haak",
  "krul",
  "sik",
  "knop",
  "kam",
  "schep",
  "flits",
  "kieuw",
  "punt",
  "plooi",
  "lok",
]);
export function svgURL(id) {
  if (id === "logo") return new URL("./logo.svg", import.meta.url);
  if (!heads.includes(id)) throw new RangeError("Onbekende kop");
  return new URL(`./heads/${id}.svg`, import.meta.url);
}
export async function loadSVG(id) {
  const res = await fetch(svgURL(id));
  if (!res.ok) throw Error("SVG " + res.status);
  const text = await res.text();
  if (!text.startsWith("<svg")) throw Error("Ongeldige SVG");
  return text;
}
export async function renderHead(host, id, state) {
  const svg = new DOMParser().parseFromString(
    await loadSVG(id),
    "image/svg+xml",
  ).documentElement;
  svg.style.color = "var(--hydra-dragon, currentColor)";
  const update = ({ listening, computing }) => {
    svg.dataset.listening = String(listening);
    svg.dataset.computing = String(computing);
    svg.setAttribute(
      "aria-label",
      [
        id,
        listening ? "luistert" : "microfoon uit",
        computing ? "rekent" : "slaapt",
      ].join(", "),
    );
  };
  update(state);
  host.replaceChildren(svg);
  return update;
}
