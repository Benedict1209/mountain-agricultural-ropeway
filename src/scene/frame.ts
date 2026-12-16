import * as THREE from 'three';
import {
  cosTheta,
  lowerBullWorld,
  sinTheta,
} from '../config/derived';

/**
 * Coordinate frames.
 *
 * Engineering model: +X uphill, +Y lateral, +Z up.
 * Three.js scene:    x = X, y = Z, z = -Y.
 *
 * Rope frame (used by the whole mechanism): u along the incline, v lateral,
 * w normal to the inclined working plane. Every mechanical part is authored in
 * (u,v,w) and placed by the matrix below, so the working plane incline is
 * applied once and consistently.
 */

export const ENGINEERING_UP = new THREE.Vector3(0, 1, 0);

/** Basis of the rope frame expressed in Three.js axes. */
export const ROPE_U = new THREE.Vector3(cosTheta, sinTheta, 0);
export const ROPE_V = new THREE.Vector3(0, 0, -1);
export const ROPE_W = new THREE.Vector3(-sinTheta, cosTheta, 0);

export const ROPE_ORIGIN = new THREE.Vector3(
  lowerBullWorld.x,
  lowerBullWorld.z,
  0,
);

/** Matrix that maps rope-frame (u,v,w) into the scene. */
export function ropeFrameMatrix(): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  m.makeBasis(ROPE_U, ROPE_V, ROPE_W);
  m.setPosition(ROPE_ORIGIN);
  return m;
}

/** A group already placed at the rope frame origin/orientation. */
export function createRopeFrameGroup(name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.matrixAutoUpdate = false;
  g.matrix.copy(ropeFrameMatrix());
  g.matrix.decompose(g.position, g.quaternion, g.scale);
  g.matrixAutoUpdate = true;
  return g;
}

/** Engineering world -> scene position. */
export const engToScene = (
  x: number,
  y: number,
  z: number,
): THREE.Vector3 => new THREE.Vector3(x, z, -y);

/** No global site rotation: the engineering frame is already presentation-ready. */
export const siteWorldRotation = new THREE.Euler(0, 0, 0);
