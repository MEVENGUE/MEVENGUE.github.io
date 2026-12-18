import * as THREE from 'three';
import type { PlanetManifest } from './types';
import { landmark } from './landmarks';

const rad = THREE.MathUtils.degToRad;
const point = (lat: number, lon: number, r: number) =>
  new THREE.Vector3().setFromSphericalCoords(r, rad(90 - lat), rad(lon));

function landscape(compact: boolean) {
  const mesh = new THREE.IcosahedronGeometry(1, compact ? 19 : 27);
  const position = mesh.attributes.position;
  const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  const p = new THREE.Vector3();
  const color = new THREE.Color();
  // Continuous, deterministic relief on the unit sphere avoids a UV seam.
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).normalize();
    const { x, y, z } = p;
    const h = Math.sin(4 * x + 3 * z) + Math.cos(6 * y - x)
      + .42 * Math.sin(13 * x - 5 * y) + .43 * Math.cos(17 * z + 6 * y)
      + .21 * Math.sin(24 * y - 17 * x + 5 * z);
    p.multiplyScalar(2 + THREE.MathUtils.clamp((h - .14) * .049, -.075, .105));
    position.setXYZ(i, p.x, p.y, p.z);
    color.set(h < .25 ? 0x54d8cb : h < .82 ? 0x288e8a : h < 1.65 ? 0x29716d : h < 2.25 ? 0x80afa1 : 0xe7d9bb);
    colors.setXYZ(i, color.r, color.g, color.b);
  }
  mesh.setAttribute('color', colors);
  mesh.computeVertexNormals();
  return new THREE.Mesh(mesh, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true }));
}

export function createGlobe(manifest: PlanetManifest, compact: boolean) {
  const world = new THREE.Group();
  const ocean = new THREE.Mesh(
    new THREE.SphereGeometry(2, 96, 64),
    new THREE.MeshStandardMaterial({ color: 0x0b4360, roughness: .36, metalness: .18 }),
  );
  world.add(ocean, landscape(compact));

  const grid: THREE.Vector3[] = [];
  for (let i = 0; i < 144; i++) {
    for (let lat = -75; lat <= 75; lat += 15) {
      grid.push(point(lat, i * 2.5, 2.005), point(lat, (i + 1) * 2.5, 2.005));
    }
    for (let lon = 0; lon < 180; lon += 15) {
      grid.push(point(i * 2.5, lon, 2.005), point((i + 1) * 2.5, lon, 2.005));
    }
  }
  world.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(grid),
    new THREE.LineBasicMaterial({ color: 0x7adcd6, transparent: true, opacity: .21, depthWrite: false }),
  ));

  const finish = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .46, metalness: .17 });
  const zones = manifest.zones.filter(zone => zone.projects.length).map(zone => {
    const model = new THREE.Mesh(landmark(zone.id), finish);
    model.position.copy(point(zone.latitude, zone.longitude, 2.09));
    model.rotation.set(Math.PI / 2 - rad(zone.latitude), rad(zone.longitude), 0, 'YXZ');
    world.add(model);
    return { zone, model, anchor: point(zone.latitude, zone.longitude, 2.36) };
  });

  // Short spherical paths stay above the sea even between distant stations.
  const path = new THREE.MeshBasicMaterial({ color: 0x80eee3, transparent: true, opacity: .64 });
  const light = new THREE.MeshBasicMaterial({ color: 0xffdc92, toneMapped: false });
  const pulse = new THREE.SphereGeometry(.027, 10, 8);
  const routes = zones.slice(1).map(({ model }, i) => {
    const start = zones.slice(0, i + 1).reduce((a, b) =>
      a.model.position.distanceToSquared(model.position) < b.model.position.distanceToSquared(model.position) ? a : b);
    const from = start.model.position.clone().normalize();
    const to = model.position.clone().normalize();
    const axis = from.clone().cross(to).normalize();
    const angle = from.angleTo(to);
    const knots = Array.from({ length: 25 }, (_, k) => {
      const t = k / 24;
      return from.clone().applyAxisAngle(axis, t * angle).multiplyScalar(2.14 + .26 * Math.sin(t * Math.PI));
    });
    const curve = new THREE.CatmullRomCurve3(knots);
    const packet = new THREE.Mesh(pulse, light);
    world.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 42, .006, 5), path), packet);
    return { curve, packet };
  });

  const halo = new THREE.Mesh(new THREE.TorusGeometry(.378, .012, 8, 48), light);
  world.add(halo);
  function highlight(index: number) {
    const model = zones[index]?.model;
    halo.visible = !!model;
    if (!model) return;
    halo.position.copy(model.position).multiplyScalar(1.015);
    halo.quaternion.copy(model.quaternion);
    halo.rotateX(Math.PI / 2);
  }
  highlight(0);

  function animate(seconds: number) {
    routes.forEach(({ curve, packet }, i) => {
      curve.getPoint((seconds * .16 + i * .29) % 1, packet.position);
    });
  }

  // The orbitals and antenna have gaps. Pick a small volume, not individual
  // triangles, and discard any hits behind the opaque sphere.
  const surface = new THREE.Sphere(new THREE.Vector3(), 2);
  const target = new THREE.Sphere(new THREE.Vector3(), .435);
  const intersection = new THREE.Vector3();
  function pick(ray: THREE.Ray) {
    let nearest = ray.intersectSphere(surface, intersection)
      ? intersection.distanceToSquared(ray.origin) : Infinity;
    let winner = -1;
    zones.forEach(({ anchor }, index) => {
      target.center.copy(anchor).applyMatrix4(world.matrixWorld);
      if (target.center.z < 0 || !ray.intersectSphere(target, intersection)) return;
      const distance = intersection.distanceToSquared(ray.origin);
      if (distance < nearest) {
        nearest = distance;
        winner = index;
      }
    });
    return winner;
  }

  return { world, zones, pick, highlight, animate };
}
