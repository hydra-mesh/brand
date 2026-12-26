import { token } from "@hydra-mesh/brand";
import { createElement, StrictMode, useEffect, useRef } from "react";

/** Use the same React tree for server rendering and hydration. */
function Head({ attach }) {
  const ref = useRef(null);
  useEffect(() => attach(ref.current, "tand"), [attach]);
  return createElement("div", { ref, "data-ink": token("ink") });
}

export function tree(attach) {
  return createElement(StrictMode, null, createElement(Head, { attach }));
}
