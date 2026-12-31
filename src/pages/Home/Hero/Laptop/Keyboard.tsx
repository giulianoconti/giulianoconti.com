import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { flatSlab } from "./geometry";

// ── Layout ────────────────────────────────────────────────────────────
// The MacBook Pro keyboard: a full-height function row with Touch ID, word
// legends on the modifiers and the inverted-T arrows.
type KeyDef = {
  code: string; // what a click sends to the terminal; "" = decorative
  physical: string; // KeyboardEvent.code that makes it sink when pressed
  w: number; // width in key units
  main?: string; // big centred legend (letters)
  shift?: string; // upper legend of a two-symbol key
  word?: string; // small lowercase word (tab, shift, command...)
  sym?: string; // modifier symbol above the word
  symAt?: "left" | "right"; // corner of the symbol; centred when unset
  align?: "left" | "right"; // the word's alignment; centred when unset
  globe?: boolean; // the fn key's globe
  icon?: string; // function row glyph above the F-number
  // Half-height keys: the ↑ ↓ pair shares one slot; ← → sit low.
  slot?: "top" | "bottom";
  touchId?: boolean;
};

const PHYSICAL: Record<string, string> = {
  "`": "Backquote",
  "-": "Minus",
  "=": "Equal",
  "[": "BracketLeft",
  "]": "BracketRight",
  "\\": "Backslash",
  ";": "Semicolon",
  "'": "Quote",
  ",": "Comma",
  ".": "Period",
  "/": "Slash",
};
const physicalOf = (c: string) => PHYSICAL[c] ?? (/[0-9]/.test(c) ? `Digit${c}` : `Key${c.toUpperCase()}`);
const letters = (s: string): KeyDef[] =>
  [...s].map(c => ({ code: c, physical: physicalOf(c), w: 1, main: c.toUpperCase() }));
// Two-symbol keys: [typed char, shifted char].
const pairs = (list: [string, string][]): KeyDef[] =>
  list.map(([c, s]) => ({ code: c, physical: physicalOf(c), w: 1, main: c, shift: s }));

const F_ICONS = ["☼", "☀", "▣", "⌕", "◉", "☾", "«", "▸‖", "»", "◁", "◁)", "◁))"];

const ROWS: KeyDef[][] = [
  [
    { code: "", physical: "Escape", w: 1.5, word: "esc", align: "left" },
    ...F_ICONS.map((icon, i): KeyDef => ({ code: "", physical: `F${i + 1}`, w: 1, icon, word: `F${i + 1}` })),
    { code: "", physical: "", w: 1, touchId: true },
  ],
  [
    ...pairs([
      ["`", "~"],
      ["1", "!"],
      ["2", "@"],
      ["3", "#"],
      ["4", "$"],
      ["5", "%"],
      ["6", "^"],
      ["7", "&"],
      ["8", "*"],
      ["9", "("],
      ["0", ")"],
      ["-", "_"],
      ["=", "+"],
    ]),
    { code: "Backspace", physical: "Backspace", w: 1.5, word: "delete", align: "right" },
  ],
  [
    { code: "Tab", physical: "Tab", w: 1.5, word: "tab", align: "left" },
    ...letters("qwertyuiop"),
    ...pairs([
      ["[", "{"],
      ["]", "}"],
      ["\\", "|"],
    ]),
  ],
  [
    { code: "CapsLock", physical: "CapsLock", w: 1.75, word: "caps lock", sym: "•", symAt: "left", align: "left" },
    ...letters("asdfghjkl"),
    ...pairs([
      [";", ":"],
      ["'", '"'],
    ]),
    { code: "Enter", physical: "Enter", w: 1.75, word: "return", align: "right" },
  ],
  [
    { code: "Shift", physical: "ShiftLeft", w: 2.25, word: "shift", align: "left" },
    ...letters("zxcvbnm"),
    ...pairs([
      [",", "<"],
      [".", ">"],
      ["/", "?"],
    ]),
    { code: "Shift", physical: "ShiftRight", w: 2.25, word: "shift", align: "right" },
  ],
  [
    // Left of the space bar the symbols sit top right, right of it top left.
    { code: "", physical: "Fn", w: 1, globe: true },
    { code: "Control", physical: "ControlLeft", w: 1, word: "control", sym: "^", symAt: "right" },
    { code: "Alt", physical: "AltLeft", w: 1, word: "option", sym: "⌥", symAt: "right" },
    { code: "Meta", physical: "MetaLeft", w: 1.25, word: "command", sym: "⌘", symAt: "right" },
    { code: " ", physical: "Space", w: 5 },
    { code: "Meta", physical: "MetaRight", w: 1.25, word: "command", sym: "⌘", symAt: "left" },
    { code: "Alt", physical: "AltRight", w: 1, word: "option", sym: "⌥", symAt: "left" },
    { code: "ArrowLeft", physical: "ArrowLeft", w: 1, main: "◀", slot: "bottom" },
    { code: "ArrowUp", physical: "ArrowUp", w: 1, main: "▲", slot: "top" },
    { code: "ArrowDown", physical: "ArrowDown", w: 1, main: "▼", slot: "bottom" },
    { code: "ArrowRight", physical: "ArrowRight", w: 1, main: "▶", slot: "bottom" },
  ],
];
// Depth of each row in key units: the function row is a bit shorter.
const ROW_DEPTH = [0.76, 1, 1, 1, 1, 1];

const UNIT = 0.175; // key pitch
const GAP = 0.03;
const CAP_H = 0.022;
const CAP_RADIUS = 0.016;
const TRAVEL = 0.02; // how far a key sinks when pressed
const CAP_COLOR = new THREE.Color("#1d1e21");
const CAP_PRESSED = new THREE.Color("#46494f");
export const KEYBOARD_SIZE = { w: 14.5 * UNIT, d: ROW_DEPTH.reduce((a, b) => a + b, 0) * UNIT };

type KeyInstance = KeyDef & { x: number; z: number; capW: number; capD: number };

// The ↑ key shares its slot with ↓, so it does not advance along the row.
function layout(): KeyInstance[] {
  const list: KeyInstance[] = [];
  let z = -KEYBOARD_SIZE.d / 2;
  ROWS.forEach((row, r) => {
    const rowD = ROW_DEPTH[r] * UNIT;
    let x = -KEYBOARD_SIZE.w / 2;
    row.forEach(k => {
      const half = k.slot !== undefined;
      const d = half ? rowD / 2 : rowD;
      const kz = z + rowD / 2 + (k.slot === "top" ? -rowD / 4 : k.slot === "bottom" ? rowD / 4 : 0);
      list.push({ ...k, x: x + (k.w * UNIT) / 2, z: kz, capW: k.w * UNIT - GAP, capD: d - GAP });
      if (k.slot !== "top") x += k.w * UNIT;
    });
    z += rowD;
  });
  return list;
}

// ── Legends ───────────────────────────────────────────────────────────
// Every key's whole top is drawn into one canvas (an atlas), each in its own
// rectangle, and mapped onto a plane the size of the key.
const PX = 640; // atlas pixels per world unit
const FONT = '-apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif';

function drawLegend(ctx: CanvasRenderingContext2D, k: KeyInstance, w: number, h: number) {
  ctx.fillStyle = "#e8e9ec";
  ctx.textBaseline = "middle";
  const pad = w * 0.12;
  const font = (size: number, weight = 500) => (ctx.font = `${weight} ${size}px ${FONT}`);
  if (k.touchId) {
    ctx.strokeStyle = "rgb(255 255 255 / 0.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.36, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  ctx.textAlign = "center";
  if (k.icon) {
    font(h * 0.26);
    ctx.fillText(k.icon, w / 2, h * 0.38);
    font(h * 0.15);
    ctx.fillText(k.word ?? "", w / 2, h * 0.74);
    return;
  }
  if (k.shift) {
    font(h * 0.24);
    ctx.fillText(k.shift, w / 2, h * 0.32);
    ctx.fillText(k.main ?? "", w / 2, h * 0.68);
    return;
  }
  if (k.main) {
    font(h * (k.slot ? 0.42 : 0.3));
    ctx.fillText(k.main, w / 2, h / 2);
    // The homing bumps under F and J.
    if (k.main === "F" || k.main === "J") ctx.fillRect(w / 2 - w * 0.08, h * 0.72, w * 0.16, h * 0.025);
    return;
  }
  if (k.globe) {
    // "fn" top right, the globe bottom left.
    font(h * 0.17);
    ctx.textAlign = "right";
    ctx.fillText("fn", w - pad, h * 0.3);
    const r = h * 0.09;
    const cx = pad + r;
    const cy = h * 0.74;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = Math.max(1, h * 0.014);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.ellipse(cx, cy, r * 0.45, r, 0, 0, Math.PI * 2);
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.stroke();
    return;
  }
  if (k.sym) {
    font(h * 0.2);
    ctx.textAlign = k.symAt ?? "center";
    const x = k.symAt === "left" ? pad : k.symAt === "right" ? w - pad : w / 2;
    ctx.fillText(k.sym, x, h * 0.3);
  }
  if (k.word) {
    font(h * 0.16);
    ctx.textAlign = k.align ?? "center";
    const x = k.align === "left" ? pad : k.align === "right" ? w - pad : w / 2;
    ctx.fillText(k.word, x, h * 0.74);
  }
}

// Shelf-packs every key into the atlas; returns the texture and each key's
// rectangle in UV space.
function buildAtlas(keys: KeyInstance[]) {
  const SIZE = 2048;
  const rects: [number, number, number, number][] = [];
  let x = 0;
  let y = 0;
  let shelf = 0;
  keys.forEach(k => {
    const w = Math.ceil(k.capW * PX);
    const h = Math.ceil(k.capD * PX);
    if (x + w > SIZE) {
      x = 0;
      y += shelf + 2;
      shelf = 0;
    }
    rects.push([x, y, w, h]);
    x += w + 2;
    shelf = Math.max(shelf, h);
  });
  const height = THREE.MathUtils.ceilPowerOfTwo(y + shelf);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  keys.forEach((k, i) => {
    const [rx, ry, rw, rh] = rects[i];
    ctx.save();
    ctx.translate(rx, ry);
    drawLegend(ctx, k, rw, rh);
    ctx.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const uvs = rects.map(([rx, ry, rw, rh]) => [rx / SIZE, 1 - (ry + rh) / height, (rx + rw) / SIZE, 1 - ry / height]);
  return { texture, uvs };
}

type Props = {
  onKey: (code: string) => void;
};

export default function Keyboard({ onKey }: Props) {
  const keys = useMemo(layout, []);
  const atlas = useMemo(() => buildAtlas(keys), [keys]);

  // A plane per key, its UVs pointing at the key's rectangle in the atlas.
  const legendGeometries = useMemo(
    () =>
      keys.map((k, i) => {
        const g = new THREE.PlaneGeometry(k.capW, k.capD);
        const [u0, v0, u1, v1] = atlas.uvs[i];
        g.setAttribute("uv", new THREE.Float32BufferAttribute([u0, v1, u1, v1, u0, v0, u1, v0], 2));
        return g;
      }),
    [keys, atlas],
  );
  const legendMaterial = useMemo(
    () => new THREE.MeshBasicMaterial({ map: atlas.texture, transparent: true, opacity: 0.9, toneMapped: false }),
    [atlas],
  );

  // Rounded caps: one geometry per key size.
  const capGeometries = useMemo(() => {
    const bySize = new Map<string, THREE.BufferGeometry>();
    return keys.map(k => {
      const id = `${k.capW.toFixed(4)}x${k.capD.toFixed(4)}`;
      if (!bySize.has(id)) bySize.set(id, flatSlab(k.capW, k.capD, CAP_RADIUS, CAP_H, undefined, 4));
      return bySize.get(id)!;
    });
  }, [keys]);
  // One material per key so a pressed key can also light up a little.
  const capMaterials = useMemo(
    () => keys.map(() => new THREE.MeshStandardMaterial({ color: CAP_COLOR, metalness: 0.15, roughness: 0.6 })),
    [keys],
  );
  // Reset the hover cursor if the laptop unmounts under the mouse (e.g. when
  // switching to lite mode), and free the GPU resources.
  useEffect(
    () => () => {
      document.body.style.cursor = "";
      atlas.texture.dispose();
      legendMaterial.dispose();
      legendGeometries.forEach(g => g.dispose());
      new Set(capGeometries).forEach(g => g.dispose());
      capMaterials.forEach(m => m.dispose());
    },
    [atlas, legendMaterial, legendGeometries, capGeometries, capMaterials],
  );

  // Per-key press state: real keys stay down while held; clicked keys sink
  // and spring back.
  const groups = useRef<(THREE.Group | null)[]>([]);
  const pressedAt = useRef<number[]>(keys.map(() => -Infinity));
  const held = useRef(new Set<number>());
  const invalidate = useThree(state => state.invalidate);
  // Real time, not accumulated frame deltas: frames only run on demand.
  const now = () => performance.now() / 1000;

  useEffect(() => {
    const indexOf = (physical: string) => keys.findIndex(k => k.physical === physical);
    const onDown = (e: KeyboardEvent) => {
      const i = indexOf(e.code);
      if (i === -1) return;
      held.current.add(i);
      invalidate();
    };
    const onUp = (e: KeyboardEvent) => {
      const i = indexOf(e.code);
      if (i === -1) return;
      held.current.delete(i);
      pressedAt.current[i] = now() - 0.05; // ease back up from fully down
      invalidate();
      // macOS swallows keyup for other keys while Cmd is held.
      if (e.key === "Meta") held.current.clear();
    };
    const reset = () => {
      held.current.clear();
      invalidate();
    };
    // A system shortcut (e.g. Cmd+Shift+4 for a screenshot) can swallow the
    // keyup of its modifiers, leaving them drawn down. Every pointer move says
    // which modifiers are really held: release the rest.
    const MODIFIER_FLAG: Record<string, "shiftKey" | "metaKey" | "altKey" | "ctrlKey"> = {
      Shift: "shiftKey",
      Meta: "metaKey",
      Alt: "altKey",
      Control: "ctrlKey",
    };
    const syncModifiers = (e: MouseEvent) => {
      let changed = false;
      held.current.forEach(i => {
        const flag = MODIFIER_FLAG[keys[i].code];
        if (flag && !e[flag]) {
          held.current.delete(i);
          changed = true;
        }
      });
      if (changed) invalidate();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", reset);
    window.addEventListener("pointermove", syncModifiers);
    return () => {
      window.removeEventListener("pointermove", syncModifiers);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", reset);
    };
  }, [keys, invalidate]);

  useFrame(() => {
    const time = now();
    let animating = false;
    keys.forEach((_, i) => {
      const g = groups.current[i];
      if (!g) return;
      const t = time - pressedAt.current[i];
      // Down fast, back up over ~0.15s.
      const depth = held.current.has(i) ? 1 : t < 0.05 ? t / 0.05 : Math.max(0, 1 - (t - 0.05) / 0.15);
      if (depth > 0 && !held.current.has(i)) animating = true;
      g.position.y = -depth * TRAVEL;
      capMaterials[i].color.lerpColors(CAP_COLOR, CAP_PRESSED, depth);
    });
    if (animating) invalidate();
  });

  const onDown = (e: ThreeEvent<PointerEvent>, i: number) => {
    e.stopPropagation();
    if (!keys[i].code) return;
    pressedAt.current[i] = now();
    invalidate();
    onKey(keys[i].code);
  };

  return (
    <group>
      {keys.map((k, i) => (
        <group
          key={i}
          position={[k.x, 0, k.z]}
          onPointerDown={e => onDown(e, i)}
          onPointerOver={e => {
            e.stopPropagation();
            document.body.style.cursor = k.code ? "pointer" : "";
          }}
          onPointerOut={() => (document.body.style.cursor = "")}
        >
          <group ref={el => void (groups.current[i] = el)}>
            <mesh geometry={capGeometries[i]} material={capMaterials[i]} />
            <mesh
              geometry={legendGeometries[i]}
              material={legendMaterial}
              position={[0, CAP_H + 0.0008, 0]}
              rotation-x={-Math.PI / 2}
            />
          </group>
        </group>
      ))}
    </group>
  );
}
