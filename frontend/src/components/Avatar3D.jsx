/* eslint-disable react/no-unknown-property */
import { Suspense, Component, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF, useAnimations } from "@react-three/drei";
import * as THREE from "three";

class AvatarErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { broken: false }; }
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch() { this.props.onError?.(); }
  render() { return this.state.broken ? this.props.fallback : this.props.children; }
}

const MODEL_URL = {
  male: "/models/arjun.glb",
  female: "/models/meera.glb",
};

const MOUTH_KEYS = ["jawOpen", "mouthOpen", "viseme_aa", "viseme_O", "viseme_oh", "viseme_E", "viseme_U"];
const SMILE_KEYS = ["mouthSmileLeft", "mouthSmileRight", "mouthSmile"];
const BLINK_KEYS = ["eyeBlinkLeft", "eyeBlinkRight", "eyesClosed", "eyeBlink_L", "eyeBlink_R"];

function findAllMorphMeshes(scene) {
  const out = [];
  scene.traverse((obj) => { if (obj.isMesh && obj.morphTargetDictionary && obj.morphTargetInfluences) out.push(obj); });
  return out;
}
function setMorph(meshes, names, value) {
  for (const mesh of meshes) {
    const dict = mesh.morphTargetDictionary || {};
    for (const name of names) {
      const idx = dict[name];
      if (idx !== undefined) mesh.morphTargetInfluences[idx] = THREE.MathUtils.lerp(mesh.morphTargetInfluences[idx], value, 0.35);
    }
  }
}
function hasAnyMorph(meshes, names) {
  return meshes.some((m) => names.some((n) => (m.morphTargetDictionary || {})[n] !== undefined));
}
function pickClip(actions, names) {
  const keys = Object.keys(actions || {});
  for (const n of names) {
    const k = keys.find((x) => x.toLowerCase() === n.toLowerCase());
    if (k) return actions[k];
  }
  for (const n of names) {
    const k = keys.find((x) => x.toLowerCase().includes(n.toLowerCase()));
    if (k) return actions[k];
  }
  return null;
}

/** Keeps the camera aimed directly at the avatar's face/upper-body center at true eye level. */
function CameraRig({ fill }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    if (fill) {
      // Both GLBs span y: [-0.95, +0.95], face: [0.70, 0.88], shoulders: ~0.45.
      const dist = aspect < 0.8 ? 1.85 : 1.48;
      camera.position.set(0, 0.65, dist);
      camera.lookAt(0, 0.62, 0);
    } else {
      camera.position.set(0, 0.69, 1.24);
      camera.lookAt(0, 0.68, 0);
    }
    camera.updateProjectionMatrix();
  }, [camera, fill, size.width, size.height]);
  return null;
}

function AvatarModel({ url, state, mouthOpen, reducedMotion }) {
  const { scene: rawScene, animations } = useGLTF(url);
  // Clone per mount so multiple <Avatar3D /> instances (e.g. setup cards & panel mode)
  // never steal the same Three.js Object3D out of another <Canvas>.
  const scene = useMemo(() => rawScene.clone(true), [rawScene]);
  const group = useRef();
  const head = useRef(null);
  const neck = useRef(null);
  const jaw = useRef(null);
  const spine = useRef(null);
  const meshes = useMemo(() => findAllMorphMeshes(scene), [scene]);
  const hasMouthMorph = useMemo(() => hasAnyMorph(meshes, MOUTH_KEYS), [meshes]);
  const blink = useRef({ next: 1.5, phase: 0 });
  const tRef = useRef(0);
  const mouthRef = useRef(0);
  const { actions } = useAnimations(animations, group);

  useEffect(() => {
    head.current = null; neck.current = null; jaw.current = null; spine.current = null;
    scene.traverse((obj) => {
      if (obj.isBone) {
        const n = obj.name.toLowerCase();
        if (!head.current && n.includes("head") && !n.includes("end")) head.current = obj;
        if (!neck.current && n.includes("neck")) neck.current = obj;
        if (!jaw.current && n.includes("jaw")) jaw.current = obj;
        if (!spine.current && (n.includes("spine2") || n.includes("spine1") || n === "spine")) spine.current = obj;
      }
      if (obj.isMesh) obj.frustumCulled = false;
    });
    // Ensure a clean, centered 1.90-unit frame once without double-offsetting cached GLTF scenes.
    if (!scene.userData._speakmateNormalized) {
      scene.position.set(0, 0, 0);
      scene.scale.setScalar(1);
      scene.rotation.set(0, 0, 0);
      scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(scene);
      const sVec = new THREE.Vector3();
      const cVec = new THREE.Vector3();
      box.getSize(sVec);
      box.getCenter(cVec);
      if (sVec.y > 0.001) {
        const s = 1.90 / sVec.y;
        scene.scale.setScalar(s);
        scene.position.set(-cVec.x * s, -cVec.y * s, -cVec.z * s);
      }
      scene.userData._speakmateNormalized = true;
    }
  }, [scene]);

  useEffect(() => {
    if (!actions) return;
    const idle = pickClip(actions, ["idle", "stand", "breathing"]);
    Object.values(actions).forEach((a) => { try { a?.stop?.(); } catch { /* ignore */ } });
    const base = idle || Object.values(actions)[0] || null;
    if (base) {
      try { base.reset().fadeIn(0.25).play(); base.setLoop(THREE.LoopRepeat, Infinity); } catch { /* ignore */ }
    }
    return () => { try { base?.fadeOut?.(0.2); } catch { /* ignore */ } };
  }, [actions]);

  useFrame((_, delta) => {
    tRef.current += delta;
    const t = tRef.current;
    const speaking = state === "speaking";
    const listening = state === "listening";
    const thinking = state === "thinking";

    const targetMouth = speaking ? Math.max(0, Math.min(1, mouthOpen)) : 0;
    mouthRef.current = THREE.MathUtils.lerp(mouthRef.current, targetMouth, speaking ? 0.35 : 0.2);
    const m = mouthRef.current;

    if (hasMouthMorph) {
      setMorph(meshes, ["jawOpen"], m * 0.75);
      setMorph(meshes, ["viseme_aa"], m * 0.6);
      setMorph(meshes, ["viseme_E"], m * 0.15);
      setMorph(meshes, ["viseme_O"], m * 0.12);
      setMorph(meshes, ["mouthOpen"], m * 0.85);
    } else if (jaw.current) {
      jaw.current.rotation.x = THREE.MathUtils.lerp(jaw.current.rotation.x, m * 0.25, 0.35);
    }

    const smile = speaking ? 0.2 : listening ? 0.26 : thinking ? 0.08 : 0.2;
    if (hasAnyMorph(meshes, SMILE_KEYS)) {
      setMorph(meshes, ["mouthSmileLeft"], smile);
      setMorph(meshes, ["mouthSmileRight"], smile);
      setMorph(meshes, ["mouthSmile"], smile);
    }
    if (hasAnyMorph(meshes, ["browInnerUp"])) setMorph(meshes, ["browInnerUp"], listening ? 0.18 : thinking ? 0.26 : 0.06);

    let blinkVal = 0;
    if (!reducedMotion) {
      blink.current.next -= delta;
      if (blink.current.next <= 0) { blink.current.phase = 0.14; blink.current.next = 2.2 + Math.random() * 3.2; }
      if (blink.current.phase > 0) { blink.current.phase -= delta; blinkVal = blink.current.phase > 0.07 ? 1 : (blink.current.phase / 0.07); }
    }
    if (hasAnyMorph(meshes, BLINK_KEYS)) {
      setMorph(meshes, ["eyeBlinkLeft"], blinkVal);
      setMorph(meshes, ["eyeBlinkRight"], blinkVal);
      setMorph(meshes, ["eyesClosed"], blinkVal);
      setMorph(meshes, ["eyeBlink_L"], blinkVal);
      setMorph(meshes, ["eyeBlink_R"], blinkVal);
    }

    const headBone = head.current || neck.current;
    if (headBone) {
      const baseX = listening ? 0.02 : thinking ? -0.02 : 0;
      const baseY = listening ? 0.02 : thinking ? -0.05 : 0;
      const swayY = reducedMotion ? 0 : Math.sin(t * 0.65) * 0.03;
      const swayX = reducedMotion ? 0 : Math.sin(t * 0.85) * 0.015;
      const nod = !reducedMotion && listening ? Math.sin(t * 1.5) * 0.03 : 0;
      const talkBob = speaking && !reducedMotion ? Math.sin(t * 9) * m * 0.03 : 0;
      headBone.rotation.x = THREE.MathUtils.lerp(headBone.rotation.x, baseX + swayX + nod + talkBob, 0.12);
      headBone.rotation.y = THREE.MathUtils.lerp(headBone.rotation.y, baseY + swayY, 0.1);
    }

    // Subtle whole-bust presence motion (gives static GLBs calm breathing, nodding & speaking energy).
    if (group.current && !reducedMotion) {
      const breatheY = Math.sin(t * 1.15) * 0.004;
      const speakBob = speaking ? Math.abs(Math.sin(t * 10)) * m * 0.006 : 0;
      const listenNod = listening ? Math.sin(t * 1.7) * 0.015 : 0;
      const targetRotY = (thinking ? -0.04 : 0) + Math.sin(t * 0.55) * 0.035 + (speaking ? Math.sin(t * 3.6) * m * 0.025 : 0);
      const targetRotX = listenNod + (speaking ? Math.sin(t * 6.5) * m * 0.018 : Math.sin(t * 0.8) * 0.008);
      group.current.position.y = THREE.MathUtils.lerp(group.current.position.y, breatheY + speakBob, 0.14);
      group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, targetRotY, 0.08);
      group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, targetRotX, 0.08);
    }
  });

  return (
    <group ref={group}>
      <primitive object={scene} />
    </group>
  );
}

function Scene({ gender, state, mouthOpen, reducedMotion, fill }) {
  const url = MODEL_URL[gender] || MODEL_URL.female;
  return (
    <>
      <CameraRig fill={fill} />
      <ambientLight intensity={1.15} color="#fff9f5" />
      <directionalLight position={[1.4, 2.2, 2.4]} intensity={1.3} color="#fff4ec" />
      <directionalLight position={[-2, 1.4, 1.5]} intensity={0.65} color="#ffe4d6" />
      <AvatarModel url={url} state={state} mouthOpen={mouthOpen} reducedMotion={reducedMotion} />
    </>
  );
}

export default function Avatar3D({ gender = "female", state = "idle", speaking = false, mouthOpen = 0, size = 160, fill = false, fallback = null, onError }) {
  const reducedMotion = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const effectiveState = state || (speaking ? "speaking" : "idle");
  const url = MODEL_URL[gender] || MODEL_URL.female;
  useEffect(() => { useGLTF.preload?.(url); }, [url]);
  const boxStyle = fill
    ? { width: "100%", height: "100%", background: "linear-gradient(155deg, #FFF7F2 0%, #FFE6DC 58%, #FFD6C7 100%)" }
    : { width: size, height: size, borderRadius: 28, overflow: "hidden", background: "linear-gradient(135deg, #FFF7F2, #FFE0D6)" };
  return (
    <div style={boxStyle} aria-label={`${gender} interviewer`}>
      <AvatarErrorBoundary fallback={fallback} onError={onError}>
        <Suspense fallback={fallback}>
          <Canvas camera={{ fov: 30, near: 0.1, far: 20, position: [0, 0.65, 1.48] }} dpr={[1, 1.5]} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }} style={{ width: "100%", height: "100%" }}>
            <Scene gender={gender} state={effectiveState} mouthOpen={mouthOpen} reducedMotion={reducedMotion} fill={fill} />
          </Canvas>
        </Suspense>
      </AvatarErrorBoundary>
    </div>
  );
}
