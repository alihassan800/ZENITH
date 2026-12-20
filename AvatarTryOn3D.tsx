import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import * as THREE from "three";
import type { ColorOption, Product } from "../data";
import {
  analyzeFit,
  SIZE_ORDER,
  type AvatarProfile,
  type BuildType,
  type FitState,
  type Gender,
} from "../fitEngine";
import {
  buildHumanShadowFigure,
  buildTailoredGarment,
  createBacklightHaloMaterial,
  createShadowBodyMaterial,
} from "../humanSilhouette";
import { useI18n, type Key } from "../i18n";

type AvatarTryOn3DProps = {
  product: Product;
  selectedColor: ColorOption;
  selectedSize: string | null;
  onSelectSize: (size: string) => void;
  profile: AvatarProfile;
  onChangeProfile: (next: AvatarProfile) => void;
  faceHint: "front" | "back";
};

const FIT_HEX: Record<FitState, number> = {
  tight: 0xe26d52,
  snug: 0xdba358,
  ideal: 0xe8d096,
  relaxed: 0xb7caa1,
  oversized: 0x95b2cf,
};

const FIT_LABEL_KEY: Record<FitState, Key> = {
  tight: "fitTight",
  snug: "fitSnug",
  ideal: "fitIdeal",
  relaxed: "fitRelaxed",
  oversized: "fitOversized",
};

function createClothBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        const v = (x + y) % 4 === 0 ? 148 : 110;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 18);
  return tex;
}

function disposeGroup(group: THREE.Object3D) {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
  });
  group.clear();
}

function garmentDisplayColor(hex: string): THREE.Color {
  const base = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);
  // Lift ultra-dark fabrics slightly so folds, seams, and silhouette stand out cleanly above the deeper human shadow
  if (hsl.l < 0.12) {
    base.setHSL(hsl.h, Math.min(0.28, hsl.s), 0.135 + hsl.l * 0.28);
  }
  return base;
}

export function AvatarTryOn3D({
  product,
  selectedColor,
  selectedSize,
  onSelectSize,
  profile,
  onChangeProfile,
  faceHint,
}: AvatarTryOn3DProps) {
  const { t, tf, lang } = useI18n();
  const mountRef = useRef<HTMLDivElement>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [showFitMap, setShowFitMap] = useState(true);
  const [bodyOpen, setBodyOpen] = useState(false);
  const [webglReady, setWebglReady] = useState(true);

  const fit = useMemo(() => analyzeFit(product, selectedSize, profile), [product, selectedSize, profile]);

  useEffect(() => {
    if (!selectedSize) {
      onSelectSize(fit.recommendedSize);
    }
  }, [selectedSize, fit.recommendedSize, onSelectSize]);

  const rotTargetRef = useRef(0.32);
  const rotCurrentRef = useRef(0.32);
  const draggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartRotRef = useRef(0);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const sceneHandlesRef = useRef<{
    turntable: THREE.Group;
    figureRoot: THREE.Group;
    bodyGroup: THREE.Group;
    garmentGroup: THREE.Group;
    fitRingsGroup: THREE.Group;
    shoulderRingMat: THREE.MeshBasicMaterial;
    chestRingMat: THREE.MeshBasicMaterial;
    hemRingMat: THREE.MeshBasicMaterial;
    shoulderRing: THREE.Mesh;
    chestRing: THREE.Mesh;
    hemRing: THREE.Mesh;
    shadowMat: THREE.ShaderMaterial;
    hairMat: THREE.ShaderMaterial;
    clothMat: THREE.MeshStandardMaterial;
    ribMat: THREE.MeshStandardMaterial;
    goldMat: THREE.MeshStandardMaterial;
    darkTrimMat: THREE.MeshStandardMaterial;
  } | null>(null);

  useEffect(() => {
    rotTargetRef.current = faceHint === "back" ? Math.PI : 0.22;
  }, [faceHint]);

  // Initialize WebGL stage
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglReady(false);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.26;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 1.04, 3.88);
    camera.lookAt(0, 0.94, 0);

    // Luxury Backlit Studio Lights
    const hemi = new THREE.HemisphereLight(0xf6efe2, 0x161412, 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 1.85);
    keyLight.position.set(-1.9, 2.8, 2.6);
    scene.add(keyLight);

    const goldRim = new THREE.DirectionalLight(0xe8c478, 2.45);
    goldRim.position.set(2.3, 2.1, -1.8);
    scene.add(goldRim);

    const coolFill = new THREE.DirectionalLight(0x9fb0c8, 0.72);
    coolFill.position.set(-2.2, 1.2, -2.0);
    scene.add(coolFill);

    const floorGlow = new THREE.PointLight(0xc6a15b, 0.75, 2.8);
    floorGlow.position.set(0, 0.12, 0.35);
    scene.add(floorGlow);

    // Camera-facing golden studio backlight aura behind the human shadow
    const haloMat = createBacklightHaloMaterial();
    const haloGeo = new THREE.PlaneGeometry(2.5, 2.9);
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.position.set(0, 0.98, -0.75);
    scene.add(haloMesh);

    const bumpTex = createClothBumpTexture();

    // Velvet human shadow shaders (deep shadow core + champagne-gold Fresnel rim contour)
    const shadowMat = createShadowBodyMaterial({
      coreBrightness: 0.012,
      rimIntensity: 0.82,
      rimPower: 2.15,
      rimColor: 0xe3c686,
    });

    const hairMat = createShadowBodyMaterial({
      coreBrightness: 0.008,
      rimIntensity: 0.56,
      rimPower: 2.55,
      rimColor: 0xd4b26e,
    });

    const clothMat = new THREE.MeshStandardMaterial({
      color: garmentDisplayColor(selectedColor.hex),
      roughness: 0.8,
      metalness: 0.05,
      bumpMap: bumpTex,
      bumpScale: 0.008,
      side: THREE.DoubleSide,
    });

    const ribMat = new THREE.MeshStandardMaterial({
      color: garmentDisplayColor(selectedColor.hex).multiplyScalar(0.84),
      roughness: 0.88,
      metalness: 0.04,
      bumpMap: bumpTex,
      bumpScale: 0.012,
      side: THREE.DoubleSide,
    });

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe4c682,
      roughness: 0.24,
      metalness: 0.9,
    });

    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x0c0b0a,
      roughness: 0.52,
      metalness: 0.35,
    });

    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x0d0c0b,
      roughness: 0.35,
      metalness: 0.45,
    });

    const turntable = new THREE.Group();
    turntable.position.y = -0.04;
    scene.add(turntable);

    const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.6, 0.045, 56), pedestalMat);
    baseDisc.position.y = -0.022;
    turntable.add(baseDisc);

    const outerGoldRing = new THREE.Mesh(new THREE.TorusGeometry(0.565, 0.0045, 12, 72), goldMat);
    outerGoldRing.rotation.x = Math.PI / 2;
    outerGoldRing.position.y = 0.002;
    turntable.add(outerGoldRing);

    const innerGoldRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.0025, 10, 64), goldMat);
    innerGoldRing.rotation.x = Math.PI / 2;
    innerGoldRing.position.y = 0.003;
    turntable.add(innerGoldRing);

    for (let i = 0; i < 12; i++) {
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(i % 3 === 0 ? 0.008 : 0.004, 0.003, i % 3 === 0 ? 0.05 : 0.028),
        goldMat,
      );
      const a = (i / 12) * Math.PI * 2;
      tick.position.set(Math.sin(a) * 0.495, 0.003, Math.cos(a) * 0.495);
      tick.rotation.y = a;
      turntable.add(tick);
    }

    const figureRoot = new THREE.Group();
    turntable.add(figureRoot);

    const bodyGroup = new THREE.Group();
    figureRoot.add(bodyGroup);

    const garmentGroup = new THREE.Group();
    figureRoot.add(garmentGroup);

    const fitRingsGroup = new THREE.Group();
    figureRoot.add(fitRingsGroup);

    const shoulderRingMat = new THREE.MeshBasicMaterial({
      color: FIT_HEX.ideal,
      transparent: true,
      opacity: 0.78,
    });
    const chestRingMat = new THREE.MeshBasicMaterial({
      color: FIT_HEX.ideal,
      transparent: true,
      opacity: 0.85,
    });
    const hemRingMat = new THREE.MeshBasicMaterial({
      color: FIT_HEX.ideal,
      transparent: true,
      opacity: 0.72,
    });

    const shoulderRing = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.0038, 10, 64), shoulderRingMat);
    shoulderRing.rotation.x = Math.PI / 2;
    shoulderRing.position.y = 1.385;
    shoulderRing.scale.set(1.06, 0.66, 1);
    fitRingsGroup.add(shoulderRing);

    const chestRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.0042, 10, 64), chestRingMat);
    chestRing.rotation.x = Math.PI / 2;
    chestRing.position.y = 1.28;
    chestRing.scale.set(1.04, 0.72, 1);
    fitRingsGroup.add(chestRing);

    const hemRing = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.0038, 10, 64), hemRingMat);
    hemRing.rotation.x = Math.PI / 2;
    hemRing.position.y = 0.86;
    hemRing.scale.set(1.04, 0.72, 1);
    fitRingsGroup.add(hemRing);

    sceneHandlesRef.current = {
      turntable,
      figureRoot,
      bodyGroup,
      garmentGroup,
      fitRingsGroup,
      shoulderRingMat,
      chestRingMat,
      hemRingMat,
      shoulderRing,
      chestRing,
      hemRing,
      shadowMat,
      hairMat,
      clothMat,
      ribMat,
      goldMat,
      darkTrimMat,
    };

    const syncSize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const portraitBoost = camera.aspect < 0.82 ? (0.82 - camera.aspect) * 1.65 : 0;
      camera.position.set(0, 1.02, 3.88 + portraitBoost);
      camera.lookAt(0, 0.94, 0);
      camera.updateProjectionMatrix();
    };
    syncSize();

    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    let raf = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (autoRotateRef.current && !draggingRef.current) {
        rotTargetRef.current += dt * 0.4;
      }

      rotCurrentRef.current += (rotTargetRef.current - rotCurrentRef.current) * Math.min(1, dt * 9);
      turntable.rotation.y = rotCurrentRef.current;

      const pulse = 1 + Math.sin(now * 0.0032) * 0.015;
      const baseX = (chestRing.userData.baseX as number | undefined) ?? 1.04;
      const baseY = (chestRing.userData.baseY as number | undefined) ?? 0.72;
      chestRing.scale.set(baseX * pulse, baseY * pulse, 1);

      renderer.render(scene, camera);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
      sceneHandlesRef.current = null;
      disposeGroup(turntable);
      haloGeo.dispose();
      haloMat.dispose();
      bumpTex.dispose();
      shadowMat.dispose();
      hairMat.dispose();
      clothMat.dispose();
      ribMat.dispose();
      goldMat.dispose();
      darkTrimMat.dispose();
      pedestalMat.dispose();
      shoulderRingMat.dispose();
      chestRingMat.dispose();
      hemRingMat.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild seamless human shadow figure + tailored garment on every change
  useEffect(() => {
    const h = sceneHandlesRef.current;
    if (!h) return;

    const { avatarHeightScale, avatarWidthScale, avatarShoulderBoost, avatarHipScale, garmentRadialEase, garmentLengthScale } =
      fit.visual;

    h.figureRoot.scale.set(1, avatarHeightScale, 1);

    disposeGroup(h.bodyGroup);
    buildHumanShadowFigure(h.bodyGroup, h.shadowMat, h.hairMat, profile, fit);

    const clothCol = garmentDisplayColor(selectedColor.hex);
    h.clothMat.color.copy(clothCol);
    h.ribMat.color.copy(clothCol).multiplyScalar(0.84);

    disposeGroup(h.garmentGroup);
    buildTailoredGarment(
      h.garmentGroup,
      product.kind,
      h.clothMat,
      h.ribMat,
      h.goldMat,
      h.darkTrimMat,
      profile,
      fit,
    );

    h.fitRingsGroup.visible = showFitMap;
    const radScale = avatarWidthScale * garmentRadialEase;
    h.shoulderRing.scale.set(1.06 * radScale * avatarShoulderBoost, 0.66 * radScale, 1);
    h.chestRing.userData.baseX = 1.04 * radScale;
    h.chestRing.userData.baseY = 0.72 * radScale;
    h.chestRing.scale.set(h.chestRing.userData.baseX, h.chestRing.userData.baseY, 1);

    const hemY =
      product.kind === "coat"
        ? Math.max(0.24, 0.38 - (garmentLengthScale - 1) * 0.36)
        : product.kind === "bomber"
          ? 0.92 - (garmentLengthScale - 1) * 0.22
          : 0.855 - (garmentLengthScale - 1) * 0.24;
    h.hemRing.position.y = hemY;
    const hemFlare = product.kind === "coat" ? 1.28 : 0.98;
    h.hemRing.scale.set(hemFlare * radScale * avatarHipScale * 0.92, 0.72 * hemFlare * radScale, 1);

    h.shoulderRingMat.color.setHex(FIT_HEX[fit.shoulders.state]);
    h.chestRingMat.color.setHex(FIT_HEX[fit.chest.state]);
    h.hemRingMat.color.setHex(FIT_HEX[fit.length.state]);
  }, [product, selectedColor.hex, fit, showFitMap, profile]);

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    draggingRef.current = true;
    setAutoRotate(false);
    rotTargetRef.current = rotCurrentRef.current;
    dragStartXRef.current = e.clientX;
    dragStartRotRef.current = rotCurrentRef.current;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    const dx = e.clientX - dragStartXRef.current;
    rotTargetRef.current = dragStartRotRef.current + dx * 0.012;
  }

  function onPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  function snapAngle(rad: number) {
    setAutoRotate(false);
    rotTargetRef.current = rad;
  }

  function setGender(gender: Gender) {
    onChangeProfile({ ...profile, gender });
  }

  const builds: { id: BuildType; key: Key }[] = [
    { id: "slim", key: "buildSlim" },
    { id: "regular", key: "buildRegular" },
    { id: "athletic", key: "buildAthletic" },
    { id: "broad", key: "buildBroad" },
  ];

  const colorLabel = lang === "ar" ? selectedColor.nameAr : selectedColor.name;

  return (
    <div
      className="avatar3d-root"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      <div className="avatar3d-hud-top">
        <div className="avatar3d-badge">
          <span className={`fit-dot state-${fit.overall}`} />
          <strong>{tf("tryingSize", { size: fit.size })}</strong>
          <span className="hud-sep">·</span>
          <span>{t(FIT_LABEL_KEY[fit.overall])}</span>
        </div>

        <div className="avatar3d-cam-tools">
          <div className="gender-seg" role="radiogroup" aria-label={t("gender")}>
            <button
              type="button"
              role="radio"
              aria-checked={profile.gender === "male"}
              className={profile.gender === "male" ? "on" : ""}
              onClick={() => setGender("male")}
            >
              {t("male")}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={profile.gender === "female"}
              className={profile.gender === "female" ? "on" : ""}
              onClick={() => setGender("female")}
            >
              {t("female")}
            </button>
          </div>
          <button
            type="button"
            className={`hud-pill${autoRotate ? " on" : ""}`}
            onClick={() => setAutoRotate((v) => !v)}
            aria-pressed={autoRotate}
          >
            {t("autoTurn")}
          </button>
          <button
            type="button"
            className={`hud-pill${showFitMap ? " on" : ""}`}
            onClick={() => setShowFitMap((v) => !v)}
            aria-pressed={showFitMap}
          >
            {t("fitMap")}
          </button>
          <button
            type="button"
            className={`hud-pill body-pill${bodyOpen ? " on" : ""}`}
            onClick={() => setBodyOpen((v) => !v)}
            aria-expanded={bodyOpen}
          >
            <span>{bodyOpen ? t("hideBody") : t("editBody")}</span>
            <small className="latin">
              {tf("yourBodyLine", { height: profile.heightCm, weight: profile.weightKg })}
            </small>
          </button>
        </div>
      </div>

      <div
        className="avatar3d-canvas-wrap"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="img"
        aria-label={`${product.name} — 3D (${fit.size}, ${colorLabel})`}
      >
        <div className="avatar3d-mount" ref={mountRef} />
        <p className="avatar3d-drag-hint">{t("dragToRotate")}</p>
      </div>

      {!webglReady && (
        <div className="avatar3d-fallback">
          <p>{tf("recommendedTag", { size: fit.recommendedSize })}</p>
        </div>
      )}

      <div className="avatar3d-stage-bar">
        <div className="avatar3d-angles" role="group" aria-label={t("garmentView")}>
          <button type="button" onClick={() => snapAngle(0)}>
            {t("front")}
          </button>
          <button type="button" onClick={() => snapAngle(Math.PI * 0.36)}>
            {t("angleSide")}
          </button>
          <button type="button" onClick={() => snapAngle(Math.PI)}>
            {t("back")}
          </button>
        </div>

        <div className="avatar3d-sizes" role="group" aria-label={t("sizesLabel")}>
          {SIZE_ORDER.map((code) => {
            const isRec = code === fit.recommendedSize;
            const isActive = code === fit.size;
            return (
              <button
                key={code}
                type="button"
                className={`av-size-pill${isActive ? " on" : ""}${isRec ? " rec" : ""}`}
                aria-pressed={isActive}
                onClick={() => onSelectSize(code)}
              >
                {code}
                {isRec && <i className="rec-star" aria-hidden />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="avatar3d-fit-strip">
        <div className="fit-zones-row">
          <div className="fit-zone-chip">
            <span className={`fit-dot state-${fit.shoulders.state}`} />
            <small>{t("zoneShoulders")}</small>
            <strong>{t(FIT_LABEL_KEY[fit.shoulders.state])}</strong>
          </div>
          <div className="fit-zone-chip">
            <span className={`fit-dot state-${fit.chest.state}`} />
            <small>{t("zoneChest")}</small>
            <strong>{t(FIT_LABEL_KEY[fit.chest.state])}</strong>
          </div>
          <div className="fit-zone-chip">
            <span className={`fit-dot state-${fit.length.state}`} />
            <small>{t("zoneLength")}</small>
            <strong>{t(FIT_LABEL_KEY[fit.length.state])}</strong>
          </div>
        </div>

        <div className="fit-rec-row">
          <span className="fit-spec-text">
            {tf("garmentSpecLine", {
              chest: fit.spec.chestCm,
              shoulder: fit.spec.shoulderCm,
              length: fit.spec.lengthCm,
            })}
          </span>
          {fit.size !== fit.recommendedSize ? (
            <button type="button" className="rec-apply-btn" onClick={() => onSelectSize(fit.recommendedSize)}>
              {tf("useRecommended", { size: fit.recommendedSize })}
            </button>
          ) : (
            <span className="rec-tag-ok">{tf("recommendedTag", { size: fit.recommendedSize })}</span>
          )}
        </div>
      </div>

      {bodyOpen && (
        <div className="avatar3d-body-drawer">
          <div className="body-drawer-head">
            <p className="kicker">{t("yourBody")}</p>
            <button type="button" className="drawer-close" onClick={() => setBodyOpen(false)}>
              {t("hideBody")}
            </button>
          </div>

          <div className="build-row">
            <span className="kicker">{t("gender")}</span>
            <div className="build-pills" role="radiogroup" aria-label={t("gender")}>
              <button
                type="button"
                role="radio"
                aria-checked={profile.gender === "male"}
                className={profile.gender === "male" ? "on" : ""}
                onClick={() => setGender("male")}
              >
                {t("male")}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={profile.gender === "female"}
                className={profile.gender === "female" ? "on" : ""}
                onClick={() => setGender("female")}
              >
                {t("female")}
              </button>
            </div>
          </div>

          <div className="body-sliders">
            <label className="body-slider-row">
              <div className="slider-meta">
                <span>{t("heightLabel")}</span>
                <strong className="latin">
                  {profile.heightCm} {t("cmUnit")}
                </strong>
              </div>
              <input
                type="range"
                min={155}
                max={202}
                step={1}
                value={profile.heightCm}
                onChange={(e) => onChangeProfile({ ...profile, heightCm: Number(e.target.value) })}
              />
            </label>

            <label className="body-slider-row">
              <div className="slider-meta">
                <span>{t("weightLabel")}</span>
                <strong className="latin">
                  {profile.weightKg} {t("kgUnit")}
                </strong>
              </div>
              <input
                type="range"
                min={48}
                max={125}
                step={1}
                value={profile.weightKg}
                onChange={(e) => onChangeProfile({ ...profile, weightKg: Number(e.target.value) })}
              />
            </label>
          </div>

          <div className="build-row">
            <span className="kicker">{t("buildLabel")}</span>
            <div className="build-pills" role="radiogroup" aria-label={t("buildLabel")}>
              {builds.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  role="radio"
                  aria-checked={profile.build === b.id}
                  className={profile.build === b.id ? "on" : ""}
                  onClick={() => onChangeProfile({ ...profile, build: b.id })}
                >
                  {t(b.key)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
