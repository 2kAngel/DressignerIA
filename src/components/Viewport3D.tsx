import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Camera, Grid3X3, Eye, Sparkles } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { usePatternStore } from '../store/usePatternStore';
import { createParametricMannequin } from '../three/createParametricMannequin';
import { loadCustomAvatar } from '../three/loadCustomAvatar';
import { build3DSeamLines, buildPatternPieceGeometry } from '../three/triangulatePattern';
import { createProceduralFabricMaps, type ProceduralFabricMaps } from '../three/proceduralFabric';
import { exportObjectAsGlb } from '../export/exporters';
import { XPBDClothSimulation } from '../physics/xpbdCloth';
import { createMannequinCollider, type MannequinCollider } from '../physics/mannequinCollider';
import type { StudioLightingPreset, ViewportCameraPreset } from '../types/studio';

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh || (child as THREE.Line).isLine) {
      const obj = child as THREE.Mesh | THREE.Line;
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else {
        mat?.dispose();
      }
    }
  });
}

function applyLightingPreset(
  preset: StudioLightingPreset,
  scene: THREE.Scene,
  keyLight: THREE.DirectionalLight,
  fillLight: THREE.DirectionalLight,
  rimLight: THREE.DirectionalLight,
  hemiLight: THREE.HemisphereLight
) {
  if (preset === 'studio') {
    scene.background = new THREE.Color('#13161c');
    hemiLight.color.set('#f8fafc');
    hemiLight.groundColor.set('#1e222a');
    hemiLight.intensity = 0.85;
    keyLight.color.set('#ffffff');
    keyLight.intensity = 1.6;
    fillLight.color.set('#cbd5e1');
    fillLight.intensity = 0.7;
    rimLight.color.set('#38bdf8');
    rimLight.intensity = 0.85;
  } else if (preset === 'warm') {
    scene.background = new THREE.Color('#181412');
    hemiLight.color.set('#fff1e0');
    hemiLight.groundColor.set('#261e1a');
    hemiLight.intensity = 0.9;
    keyLight.color.set('#ffdfba');
    keyLight.intensity = 1.75;
    fillLight.color.set('#e2c9b0');
    fillLight.intensity = 0.65;
    rimLight.color.set('#f59e0b');
    rimLight.intensity = 0.75;
  } else {
    // runway
    scene.background = new THREE.Color('#090b0f');
    hemiLight.color.set('#e2e8f0');
    hemiLight.groundColor.set('#0f172a');
    hemiLight.intensity = 0.45;
    keyLight.color.set('#f8fafc');
    keyLight.intensity = 2.2;
    fillLight.color.set('#64748b');
    fillLight.intensity = 0.4;
    rimLight.color.set('#c084fc');
    rimLight.intensity = 1.4;
  }
}

function setCameraView(
  preset: ViewportCameraPreset,
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls
) {
  controls.target.set(0, 0.86, 0);
  if (preset === 'front') {
    camera.position.set(0, 0.94, 3.2);
  } else if (preset === 'back') {
    camera.position.set(0, 0.94, -3.2);
  } else if (preset === 'side') {
    camera.position.set(3.2, 0.94, 0);
  } else {
    camera.position.set(1.65, 1.15, 2.75);
  }
  controls.update();
}

export function Viewport3D() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoadingModel, setIsLoadingModel] = useState(false);

  const avatarMode = useStudioStore((s) => s.avatarMode);
  const avatarGender = useStudioStore((s) => s.avatarGender);
  const measurements = useStudioStore((s) => s.measurements);
  const customModel = useStudioStore((s) => s.customModel);
  const lightingPreset = useStudioStore((s) => s.lightingPreset);
  const cameraPreset = useStudioStore((s) => s.cameraPreset);
  const cameraRequestNonce = useStudioStore((s) => s.cameraRequestNonce);
  const showGrid = useStudioStore((s) => s.showGrid);
  const showWireframe = useStudioStore((s) => s.showWireframe);
  const showMeasurementRings = useStudioStore((s) => s.showMeasurementRings);
  const mannequinColor = useStudioStore((s) => s.mannequinColor);
  const activeFabricId = useStudioStore((s) => s.activeFabricId);
  const fabricPresets = useStudioStore((s) => s.fabricPresets);
  const customFabricColor = useStudioStore((s) => s.customFabricColor);
  const printPattern = useStudioStore((s) => s.printPattern);
  const secondaryPrintColor = useStudioStore((s) => s.secondaryPrintColor);
  const printScale = useStudioStore((s) => s.printScale);
  const weaveIntensity = useStudioStore((s) => s.weaveIntensity);
  const exportGlbNonce = useStudioStore((s) => s.exportGlbNonce);

  const pieces = usePatternStore((s) => s.pieces);
  const seams = usePatternStore((s) => s.seams);
  const selectedPieceId = usePatternStore((s) => s.selectedPieceId);
  const showPiecesIn3D = usePatternStore((s) => s.showPiecesIn3D);
  const meshResolutionCm = usePatternStore((s) => s.meshResolutionCm);
  const isSimulating = usePatternStore((s) => s.isSimulating);
  const simResetNonce = usePatternStore((s) => s.simResetNonce);

  const simRef = useRef<XPBDClothSimulation | null>(null);
  const colliderRef = useRef<MannequinCollider | null>(null);
  const isSimulatingRef = useRef(isSimulating);
  isSimulatingRef.current = isSimulating;
  const simInitializedNonceRef = useRef(-1);
  const fabricMapsRef = useRef<ProceduralFabricMaps | null>(null);

  const requestCameraPreset = useStudioStore((s) => s.requestCameraPreset);
  const toggleGrid = useStudioStore((s) => s.toggleGrid);
  const toggleWireframe = useStudioStore((s) => s.toggleWireframe);

  const threeRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    avatarContainer: THREE.Group;
    garmentContainer: THREE.Group;
    gridHelper: THREE.GridHelper;
    keyLight: THREE.DirectionalLight;
    fillLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
  } | null>(null);

  // Initialize Three.js scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#13161c');

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.05,
      50
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.65;
    controls.maxDistance = 6.0;
    controls.maxPolarAngle = Math.PI * 0.52;
    setCameraView('perspective', camera, controls);

    // Studio floor & grid
    const floorGeo = new THREE.CircleGeometry(3.2, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x161922,
      roughness: 0.85,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const gridHelper = new THREE.GridHelper(4, 20, 0x334155, 0x1e293b);
    gridHelper.position.y = 0.001;
    scene.add(gridHelper);

    // Three-point studio lighting
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x1e222a, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
    keyLight.position.set(2.2, 3.4, 2.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 10;
    keyLight.shadow.camera.left = -1.5;
    keyLight.shadow.camera.right = 1.5;
    keyLight.shadow.camera.top = 2.4;
    keyLight.shadow.camera.bottom = -0.2;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xcbd5e1, 0.7);
    fillLight.position.set(-2.5, 2.0, 1.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(0.2, 2.4, -2.5);
    scene.add(rimLight);

    const avatarContainer = new THREE.Group();
    scene.add(avatarContainer);

    const garmentContainer = new THREE.Group();
    scene.add(garmentContainer);

    threeRef.current = {
      scene,
      camera,
      renderer,
      controls,
      avatarContainer,
      garmentContainer,
      gridHelper,
      keyLight,
      fillLight,
      rimLight,
      hemiLight,
    };

    const resizeObserver = new ResizeObserver(() => {
      if (!container || !threeRef.current) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      threeRef.current.camera.aspect = w / h;
      threeRef.current.camera.updateProjectionMatrix();
      threeRef.current.renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (isSimulatingRef.current && simRef.current) {
        simRef.current.step(1 / 60, colliderRef.current);
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      if (fabricMapsRef.current) {
        fabricMapsRef.current.map.dispose();
        fabricMapsRef.current.bumpMap.dispose();
        fabricMapsRef.current = null;
      }
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      threeRef.current = null;
    };
  }, []);

  // Update lighting & grid visibility
  useEffect(() => {
    const ctx = threeRef.current;
    if (!ctx) return;
    ctx.gridHelper.visible = showGrid;
    applyLightingPreset(
      lightingPreset,
      ctx.scene,
      ctx.keyLight,
      ctx.fillLight,
      ctx.rimLight,
      ctx.hemiLight
    );
  }, [lightingPreset, showGrid]);

  // Update camera preset
  useEffect(() => {
    const ctx = threeRef.current;
    if (!ctx || cameraRequestNonce === 0) return;
    setCameraView(cameraPreset, ctx.camera, ctx.controls);
  }, [cameraPreset, cameraRequestNonce]);

  // Update parametric mannequin or custom avatar
  useEffect(() => {
    const ctx = threeRef.current;
    if (!ctx) return;

    let cancelled = false;
    setLoadError(null);

    const clearCurrentAvatar = () => {
      while (ctx.avatarContainer.children.length > 0) {
        const child = ctx.avatarContainer.children[0];
        ctx.avatarContainer.remove(child);
        disposeObject3D(child);
      }
    };

    if (avatarMode === 'parametric' || !customModel) {
      clearCurrentAvatar();
      const mannequin = createParametricMannequin({
        gender: avatarGender,
        measurements,
        color: mannequinColor,
        wireframe: showWireframe,
        showMeasurementRings,
      });
      ctx.avatarContainer.add(mannequin);
      setIsLoadingModel(false);
    } else {
      setIsLoadingModel(true);
      loadCustomAvatar(customModel.objectUrl, customModel.format)
        .then((result) => {
          if (cancelled) {
            disposeObject3D(result.group);
            return;
          }
          clearCurrentAvatar();
          result.group.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const mesh = child as THREE.Mesh;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              mats.forEach((m) => {
                if (m && 'wireframe' in m) {
                  (m as THREE.MeshStandardMaterial).wireframe = showWireframe;
                }
              });
            }
          });
          ctx.avatarContainer.add(result.group);
          setIsLoadingModel(false);
        })
        .catch((err) => {
          if (cancelled) return;
          setIsLoadingModel(false);
          setLoadError(err instanceof Error ? err.message : 'Error al cargar el modelo 3D');
        });
    }

    return () => {
      cancelled = true;
    };
  }, [
    avatarMode,
    avatarGender,
    customModel,
    measurements,
    mannequinColor,
    showWireframe,
    showMeasurementRings,
  ]);

  // Update collider whenever mannequin measurements or gender change
  useEffect(() => {
    colliderRef.current = createMannequinCollider(measurements, avatarGender);
  }, [measurements, avatarGender]);

  // Reset simulation when simResetNonce changes
  useEffect(() => {
    simRef.current = null;
  }, [simResetNonce]);

  // Export 3D garment as .glb when requested
  useEffect(() => {
    const ctx = threeRef.current;
    if (!ctx || exportGlbNonce === 0) return;
    exportObjectAsGlb(ctx.garmentContainer, 'dressigner-prenda-3d.glb').catch((err) => {
      console.error('Error exportando GLB:', err);
    });
  }, [exportGlbNonce]);

  // Update procedural PBR fabric textures whenever fabric/print settings change
  useEffect(() => {
    const activeFabric =
      fabricPresets.find((f) => f.id === activeFabricId) ?? fabricPresets[0];
    const oldMaps = fabricMapsRef.current;
    const nextMaps = createProceduralFabricMaps(
      activeFabric.category,
      customFabricColor,
      secondaryPrintColor,
      printPattern,
      printScale,
      weaveIntensity
    );
    fabricMapsRef.current = nextMaps;
    if (oldMaps) {
      oldMaps.map.dispose();
      oldMaps.bumpMap.dispose();
    }

    const ctx = threeRef.current;
    if (ctx) {
      ctx.garmentContainer.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat && 'bumpMap' in mat) {
            mat.color.set('#ffffff');
            mat.map = nextMaps.map;
            mat.bumpMap = nextMaps.bumpMap;
            mat.bumpScale = nextMaps.bumpScale;
            mat.roughness = activeFabric.roughness;
            mat.metalness = activeFabric.metalness;
            mat.needsUpdate = true;
          }
        }
      });
    }
  }, [
    activeFabricId,
    fabricPresets,
    customFabricColor,
    printPattern,
    secondaryPrintColor,
    printScale,
    weaveIntensity,
  ]);

  // Update 3D triangulated pattern pieces & seam guides (static or simulated)
  useEffect(() => {
    const ctx = threeRef.current;
    if (!ctx) return;

    // If simulation is starting or active, ensure XPBDClothSimulation is initialized
    if (isSimulating && (!simRef.current || simInitializedNonceRef.current !== simResetNonce)) {
      while (ctx.garmentContainer.children.length > 0) {
        const child = ctx.garmentContainer.children[0];
        ctx.garmentContainer.remove(child);
        disposeObject3D(child);
      }

      const activeFabric =
        fabricPresets.find((f) => f.id === activeFabricId) ?? fabricPresets[0];
      const sim = new XPBDClothSimulation(pieces, seams, meshResolutionCm, activeFabric);
      simRef.current = sim;
      simInitializedNonceRef.current = simResetNonce;

      for (const sp of sim.simPieces) {
        const maps = fabricMapsRef.current;
        const mat = new THREE.MeshStandardMaterial({
          color: maps ? new THREE.Color('#ffffff') : new THREE.Color(customFabricColor),
          map: maps?.map ?? null,
          bumpMap: maps?.bumpMap ?? null,
          bumpScale: maps?.bumpScale ?? 0.004,
          roughness: activeFabric.roughness,
          metalness: activeFabric.metalness,
          side: THREE.DoubleSide,
          wireframe: showWireframe,
        });
        const mesh = new THREE.Mesh(sp.geometry, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        ctx.garmentContainer.add(mesh);
      }
      return;
    }

    // If simulation is paused but already exists, just update material color/wireframe without resetting positions
    if (!isSimulating && simRef.current && simInitializedNonceRef.current === simResetNonce) {
      const activeFabric = fabricPresets.find((f) => f.id === activeFabricId);
      const maps = fabricMapsRef.current;
      ctx.garmentContainer.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          mat.color.set(maps ? '#ffffff' : customFabricColor);
          mat.map = maps?.map ?? null;
          mat.bumpMap = maps?.bumpMap ?? null;
          mat.bumpScale = maps?.bumpScale ?? 0.004;
          mat.roughness = activeFabric?.roughness ?? 0.75;
          mat.metalness = activeFabric?.metalness ?? 0.03;
          mat.wireframe = showWireframe;
          mat.needsUpdate = true;
        }
      });
      return;
    }

    while (ctx.garmentContainer.children.length > 0) {
      const child = ctx.garmentContainer.children[0];
      ctx.garmentContainer.remove(child);
      disposeObject3D(child);
    }

    if (!showPiecesIn3D) return;

    const activeFabric = fabricPresets.find((f) => f.id === activeFabricId);
    const baseRoughness = activeFabric?.roughness ?? 0.75;
    const baseMetalness = activeFabric?.metalness ?? 0.03;

    for (const piece of pieces) {
      if (!piece.visible3D) continue;
      const geo = buildPatternPieceGeometry(piece, meshResolutionCm);
      if (!geo.attributes.position) continue;

      const isSelected = piece.id === selectedPieceId;
      const maps = fabricMapsRef.current;
      const mat = new THREE.MeshStandardMaterial({
        color: maps ? new THREE.Color('#ffffff') : new THREE.Color(customFabricColor),
        map: maps?.map ?? null,
        bumpMap: maps?.bumpMap ?? null,
        bumpScale: maps?.bumpScale ?? 0.004,
        roughness: baseRoughness,
        metalness: baseMetalness,
        side: THREE.DoubleSide,
        wireframe: showWireframe,
        transparent: true,
        opacity: isSelected ? 0.96 : 0.88,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...piece.placement3D.position);
      mesh.rotation.y = piece.placement3D.rotationY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      ctx.garmentContainer.add(mesh);

      if (isSelected && !showWireframe) {
        const wireMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(piece.strokeColor),
          wireframe: true,
          transparent: true,
          opacity: 0.22,
        });
        const wireOverlay = new THREE.Mesh(geo, wireMat);
        wireOverlay.position.copy(mesh.position);
        wireOverlay.rotation.copy(mesh.rotation);
        ctx.garmentContainer.add(wireOverlay);
      }
    }

    if (seams.length > 0) {
      const seamLines = build3DSeamLines(pieces, seams);
      ctx.garmentContainer.add(seamLines);
    }
  }, [
    pieces,
    seams,
    selectedPieceId,
    showPiecesIn3D,
    meshResolutionCm,
    showWireframe,
    activeFabricId,
    fabricPresets,
    customFabricColor,
    isSimulating,
    simResetNonce,
  ]);

  return (
    <div className="viewport-3d-wrapper">
      <div className="panel-header">
        <div className="panel-title-group">
          <Sparkles size={15} className="accent-icon" />
          <span>Visor 3D — Estudio</span>
          <span className="badge-subtle">
            {avatarMode === 'custom' && customModel ? customModel.name : `${measurements.heightCm} cm`}
          </span>
        </div>

        <div className="viewport-toolbar">
          <button
            type="button"
            className="icon-btn"
            onClick={() => requestCameraPreset('perspective')}
            title="Vista Perspectiva"
          >
            <Camera size={14} />
            <span>3D</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => requestCameraPreset('front')}
            title="Vista Frontal"
          >
            Frontal
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => requestCameraPreset('side')}
            title="Vista Lateral"
          >
            Lateral
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => requestCameraPreset('back')}
            title="Vista Espalda"
          >
            Espalda
          </button>
          <div className="toolbar-divider" />
          <button
            type="button"
            className={`icon-btn ${showGrid ? 'active' : ''}`}
            onClick={toggleGrid}
            title="Mostrar/Ocultar Rejilla"
          >
            <Grid3X3 size={14} />
          </button>
          <button
            type="button"
            className={`icon-btn ${showWireframe ? 'active' : ''}`}
            onClick={toggleWireframe}
            title="Modo Malla (Wireframe)"
          >
            <Eye size={14} />
          </button>
        </div>
      </div>

      <div ref={containerRef} className="viewport-canvas-host" />

      {isLoadingModel && (
        <div className="viewport-overlay-status">Cargando modelo 3D...</div>
      )}
      {loadError && (
        <div className="viewport-overlay-error">No se pudo cargar el modelo: {loadError}</div>
      )}

      <div className="viewport-legend">
        {avatarMode === 'parametric' && showMeasurementRings && (
          <div className="legend-pills">
            <span className="legend-pill chest">Pecho {measurements.chestCm} cm</span>
            <span className="legend-pill waist">Cintura {measurements.waistCm} cm</span>
            <span className="legend-pill hips">Cadera {measurements.hipsCm} cm</span>
          </div>
        )}
        <span className="viewport-hint">Arrastra para rotar · Rueda/Pellizco para zoom</span>
      </div>
    </div>
  );
}
