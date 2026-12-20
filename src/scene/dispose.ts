import * as THREE from 'three';

/**
 * Collects every geometry, material and texture reachable from `root` and
 * disposes each exactly once.
 *
 * Three.js assigns GPU resources lazily on first render, so a hand-maintained
 * list of "things we created" inevitably drifts from the scene graph. Walking
 * the graph is the only way to cover cloned per-mesh materials, merged
 * geometries created inside helpers, instanced meshes, lines and points.
 */
export function disposeTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  const collectTexture = (value: unknown): void => {
    if (value instanceof THREE.Texture) textures.add(value);
  };

  root.traverse((node) => {
    const renderable = node as THREE.Mesh;
    if (renderable.geometry instanceof THREE.BufferGeometry) {
      geometries.add(renderable.geometry);
    }
    const material = renderable.material;
    if (!material) return;
    const list = Array.isArray(material) ? material : [material];
    for (const mat of list) {
      if (!(mat instanceof THREE.Material)) continue;
      materials.add(mat);
      // Textures live on maps (map, normalMap, ...) and inside shader
      // uniforms; scan the material's own enumerable properties for both.
      for (const value of Object.values(mat as unknown as Record<string, unknown>)) {
        collectTexture(value);
        if (value && typeof value === 'object' && 'uniforms' in value) {
          const uniforms = (value as { uniforms?: Record<string, { value?: unknown }> })
            .uniforms;
          if (uniforms) {
            for (const uniform of Object.values(uniforms)) collectTexture(uniform?.value);
          }
        }
      }
    }
  });

  for (const geometry of geometries) geometry.dispose();
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
}
