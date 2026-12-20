import * as THREE from 'three';
import { burlapTexture, cropRowTexture, noiseTexture, woodTexture } from './textures';

export interface MaterialSet {
  terrain: THREE.MeshStandardMaterial;
  cropBed: THREE.MeshStandardMaterial;
  ground: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  gravel: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  galv: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  basket: THREE.MeshStandardMaterial;
  crate: THREE.MeshStandardMaterial;
  burlap: THREE.MeshStandardMaterial;
  crop: THREE.MeshStandardMaterial;
  cropAlt: THREE.MeshStandardMaterial;
  safety: THREE.MeshStandardMaterial;
  ropeHaul: THREE.MeshStandardMaterial;
  ropeTrack: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  painted: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  green: THREE.MeshStandardMaterial;
  all: THREE.Material[];
}

const texRepeat = (tex: THREE.Texture, x: number, y: number): THREE.Texture => {
  const t = tex.clone();
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  t.needsUpdate = true;
  return t;
};

export function createMaterials(): MaterialSet {
  const groundTex = texRepeat(noiseTexture('ground', '#6f7a4e', 0.5, { frequency: 9, octaves: 5 }), 24, 24);
  // Near-neutral detail map: vertex colours carry the actual land cover.
  const detailTex = noiseTexture('terrain-detail', '#e2e0d8', 0.16, {
    frequency: 8,
    octaves: 5,
    grain: 0.06,
  });
  const soilTex = texRepeat(noiseTexture('soil', '#7b6449', 0.55, { frequency: 7, octaves: 4 }), 6, 6);
  const rockTex = texRepeat(noiseTexture('rock', '#6d675d', 0.62, { frequency: 5, octaves: 5, grain: 0.1 }), 4, 4);
  const gravelTex = texRepeat(noiseTexture('gravel', '#9b968c', 0.4, { frequency: 14, octaves: 3, grain: 0.14 }), 8, 8);
  const concreteTex = texRepeat(noiseTexture('concrete', '#b3afa6', 0.22, { frequency: 10, octaves: 3, grain: 0.05 }), 3, 3);
  const steelTex = texRepeat(noiseTexture('steel', '#a7b2bb', 0.2, { frequency: 12, octaves: 2, grain: 0.05 }), 3, 3);
  const galvTex = texRepeat(noiseTexture('galv', '#b6babd', 0.14, { frequency: 16, octaves: 2, grain: 0.05 }), 2, 2);
  const woodCrate = texRepeat(woodTexture('crate', '#b07a44'), 1, 1);
  const woodBasket = texRepeat(woodTexture('basket', '#c39a63'), 1, 1);
  const burlap = texRepeat(burlapTexture('burlap', '#b9a377'), 1, 1);

  const ground = new THREE.MeshStandardMaterial({
    map: groundTex,
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0,
  });
  const terrain = new THREE.MeshStandardMaterial({
    map: detailTex,
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.97,
    metalness: 0,
  });
  const cropBed = new THREE.MeshStandardMaterial({
    map: texRepeat(cropRowTexture(), 1, 1),
    color: 0xffffff,
    roughness: 0.93,
    metalness: 0,
  });
  const soil = new THREE.MeshStandardMaterial({ map: soilTex, roughness: 0.95, metalness: 0 });
  const rock = new THREE.MeshStandardMaterial({
    map: rockTex,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: false,
  });
  const gravel = new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 0.95 });
  const concrete = new THREE.MeshStandardMaterial({
    map: concreteTex,
    color: 0xc6c1b6,
    roughness: 0.92,
  });
  const steel = new THREE.MeshStandardMaterial({
    map: steelTex,
    color: 0xd2d8dd,
    roughness: 0.48,
    metalness: 0.45,
  });
  const steelDark = new THREE.MeshStandardMaterial({
    color: 0x4c555c,
    roughness: 0.58,
    metalness: 0.42,
  });
  const galv = new THREE.MeshStandardMaterial({
    map: galvTex,
    color: 0xcfd3d6,
    roughness: 0.34,
    metalness: 0.82,
  });
  const timber = new THREE.MeshStandardMaterial({ map: woodCrate, roughness: 0.86 });
  const basket = new THREE.MeshStandardMaterial({ map: woodBasket, roughness: 0.82 });
  const crate = new THREE.MeshStandardMaterial({ map: woodCrate, roughness: 0.8 });
  const burlapMat = new THREE.MeshStandardMaterial({ map: burlap, roughness: 0.95 });
  const crop = new THREE.MeshStandardMaterial({ color: 0x5f7d36, roughness: 0.9 });
  const cropAlt = new THREE.MeshStandardMaterial({ color: 0x7d8f3f, roughness: 0.9 });
  const safety = new THREE.MeshStandardMaterial({ color: 0xd8b23c, roughness: 0.55, metalness: 0.2 });
  const ropeHaul = new THREE.MeshStandardMaterial({
    color: 0x5f6467,
    roughness: 0.45,
    metalness: 0.7,
  });
  const ropeTrack = new THREE.MeshStandardMaterial({
    color: 0x3f4346,
    roughness: 0.4,
    metalness: 0.75,
  });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x35393e, roughness: 0.86 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xbcd2d8,
    roughness: 0.12,
    metalness: 0,
    transmission: 0.55,
    transparent: true,
    opacity: 0.55,
    thickness: 0.02,
  });
  const painted = new THREE.MeshStandardMaterial({
    color: 0x62707a,
    roughness: 0.46,
    metalness: 0.28,
  });
  const red = new THREE.MeshStandardMaterial({
    color: 0xbb3a30,
    roughness: 0.42,
    metalness: 0.12,
    emissive: 0x2a0806,
  });
  const green = new THREE.MeshStandardMaterial({
    color: 0x6faa6a,
    roughness: 0.45,
    metalness: 0.12,
  });

  const all: THREE.Material[] = [
    terrain, cropBed, ground, soil, rock, gravel, concrete, steel, steelDark, galv, timber, basket,
    crate, burlapMat, crop, cropAlt, safety, ropeHaul, ropeTrack, rubber, glass,
    painted, red, green,
  ];

  return {
    terrain, cropBed, ground, soil, rock, gravel, concrete, steel, steelDark, galv, timber,
    basket, crate, burlap: burlapMat, crop, cropAlt, safety, ropeHaul,
    ropeTrack, rubber, glass, painted, red, green, all,
  };
}

const realistic = {
  ropeHaul: 0x5f6467,
  ropeTrack: 0x3f4346,
  steel: 0xd2d8dd,
};

/** Technical mode: signal colours for the two rope systems and the power path. */
export function setTechnicalMode(mats: MaterialSet, on: boolean): void {
  if (on) {
    mats.ropeTrack.color.setHex(0x35c8d8);
    mats.ropeTrack.emissive.setHex(0x0d525c);
    mats.ropeHaul.color.setHex(0xf08a2e);
    mats.ropeHaul.emissive.setHex(0x5a2c05);
    mats.ropeHaul.roughness = 0.3;
    mats.steel.color.setHex(0xb9c9d6);
    mats.crop.color.setHex(0x4e6b34);
    mats.cropAlt.color.setHex(0x4e6b34);
  } else {
    mats.ropeTrack.color.setHex(realistic.ropeTrack);
    mats.ropeTrack.emissive.setHex(0x000000);
    mats.ropeHaul.color.setHex(realistic.ropeHaul);
    mats.ropeHaul.emissive.setHex(0x000000);
    mats.ropeHaul.roughness = 0.45;
    mats.steel.color.setHex(realistic.steel);
    mats.crop.color.setHex(0x5f7d36);
    mats.cropAlt.color.setHex(0x7d8f3f);
  }
}
