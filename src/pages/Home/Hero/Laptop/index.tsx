import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Html, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import type { Locale } from "../../../../contexts/LocaleContext";
import Terminal, { type TerminalHandle } from "../Terminal";
import Keyboard, { KEYBOARD_SIZE } from "./Keyboard";
import { flatSlab, roundedRect, slab } from "./geometry";
import { setLaptopHitTest } from "./hitTest";
import "./styles.scss";

// ── Dimensions (world units) ─────────────────────────────────────────
// The laptop is built from primitives, so there is no model to download.
// Proportions follow the 16" MacBook Pro (1 unit ≈ 10.75 cm).
const BASE = { w: 3.3, d: 2.3, h: 0.1 };
const LID = { w: 3.3, h: 2.24, t: 0.055 };
const LID_TILT = 0.3; // how far the lid leans back from vertical (rad)
const REST_YAW = 0.14; // resting turn: the screen faces a little to the right
const SCREEN = { w: 3.2, h: 2.07 };
const CHIN = 0.11; // black glass below the screen

// The terminal is a real DOM tree laid out at this size and mapped onto the
// screen by drei's <Html transform>: 1 CSS px = distanceFactor / 400 units.
const DOM_W = 960;
const DOM_H = Math.round((DOM_W * SCREEN.h) / SCREEN.w);
const DISTANCE_FACTOR = (400 * SCREEN.w) / DOM_W;

// The scene is modelled in small units but rendered 100x bigger. drei's
// <Html transform> maps world units to CSS px, and at the small scale the
// camera ends up a few "px" from the screen, where Chrome's 3D transforms lose
// precision and the terminal drifts off the laptop screen.
const WORLD_SCALE = 100;

const FOV = 24;
const REST_TARGET = new THREE.Vector3(0, 0.95, -0.2).multiplyScalar(WORLD_SCALE);
const REST_DIR = new THREE.Vector3(0, 0.52, 1).normalize();
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

const ALUMINIUM = new THREE.MeshStandardMaterial({ color: "#b8bbc1", metalness: 0.85, roughness: 0.33 });
const DARK = new THREE.MeshStandardMaterial({ color: "#08090a", metalness: 0.2, roughness: 0.6 });
const HINGE = new THREE.MeshStandardMaterial({ color: "#16171a", metalness: 0.5, roughness: 0.5 });
// Matte glass: lighter and less metallic than the aluminium around it, so it
// reads as a separate surface like on the real one.
const TRACKPAD = new THREE.MeshStandardMaterial({ color: "#d6d8dc", metalness: 0.3, roughness: 0.55 });
// The hairline gap around the trackpad.
const GROOVE = new THREE.MeshBasicMaterial({ color: "#55585e" });

// ── Geometry ──────────────────────────────────────────────────────────
// The keyboard well starts 2.3 cm from the hinge; the trackpad nearly
// touches it and ends half a centimetre from the front edge.
const WELL = { w: KEYBOARD_SIZE.w + 0.05, d: KEYBOARD_SIZE.d + 0.05 };
const KEYBOARD_Z = -BASE.d / 2 + 0.215 + WELL.d / 2;
const TRACKPAD_SIZE = { w: 1.48, d: 0.92 };
const TRACKPAD_Z = BASE.d / 2 - 0.053 - TRACKPAD_SIZE.d / 2;

const BASE_GEO = flatSlab(BASE.w, BASE.d, 0.1, BASE.h, { w: 0.42, d: 0.018 });
const LID_GEO = slab(LID.w, LID.h, 0.1, LID.t).translate(0, LID.h / 2, -LID.t / 2);
const BEZEL_GEO = new THREE.ShapeGeometry(roundedRect(LID.w - 0.024, LID.h - 0.024, 0.09), 16);
const WELL_GEO = new THREE.ShapeGeometry(roundedRect(WELL.w, WELL.d, 0.035), 8);
const TRACKPAD_GEO = flatSlab(TRACKPAD_SIZE.w, TRACKPAD_SIZE.d, 0.055, 0.003);
const GROOVE_GEO = new THREE.ShapeGeometry(roundedRect(TRACKPAD_SIZE.w + 0.014, TRACKPAD_SIZE.d + 0.014, 0.062), 16);

// Speaker grilles either side of the keyboard, from the well nearly to the
// edge: a fine grid of holes drawn once.
const GRILLE = { w: (BASE.w - WELL.w) / 2 - 0.05, d: WELL.d - 0.08 };
const GRILLE_X = (WELL.w / 2 + BASE.w / 2) / 2 - 0.005;
function grilleTexture() {
  const step = 10;
  const rows = 160;
  const cols = Math.round((GRILLE.w / GRILLE.d) * rows);
  const canvas = document.createElement("canvas");
  canvas.width = cols * step;
  canvas.height = rows * step;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#3a3c40";
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      ctx.beginPath();
      ctx.arc(x * step + step / 2, y * step + step / 2, step * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  return tex;
}

// Ports on the sides: [side, z, width, height, radius] (MagSafe, Thunderbolt
// and headphone on the left; HDMI, Thunderbolt and SD on the right).
const PORTS: [number, number, number, number, number][] = [
  [-1, -0.62, 0.15, 0.022, 0.011],
  [-1, -0.36, 0.085, 0.03, 0.015],
  [-1, -0.2, 0.085, 0.03, 0.015],
  [-1, 0.55, 0.032, 0.032, 0.016],
  [1, -0.55, 0.13, 0.04, 0.008],
  [1, -0.32, 0.085, 0.03, 0.015],
  [1, 0.42, 0.25, 0.012, 0.006],
];
const PORT_GEOS = PORTS.map(([, , w, h, r]) => new THREE.ShapeGeometry(roundedRect(w, h, r), 8));
type RigProps = {
  focusedRef: RefObject<boolean>;
  invalidateRef: RefObject<(() => void) | null>;
  screenRef: RefObject<THREE.Group | null>;
  laptopRef: RefObject<THREE.Group | null>;
  shadowRef: RefObject<THREE.Group | null>;
};

const SHADOW_OPACITY = 0.8;

// Eases the laptop and the camera between the resting three-quarter view and
// a straight-on view where the screen fills the frame (while typing).
function Rig({ focusedRef, invalidateRef, screenRef, laptopRef, shadowRef }: RigProps) {
  const { camera, size, invalidate, gl, raycaster } = useThree();
  invalidateRef.current = invalidate;
  const mouse = useRef({ x: 0, y: 0 });
  const target = useMemo(() => REST_TARGET.clone(), []);
  const tmp = useMemo(
    () => ({
      center: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      pos: new THREE.Vector3(),
      q: new THREE.Quaternion(),
    }),
    [],
  );

  // Let the page ask whether a point is on the laptop (see hitTest.ts).
  useEffect(() => {
    const ndc = new THREE.Vector2();
    setLaptopHitTest((x, y) => {
      const laptop = laptopRef.current;
      if (!laptop) return false;
      const r = gl.domElement.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) return false;
      ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      return raycaster.intersectObject(laptop, true).length > 0;
    });
    return () => setLaptopHitTest(null);
  }, [camera, gl, raycaster, laptopRef]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
      invalidate();
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, [invalidate]);

  useFrame((_, delta) => {
    const laptop = laptopRef.current;
    const screen = screenRef.current;
    if (!laptop || !screen) return;
    const focused = focusedRef.current;
    // Frames only run on demand, so the first one after a pause reports the
    // whole pause as delta: clamp it or the camera would jump.
    const dt = Math.min(delta, 1 / 30);
    const k = 1 - Math.exp(-dt * 4.5);
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const aspect = size.width / size.height;

    // Straight on while typing, turned a little to the right at rest.
    const rotY = focused ? 0 : REST_YAW;
    laptop.rotation.y += (rotY - laptop.rotation.y) * k;

    if (focused) {
      screen.getWorldPosition(tmp.center);
      screen.getWorldQuaternion(tmp.q);
      tmp.normal.set(0, 0, 1).applyQuaternion(tmp.q);
      const fit = 1.14;
      const d = WORLD_SCALE * Math.max((SCREEN.w * fit) / (2 * tan * aspect), (SCREEN.h * fit) / (2 * tan));
      tmp.pos.copy(tmp.center).addScaledVector(tmp.normal, d);
      target.lerp(tmp.center, k);
    } else {
      // Fit the whole laptop (about 3.7 x 2.8 units on screen) with margin.
      const d = WORLD_SCALE * Math.max(4.5 / (2 * tan * aspect), 3.95 / (2 * tan));
      // Follow the pointer by orbiting the camera a little, not by turning
      // the laptop: turned over a fixed floor, its shadow slid around under
      // the base. Kept small so no pose pushes the lid out of the canvas.
      tmp.normal
        .copy(REST_DIR)
        .applyAxisAngle(X_AXIS, -mouse.current.y * 0.015)
        .applyAxisAngle(Y_AXIS, -mouse.current.x * 0.035);
      tmp.pos.copy(REST_TARGET).addScaledVector(tmp.normal, d);
      target.lerp(REST_TARGET, k);
    }
    camera.position.lerp(tmp.pos, k);
    camera.lookAt(target);

    // The floor shadow is wider than the canvas: zoomed in, its cut-off edges
    // would show as a box on the light background. Fade it out meanwhile.
    const shadowTarget = focused ? 0 : SHADOW_OPACITY;
    const shadowMesh = shadowRef.current?.children[0] as THREE.Mesh | undefined;
    const shadowMat = shadowMesh?.material as THREE.MeshBasicMaterial | undefined;
    if (shadowMat) shadowMat.opacity += (shadowTarget - shadowMat.opacity) * k;

    // Keep rendering until everything has settled, then go idle.
    const moving =
      camera.position.distanceToSquared(tmp.pos) > 0.01 ||
      target.distanceToSquared(focused ? tmp.center : REST_TARGET) > 0.01 ||
      Math.abs(rotY - laptop.rotation.y) > 1e-4 ||
      (shadowMat !== undefined && Math.abs(shadowTarget - shadowMat.opacity) > 1e-3);
    if (moving) invalidate();
  });

  return null;
}

function Ready({ onReady }: { onReady?: () => void }) {
  useEffect(() => {
    const id = requestAnimationFrame(() => onReady?.());
    return () => cancelAnimationFrame(id);
  }, [onReady]);
  return null;
}

type Props = {
  locale: Locale;
  terminalRef: RefObject<TerminalHandle | null>;
  onReady?: () => void;
};

// Menu bar clock, like the real one ("Thu 31 Dec 5:27 PM"): the visitor's
// own time, updated every few seconds.
const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const TIME_FORMAT = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
function Clock() {
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setTime(new Date());
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span className="laptop_menubar_clock">
      {DATE_FORMAT.format(time).replace(",", "")}
      <span className="laptop_menubar_time">{TIME_FORMAT.format(time)}</span>
    </span>
  );
}

// Status icons right of the notch: battery, Wi-Fi, search, Control Center.
// One svg each, so the menu bar's gap spaces them evenly, like the real one.
function MenubarIcons() {
  const icon = { height: 12, fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" } as const;
  return (
    <>
      {/* Battery: a solid pill, the drained end dimmer, and the terminal nub */}
      <svg {...icon} width={22} viewBox="0 0 22 12" stroke="none" fill="currentColor">
        <clipPath id="laptop-battery">
          <rect x="0" y="1.5" width="19" height="9" rx="3" />
        </clipPath>
        <g clipPath="url(#laptop-battery)">
          <rect x="0" y="1.5" width="19" height="9" opacity="0.4" />
          <rect x="0" y="1.5" width="16" height="9" />
        </g>
        <rect x="19.8" y="4.2" width="1.7" height="3.6" rx="0.85" opacity="0.4" />
      </svg>
      <svg {...icon} width={14} viewBox="0 0 14 12" strokeWidth={2}>
        <path d="M1.2 4.4a8.2 8.2 0 0 1 11.6 0M3.5 6.8a4.9 4.9 0 0 1 7 0" />
        <path d="M7 11.2L5.2 9.3a2.6 2.6 0 0 1 3.6 0z" fill="currentColor" strokeWidth={1} strokeLinejoin="round" />
      </svg>
      <svg {...icon} width={12} viewBox="0 0 12 12">
        <circle cx="4.9" cy="4.9" r="3.6" />
        <path d="M7.6 7.6L10.6 10.6" />
      </svg>
      {/* Control Center: two outlined toggles, each with a ring at one end
          (left on top, right below) */}
      <svg {...icon} width={14} viewBox="0 0 14 12" strokeWidth={1.3}>
        <rect x="0.65" y="0.65" width="12.7" height="4.7" rx="2.35" />
        <rect x="0.65" y="6.65" width="12.7" height="4.7" rx="2.35" />
        <circle cx="3" cy="3" r="1.4" />
        <circle cx="11" cy="9" r="1.4" />
      </svg>
    </>
  );
}

export default function Laptop({ locale, terminalRef, onReady }: Props) {
  const focusedRef = useRef(false);
  const invalidateRef = useRef<(() => void) | null>(null);
  // The flag also goes on <html> so CSS outside the canvas (the background)
  // can calm down while zoomed, without re-rendering React.
  const setFocused = useCallback((f: boolean) => {
    focusedRef.current = f;
    invalidateRef.current?.();
    document.documentElement.toggleAttribute("data-zoomed", f);
  }, []);
  useEffect(() => () => document.documentElement.removeAttribute("data-zoomed"), []);

  // The screen lives inside drei's preserve-3d transform, where Chromium's
  // compositor often misses trackpad scrolling (Brave, Chrome on macOS): the
  // terminal would not scroll. Scroll it by hand instead.
  // (drei mounts the screen in its own React root, so listen on window.)
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      // Zoomed in, the page has nothing else to scroll: the wheel drives the
      // terminal wherever the pointer is (bezel, background).
      if (e.ctrlKey) return; // pinch-zoom stays the browser's
      const onScreen = (e.target as Element | null)?.closest?.(".laptop_screen");
      if (!onScreen && !focusedRef.current) return;
      const body = document.querySelector<HTMLElement>(".laptop_screen .terminal_body");
      if (!body || body.scrollHeight <= body.clientHeight) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? body.clientHeight : 1;
      body.scrollTop += e.deltaY * unit;
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, []);
  const laptopRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Group>(null);
  const screenRef = useRef<THREE.Group>(null);
  const grilleMaterial = useMemo(
    () => new THREE.MeshBasicMaterial({ map: grilleTexture(), transparent: true, opacity: 0.75, depthWrite: false }),
    [],
  );
  useEffect(
    () => () => {
      grilleMaterial.map?.dispose();
      grilleMaterial.dispose();
    },
    [grilleMaterial],
  );

  return (
    // Renders only while something moves (camera, mouse follow, keys): a
    // still scene costs no GPU time.
    <Canvas
      frameloop="demand"
      camera={{ fov: FOV, position: [0, 200, 700], near: 10, far: 10000 }}
      dpr={[1, 2]}
      gl={{ alpha: true, antialias: true }}
      style={{ position: "absolute", inset: 0 }}
    >
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.5} position={[0, 5, 2]} scale={[8, 2, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.5} position={[-5, 2, 1]} scale={[2, 6, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.2} position={[5, 1, 2]} scale={[2, 6, 1]} rotation-y={-Math.PI / 2} />
        <Lightformer form="rect" intensity={0.8} position={[0, 2, -5]} scale={[10, 5, 1]} />
        {/* Low in front: lights the sides of the base, which face the viewer */}
        <Lightformer form="rect" intensity={0.7} position={[0, -3, 6]} scale={[12, 4, 1]} rotation-y={Math.PI} />
      </Environment>
      <ambientLight intensity={0.25} />

      <group scale={WORLD_SCALE}>
        <group ref={laptopRef} rotation={[0, REST_YAW, 0]}>
          {/* Base */}
          <mesh geometry={BASE_GEO} material={ALUMINIUM} />
          <mesh
            geometry={WELL_GEO}
            position={[0, BASE.h + 0.001, KEYBOARD_Z]}
            rotation-x={-Math.PI / 2}
            material={DARK}
          />
          {/* Clicking a key types it into the terminal */}
          <group position={[0, BASE.h + 0.001, KEYBOARD_Z]}>
            <Keyboard onKey={code => terminalRef.current?.key(code)} />
          </group>
          {[-1, 1].map(side => (
            <mesh
              key={side}
              position={[side * GRILLE_X, BASE.h + 0.001, KEYBOARD_Z]}
              rotation-x={-Math.PI / 2}
              material={grilleMaterial}
            >
              <planeGeometry args={[GRILLE.w, GRILLE.d]} />
            </mesh>
          ))}
          <mesh
            geometry={GROOVE_GEO}
            position={[0, BASE.h + 0.0005, TRACKPAD_Z]}
            rotation-x={-Math.PI / 2}
            material={GROOVE}
          />
          <mesh geometry={TRACKPAD_GEO} position={[0, BASE.h - 0.0015, TRACKPAD_Z]} material={TRACKPAD} />
          {/* Hinge: a black spine with aluminium ends, along the back edge */}
          <mesh position={[0, BASE.h * 0.45, -BASE.d / 2 + 0.01]} rotation-z={Math.PI / 2} material={ALUMINIUM}>
            <cylinderGeometry args={[0.05, 0.05, 2.6, 24]} />
          </mesh>
          <mesh position={[0, BASE.h * 0.45, -BASE.d / 2 + 0.01]} rotation-z={Math.PI / 2} material={HINGE}>
            <cylinderGeometry args={[0.053, 0.053, 2.42, 24]} />
          </mesh>
          {PORTS.map(([side, z, , h], i) => (
            <mesh
              key={i}
              geometry={PORT_GEOS[i]}
              position={[side * (BASE.w / 2 + 0.0005), BASE.h * 0.48 + (h > 0.035 ? 0.004 : 0), z]}
              rotation-y={(side * Math.PI) / 2}
              material={DARK}
            />
          ))}

          {/* Lid, pivoting on the hinge */}
          <group position={[0, BASE.h * 0.45, -BASE.d / 2 + 0.01]} rotation-x={-LID_TILT}>
            <mesh geometry={LID_GEO} material={ALUMINIUM} />
            {/* Black glass nearly to the edge, a little taller at the bottom */}
            <mesh geometry={BEZEL_GEO} position={[0, LID.h / 2, LID.t / 2 + 0.001]} material={DARK} />
            <group ref={screenRef} position={[0, CHIN + SCREEN.h / 2, LID.t / 2 + 0.003]}>
              <Html
                transform
                center
                distanceFactor={DISTANCE_FACTOR}
                zIndexRange={[20, 0]}
                style={{ width: DOM_W, height: DOM_H }}
              >
                {/* macOS: menu bar around the camera notch, the terminal in a
                    window on the desktop */}
                <div className="laptop_screen">
                  <div className="laptop_menubar" aria-hidden="true">
                    <span className="laptop_menubar_app">Terminal</span>
                    <span>Shell</span>
                    <span>Edit</span>
                    <span>View</span>
                    <span>Window</span>
                    <span>Help</span>
                    <span className="laptop_menubar_notch" />
                    <MenubarIcons />
                    <Clock />
                  </div>
                  <div className="laptop_window">
                    <Terminal locale={locale} ref={terminalRef} onFocusChange={setFocused} />
                  </div>
                  {/* Light catching the glass */}
                  <div className="laptop_glare" aria-hidden="true" />
                </div>
              </Html>
            </group>
          </group>
        </group>
      </group>

      {/* The laptop never moves (the camera does), so the shadow holds still.
          Low enough that the top of the lid casts nothing: its shadow smeared
          behind the laptop. */}
      <ContactShadows
        ref={shadowRef}
        position={[0, -0.1, 0]}
        opacity={SHADOW_OPACITY}
        scale={7 * WORLD_SCALE}
        blur={1.4}
        far={1.2 * WORLD_SCALE}
        resolution={512}
      />
      <Rig
        focusedRef={focusedRef}
        invalidateRef={invalidateRef}
        screenRef={screenRef}
        laptopRef={laptopRef}
        shadowRef={shadowRef}
      />
      <Ready onReady={onReady} />
    </Canvas>
  );
}
