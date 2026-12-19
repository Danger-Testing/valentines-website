import type { ornament } from "./appstar.scopes";

type Painting = ReturnType<typeof ornament.output.parse>;
type Mark = Painting["back"][number];
export type GlassId = `glass1:${string}`;

// These orders are part of the save format. Only trusted paths and colors
// enter the SVG, even if another player edits the save by hand.
const glass = {
  ruby: "#a20e20", evergreen: "#07563d", midnight: "#152e58", ivory: "#f3ddaf",
  rose: "#ce6176", ice: "#73b5d6", plum: "#602d56", gold: "#d99627",
} satisfies Record<Painting["glass"], string>;
const paint = {
  ivory: "#fff1d1", gold: "#ffcf5d", scarlet: "#e53424", wine: "#821625", pine: "#09482c",
  mint: "#84ceab", navy: "#182a56", blue: "#528acb", pink: "#ff9baf", brown: "#93462b",
  ink: "#201723", white: "#fffef9", orange: "#fc8428", lilac: "#c6a1e8",
} satisfies Record<Mark["color"], string>;
const shapes = {
  oval: '<circle r="50"/>',
  box: '<rect x="-50" y="-50" width="100" height="100" rx="6"/>',
  triangle: '<path d="M0 -50 50 50H-50Z"/>',
  star: '<path d="M0 -50 12 -14 50 -14 19 10 31 47 0 24 -31 47 -19 10 -50 -14 -12 -14Z"/>',
  leaf: '<path d="M0 -50Q100 0 0 50Q-100 0 0 -50"/>',
  heart: '<path d="M0 50C-104 -17 -20 -80 0 -32C20 -80 104 -17 0 50"/>',
  diamond: '<path d="M0 -50 50 0 0 50 -50 0Z"/>',
  crescent: '<path d="M26 -48A50 50 0 1 0 26 48Q-38 0 26 -48"/>',
  ring: '<path fill-rule="evenodd" d="M-50 0a50 50 0 1 0 100 0a50 50 0 1 0 -100 0M-38 0a38 38 0 1 0 76 0a38 38 0 1 0 -76 0"/>',
} satisfies Record<Mark["shape"], string>;

// Keep the artwork with the link so recipients need no AI session or upload.
export function glassId(design: Painting): GlassId {
  const bytes = [Object.keys(glass).indexOf(design.glass)];
  for (const mark of [...design.back, ...design.middle, ...design.front]) {
    bytes.push(Object.keys(shapes).indexOf(mark.shape), Object.keys(paint).indexOf(mark.color),
      mark.x, mark.y, mark.w, mark.h, Math.round((mark.angle + 180) / 2));
  }
  if (bytes.length === 1) throw Error("Empty illustration");
  return `glass1:${btoa(String.fromCharCode(...bytes))}`;
}

export function glassImage(id: string): string | undefined {
  if (!id.startsWith("glass1:") || id.length > 235) return;
  let data: string;
  try { data = atob(id.slice(7)); } catch { return; }
  const [base, ...marks] = Array.from(data, c => c.charCodeAt(0));
  const color = Object.values(glass)[base];
  if (!color || !marks.length || marks.length % 7 || marks.length > 168) return;
  let drawing = "";
  for (let i = 0; i < marks.length; i += 7) {
    const [shape, ink, x, y, w, h, turn] = marks.slice(i, i + 7);
    const glyph = Object.values(shapes)[shape], fill = Object.values(paint)[ink];
    if (!glyph || !fill || x > 100 || y > 100 || !w || w > 100 || !h || h > 100 || turn > 180) return;
    drawing += `<g transform="translate(${x} ${y}) rotate(${turn * 2 - 180}) scale(${w/100} ${h/100})" fill="${fill}">${glyph}</g>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="432" height="512" viewBox="-4 -24 108 128">
    <defs>
      <linearGradient id="gold"><stop stop-color="#794014"/><stop offset=".23" stop-color="#ffda79"/><stop offset=".42" stop-color="#fff3bb"/><stop offset=".62" stop-color="#b96a1b"/><stop offset=".85" stop-color="#fec660"/><stop offset="1" stop-color="#6d340a"/></linearGradient>
      <radialGradient id="shine" cx=".38" cy=".32" r=".73">
        <stop stop-color="#fff9de" stop-opacity=".2"/><stop offset=".44" stop-opacity="0"/>
        <stop offset=".86" stop-color="#290809" stop-opacity=".49"/><stop offset=".96" stop-color="#ffce7f" stop-opacity=".3"/><stop offset="1" stop-color="#4a170c" stop-opacity=".75"/>
      </radialGradient>
      <clipPath id="rim"><circle cx="50" cy="50" r="50"/></clipPath>
    </defs>
    <path d="M50 -8C27 -27 73 -27 50 -8Z" fill="none" stroke="url(#gold)" stroke-width="2.5"/>
    <circle cx="50" cy="50" r="50" fill="${color}"/>
    <g clip-path="url(#rim)">${drawing}</g>
    <circle cx="50" cy="50" r="50" fill="url(#shine)" stroke="url(#gold)" stroke-width="1"/>
    <path d="M12 42Q16 13 45 9Q22 16 12 42M59 95Q83 89 90 67Q85 91 59 95" fill="#fff7d6" opacity=".62"/>
    <ellipse cx="26" cy="22" rx="8" ry="4" transform="rotate(-39 26 22)" fill="white" opacity=".51"/>
    <path d="M38 3L40 -8Q50 -12 60 -8L62 3L55 1L50 4L45 1Z" fill="url(#gold)" stroke="#84470c" stroke-width=".7"/>
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
