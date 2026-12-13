import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';

export interface LoadedAvatarResult {
  group: THREE.Group;
  triangleCount: number;
}

function normalizeModelToAtelier(root: THREE.Object3D): LoadedAvatarResult {
  const wrapper = new THREE.Group();
  wrapper.name = 'CustomAvatar';
  wrapper.add(root);

  let triangleCount = 0;
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const geo = mesh.geometry;
      if (geo.index) {
        triangleCount += geo.index.count / 3;
      } else if (geo.attributes.position) {
        triangleCount += geo.attributes.position.count / 3;
      }
    }
  });

  // Auto-scale to ~1.72m height if model is in cm/mm or huge/tiny units,
  // and ground its bounding box on y = 0 centered at x=0, z=0.
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  if (size.y > 0.0001) {
    const targetHeight = 1.72;
    const scale = targetHeight / size.y;
    root.scale.multiplyScalar(scale);

    const scaledBox = new THREE.Box3().setFromObject(root);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);

    root.position.x -= scaledCenter.x;
    root.position.z -= scaledCenter.z;
    root.position.y -= scaledBox.min.y;
  }

  return {
    group: wrapper,
    triangleCount: Math.round(triangleCount),
  };
}

export async function loadCustomAvatar(
  objectUrl: string,
  format: 'glb' | 'obj'
): Promise<LoadedAvatarResult> {
  if (format === 'glb') {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(objectUrl);
    return normalizeModelToAtelier(gltf.scene);
  }

  const loader = new OBJLoader();
  const obj = await loader.loadAsync(objectUrl);
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (!mesh.material || (Array.isArray(mesh.material) && mesh.material.length === 0)) {
        mesh.material = new THREE.MeshStandardMaterial({
          color: 0xd9d4cc,
          roughness: 0.65,
          metalness: 0.05,
        });
      }
    }
  });
  return normalizeModelToAtelier(obj);
}
