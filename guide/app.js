import { heads, renderHead, svgURL, token, tokens } from "./dist/index.js";
const $ = (q) => document.querySelector(q),
  all = (q) => [...document.querySelectorAll(q)];
const title = (s) => s[0].toUpperCase() + s.slice(1);
const traits = [
  "Dangling tongue",
  "Overbite · Tand is also the logo.",
  "Curved horn and heavy eyelids",
  "Long nose",
  "Two small tusks",
  "Drooping mustache",
  "Blunt snout",
  "Three horns",
  "Freckled cheek",
  "Crooked fang",
  "Spiral horn",
  "Pointed goatee",
  "Round button nose",
  "Wavy crest",
  "Spoon-shaped lower jaw",
  "Lightning bolt horn",
  "Fan-shaped cheek fin",
  "Triangular nose horn",
  "Dimpled double chin",
  "Forelock over the snout",
];
function navigation() {
  const offset =
    parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 2;
  let current =
    all("section")
      .filter((el) => el.getBoundingClientRect().top <= offset)
      .pop() || $("section");
  if (innerHeight + scrollY >= document.body.scrollHeight - 3)
    current = $("#code");
  for (const link of all("nav a")) {
    if (link.hash === "#" + current.id)
      link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
addEventListener("scroll", navigation);
// Account for wrapping navigation, text zoom and font swaps when jumping to a section.
function sizeNavigation() {
  const header = $("header");
  const sticky = header.offsetHeight < innerHeight / 2;
  header.style.position = sticky ? "sticky" : "static";
  document.documentElement.style.scrollPaddingTop =
    (sticky ? header.offsetHeight : 0) + 12 + "px";
  navigation();
}
new ResizeObserver(sizeNavigation).observe($("header"));
addEventListener("resize", sizeNavigation);
sizeNavigation();
const state = () => ({
  listening: $("#mic").checked,
  computing: $("#task").checked,
});
const describe = (s) =>
  (s.listening ? "Listening" : "Microphone off") +
  " · " +
  (s.computing ? "computing" : "sleeping");
let update, selected;
function refresh() {
  update?.(state());
  $("#status").textContent = describe(state());
}
$("#mic").onchange = $("#task").onchange = refresh;
async function select(id, i) {
  const request = Symbol();
  selected = request;
  const temp = document.createElement("div");
  let next;
  try {
    next = await renderHead(temp, id, state());
  } catch {
    if (selected !== request) return;
    const warning = $("#head-error");
    warning.textContent = title(id) + " could not load. Select the head again.";
    warning.hidden = false;
    return;
  }
  if (selected !== request) return;
  $("#head-error").hidden = true;
  $("#portrait").replaceChildren(temp.firstChild);
  update = next;
  refresh();
  $("#number").textContent = String(i + 1).padStart(2, "0") + " / 20";
  $("#name").textContent = title(id);
  $("#trait").textContent = traits[i];
  $("#download").href = svgURL(id);
  all("#gallery button").forEach((b, j) =>
    b.setAttribute("aria-pressed", String(j === i)),
  );
}
heads.forEach((id, i) => {
  const b = document.createElement("button");
  b.innerHTML = '<img src="' + svgURL(id) + '" alt="">' + title(id);
  b.onclick = () => select(id, i);
  $("#gallery").append(b);
});
await select("tand", 1);
let timer;
function clip(b, value) {
  b.onclick = async () => {
    try {
      await navigator.clipboard.writeText(value);
      $("#message").textContent = "Copied";
    } catch {
      prompt("Copy this text", value);
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(() => ($("#message").textContent = ""), 1700);
  };
}
function lum(hex) {
  return hex
    .slice(1)
    .match(/../g)
    .reduce((sum, x, i) => {
      const v = parseInt(x, 16) / 255;
      return (
        sum +
        [0.2126, 0.7152, 0.0722][i] *
          (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      );
    }, 0);
}
function contrast(a, b) {
  const x = lum(token(a)),
    y = lum(token(b));
  return ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2) + ":1";
}
/** Keep the other examples usable after an individual download fails. */
function retry(host, message, load) {
  const button = document.createElement("button");
  button.textContent = message;
  button.onclick = () => {
    button.disabled = true;
    load();
  };
  host.replaceChildren(button);
}

async function loadColors() {
  let roles;
  try {
    const response = await fetch("roles.json");
    if (!response.ok) throw Error(response.statusText);
    roles = await response.json();
    if (
      !roles ||
      typeof roles !== "object" ||
      Array.isArray(roles) ||
      !Object.keys(roles).length ||
      Object.entries(roles).some(
        ([key, desc]) =>
          typeof desc !== "string" || !/^#[0-9A-F]{6}$/i.test(token(key)),
      )
    )
      throw Error("Invalid color roles");
  } catch {
    retry($("#colors"), "Retry colors", loadColors);
    return;
  }
  $("#colors").replaceChildren();
  for (const [key, desc] of Object.entries(roles)) {
    const div = document.createElement("div"),
      css = "--hydra-" + key;
    div.className = "swatch";
    div.innerHTML = `<div style="background:var(${css})"></div><div><button title="Copy variable">${css}</button><button title="Copy value">${token(key)}</button><p></p><small>Background ${contrast(key, "background")}<br>Panel ${contrast(key, "surface")}</small></div>`;
    div.querySelector("p").textContent = desc;
    clip(div.querySelector("button"), css);
    clip(div.querySelector("button+button"), token(key));
    $("#colors").append(div);
  }
}
await loadColors();
$("#ratio").textContent =
  "Button text on moss green " +
  contrast("on-control", "control") +
  ". The panel and background have low contrast. Give inputs a visible border.";
const notes =
  "At low tide the entrance to the tower appears. Mira holds the key up to the light.\n\nOdo recognizes the mark on the door. It was on the map they found in the harbor. Behind the stones they can hear the sea.\n\n“Wait,” whispers Mira. “Who lit that candle?”";
all(".notes").forEach((el) => (el.textContent = notes));
function choices(selector, fn) {
  const buttons = all(selector + " button");
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        buttons.forEach((other) =>
          other.setAttribute("aria-pressed", String(other === b)),
        );
        fn(i);
      }),
  );
}

choices(".tabs", (i) =>
  all("article").forEach((el, j) => (el.hidden = i !== j)),
);
all(".pause").forEach(
  (b) =>
    (b.onclick = () =>
      (b.textContent = b.textContent === "Pause" ? "Resume" : "Pause")),
);
for (const [key, v] of Object.entries(tokens)) {
  if (/^(space|line|radius)-/.test(key))
    $(".measures").insertAdjacentHTML(
      "beforeend",
      `<div><code>${key}</code><span>${v}</span><i style="${key.startsWith("space") ? "width" : key.startsWith("line") ? "height" : "border-radius"}:var(--hydra-${key})"></i></div>`,
    );
}
$("#add").onclick = () => $("#files").click();
$("#files").onchange = (e) => {
  for (const file of e.target.files) {
    const row = document.createElement("div");
    row.className = "file";
    if (file.type.startsWith("image/")) {
      const img = new Image();
      img.src = URL.createObjectURL(file);
      img.alt = "";
      img.onload = () => URL.revokeObjectURL(img.src);
      img.onerror = () => {
        URL.revokeObjectURL(img.src);
        img.replaceWith($(".file svg").cloneNode(true));
      };
      row.append(img);
    } else row.append($(".file svg").cloneNode(true));
    row.append(file.name);
    $("#list").prepend(row);
  }
  e.target.value = "";
};
let device;
async function loadDevice() {
  try {
    device = await renderHead($("#mine"), "tand", {
      listening: false,
      computing: false,
    });
  } catch {
    retry($("#mine"), "Retry Tand", loadDevice);
  }
  simulate();
}
function simulate() {
  const enabled = $("#power").checked;
  $("#job").disabled = !enabled;
  if (!enabled) $("#job").checked = false;
  const s = { listening: $("#share").checked, computing: $("#job").checked };
  device?.(s);
  $("#activity").textContent =
    describe(s) + (enabled && !s.computing ? " · available" : "");
}
all("article label input").forEach((el) => (el.onchange = simulate));
await loadDevice();
function exampleBlock(target, example, subject) {
  const el = document.createElement("div");
  el.innerHTML = "<pre></pre><button>Copy</button>";
  el.firstChild.textContent = example;
  el.lastChild.setAttribute("aria-label", "Copy " + subject);
  clip(el.lastChild, example);
  $(target).append(el);
}

const examples = [
  "npm install github:hydra-mesh/brand#v{{version}}",
  "import '@hydra-mesh/brand/theme.css'\nimport { token } from '@hydra-mesh/brand'\nconst ink = token('ink')",
  "body { background: var(--hydra-background); color: var(--hydra-ink); }",
  `<main class="hydra">
  <h1 class="hydra-title">Hydra</h1>
  <div id="head"></div>
  <label>Microphone <input class="hydra-switch" type="checkbox" role="switch"></label>
  <button class="hydra-button">Start</button>
</main>`,
  `import { renderHead } from '@hydra-mesh/brand'
const update = await renderHead(document.querySelector('#head'), 'tand',
  { listening: true, computing: false })
update({ listening: true, computing: true })`,
];
const subjects = [
  "install command",
  "token import",
  "CSS",
  "HTML",
  "JavaScript",
];
examples.forEach((example, i) =>
  exampleBlock("#examples", example, subjects[i]),
);
exampleBlock(
  "#browser",
  `<link rel="stylesheet" href="https://hydra-mesh.github.io/brand/dist/theme.css">
<div id="head"></div>
<script type="module">
  import { renderHead } from 'https://hydra-mesh.github.io/brand/dist/index.js'
  await renderHead(document.querySelector('#head'), 'tand',
    { listening: true, computing: false })
</script>`,
  "browser example",
);

await document.fonts.ready;
if (location.hash)
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
navigation();
