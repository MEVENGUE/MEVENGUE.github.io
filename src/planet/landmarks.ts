import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PlanetZoneId } from './types';

const sea = 0x123748;
const cyan = 0x3fe5df;
const gold = 0xffc971;
const ivory = 0xfff3d9;

// Bake the small pieces into one draw call per landmark. Local +Y is the
// surface normal and +Z points south, toward the camera on a focused zone.
export function landmark(id: PlanetZoneId) {
  const parts: THREE.BufferGeometry[] = [];
  function add(shape: THREE.BufferGeometry, tint: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    const c = new THREE.Color(tint);
    const colors = new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3);
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
    geometry.setAttribute('color', colors);
    geometry.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    parts.push(geometry);
  }
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const drum = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 24);
  const ball = (r: number) => new THREE.SphereGeometry(r, 12, 8);
  const hoop = (r: number, tube: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 6, 40, arc);
  add(new THREE.CylinderGeometry(.34, .29, .14, 24), sea, 0, -.045, 0);
  add(drum(.335, .024), gold, 0, .027, 0);
  add(drum(.312, .03), sea, 0, .052, 0);
  switch (id) {
    case 'cloud':
      for (const i of [-1, 0, 1]) {
        const x = i * .165;
        const bays = i === 0 ? 5 : i < 0 ? 3 : 4;
        add(box(.15, bays * .073 + .02, .22), ivory, x, .075 + bays * .0365, 0);
        for (let j = 0; j < bays; j++) {
          const y = .112 + j * .073;
          add(box(.126, .056, .016), sea, x, y, .115);
          add(box(.061, .016, .012), cyan, x - .018, y, .127);
          add(ball(.012), gold, x + .037, y, .129);
        }
      }
      break;
    case 'systems':
      add(new THREE.CylinderGeometry(.025, .078, .41, 5), ivory, 0, .27, 0);
      add(ball(.045), gold, 0, .5, 0);
      for (const i of [1, 2]) {
        for (const side of [-1, 1]) {
          add(hoop(i * .088, .016, 1.65), cyan, 0, .5, 0, 0, 0, side > 0 ? -.825 : Math.PI - .825);
        }
      }
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        add(box(.02, .018, .22), cyan, Math.sin(a) * .12, .077, Math.cos(a) * .12, 0, a);
        add(ball(.042), gold, Math.sin(a) * .23, .102, Math.cos(a) * .23);
      }
      break;
    case 'data':
      add(new THREE.IcosahedronGeometry(.098, 1), gold, 0, .31, 0);
      for (let i = 0; i < 3; i++) {
        const a = i * Math.PI / 3;
        add(hoop(.26, .012), i === 1 ? ivory : cyan, 0, .31, 0, 1.2, 0, a);
        add(ball(.036), gold, Math.cos(a) * .26, .31 + Math.sin(a) * .26, 0);
      }
      break;
    case 'iot':
      for (const r of [.22, .28]) add(hoop(r, .01), cyan, 0, .075, 0, Math.PI / 2);
      add(drum(.155, .12), ivory, 0, .146, 0);
      add(drum(.168, .053), gold, 0, .167, 0);
      add(new THREE.CylinderGeometry(.052, .123, .12, 20), cyan, 0, .26, 0);
      add(drum(.021, .19), ivory, 0, .39, 0);
      add(ball(.05), gold, 0, .49, 0);
      add(box(.2, .025, .12), gold, 0, .38, 0, .25);
      add(box(.18, .025, .1), sea, 0, .395, .005, .25);
      break;
    case 'embedded':
      add(box(.44, .047, .41), 0x24827b, 0, .09, 0);
      for (const i of [-2, -1, 0, 1, 2]) {
        add(box(.024, .034, .38), gold, .042 * i, .126, 0);
        add(box(.41, .034, .024), gold, 0, .126, .042 * i);
      }
      add(box(.254, .081, .254), sea, 0, .154, 0);
      add(box(.18, .023, .18), ivory, 0, .203, 0);
      add(box(.115, .012, .115), cyan, 0, .22, 0);
      break;
    case 'security': {
      const shield = new THREE.Shape();
      shield.moveTo(0, .27).lineTo(.21, .19).lineTo(.19, -.04);
      shield.quadraticCurveTo(.18, -.16, 0, -.26);
      shield.quadraticCurveTo(-.18, -.16, -.19, -.04).lineTo(-.21, .19).closePath();
      for (const s of [1, .84]) {
        const layer = new THREE.ExtrudeGeometry(shield, { depth: .035, bevelSize: .009, bevelThickness: .009, bevelSegments: 2 });
        add(layer.scale(s, s, 1), s === 1 ? gold : sea, 0, .327, s === 1 ? -.027 : .013);
      }
      add(hoop(.061, .017, Math.PI), ivory, 0, .363, .074);
      add(box(.166, .13, .045), cyan, 0, .30, .081);
      add(ball(.023), sea, 0, .31, .101);
      break;
    }
    case 'governance':
      add(box(.47, .052, .31), gold, 0, .094, 0);
      for (const x of [-.165, -.055, .055, .165]) {
        for (const z of [-.09, .09]) {
          add(drum(.027, .234), ivory, x, .237, z);
          add(drum(.04, .038), cyan, x, .332, z);
        }
      }
      add(box(.46, .04, .31), ivory, 0, .367, 0);
      add(new THREE.ConeGeometry(.38, .14, 4).rotateY(Math.PI / 4).scale(1, 1, .69), gold, 0, .454, 0);
      break;
  }
  return mergeGeometries(parts);
}
