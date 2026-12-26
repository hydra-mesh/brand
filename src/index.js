import { tokens } from "./tokens.js";
export { tokens };

/** Return the resolved token value or undefined for unknown keys. */
export function token(key) {
  return typeof key === "string" && Object.hasOwn(tokens, key)
    ? tokens[key]
    : undefined;
}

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
function checkHead(id, caller) {
  if (!heads.includes(id))
    throw new RangeError(caller + "(): choose a head from heads");
}

/** Resolve a head or logo URL without fetching the file. */
export function svgURL(id) {
  if (id === "logo") return new URL("./logo.svg", import.meta.url);
  checkHead(id, "svgURL");
  return new URL(`./heads/${id}.svg`, import.meta.url);
}

/** Load one asset and keep the public function name in any error. */
async function readAsset(id, caller) {
  try {
    const res = await fetch(svgURL(id));
    if (!res.ok) throw Error("HTTP " + res.status);
    const text = await res.text();
    if (!text.startsWith("<svg") || !text.trimEnd().endsWith("</svg>"))
      throw Error("incomplete SVG");
    // A fetch adapter can also supply SVG text outside the browser.
    if (typeof DOMParser === "undefined") return { text };
    const svg = new DOMParser().parseFromString(
      text,
      "image/svg+xml",
    ).documentElement;
    if (
      svg.localName !== "svg" ||
      svg.namespaceURI !== "http://www.w3.org/2000/svg" ||
      svg.getAttribute("data-head") !== (id === "logo" ? "tand" : id) ||
      Boolean(svg.querySelector('[data-part="ear"]')) !== (id !== "logo") ||
      svg.querySelector("parsererror")
    )
      throw Error("unexpected SVG");
    return { text, svg };
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : "unknown error";
    throw new Error(`${caller}(): could not load ${id} (${reason})`, {
      cause,
    });
  }
}

/** Return SVG text. Catch loading failures with await and try/catch. */
export async function loadSVG(id) {
  if (id !== "logo") checkHead(id, "loadSVG");
  return (await readAsset(id, "loadSVG")).text;
}

/** Read both fields once before fetching or mutating the DOM. */
function readState(state, caller) {
  const { listening, computing } = state ?? {};
  if (typeof listening !== "boolean" || typeof computing !== "boolean")
    throw new TypeError(
      caller + "(): listening and computing must be booleans",
    );
  return { listening, computing };
}

const pending = new WeakMap();

/** Replace the host contents and return an updater scoped to this SVG. */
export async function renderHead(host, id, state) {
  // Accept detached elements and elements from other windows.
  try {
    Element.prototype.hasAttribute.call(host, "id");
  } catch {
    throw new TypeError("renderHead(): host must be a DOM element");
  }
  checkHead(id, "renderHead");
  const initial = readState(state, "renderHead");
  const request = Symbol();
  pending.set(host, request);
  const { svg } = await readAsset(id, "renderHead");
  svg.style.color = "var(--hydra-dragon, currentColor)";

  const labels = [
    id + ", microphone off, sleeping",
    id + ", listening, sleeping",
    id + ", microphone off, computing",
    id + ", listening, computing",
  ];

  /** Synchronously update both flags and the accessible name. */
  function update(next) {
    const { listening, computing } = readState(next, "update");
    svg.setAttribute("data-listening", String(listening));
    svg.setAttribute("data-computing", String(computing));
    svg.setAttribute(
      "aria-label",
      labels[Number(listening) + 2 * Number(computing)],
    );
  }
  update(initial);
  if (pending.get(host) === request) host.replaceChildren(svg);
  return update;
}
