import "@hydra-mesh/brand/theme.css";
import {
  token,
  heads,
  loadSVG,
  renderHead,
  type Head,
} from "@hydra-mesh/brand";
const id: Head = heads[1];
const host = document.querySelector("main")!;
document.body.style.background = token("background");
const update = await renderHead(host, id, {
  listening: false,
  computing: false,
});
update({ listening: true, computing: false });
document.querySelector("aside")!.innerHTML = await loadSVG("logo");
