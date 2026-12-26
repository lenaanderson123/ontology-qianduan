import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Crosshair, Maximize2, Minimize2, Pause, Play, RotateCcw, Sparkles, X } from 'lucide-react';
import type { Star3DNode } from '../lib/expandedDataset';
import { STAGES } from '../lib/qualityEngine';
import type { WorkflowPlan } from '../types/quality';

export interface ProjectedStageBeacon {
  idx: number;
  x: number;
  y: number;
  visible: boolean;
  z: number;
}

interface Galaxy3DViewportProps {
  nodes: Star3DNode[];
  edges: Array<{ a: number; b: number; stageIdx: number; isCoreEdge: boolean }>;
  stageCentroids: Array<{ x: number; y: number; z: number }>;
  hitsByStage: Array<Set<string>>;
  cumulativeCount: number;
  activeStage: number;
  scanProgressRef: React.MutableRefObject<number>;
  plan: WorkflowPlan | null;
  highlightKind: string | null;
  selectedStarKey: string | null;
  onSelectStar: (star: Star3DNode | null) => void;
  onStageBeaconsFrame: (beacons: ProjectedStageBeacon[]) => void;
  showFunnelCard: boolean;
  onDismissFunnel: () => void;
  onToggleFunnel: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

const _tmpVec = new THREE.Vector3();
const _tmpColor = new THREE.Color();

const _coolDot = new THREE.Color('#93c5fd');
const _goldHot = new THREE.Color('#fef08a');
const _goldBright = new THREE.Color('#facc15');
const _amberEdge = new THREE.Color('#f59e0b');
const _dimCol = new THREE.Color('#1e293b');
const _white = new THREE.Color('#ffffff');

// ------------------------------------------------------------------
// EXACT VIDEO STAR SPHERE (NO outer rings, NO bubble shell!):
// - LEFT hemisphere: pure small twinkling silver/white/ice-blue dots
// - RIGHT hemisphere: crisp blazing 24K golden-yellow sparkling pearls
//   mounted at the tips of sweeping golden radial rays!
// ------------------------------------------------------------------
const STAR_VERT = `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aFireOrder;
  attribute float aIsWarm;
  attribute float aLocked;
  uniform float uPixelRatio;
  uniform float uScanProg;
  uniform float uTime;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlint;
  varying float vSide;

  void main() {
    float startT = aFireOrder * 0.78;
    float shoot = clamp((uScanProg - startT) / 0.16, 0.0, 1.0);
    float eased = 1.0 - pow(1.0 - shoot, 3.0);

    // Right-side stars shoot out along their rays from core -> full radius;
    // Left-side dots stay gently suspended as a delicate twinkling spherical mist!
    float ext = mix(1.0, max(0.06, eased), aIsWarm * (1.0 - aLocked));
    vec3 displaced = position * ext;

    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    float dist = max(6.0, -mvPos.z);

    // True 3D spherical normal relative to orb center (0,0,0) in view space!
    vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec3 sphN = normalize(mvPos.xyz - mvCenter.xyz + vec3(0.0001));
    // Strong sculptural front-facing vs rear-facing spherical curvature!
    float facing = clamp(sphN.z * 0.5 + 0.5, 0.0, 1.0); // 1 = front face, 0 = back face
    // Real directional 3D sunlight from upper-front-right
    float lambert = clamp(dot(sphN, normalize(vec3(0.45, 0.42, 0.78))), 0.0, 1.0);
    float depth = clamp((40.0 - dist) / 25.0, 0.0, 1.0);

    // Clean vertical split: LEFT small twinkling silver/ice dots, RIGHT blazing 24K golden burst!
    float side = smoothstep(-2.2, 1.8, mvPos.x);
    vSide = side;

    // Delicate intermittent sparkle twinkle (gold coin shimmer on right, crisp starlight on left)
    float w = sin(uTime * (2.5 + fract(aFireOrder * 17.3) * 2.8) + aFireOrder * 47.0);
    float glint = pow(max(0.0, w), 10.0) * (0.35 + 0.65 * facing);
    float spark = (shoot > 0.02 && shoot < 0.99) ? (1.0 - abs(shoot - 0.5) * 1.8) : 0.0;
    vGlint = clamp(glint + spark * 0.65 * side, 0.0, 1.0);

    // Shade back side softly darker and front-upper face brighter -> instant unmistakable 3D sphere!
    float shade = 0.24 + 0.36 * facing + 0.52 * lambert;
    vec3 coolCol = mix(vec3(0.56, 0.80, 0.98), vec3(0.92, 0.96, 1.0), fract(aFireOrder * 11.3)) * shade;
    vec3 goldCol = mix(vec3(1.0, 0.64, 0.02), vec3(1.0, 0.88, 0.16), fract(aFireOrder * 13.7)) * (0.35 + 0.75 * shade);
    vec3 baseCol = mix(coolCol, goldCol, side);
    vec3 litCol = mix(baseCol, mix(vec3(1.0), vec3(1.0, 0.96, 0.52), side), vGlint * 0.75);

    vColor = mix(litCol, aColor, aLocked * 0.75);

    // Strong foreshortening size difference between front & back hemisphere
    float perspScale = 0.42 + pow(facing, 1.25) * 0.95;
    float leftSize = aSize * 0.62 + glint * 2.0;
    float rightSize = aSize * 1.15 + vGlint * 4.6;
    float sizeFinal = mix(leftSize, rightSize, side) * perspScale + (aLocked * 2.0);

    float leftAlpha = (0.14 + pow(facing, 1.5) * 0.72 + glint * 0.45);
    float rightAlpha = (0.20 + pow(facing, 1.35) * 0.80) * mix(0.28, 1.0, eased) + vGlint * 0.48;
    vAlpha = clamp(mix(mix(leftAlpha, rightAlpha, side), 1.0, aLocked), 0.0, 1.0);

    gl_PointSize = clamp(sizeFinal * uPixelRatio * (44.0 / dist), 1.2, 24.0 + depth * 2.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STAR_FRAG = `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlint;
  varying float vSide;
  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = smoothstep(0.28, 0.0, d);
    float halo = pow(max(0.0, 1.0 - d * 2.0), 2.1);
    // Crisp 4-point coin star-flare when glinting!
    float starX = max(0.0, 1.0 - abs(uv.y) * 10.0) * max(0.0, 1.0 - abs(uv.x) * 2.1);
    float starY = max(0.0, 1.0 - abs(uv.x) * 10.0) * max(0.0, 1.0 - abs(uv.y) * 2.1);
    float flare = pow(max(starX, starY), 1.8) * vGlint;

    vec3 centerTint = mix(vec3(0.95, 0.98, 1.0), vec3(1.0, 0.95, 0.55), vSide);
    vec3 col = mix(vColor, centerTint, core * 0.65 + flare * 0.5);
    float boost = mix(1.05, 1.32, vSide) + flare * 0.55;
    gl_FragColor = vec4(col * boost, clamp((core * 1.0 + halo * 0.62 + flare * 0.85) * vAlpha, 0.0, 1.0));
  }
`;

// ------------------------------------------------------------------
// LEFT SMALL TWINKLING MIST DOTS (950 extra delicate pinpoint stars!)
// Pure spherical dot cloud with zero lines — exact video left half!
// ------------------------------------------------------------------
const MIST_VERT = `
  attribute float aSize;
  attribute float aPhase;
  uniform float uPixelRatio;
  uniform float uTime;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlint;
  varying float vSide;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec3 sphN = normalize(mvPos.xyz - mvCenter.xyz + vec3(0.0001));
    float facing = clamp(sphN.z * 0.5 + 0.5, 0.0, 1.0);
    float lambert = clamp(dot(sphN, normalize(vec3(0.45, 0.42, 0.78))), 0.0, 1.0);
    float dist = max(6.0, -mvPos.z);

    float side = smoothstep(-2.2, 2.0, mvPos.x);
    vSide = side;

    float w = sin(uTime * (2.2 + fract(aPhase * 0.43) * 3.0) + aPhase * 5.7);
    float glint = pow(max(0.0, w), 11.0) * (0.25 + 0.75 * facing);
    vGlint = glint;

    float shade = 0.22 + 0.34 * facing + 0.56 * lambert;
    vec3 coolC = mix(vec3(0.56, 0.80, 0.98), vec3(0.92, 0.96, 1.0), fract(aPhase * 0.31)) * shade;
    vec3 goldC = mix(vec3(1.0, 0.66, 0.04), vec3(1.0, 0.90, 0.20), fract(aPhase * 0.67)) * (0.32 + 0.75 * shade);
    vColor = mix(coolC, goldC, side);

    float baseA = mix(0.12 + pow(facing, 1.55) * 0.68, 0.18 + pow(facing, 1.4) * 0.78, side);
    vAlpha = clamp(baseA + glint * 0.52, 0.0, 1.0);
    float sz = aSize * mix(0.68, 1.08, side) * (0.40 + pow(facing, 1.25) * 0.98) + glint * 3.0;
    gl_PointSize = clamp(sz * uPixelRatio * (40.0 / dist), 1.2, 15.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const MIST_FRAG = `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlint;
  varying float vSide;
  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float core = smoothstep(0.32, 0.0, d);
    float halo = pow(max(0.0, 1.0 - d * 2.0), 2.2);
    float starX = max(0.0, 1.0 - abs(uv.y) * 9.5) * max(0.0, 1.0 - abs(uv.x) * 2.1);
    float starY = max(0.0, 1.0 - abs(uv.x) * 9.5) * max(0.0, 1.0 - abs(uv.y) * 2.1);
    float flare = pow(max(starX, starY), 1.9) * vGlint;
    vec3 tint = mix(vec3(0.95, 0.98, 1.0), vec3(1.0, 0.96, 0.58), vSide);
    vec3 col = mix(vColor, tint, core * 0.55 + flare * 0.45);
    gl_FragColor = vec4(col * (1.12 + flare * 0.5), clamp((core + halo * 0.55 + flare * 0.78) * vAlpha, 0.0, 1.0));
  }
`;

// ------------------------------------------------------------------
// RIGHT-SIDE GOLDEN RADIAL RAYS ONLY ("左边是小的闪的点，右边有线"!)
// Left side is cleanly masked out by smoothstep(-1.5, 2.2, mvPos.x)
// ------------------------------------------------------------------
const SPOKE_VERT = `
  attribute float aEndFlag;
  attribute float aFireOrder;
  attribute float aVisible;
  attribute float aLocked;
  attribute vec3 aColor;
  attribute float aBaseAlpha;
  uniform float uScanProg;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float startT = aFireOrder * 0.78;
    float shoot = clamp((uScanProg - startT) / 0.16, 0.0, 1.0);
    float eased = 1.0 - pow(1.0 - shoot, 3.0);

    float tipExt = mix(max(0.04, eased), 1.0, aLocked);
    float mult = mix(0.03, tipExt, aEndFlag);

    vec3 p = position * mult;
    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    vec4 mvTip = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;

    // Mask lines strictly to the RIGHT hemisphere (just like the video!)
    float rightMask = smoothstep(-1.8, 2.4, mvTip.x);
    float spark = (shoot > 0.02 && shoot < 0.99) ? (1.0 - abs(shoot - 0.5) * 1.8) : 0.0;

    // Rich molten gold ray fading warmly from core to bright amber-gold tip!
    vec3 goldRay = mix(vec3(1.0, 0.90, 0.42), vec3(1.0, 0.68, 0.05), aEndFlag);
    vColor = mix(goldRay, aColor, aLocked * 0.7);

    float dist = max(8.0, -mvPos.z);
    float depth = clamp((48.0 - dist) / 31.0, 0.0, 1.0);
    float endMul = mix(0.32, 0.96 + spark * 0.5, aEndFlag);
    float vis = max(aVisible * rightMask, aLocked);
    vAlpha = clamp(aBaseAlpha * endMul * (0.45 + depth * 0.55) * vis * max(eased, aLocked), 0.0, 1.0);
  }
`;

const SPOKE_FRAG = `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    if (vAlpha < 0.008) discard;
    gl_FragColor = vec4(vColor * 1.18, vAlpha);
  }
`;

const ARC_VERT = `
  attribute vec3 aColor;
  attribute float aAlpha;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ARC_FRAG = `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    gl_FragColor = vec4(vColor, vAlpha);
  }
`;

export const Galaxy3DViewport: React.FC<Galaxy3DViewportProps> = ({
  nodes,
  edges,
  stageCentroids,
  hitsByStage,
  cumulativeCount,
  activeStage,
  scanProgressRef,
  plan,
  highlightKind,
  selectedStarKey,
  onSelectStar,
  onStageBeaconsFrame,
  showFunnelCard,
  onDismissFunnel,
  onToggleFunnel,
  isFullscreen = false,
  onToggleFullscreen,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [hoveredStar, setHoveredStar] = useState<{ star: Star3DNode; x: number; y: number } | null>(null);

  const autoRotateRef = useRef(true);
  const activeStageRef = useRef(activeStage);
  const onBeaconsRef = useRef(onStageBeaconsFrame);
  const onSelectStarRef = useRef(onSelectStar);
  const controlsRef = useRef<OrbitControls | null>(null);
  const resetAnimRef = useRef(false);
  const activeReticleRef = useRef<HTMLDivElement>(null);
  const hoverIdRef = useRef<string | null>(null);

  const gpuRef = useRef<{
    starGeo: THREE.BufferGeometry;
    spokeGeo: THREE.BufferGeometry;
    arcGeo: THREE.BufferGeometry;
    activeEdges: Array<{ a: number; b: number; stageIdx: number; isCoreEdge: boolean }>;
    isWarm: Uint8Array;
    hasSpoke: Uint8Array;
  } | null>(null);

  useEffect(() => { autoRotateRef.current = autoRotate; }, [autoRotate]);
  useEffect(() => { activeStageRef.current = activeStage; }, [activeStage]);
  useEffect(() => { onBeaconsRef.current = onStageBeaconsFrame; }, [onStageBeaconsFrame]);
  useEffect(() => { onSelectStarRef.current = onSelectStar; }, [onSelectStar]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || nodes.length === 0) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = Math.max(180, mount.clientWidth);
    let height = Math.max(180, mount.clientHeight);
    let canvasRect = mount.getBoundingClientRect();
    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.setClearColor(0x020408, 1);
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(52, width / height, 0.5, 220);
    camera.position.set(0, 0.5, 27.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 15;
    controls.maxDistance = 52;
    controls.autoRotate = false;
    controls.addEventListener('start', () => { resetAnimRef.current = false; });
    controlsRef.current = controls;

    const galaxy = new THREE.Group();
    galaxy.scale.set(1.03, 0.92, 1.03);
    scene.add(galaxy);

    // Pure deep-void center golden supernova pinprick core (NO outer rings, NO bubble halo!)
    const coreCanvas = document.createElement('canvas');
    coreCanvas.width = 128;
    coreCanvas.height = 128;
    const cctx = coreCanvas.getContext('2d')!;
    const cg = cctx.createRadialGradient(64, 64, 1, 64, 64, 64);
    cg.addColorStop(0, 'rgba(255,252,220,1)');
    cg.addColorStop(0.16, 'rgba(255,212,48,0.85)');
    cg.addColorStop(0.42, 'rgba(245,158,11,0.18)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    cctx.fillStyle = cg;
    cctx.fillRect(0, 0, 128, 128);
    const coreTex = new THREE.CanvasTexture(coreCanvas);
    coreTex.colorSpace = THREE.SRGBColorSpace;
    const coreSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: coreTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    coreSprite.scale.set(3.8 / 1.03, 3.8 / 0.92, 1);
    galaxy.add(coreSprite);

    const starCount = nodes.length;
    const fireOrder = new Float32Array(starCount);
    const isWarm = new Uint8Array(starCount);
    const hasSpoke = new Uint8Array(starCount);

    nodes.forEach((n, i) => {
      const warm = n.x3 > -0.8;
      isWarm[i] = warm ? 1 : 0;
      // Rich crisp rays ONLY on right side (shader also masks mvTip.x dynamically during rotation!)
      hasSpoke[i] = n.isCore || i % 3 === 0 ? 1 : 0;
      const angle = Math.atan2(n.y3, n.x3);
      const normAngle = ((angle + Math.PI * 0.52) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2);
      const jitter = ((i * 73) % 100) * 0.0028;
      fireOrder[i] = Math.min(0.99, Math.max(0.01, normAngle * 0.85 + jitter));
    });

    // 1) Dense spherical-shell twinkling mist (1,600 dots locked tightly on curved shell!)
    //    No outer circles needed — true spherical surface curvature + Lambert shading pops in 3D!
    const mistCount = 1600;
    const mistPos = new Float32Array(mistCount * 3);
    const mistSize = new Float32Array(mistCount);
    const mistPhase = new Float32Array(mistCount);
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < mistCount; i++) {
      const y = 1 - (i / (mistCount - 1)) * 2;
      const rr = Math.sqrt(Math.max(0, 1 - y * y));
      const th = goldenAngle * i;
      // 85% tightly wrapped on crisp spherical surface shell (r=11.2..12.25), 15% soft inner depth!
      const h = ((i * 83) % 100) / 100;
      const rad = i % 7 === 0 ? 5.0 + h * 5.6 : 11.2 + h * 1.05;
      mistPos[i * 3] = Math.cos(th) * rr * rad;
      mistPos[i * 3 + 1] = y * rad;
      mistPos[i * 3 + 2] = Math.sin(th) * rr * rad;
      mistSize[i] = i % 10 === 0 ? 3.1 : 1.3 + (i % 4) * 0.34;
      mistPhase[i] = i * 0.41;
    }
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
    mistGeo.setAttribute('aSize', new THREE.BufferAttribute(mistSize, 1));
    mistGeo.setAttribute('aPhase', new THREE.BufferAttribute(mistPhase, 1));
    const mistMat = new THREE.ShaderMaterial({
      uniforms: { uPixelRatio: { value: pixelRatio }, uTime: { value: 0 } },
      vertexShader: MIST_VERT,
      fragmentShader: MIST_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    galaxy.add(new THREE.Points(mistGeo, mistMat));

    // 2) 1,508 REAL+EXPANDED Star Nodes (small twinkling cool left / blazing golden right!)
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const starSize = new Float32Array(starCount);
    const starAlpha = new Float32Array(starCount);
    const starFire = new Float32Array(starCount);
    const starWarm = new Float32Array(starCount);
    const starLocked = new Float32Array(starCount);
    nodes.forEach((n, i) => {
      // Snap node radii onto a tight sculptural globe shell (r=9.6..12.6) for crisp 3D roundness!
      const rawR = Math.hypot(n.x3, n.y3, n.z3) || 1;
      const targetR = n.isCore ? 9.8 + n.radiusNorm * 2.8 : 11.4 + n.radiusNorm * 1.25;
      const scaleR = targetR / rawR;
      starPos[i * 3] = n.x3 * scaleR;
      starPos[i * 3 + 1] = n.y3 * scaleR;
      starPos[i * 3 + 2] = n.z3 * scaleR;
      starFire[i] = fireOrder[i];
      starWarm[i] = isWarm[i];
      starSize[i] = n.size * 1.9;
      starAlpha[i] = 0.94;
      starLocked[i] = 0;
    });
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
    starGeo.setAttribute('aAlpha', new THREE.BufferAttribute(starAlpha, 1));
    starGeo.setAttribute('aFireOrder', new THREE.BufferAttribute(starFire, 1));
    starGeo.setAttribute('aIsWarm', new THREE.BufferAttribute(starWarm, 1));
    starGeo.setAttribute('aLocked', new THREE.BufferAttribute(starLocked, 1));
    const starMat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: pixelRatio },
        uScanProg: { value: scanProgressRef.current },
        uTime: { value: 0 },
      },
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    galaxy.add(new THREE.Points(starGeo, starMat));

    // 3) RIGHT-ONLY Golden Radial Rays shooting out cleanly from core!
    const spokePos = new Float32Array(starCount * 6);
    const spokeEndFlag = new Float32Array(starCount * 2);
    const spokeFire = new Float32Array(starCount * 2);
    const spokeVis = new Float32Array(starCount * 2);
    const spokeLocked = new Float32Array(starCount * 2);
    const spokeCol = new Float32Array(starCount * 6);
    const spokeBaseAlpha = new Float32Array(starCount * 2);
    nodes.forEach((n, i) => {
      const b = i * 6;
      const ab = i * 2;
      const rawR = Math.hypot(n.x3, n.y3, n.z3) || 1;
      const targetR = n.isCore ? 9.8 + n.radiusNorm * 2.8 : 11.4 + n.radiusNorm * 1.25;
      const scaleR = targetR / rawR;
      const sx = n.x3 * scaleR;
      const sy = n.y3 * scaleR;
      const sz = n.z3 * scaleR;
      spokePos[b] = sx; spokePos[b + 1] = sy; spokePos[b + 2] = sz;
      spokePos[b + 3] = sx; spokePos[b + 4] = sy; spokePos[b + 5] = sz;
      spokeEndFlag[ab] = 0; spokeEndFlag[ab + 1] = 1;
      spokeFire[ab] = fireOrder[i]; spokeFire[ab + 1] = fireOrder[i];
      spokeVis[ab] = hasSpoke[i]; spokeVis[ab + 1] = hasSpoke[i];
      spokeLocked[ab] = 0; spokeLocked[ab + 1] = 0;
    });
    const spokeGeo = new THREE.BufferGeometry();
    spokeGeo.setAttribute('position', new THREE.BufferAttribute(spokePos, 3));
    spokeGeo.setAttribute('aEndFlag', new THREE.BufferAttribute(spokeEndFlag, 1));
    spokeGeo.setAttribute('aFireOrder', new THREE.BufferAttribute(spokeFire, 1));
    spokeGeo.setAttribute('aVisible', new THREE.BufferAttribute(spokeVis, 1));
    spokeGeo.setAttribute('aLocked', new THREE.BufferAttribute(spokeLocked, 1));
    spokeGeo.setAttribute('aColor', new THREE.BufferAttribute(spokeCol, 3));
    spokeGeo.setAttribute('aBaseAlpha', new THREE.BufferAttribute(spokeBaseAlpha, 1));
    const spokeMat = new THREE.ShaderMaterial({
      uniforms: { uScanProg: { value: scanProgressRef.current } },
      vertexShader: SPOKE_VERT,
      fragmentShader: SPOKE_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    galaxy.add(new THREE.LineSegments(spokeGeo, spokeMat));

    // 4) Whisper-thin Inner Entity Arcs
    const segsPerEdge = 5;
    const activeEdges = edges.slice(0, 100);
    const arcPos = new Float32Array(activeEdges.length * segsPerEdge * 6);
    const arcCol = new Float32Array(activeEdges.length * segsPerEdge * 6);
    const arcAlpha = new Float32Array(activeEdges.length * segsPerEdge * 2);
    const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), ctrl = new THREE.Vector3();
    const cur = new THREE.Vector3(), nxt = new THREE.Vector3();
    activeEdges.forEach((e, eIdx) => {
      const na = nodes[e.a], nb = nodes[e.b];
      if (!na || !nb) return;
      p0.set(na.x3, na.y3, na.z3).clampLength(0, 14.8);
      p1.set(nb.x3, nb.y3, nb.z3).clampLength(0, 14.8);
      ctrl.copy(p0).add(p1).multiplyScalar(0.28);
      for (let s = 0; s < segsPerEdge; s++) {
        const t0 = s / segsPerEdge, t1 = (s + 1) / segsPerEdge;
        const i0 = 1 - t0, i1 = 1 - t1;
        cur.set(
          i0 * i0 * p0.x + 2 * i0 * t0 * ctrl.x + t0 * t0 * p1.x,
          i0 * i0 * p0.y + 2 * i0 * t0 * ctrl.y + t0 * t0 * p1.y,
          i0 * i0 * p0.z + 2 * i0 * t0 * ctrl.z + t0 * t0 * p1.z
        );
        nxt.set(
          i1 * i1 * p0.x + 2 * i1 * t1 * ctrl.x + t1 * t1 * p1.x,
          i1 * i1 * p0.y + 2 * i1 * t1 * ctrl.y + t1 * t1 * p1.y,
          i1 * i1 * p0.z + 2 * i1 * t1 * ctrl.z + t1 * t1 * p1.z
        );
        const base = (eIdx * segsPerEdge + s) * 6;
        arcPos[base] = cur.x; arcPos[base + 1] = cur.y; arcPos[base + 2] = cur.z;
        arcPos[base + 3] = nxt.x; arcPos[base + 4] = nxt.y; arcPos[base + 5] = nxt.z;
      }
    });
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPos, 3));
    arcGeo.setAttribute('aColor', new THREE.BufferAttribute(arcCol, 3));
    arcGeo.setAttribute('aAlpha', new THREE.BufferAttribute(arcAlpha, 1));
    const arcMat = new THREE.ShaderMaterial({
      vertexShader: ARC_VERT,
      fragmentShader: ARC_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    galaxy.add(new THREE.LineSegments(arcGeo, arcMat));

    const beaconObjects = stageCentroids.map((c) => {
      const grp = new THREE.Object3D();
      grp.position.set(c.x, c.y, c.z).clampLength(0, 12.2);
      galaxy.add(grp);
      return grp;
    });

    gpuRef.current = { starGeo, spokeGeo, arcGeo, activeEdges, isWarm, hasSpoke };
    if (!isSoftwareGl) renderer.compile(scene, camera);

    const updateRect = () => {
      width = Math.max(180, mount.clientWidth);
      height = Math.max(180, mount.clientHeight);
      canvasRect = mount.getBoundingClientRect();
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    const ro = new ResizeObserver(updateRect);
    ro.observe(mount);
    window.addEventListener('resize', updateRect);

    const findClosestStar = (clientX: number, clientY: number, maxDist: number) => {
      const rect = mount.getBoundingClientRect();
      const mx = clientX - rect.left;
      const my = clientY - rect.top;
      let best: Star3DNode | null = null;
      let bx = 0, by = 0, bestD = maxDist;
      const gw = galaxy.matrixWorld;
      for (let i = 0; i < starCount; i++) {
        const n = nodes[i];
        const rawR = Math.hypot(n.x3, n.y3, n.z3) || 1;
        const targetR = n.isCore ? 9.8 + n.radiusNorm * 2.8 : 11.4 + n.radiusNorm * 1.25;
        const sR = targetR / rawR;
        _tmpVec.set(n.x3 * sR, n.y3 * sR, n.z3 * sR).applyMatrix4(gw).project(camera);
        if (_tmpVec.z > 1 || _tmpVec.z < -1) continue;
        const sx = (_tmpVec.x * 0.5 + 0.5) * width;
        const sy = (-_tmpVec.y * 0.5 + 0.5) * height;
        const d = Math.hypot(mx - sx, my - sy);
        if (d < bestD) { bestD = d; best = n; bx = sx; by = sy; }
      }
      return best ? { star: best, x: bx, y: by } : null;
    };

    let dragDist = 0, downX = 0, downY = 0, lastHoverTs = 0;
    const onDown = (e: PointerEvent) => { downX = e.clientX; downY = e.clientY; dragDist = 0; };
    const onMove = (e: PointerEvent) => {
      dragDist = Math.max(dragDist, Math.hypot(e.clientX - downX, e.clientY - downY));
      if (e.buttons !== 0) {
        if (hoverIdRef.current !== null) { hoverIdRef.current = null; setHoveredStar(null); }
        return;
      }
      const now = performance.now();
      if (now - lastHoverTs < 45) return;
      lastHoverTs = now;
      const hit = findClosestStar(e.clientX, e.clientY, 12);
      const nextId = hit ? hit.star.key : null;
      if (nextId !== hoverIdRef.current) {
        hoverIdRef.current = nextId;
        setHoveredStar(hit);
      }
    };
    const onUp = (e: PointerEvent) => {
      if (dragDist > 6) return;
      const hit = findClosestStar(e.clientX, e.clientY, 14);
      onSelectStarRef.current(hit ? hit.star : null);
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);

    const beacons: ProjectedStageBeacon[] = stageCentroids.map((_, idx) => ({
      idx, x: 0, y: 0, visible: false, z: 0,
    }));

    let frameId = 0, disposed = false, prevTime = performance.now(), elapsed = 0;
    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else { if (sync) gl.deleteSync(sync); frameId = window.setTimeout(cb, 64); }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;

      const prog = Math.max(0.03, Math.min(1, scanProgressRef.current));
      starMat.uniforms.uScanProg.value = prog;
      spokeMat.uniforms.uScanProg.value = prog;

      if (!prefersReduced) {
        elapsed += dt;
        starMat.uniforms.uTime.value = elapsed;
        mistMat.uniforms.uTime.value = elapsed;
        if (autoRotateRef.current) {
          galaxy.rotation.y += dt * 0.14;
          galaxy.rotation.x = Math.sin(elapsed * 0.22) * 0.16;
        }
        const cp = 3.6 + Math.sin(elapsed * 2.5) * 0.28;
        coreSprite.scale.set(cp / 1.03, cp / 0.92, 1);
      }

      if (resetAnimRef.current) {
        const k = 1 - Math.exp(-dt * 6.0);
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, 0, k);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, 0.5, k);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, 27.5, k);
        if (camera.position.distanceTo(_tmpVec.set(0, 0.5, 27.5)) < 0.08) resetAnimRef.current = false;
      }

      controls.update();
      renderer.render(scene, camera);

      const left = canvasRect.left;
      const top = canvasRect.top;
      for (let i = 0; i < beaconObjects.length; i++) {
        beaconObjects[i].getWorldPosition(_tmpVec);
        _tmpVec.project(camera);
        beacons[i].x = left + (_tmpVec.x * 0.5 + 0.5) * width;
        beacons[i].y = top + (-_tmpVec.y * 0.5 + 0.5) * height;
        beacons[i].visible = _tmpVec.z >= -1 && _tmpVec.z <= 1;
        beacons[i].z = _tmpVec.z;
      }
      onBeaconsRef.current(beacons);

      const activeBeacon = beacons[activeStageRef.current];
      const retEl = activeReticleRef.current;
      if (retEl && activeBeacon) {
        retEl.style.transform = `translate3d(${(activeBeacon.x - left).toFixed(1)}px, ${(activeBeacon.y - top).toFixed(1)}px, 0)`;
        retEl.style.opacity = activeBeacon.visible ? '1' : '0';
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      gpuRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      window.removeEventListener('resize', updateRect);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      controls.dispose();
      mistGeo.dispose(); mistMat.dispose();
      starGeo.dispose(); starMat.dispose();
      spokeGeo.dispose(); spokeMat.dispose();
      arcGeo.dispose(); arcMat.dispose();
      coreSprite.material.dispose();
      coreTex.dispose();
      renderer.dispose();
    };
  }, [nodes, edges, stageCentroids, scanProgressRef]);

  useEffect(() => {
    const gpu = gpuRef.current;
    if (!gpu || nodes.length === 0) return;

    const { starGeo, spokeGeo, arcGeo, activeEdges, hasSpoke } = gpu;
    const starCol = (starGeo.attributes.aColor as THREE.BufferAttribute).array as Float32Array;
    const starSize = (starGeo.attributes.aSize as THREE.BufferAttribute).array as Float32Array;
    const starAlpha = (starGeo.attributes.aAlpha as THREE.BufferAttribute).array as Float32Array;
    const starLocked = (starGeo.attributes.aLocked as THREE.BufferAttribute).array as Float32Array;

    const spokeCol = (spokeGeo.attributes.aColor as THREE.BufferAttribute).array as Float32Array;
    const spokeBaseAlpha = (spokeGeo.attributes.aBaseAlpha as THREE.BufferAttribute).array as Float32Array;
    const spokeVis = (spokeGeo.attributes.aVisible as THREE.BufferAttribute).array as Float32Array;
    const spokeLocked = (spokeGeo.attributes.aLocked as THREE.BufferAttribute).array as Float32Array;

    const curHits = hitsByStage[activeStage] || new Set<string>();
    const priorHits = new Set<string>();
    for (let s = 0; s < activeStage; s++) hitsByStage[s]?.forEach((k) => priorHits.add(k));
    const isBlocked = plan?.stages?.[activeStage]?.status === 'blocked';
    const stageCol = _tmpColor.set(isBlocked ? '#fb7185' : STAGES[activeStage]?.color || '#facc15').clone();

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const spoke = hasSpoke[i] === 1;
      const isCurrent = curHits.has(n.key);
      const isPrior = priorHits.has(n.key);
      const isSel = n.key === selectedStarKey;
      const isFiltered = highlightKind ? n.kind === highlightKind : false;
      const dimmed = Boolean(highlightKind && !isFiltered && !isSel);
      const b = i * 6;
      const ab = i * 2;

      if (isSel) {
        starCol[i * 3] = 1; starCol[i * 3 + 1] = 1; starCol[i * 3 + 2] = 1;
        starSize[i] = 7.4; starAlpha[i] = 1; starLocked[i] = 1;
        spokeCol[b] = 1; spokeCol[b + 1] = 1; spokeCol[b + 2] = 1;
        spokeCol[b + 3] = 1; spokeCol[b + 4] = 1; spokeCol[b + 5] = 1;
        spokeBaseAlpha[ab] = 0.72; spokeBaseAlpha[ab + 1] = 0.92;
        spokeVis[ab] = 1; spokeVis[ab + 1] = 1;
        spokeLocked[ab] = 1; spokeLocked[ab + 1] = 1;
      } else if (isCurrent) {
        starCol[i * 3] = stageCol.r; starCol[i * 3 + 1] = stageCol.g; starCol[i * 3 + 2] = stageCol.b;
        starSize[i] = Math.max(4.4, n.size * 2.5); starAlpha[i] = 1; starLocked[i] = 1;
        spokeCol[b] = _goldHot.r; spokeCol[b + 1] = _goldHot.g; spokeCol[b + 2] = _goldHot.b;
        spokeCol[b + 3] = stageCol.r; spokeCol[b + 4] = stageCol.g; spokeCol[b + 5] = stageCol.b;
        spokeBaseAlpha[ab] = 0.42; spokeBaseAlpha[ab + 1] = 0.62;
        const showHitSpoke = i % 2 === 0 ? 1 : 0;
        spokeVis[ab] = showHitSpoke; spokeVis[ab + 1] = showHitSpoke;
        spokeLocked[ab] = showHitSpoke; spokeLocked[ab + 1] = showHitSpoke;
      } else if (isFiltered) {
        const fc = _tmpColor.set(n.color);
        starCol[i * 3] = fc.r; starCol[i * 3 + 1] = fc.g; starCol[i * 3 + 2] = fc.b;
        starSize[i] = Math.max(3.8, n.size * 2.2); starAlpha[i] = 1; starLocked[i] = 1;
        spokeCol[b] = fc.r; spokeCol[b + 1] = fc.g; spokeCol[b + 2] = fc.b;
        spokeCol[b + 3] = fc.r; spokeCol[b + 4] = fc.g; spokeCol[b + 5] = fc.b;
        spokeBaseAlpha[ab] = 0.34; spokeBaseAlpha[ab + 1] = 0.48;
        spokeVis[ab] = i % 2 === 0 ? 1 : 0; spokeVis[ab + 1] = i % 2 === 0 ? 1 : 0;
        spokeLocked[ab] = 1; spokeLocked[ab + 1] = 1;
      } else if (dimmed) {
        starCol[i * 3] = _dimCol.r; starCol[i * 3 + 1] = _dimCol.g; starCol[i * 3 + 2] = _dimCol.b;
        starSize[i] = 1.2; starAlpha[i] = 0.14; starLocked[i] = 0;
        spokeVis[ab] = 0; spokeVis[ab + 1] = 0;
        spokeLocked[ab] = 0; spokeLocked[ab + 1] = 0;
      } else {
        const tipC = isPrior ? _goldHot : i % 3 === 0 ? _amberEdge : _goldBright;
        starCol[i * 3] = tipC.r; starCol[i * 3 + 1] = tipC.g; starCol[i * 3 + 2] = tipC.b;
        starSize[i] = n.isCore ? n.size * 2.2 : n.size * 1.55;
        starAlpha[i] = n.isCore ? 0.96 : 0.78;
        starLocked[i] = 0;
        spokeCol[b] = tipC.r; spokeCol[b + 1] = tipC.g; spokeCol[b + 2] = tipC.b;
        spokeCol[b + 3] = tipC.r; spokeCol[b + 4] = tipC.g; spokeCol[b + 5] = tipC.b;
        spokeBaseAlpha[ab] = n.isCore ? 0.48 : 0.28;
        spokeBaseAlpha[ab + 1] = n.isCore ? 0.48 : 0.28;
        spokeVis[ab] = spoke ? 1 : 0; spokeVis[ab + 1] = spoke ? 1 : 0;
        spokeLocked[ab] = 0; spokeLocked[ab + 1] = 0;
      }
    }

    starGeo.attributes.aColor.needsUpdate = true;
    starGeo.attributes.aSize.needsUpdate = true;
    starGeo.attributes.aAlpha.needsUpdate = true;
    starGeo.attributes.aLocked.needsUpdate = true;
    spokeGeo.attributes.aColor.needsUpdate = true;
    spokeGeo.attributes.aBaseAlpha.needsUpdate = true;
    spokeGeo.attributes.aVisible.needsUpdate = true;
    spokeGeo.attributes.aLocked.needsUpdate = true;

    const arcCol = (arcGeo.attributes.aColor as THREE.BufferAttribute).array as Float32Array;
    const arcAlpha = (arcGeo.attributes.aAlpha as THREE.BufferAttribute).array as Float32Array;
    const segsPerEdge = 5;
    activeEdges.forEach((e, eIdx) => {
      const sa = nodes[e.a], sb = nodes[e.b];
      if (!sa || !sb) return;
      const aHit = curHits.has(sa.key) || priorHits.has(sa.key);
      const bHit = curHits.has(sb.key) || priorHits.has(sb.key);
      const bothCur = curHits.has(sa.key) && curHits.has(sb.key);
      const touchesSel = sa.key === selectedStarKey || sb.key === selectedStarKey;
      const col = touchesSel ? _white : bothCur ? stageCol : aHit && bHit ? _goldBright : _coolDot;
      const al = touchesSel ? 0.72 : bothCur ? 0.46 : aHit && bHit ? 0.14 : 0.02;
      for (let s = 0; s < segsPerEdge; s++) {
        const base = (eIdx * segsPerEdge + s) * 6;
        const ab = (eIdx * segsPerEdge + s) * 2;
        arcCol[base] = col.r; arcCol[base + 1] = col.g; arcCol[base + 2] = col.b;
        arcCol[base + 3] = col.r; arcCol[base + 4] = col.g; arcCol[base + 5] = col.b;
        arcAlpha[ab] = al; arcAlpha[ab + 1] = al;
      }
    });
    arcGeo.attributes.aColor.needsUpdate = true;
    arcGeo.attributes.aAlpha.needsUpdate = true;
  }, [nodes, hitsByStage, activeStage, plan, highlightKind, selectedStarKey]);

  const activeMeta = STAGES[activeStage] || STAGES[0];
  const stagePlan = plan?.stages?.[activeStage];
  const stageHitCount = hitsByStage[activeStage]?.size ?? 0;
  const funnelRetained = stageHitCount > 0 ? stageHitCount : cumulativeCount;
  const isBlocked = stagePlan?.status === 'blocked';

  return (
    <div ref={wrapperRef} className="relative h-full w-full overflow-hidden bg-[#020408]">
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      <div
        ref={activeReticleRef}
        className="pointer-events-none absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 will-change-transform"
      >
        <div
          className="h-3.5 w-3.5 rounded-full border"
          style={{
            borderColor: isBlocked ? '#fb7185' : activeMeta.color,
            boxShadow: `0 0 8px ${isBlocked ? '#fb7185' : activeMeta.color}`,
          }}
        />
      </div>

      <div className="absolute right-2 top-2 z-20 flex items-center gap-1">
        <button
          type="button"
          onClick={onToggleFunnel}
          className={`flex items-center gap-1 rounded-xs border px-2 py-0.5 text-[10px] whitespace-nowrap cursor-pointer ${
            showFunnelCard
              ? 'border-emerald-400/60 bg-[#07261c] text-emerald-200'
              : 'border-white/15 bg-[#060c14]/90 text-slate-300 hover:border-cyan-400'
          }`}
        >
          <Sparkles className="h-2.5 w-2.5" />
          漏斗
        </button>
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className="flex items-center gap-1 rounded-xs border border-white/15 bg-[#060c14]/90 px-2 py-0.5 text-[10px] text-slate-300 hover:border-cyan-400 cursor-pointer"
          aria-label={autoRotate ? '暂停旋转' : '自动旋转'}
        >
          {autoRotate ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
        </button>
        <button
          type="button"
          onClick={() => { resetAnimRef.current = true; onSelectStar(null); }}
          className="rounded-xs border border-white/15 bg-[#060c14]/90 p-1 text-slate-300 hover:border-cyan-400 cursor-pointer"
          aria-label="重置视角"
        >
          <RotateCcw className="h-2.5 w-2.5" />
        </button>
        {onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="rounded-xs border border-white/15 bg-[#060c14]/90 p-1 text-slate-300 hover:border-cyan-400 cursor-pointer"
            aria-label="全屏"
          >
            {isFullscreen ? <Minimize2 className="h-2.5 w-2.5" /> : <Maximize2 className="h-2.5 w-2.5" />}
          </button>
        )}
      </div>

      {showFunnelCard && stagePlan && (
        <div
          key={`${plan?.failure?.failure_uid}-${activeStage}`}
          className="animate-flash-in absolute left-1/2 top-1/2 z-30 w-[min(92%,400px)] -translate-x-1/2 -translate-y-1/2 rounded-xs border bg-[#060d14]/96 px-6 py-4"
          style={{
            borderColor: isBlocked ? 'rgba(244,63,94,0.78)' : 'rgba(52,211,153,0.78)',
            boxShadow: isBlocked ? '0 0 42px rgba(244,63,94,0.28)' : '0 0 42px rgba(16,185,129,0.28)',
          }}
        >
          <button
            type="button"
            onClick={onDismissFunnel}
            className="absolute right-2 top-2 p-1 text-slate-400 hover:text-white cursor-pointer"
            aria-label="关闭"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <div className="font-mono-tech text-sm font-semibold text-white">
            {stageHitCount > 0 ? (
              <>本步锁定 <strong className="text-emerald-400">{stageHitCount}</strong> 条核心记录（累计 {cumulativeCount} 条）</>
            ) : (
              <>全链路共锁定 <strong className="text-emerald-400">{cumulativeCount}</strong> 条核心记录</>
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-3 font-display">
            <span className="text-4xl font-bold text-slate-100 tabular-nums">{nodes.length.toLocaleString()}</span>
            <span className="text-2xl text-emerald-400">→</span>
            <span className={`text-5xl font-bold tabular-nums ${isBlocked ? 'text-rose-400' : 'text-emerald-400 glow-emerald'}`}>
              {funnelRetained.toLocaleString()}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 font-mono-tech text-[10.5px]">
            <div>
              <div className="font-bold text-white">{nodes.length.toLocaleString()}</div>
              <div className="text-slate-500">总实体节点</div>
            </div>
            <div>
              <div className="font-bold text-cyan-300">{edges.length}</div>
              <div className="text-slate-500">关联弧线</div>
            </div>
            <div>
              <div className="font-bold text-emerald-400">{cumulativeCount}</div>
              <div className="text-slate-500">累计锁定</div>
            </div>
          </div>
        </div>
      )}

      {hoveredStar && (
        <div
          className="pointer-events-none absolute z-30 max-w-[250px] rounded-xs border border-cyan-400/60 bg-[#040910]/96 px-2.5 py-1.5"
          style={{
            left: Math.min(hoveredStar.x + 14, (wrapperRef.current?.clientWidth || 500) - 260),
            top: Math.max(10, hoveredStar.y - 48),
          }}
        >
          <div className="flex items-center gap-1 font-mono-tech text-[10.5px]">
            <Crosshair className="h-3 w-3 shrink-0" style={{ color: hoveredStar.star.color }} />
            <span className="font-semibold text-white truncate">{hoveredStar.star.uid}</span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-200">{hoveredStar.star.summary}</div>
        </div>
      )}
    </div>
  );
};
