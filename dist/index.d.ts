export declare const tokens: Readonly<{
  "palette-charcoal": "#262421",
  "palette-wood": "#302D2A",
  "palette-parchment": "#DDCFB9",
  "palette-ash": "#B6ABA0",
  "palette-moss": "#A6BC91",
  "background": "#262421",
  "surface": "#302D2A",
  "ink": "#DDCFB9",
  "ink-secondary": "#B6ABA0",
  "dragon": "#DDCFB9",
  "active": "#A6BC91",
  "focus": "#A6BC91",
  "control": "#A6BC91",
  "on-control": "#262421",
  "font-title": "Patrick Hand",
  "font-body": "Nunito Sans",
  "font-accent": "Caveat",
  "font-notes": "Source Serif 4",
  "size-title": "36px",
  "size-body": "18px",
  "size-ui": "16px",
  "space-xs": "4px",
  "space-s": "8px",
  "space-m": "16px",
  "space-l": "24px",
  "space-xl": "40px",
  "line-thin": "1px",
  "line-icon": "2px",
  "line-pencil": "4px",
  "radius-panel": "20px",
  "radius-control": "10px",
  "motion-ear": "280ms",
  "motion-switch": "160ms",
  "motion-eyes": "220ms"
}
>
export type Token = keyof typeof tokens
export declare function token<K extends Token>(key: K): typeof tokens[K]
export declare const heads: readonly ["flap","tand","loom","snuf","prik","snor","dop","kroon","spikkel","haak","krul","sik","knop","kam","schep","flits","kieuw","punt","plooi","lok"]
export type Head = typeof heads[number]
export type State = {listening:boolean, computing:boolean}
export declare function svgURL(id:Head|'logo'):URL
export declare function loadSVG(id:Head|'logo'):Promise<string>
export declare function renderHead(host:Element,id:Head,state:State):Promise<(next:State)=>void>
