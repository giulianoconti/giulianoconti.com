import { memo, useEffect, useRef, useState } from "react";
import { hitsLaptop } from "../Hero/Laptop/hitTest";
import "./styles.scss";

// Background: a faint isometric floor (a nod to Wormhole, where I spent
// years) with a few tiles floating above it. Plain SVG, no images, no WebGL.
const W = 72; // tile width; height is half, the classic 2:1 isometric diamond
const H = W / 2;
const T = 5; // tile thickness

// Grid coordinates (i, j) of the floating tiles, around the centre of the
// screen. One at a time takes the lime color: this one at first.
const TILES: { i: number; j: number }[] = [
  { i: 8, j: -7 },
  { i: 12, j: -1 },
  { i: 6, j: -12 },
  { i: 13, j: 4 },
  { i: 17, j: -3 },
  { i: -7, j: 6 },
  { i: -11, j: 3 },
  { i: -4, j: 11 },
  { i: -14, j: -2 },
];

const FIRST_ACCENT = 2;

// Clicks the page itself should keep: everything interactive, the flat
// terminal and, inside the 3D canvas, the laptop itself.
const INTERACTIVE = "a, button, input, textarea, select, .terminal, .hero_terminal_flat";

const diamond = `M0 ${H / 2} L${W / 2} 0 L${W} ${H / 2} L${W / 2} ${H}Z`;
const left = `M0 ${H / 2} L${W / 2} ${H} L${W / 2} ${H + T} L0 ${H / 2 + T}Z`;
const right = `M${W / 2} ${H} L${W} ${H / 2} L${W} ${H / 2 + T} L${W / 2} ${H + T}Z`;

function IsoGrid() {
  // Easter egg: click a floating tile and it takes the lime color from the
  // one that had it. The grid sits behind the page, so clicks are caught on
  // the window and tested against the tiles' outlines.
  const [accent, setAccent] = useState(FIRST_ACCENT);
  const tops = useRef<(SVGPathElement | null)[]>([]);

  useEffect(() => {
    const tileAt = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.closest(INTERACTIVE)) return -1;
      if (hitsLaptop(e.clientX, e.clientY)) return -1;
      return tops.current.findIndex(path => {
        const m = path?.getScreenCTM();
        if (!path || !m) return false;
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
        return path.isPointInFill(p);
      });
    };
    let hovering = false;
    const onMove = (e: PointerEvent) => {
      const over = tileAt(e) !== -1;
      if (over !== hovering) document.documentElement.classList.toggle("iso_grid--hover", (hovering = over));
    };
    const onDown = (e: PointerEvent) => {
      const i = tileAt(e);
      if (i !== -1) setAccent(i);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.classList.remove("iso_grid--hover");
    };
  }, []);

  return (
    <div className="iso_grid" aria-hidden="true">
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        {/* Nested svg puts (0, 0) at the centre, so tiles and lines line up. */}
        <svg x="50%" y="46%" overflow="visible">
          <defs>
            <pattern id="iso-cell" width={W} height={H} patternUnits="userSpaceOnUse">
              <path d={diamond} fill="none" stroke="var(--iso-line)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect x="-4000" y="-4000" width="8000" height="8000" fill="url(#iso-cell)" />
          {TILES.map(({ i, j }, n) => (
            <g key={n} transform={`translate(${((i - j) * W) / 2} ${((i + j) * H) / 2})`}>
              <path className="iso_grid_shadow" d={diamond} />
              <g
                className={`iso_grid_tile${n === accent ? " iso_grid_tile--accent" : ""}`}
                style={{ animationDelay: `${-n * 1.7}s` }}
              >
                <path className="iso_grid_tile_side" d={left} />
                <path className="iso_grid_tile_side iso_grid_tile_side--dark" d={right} />
                <path className="iso_grid_tile_top" d={diamond} ref={el => void (tops.current[n] = el)} />
              </g>
            </g>
          ))}
        </svg>
      </svg>
    </div>
  );
}

export default memo(IsoGrid);
