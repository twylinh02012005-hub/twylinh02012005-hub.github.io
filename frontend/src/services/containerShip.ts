import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { buildSmoothHull, type SmoothHull } from './hull';
import {
  BAY_CENTERS,
  CONT_40,
  HOLD_TANK_TOP_Y,
  PORTS,
  containerCenterHeight,
  rowCenterX,
  type CargoContainer,
} from './stowage';

export { BAY_CENTERS, BAY_TIER_CAPS } from './stowage';

/**
 * Tàu container mẫu SV Feeder 1200 dựng bằng thủ tục theo thông số công bố:
 * Lpp 140 m (LOA 150 m), B 25 m, chiều sâu 14 m, mớn nước mùa hè 8,60 m,
 * sức chở 1188 TEU — 8 bay container 40 ft (đánh số 02–30), 10 hàng ngang,
 * hầm 4 tầng, trên boong tới 5 tầng. Màu container theo cảng dỡ:
 * Đà Nẵng (xanh dương), Hải Phòng (cam), Hồng Kông (xanh lá).
 */

export interface ContainerShipAssets {
  group: Group;
  hullGeometry: BufferGeometry;
  containerCount: number;
  deckYAt: (z: number) => number;
  setContainers: (containers: CargoContainer[], hatchOpen: boolean) => void;
  setHatchOpen: (open: boolean) => void;
}

export const FEEDER_LOA = 150;
export const FEEDER_LPP = 140;
export const FEEDER_BEAM = 25;
export const FEEDER_DEPTH = 14;
export const FEEDER_DESIGN_DRAFT = 8.6;

const HOLD_CENTERS = [-32.3, -5.5, 21.3, 48.1];

function mat(
  color: string,
  roughness = 0.7,
  metalness = 0.15,
  emissive?: string,
): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...(emissive ? { emissive: new Color(emissive), emissiveIntensity: 0.55 } : {}),
  });
}

function box(
  parent: Group,
  material: MeshStandardMaterial,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
): Mesh {
  const mesh = new Mesh(new BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function bollardPair(parent: Group, material: MeshStandardMaterial, x: number, y: number, z: number): void {
  for (const dx of [-0.45, 0.45]) {
    const post = new Mesh(new CylinderGeometry(0.26, 0.3, 0.95, 10), material);
    post.position.set(x + dx, y + 0.48, z);
    post.castShadow = true;
    parent.add(post);
  }
}

function buildContainerMesh(
  containers: CargoContainer[],
  hull: SmoothHull,
  hatchOpen: boolean,
): InstancedMesh {
  const visible = hatchOpen ? containers.filter((item) => item.zone === 'hold') : containers;
  const geometry = new BoxGeometry(CONT_40.w, CONT_40.h, CONT_40.l);
  const material = new MeshStandardMaterial({ roughness: 0.55, metalness: 0.25 });
  const instanced = new InstancedMesh(geometry, material, visible.length);
  const matrix = new Matrix4();
  visible.forEach((container, index) => {
    matrix.setPosition(
      rowCenterX(container.row),
      containerCenterHeight(container, hull.deckYAt),
      BAY_CENTERS[container.bay],
    );
    instanced.setMatrixAt(index, matrix);
    const port = PORTS.find((item) => item.id === container.port) ?? PORTS[3];
    instanced.setColorAt(index, new Color(port.palette[container.shade % port.palette.length]));
  });
  instanced.castShadow = true;
  instanced.receiveShadow = true;
  instanced.name = 'deck-containers';
  return instanced;
}

function buildHolds(parent: Group, hull: SmoothHull): Mesh[] {
  const coamingMat = mat('#4c5a55', 0.75, 0.25);
  const coverMat = mat('#7b877d', 0.8, 0.15);
  const floorMat = mat('#2e3a36', 0.9, 0.1);
  const bulkheadMat = mat('#46524c', 0.85, 0.15);

  for (const holdZ of HOLD_CENTERS) {
    const deckY = hull.deckYAt(holdZ);
    for (const side of [-1, 1]) {
      box(parent, coamingMat, 0.5, 1.1, 26.4, side * 11.95, deckY + 0.55, holdZ);
    }
    for (const end of [-1, 1]) {
      box(parent, coamingMat, 24.4, 1.1, 0.5, 0, deckY + 0.55, holdZ + end * 13.2);
    }
    box(parent, floorMat, 23.6, 0.3, 26.2, 0, HOLD_TANK_TOP_Y - 0.15, holdZ);
    for (const end of [-1, 1]) {
      box(
        parent,
        bulkheadMat,
        23.6,
        deckY - HOLD_TANK_TOP_Y,
        0.4,
        0,
        HOLD_TANK_TOP_Y + (deckY - HOLD_TANK_TOP_Y) / 2,
        holdZ + end * 13.0,
      );
    }
  }

  const panels: Mesh[] = [];
  for (const bayZ of BAY_CENTERS) {
    const panel = box(parent, coverMat, 23.8, 0.55, 12.8, 0, hull.deckYAt(bayZ) + 1.32, bayZ);
    panel.userData.homeY = panel.position.y;
    panel.name = 'hatch-cover';
    panels.push(panel);
  }
  return panels;
}

function buildSuperstructure(parent: Group, hull: SmoothHull): void {
  const white = mat('#eef1f3', 0.6, 0.1);
  const glass = mat('#16222e', 0.2, 0.5);
  const steel = mat('#3a3f45', 0.7, 0.3);
  const sternDeck = hull.deckYAt(-60);

  box(parent, white, 20, 9, 11, 0, sternDeck + 4.5, -60);
  for (const y of [sternDeck + 2.4, sternDeck + 5.1, sternDeck + 7.8]) {
    box(parent, glass, 17.5, 1.0, 0.18, 0, y, -54.4);
    box(parent, glass, 0.18, 1.0, 9, -10.05, y, -60);
    box(parent, glass, 0.18, 1.0, 9, 10.05, y, -60);
  }

  const bridgeY = sternDeck + 10.6;
  box(parent, white, 24.5, 3.4, 7, 0, bridgeY, -58);
  box(parent, glass, 24.7, 1.5, 7.2, 0, bridgeY + 0.7, -58);
  box(parent, white, 25.2, 0.4, 7.8, 0, bridgeY + 1.9, -58);

  const mast = new Mesh(new CylinderGeometry(0.12, 0.16, 6.5, 8), steel);
  mast.position.set(0, bridgeY + 5, -57);
  mast.castShadow = true;
  parent.add(mast);
  box(parent, steel, 3.6, 0.28, 0.55, 0, bridgeY + 7, -57);

  box(parent, white, 16, 3.2, 8, 0, hull.deckYAt(-52) + 1.2, -52);
  box(parent, glass, 15, 0.9, 0.18, 0, hull.deckYAt(-52) + 1.9, -48.05);

  const funnelMat = mat('#33475e', 0.6, 0.2);
  box(parent, funnelMat, 6, 6, 4, 0, sternDeck + 11.5, -65);
  box(parent, mat('#e8e6df', 0.6, 0.1), 6.2, 1.1, 4.2, 0, sternDeck + 13.6, -65);
  box(parent, mat('#14181d', 0.7, 0.2), 6.2, 1.0, 4.2, 0, sternDeck + 14.6, -65);
}

function buildBowAndSternFittings(parent: Group, hull: SmoothHull): void {
  const steel = mat('#39434d', 0.65, 0.3);
  const dark = mat('#23282e', 0.7, 0.3);

  for (const side of [-1, 1]) {
    box(parent, steel, 3, 1.3, 2.6, side * 4.6, hull.deckYAt(63) + 0.65, 63);
    bollardPair(parent, dark, side * 9.6, hull.deckYAt(60), 60);
    bollardPair(parent, dark, side * 10.4, hull.deckYAt(-68), -68);
  }
  box(parent, steel, 4.2, 1.0, 6, 0, hull.deckYAt(57) + 0.5, 57);

  const foremast = new Mesh(new CylinderGeometry(0.16, 0.24, 8, 8), steel);
  foremast.position.set(0, hull.deckYAt(69) + 4, 69);
  foremast.castShadow = true;
  parent.add(foremast);
  box(parent, steel, 4.4, 0.25, 0.4, 0, hull.deckYAt(69) + 6.8, 69);

  const bulb = new Mesh(
    new SphereGeometry(1, 20, 14),
    mat('#a8502f', 0.55, 0.2, '#40160a'),
  );
  bulb.scale.set(1.7, 1.9, 4.2);
  bulb.position.set(0, 3.4, 70.5);
  bulb.castShadow = true;
  parent.add(bulb);

  const bronze = new MeshStandardMaterial({
    color: '#a87f42',
    roughness: 0.45,
    metalness: 0.75,
    emissive: new Color('#2a1c05'),
    emissiveIntensity: 0.7,
  });
  const prop = new Group();
  prop.position.set(0, 3.4, -76.8);
  parent.add(prop);

  const shaftFrom = new Vector3(0, 2.0, -71);
  const shaftTo = new Vector3(0, 3.4, -76.0);
  const shaftDir = shaftTo.clone().sub(shaftFrom);
  const shaft = new Mesh(
    new CylinderGeometry(0.32, 0.32, shaftDir.length(), 10),
    bronze,
  );
  shaft.position.copy(shaftFrom).addScaledVector(shaftDir, 0.5);
  shaft.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), shaftDir.normalize());
  shaft.castShadow = true;
  parent.add(shaft);
  const hub = new Mesh(new CylinderGeometry(0.65, 0.8, 2.2, 12), bronze);
  hub.rotation.x = Math.PI / 2;
  prop.add(hub);
  for (let i = 0; i < 5; i += 1) {
    const bladeHolder = new Group();
    bladeHolder.rotation.z = (i / 5) * Math.PI * 2;
    const blade = box(prop, bronze, 0.16, 3.6, 1.15, 0, 0, 0);
    blade.position.set(0, 2.1, 0);
    blade.rotation.y = 0.55;
    prop.add(bladeHolder);
    bladeHolder.add(blade);
  }
  box(parent, mat('#a8502f', 0.6, 0.2, '#33150b'), 0.45, 1.0, 4.8, 0, 7.2, -77.3);
  box(parent, mat('#a8502f', 0.6, 0.2, '#33150b'), 0.55, 6.8, 3.2, 0, 4.3, -79.6);
}

export function buildContainerShip(): ContainerShipAssets {
  const hull = buildSmoothHull({
    loa: FEEDER_LOA,
    beam: FEEDER_BEAM,
    keelY: 0,
    centerX: 0,
    centerZ: 0,
    depthDeck: FEEDER_DEPTH,
    designDraft: FEEDER_DESIGN_DRAFT,
    sheerStern: 0.9,
    sheerBow: 1.8,
    keelRiseStern: 2.2,
    keelRiseBow: 4.2,
    stemRake: 3.4,
    flareBow: 0.06,
    deckOpenings: HOLD_CENTERS.map((holdZ) => ({ z0: holdZ - 13.2, z1: holdZ + 13.2 })),
  });

  const group = new Group();
  const hullMesh = new Mesh(
    hull.geometry,
    new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.5,
      metalness: 0.18,
      side: DoubleSide,
    }),
  );
  hullMesh.name = 'smooth-hull';
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  group.add(hullMesh);

  const panels = buildHolds(group, hull);
  buildSuperstructure(group, hull);
  buildBowAndSternFittings(group, hull);

  let containerMesh: InstancedMesh | null = null;
  const assets: ContainerShipAssets = {
    group,
    hullGeometry: hull.geometry,
    containerCount: 0,
    deckYAt: hull.deckYAt,
    setContainers(containers, hatchOpen) {
      if (containerMesh) {
        group.remove(containerMesh);
        containerMesh.geometry.dispose();
        (containerMesh.material as MeshStandardMaterial).dispose();
        containerMesh.dispose();
        containerMesh = null;
      }
      containerMesh = buildContainerMesh(containers, hull, hatchOpen);
      group.add(containerMesh);
      assets.containerCount = containers.length;
    },
    setHatchOpen(open) {
      for (const panel of panels) {
        panel.visible = !open;
      }
    },
  };

  return assets;
}
