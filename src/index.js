import { tokens } from "./tokens.js";
export { tokens };

/** Geeft de opgeloste waarde of undefined bij een onbekende sleutel. */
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
    throw new RangeError(caller + "(): kies een kop uit heads");
}

/** Geeft de URL voor een kop of het logo zonder het bestand op te halen. */
export function svgURL(id) {
  if (id === "logo") return new URL("./logo.svg", import.meta.url);
  checkHead(id, "svgURL");
  return new URL(`./heads/${id}.svg`, import.meta.url);
}

/** Haalt één bestand op en koppelt de fout aan de publieke aanroep. */
async function readAsset(id, caller) {
  try {
    const res = await fetch(svgURL(id));
    if (!res.ok) throw Error("HTTP " + res.status);
    const text = await res.text();
    if (!text.startsWith("<svg") || !text.trimEnd().endsWith("</svg>"))
      throw Error("onvolledige SVG");
    // Ook loadSVG zonder browser-DOM blijft bruikbaar met een fetch-adapter.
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
      throw Error("onjuiste SVG");
    return { text, svg };
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : "onbekende fout";
    throw new Error(`${caller}(): laden van ${id} mislukt (${reason})`, {
      cause,
    });
  }
}

/** Geeft de tekst van één SVG. Vang laadfouten op met await en try/catch. */
export async function loadSVG(id) {
  if (id !== "logo") checkHead(id, "loadSVG");
  return (await readAsset(id, "loadSVG")).text;
}

/** Lees beide waarden precies één keer, vóór een fetch of DOM-wijziging. */
function readState(state, caller) {
  const { listening, computing } = state ?? {};
  if (typeof listening !== "boolean" || typeof computing !== "boolean")
    throw new TypeError(
      caller + "(): listening en computing moeten booleans zijn",
    );
  return { listening, computing };
}

const pending = new WeakMap();

/** Vervangt de inhoud van host en geeft een updater voor alleen deze SVG. */
export async function renderHead(host, id, state) {
  // Accepteer ook een los element of een element uit een ander venster.
  try {
    Element.prototype.hasAttribute.call(host, "id");
  } catch {
    throw new TypeError("renderHead(): host moet een DOM-element zijn");
  }
  checkHead(id, "renderHead");
  const initial = readState(state, "renderHead");
  const request = Symbol();
  pending.set(host, request);
  const { svg } = await readAsset(id, "renderHead");
  svg.style.color = "var(--hydra-dragon, currentColor)";

  const labels = [
    id + ", microfoon uit, slaapt",
    id + ", luistert, slaapt",
    id + ", microfoon uit, rekent",
    id + ", luistert, rekent",
  ];

  /** Werkt beide toestanden en het toegankelijke label synchroon bij. */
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
