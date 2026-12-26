import { token } from "@hydra-mesh/brand";
import { createElement, StrictMode, useEffect, useRef } from "react";

/** De server en de browser gebruiken exact dezelfde React-boom. */
function Head({ attach }) {
  const ref = useRef(null);
  useEffect(() => attach(ref.current, "tand"), [attach]);
  return createElement("div", { ref, "data-ink": token("ink") });
}

export function tree(attach) {
  return createElement(StrictMode, null, createElement(Head, { attach }));
}
