import "@hydra-mesh/brand/theme.css";
import { renderHead } from "@hydra-mesh/brand";
import { renderHead as legacy } from "brand-tag";
import { hydrateRoot } from "react-dom/client";
import { tree } from "./react.js";
import { createApp, h, onMounted, onUnmounted, ref } from "vue";
import { mount, unmount } from "svelte";
import Head from "./Head.js";

const idle = { listening: false, computing: false };
const report = (window.report = { setups: 0, cleanups: 0, active: 0 });

/** Negeer resultaten die na de bijbehorende cleanup binnenkomen. */
function attach(host, id, render = renderHead) {
  let alive = true;
  let update;
  const change = (event) => update(event.detail);
  report.setups++;
  render(host, id, idle).then((next) => {
    if (!alive) return;
    update = next;
    host.addEventListener("pose", change);
    report.active++;
  });
  return () => {
    alive = false;
    report.cleanups++;
    if (update) {
      host.removeEventListener("pose", change);
      report.active--;
    }
  };
}

class DragonHead extends HTMLElement {
  connectedCallback() {
    const shadow = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    const el = document.createElement("div");
    shadow.replaceChildren(
      document.querySelector("link[rel=stylesheet]").cloneNode(),
      el,
    );
    this.cleanup = attach(el, "flap");
  }
  disconnectedCallback() {
    this.cleanup();
  }
}
customElements.define("dragon-head", DragonHead);

const byId = (id) => document.getElementById(id);
window.start = () => {
  const react = byId("react");
  const original = react.firstElementChild;
  const root = hydrateRoot(react, tree(attach));
  const app = createApp({
    setup() {
      const host = ref();
      let cleanup;
      onMounted(() => {
        cleanup = attach(host.value, "snuf");
      });
      onUnmounted(() => cleanup());
      return () => h("div", { ref: host });
    },
  });
  app.mount("#vue");
  const instance = mount(Head, { target: byId("svelte"), props: { attach } });
  const dragon = document.createElement("dragon-head");
  byId("shadow").append(dragon);
  const cleanup = attach(byId("tag"), "prik", legacy);
  window.stopFixture = async () => {
    report.hydrated = original === react.firstElementChild;
    root.unmount();
    app.unmount();
    await unmount(instance);
    dragon.remove();
    cleanup();
    byId("tag").replaceChildren();
  };
};
window.start();
