import {
  BufferGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry,
  SRGBColorSpace, TorusGeometry
} from './three.js';

const tau = 2 * Math.PI;
const globe = [-2.12, -.34], ink = [2.22, -.68], pen = [2.09, .53], slant = .48;

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c.getContext('2d');
}

function texture(ctx) {
  const map = new CanvasTexture(ctx.canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Draw in the same x,z coordinates as the objects. The engraving, grain and
// soft shadows are one texture so they stay aligned even when the camera orbits.
function leather() {
  const width = window.innerWidth < 750 ? 1536 : 2304;
  const c = canvas(width, width * .75);
  let seed = 3911;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  c.translate(width / 2, width * .375);
  c.scale(width / 8, width / 8);
  c.save();
  c.scale(1.33, 1);
  const light = c.createRadialGradient(-.62, .2, .15, 0, 0, 3);
  light.addColorStop(0, '#214a4b');
  light.addColorStop(.42, '#153c40');
  light.addColorStop(.78, '#0b252e');
  light.addColorStop(1, '#06151e');
  c.fillStyle = light;
  c.fillRect(-3.1, -3, 6.2, 6);
  c.restore();

  const grain = canvas(384, 384);
  const noise = grain.createImageData(384, 384);
  for (let i = 0; i < noise.data.length; i += 4) {
    const n = random() * 255;
    noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = n;
    noise.data[i + 3] = 255;
  }
  grain.putImageData(noise, 0, 0);
  c.save();
  c.globalCompositeOperation = 'overlay';
  c.fillStyle = c.createPattern(grain.canvas, 'repeat');
  for (const [scale, opacity] of [[.004, .21], [.013, .085], [.095, .06]]) {
    c.save();
    c.globalAlpha = opacity;
    c.scale(scale, scale);
    c.fillRect(-4 / scale, -3 / scale, 8 / scale, 6 / scale);
    c.restore();
  }
  c.restore();

  const gold = c.createLinearGradient(-1.9, .92, 1.8, -1.32);
  gold.addColorStop(0, '#c39a61');
  gold.addColorStop(.32, '#ffdc94');
  gold.addColorStop(.62, '#a38454');
  gold.addColorStop(1, '#ebca88');
  c.fillStyle = c.strokeStyle = gold;
  function ring(radius, line, alpha) {
    c.globalAlpha = alpha;
    c.lineWidth = line;
    c.beginPath();
    c.arc(0, 0, radius, 0, tau);
    c.stroke();
  }
  function star(x, z, size, alpha) {
    c.beginPath();
    c.globalAlpha = alpha;
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? size * .24 : size;
      c.lineTo(x + r * Math.cos(i * tau / 8), z + r * Math.sin(i * tau / 8));
    }
    c.fill();
  }
  // Hour circle and a graduated limb, with the ecliptic tilted by 23½°.
  for (const r of [1.23, 1.39, 1.49, 1.59, 2.36, 2.39, 2.87]) ring(r, .003, .25);
  ring(1.47, .006, .31);
  ring(1.61, .004, .42);
  c.save();
  c.rotate(-.409);
  c.scale(1, .53);
  ring(2.49, .004, .28);
  ring(2.55, .003, .21);
  c.restore();
  c.font = '18px Georgia, serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const hours = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  c.save();
  for (let i = 0; i < 360; i++) {
    const major = i % 30 === 0;
    const minor = i % 5 === 0;
    c.globalAlpha = minor ? .45 : .29;
    c.fillRect(-.0015, -1.467, minor ? .005 : .003, major ? .076 : minor ? .052 : .025);
    if (major) {
      c.save();
      c.scale(1 / 288, 1 / 288);
      c.fillText(hours[i / 30], 0, -445);
      c.restore();
      star(0, -1.61, .036, .7);
    } else if (i % 15 === 0) {
      star(0, -1.54, .017, .52);
    }
    if (i % 15 === 0) {
      c.globalAlpha = .14;
      c.fillRect(0, -2.36, .003, .74);
      c.fillRect(0, -1.39, .003, .65);
    }
    c.rotate(tau / 360);
  }
  c.restore();
  for (let i = 0; i < 740; i++) {
    const x = random() * 7 - 3.5, z = random() * 5 - 2.5;
    const radius = Math.hypot(x, z);
    if (radius < .85 || (radius > 1.38 && radius < 1.64)) continue;
    const size = .002 + .006 * random() ** 3;
    if (i % 18 === 0) star(x, z, .01 + size * 3, .65);
    else {
      c.globalAlpha = .14 + random() * .52;
      c.beginPath();
      c.arc(x, z, size, 0, tau);
      c.fill();
    }
  }

  // The key light is above the near left corner of the table.
  function shadow(x, z, rx, rz, opacity, rotation = 0) {
    c.save();
    c.translate(x, z);
    c.rotate(rotation);
    c.scale(rx, rz);
    const blur = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    blur.addColorStop(0, '#000711');
    blur.addColorStop(.55, '#000711bb');
    blur.addColorStop(1, '#00071100');
    c.fillStyle = blur;
    c.globalAlpha = opacity;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  shadow(globe[0] + .23, globe[1] - .15, .65, .56, .57, -.5);
  shadow(...globe, .38, .36, .95);
  shadow(ink[0] + .12, ink[1] - .07, .42, .34, .82, -.5);
  shadow(...ink, .32, .32, .96);
  shadow(pen[0] + .035, pen[1] - .02, .119, .88, .91, slant);
  shadow(...pen, .074, .8, .89, slant);
  // Fade the last row of grain away so wide and portrait crops do not stretch it.
  c.globalAlpha = 1;
  c.scale(4 / 3, 1);
  const edge = c.createRadialGradient(0, 0, 2.45, 0, 0, 2.99);
  edge.addColorStop(0, '#06151e00');
  edge.addColorStop(1, '#06151e');
  c.fillStyle = edge;
  c.fillRect(-3, -3, 6, 6);
  return texture(c);
}

// A pair of narrow, reflected studio lights keep the polished rims legible
// without downloading an environment map or allocating a cube render target.
function polished(color, metalness = .62, roughness = .29) {
  const material = new MeshStandardMaterial({ color, metalness, roughness });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 ray = reflect(-normalize(vViewPosition), normal);
      float strip = exp(-12.0 * abs(ray.x + 0.55 * ray.y + 0.43));
      float edge = exp(-24.0 * abs(ray.y - 0.26 * ray.x - 0.65));
      outgoingLight += diffuseColor.rgb * (0.13 + 0.86 * strip + 0.52 * edge);
      outgoingLight += vec3(1.0, 0.95, 0.83) * (0.095 + 0.32 * metalness) * (strip*strip + edge);
      #include <opaque_fragment>
    `);
  };
  return material;
}

function place(parent, obj, x = 0, y = 0, z = 0) {
  parent.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
function mesh(parent, geometry, material, ...position) {
  return place(parent, new Mesh(geometry, material), ...position);
}
function ball(parent, material, radius, ...position) {
  const sides = radius > .1 ? 32 : radius > .025 ? 16 : 10;
  return mesh(parent, new SphereGeometry(radius, sides, sides / 2), material, ...position);
}
function hoop(parent, material, radius, wire, y = 0) {
  const m = mesh(parent, new TorusGeometry(radius, wire, 8, radius > .3 ? 96 : 56), material, 0, y);
  m.rotation.x = -Math.PI / 2;
  return m;
}

// Sweep a radial profile around the local y axis. Each turned part, including
// its bevels, grooves and end faces, is one indexed mesh.
function turned(parent, material, profile, segments = 64) {
  const points = [], indices = [], uvs = [];
  for (let i = 0; i <= segments; i++) {
    const a = i / segments * tau;
    for (let j = 0; j < profile.length; j++) {
      const [radius, y] = profile[j];
      const n = points.length / 3;
      const prev = n - profile.length;
      if (j && i) indices.push(prev - 1, n - 1, n, prev - 1, n, prev);
      points.push(radius * Math.sin(a), y, radius * Math.cos(a));
      uvs.push(i / segments, j / (profile.length - 1));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // The texture seam needs two UVs, but its normals must agree.
  const normal = geometry.attributes.normal;
  for (let i = 0; i < profile.length; i++) {
    const j = i + segments * profile.length;
    const y = .5 * (normal.getY(i) + normal.getY(j));
    const z = .5 * (normal.getZ(i) + normal.getZ(j));
    normal.setXYZ(i, 0, y, z);
    normal.setXYZ(j, 0, y, z);
  }
  geometry.normalizeNormals();
  return mesh(parent, geometry, material);
}

function degreeBand() {
  const c = canvas(2048, 64);
  c.fillStyle = '#d9af6f';
  c.fillRect(0, 0, 2048, 64);
  c.fillStyle = '#462716';
  c.font = 'bold 25px Georgia, serif';
  c.textAlign = 'center';
  for (let i = 0; i < 180; i++) {
    const x = i / 180 * 2048;
    const major = i % 5 === 0;
    c.fillRect(x, 0, major ? 3 : 2, major ? 21 : 13);
    c.fillRect(x, 64, major ? 3 : 2, major ? -13 : -8);
    if (major) c.fillText(String(2 * i + 10), x + 2048 / 36, 45);
  }
  const material = polished(0xfff1dc);
  material.map = texture(c);
  material.side = DoubleSide;
  return material;
}

function armillary(parent, { brass, gilt, dark, jade }) {
  const stand = place(parent, new Group(), globe[0], 0, globe[1]);
  stand.rotation.y = -.84;
  turned(stand, dark, [
    [0, 0], [.233, 0], [.245, .009], [.245, .028], [.224, .047],
    [.208, .049], [.201, .063], [.168, .083], [0, .083]
  ]);
  hoop(stand, brass, .239, .009, .029);
  hoop(stand, gilt, .204, .004, .056);
  turned(stand, brass, [
    [0, .07], [.17, .07], [.173, .082], [.15, .09], [.138, .09],
    [.118, .097], [.089, .106], [.066, .13], [.068, .155], [0, .155]
  ]);
  const cage = place(stand, new Group(), 0, .555);
  const meridian = place(cage, new Group());
  meridian.rotation.z = Math.PI / 2;
  hoop(meridian, brass, .426, .017);
  hoop(meridian, gilt, .403, .004);
  turned(cage, brass, [
    [.412, -.008], [.444, -.008], [.449, -.004], [.449, .004],
    [.444, .008], [.412, .008], [.407, .004], [.407, -.004], [.412, -.008]
  ], 96);
  hoop(cage, gilt, .444, .0032, .008);
  hoop(cage, gilt, .414, .0032, .008);
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8;
    ball(cage, i % 2 ? gilt : jade, i % 2 ? .01 : .018, .428 * Math.cos(a), .011, .428 * Math.sin(a));
  }

  const pole = place(cage, new Group());
  pole.rotation.x = -.64;
  mesh(pole, new CylinderGeometry(.009, .009, .96, 16), gilt);
  for (const sign of [-1, 1]) {
    ball(pole, brass, .033, 0, sign * .442);
    ball(pole, gilt, .018, 0, sign * .477);
  }
  const rotor = place(pole, new Group());
  const zodiac = place(rotor, new Group());
  zodiac.rotation.z = .409;
  mesh(zodiac, new CylinderGeometry(.371, .371, .066, 96, 1, true), degreeBand());
  for (const y of [-.033, .033]) hoop(zodiac, gilt, .371, .005, y);
  for (const angle of [.36, 1.94]) {
    const circle = place(rotor, new Group());
    circle.rotation.y = angle;
    hoop(circle, brass, .356, .007).rotation.x = 0;
  }
  hoop(rotor, gilt, .356, .005);
  hoop(rotor, brass, .255, .004);
  ball(rotor, gilt, .041, .234, 0, .101);
  ball(rotor, jade, .025, -.234, 0, -.101);
  ball(rotor, jade, .136);
  for (const y of [-.074, 0, .074]) {
    hoop(rotor, brass, Math.sqrt(.136 ** 2 - y ** 2), .0025, y);
  }
  for (const a of [0, tau / 4]) {
    const circle = place(rotor, new Group());
    circle.rotation.y = a;
    hoop(circle, gilt, .136, .0025).rotation.x = 0;
  }
  return rotor;
}

function inkwell(parent, { brass, gilt, dark }) {
  const bottle = place(parent, new Group(), ink[0], 0, ink[1]);
  bottle.rotation.y = -.19;
  // Tint each cut facet at its edges, where the heavy blue glass catches light.
  const c = canvas(128, 128);
  const tint = c.createLinearGradient(0, 0, 128, 0);
  tint.addColorStop(0, '#58949e');
  tint.addColorStop(.055, '#215064');
  tint.addColorStop(.28, '#103745');
  tint.addColorStop(.9, '#082739');
  tint.addColorStop(1, '#417587');
  c.fillStyle = tint;
  c.fillRect(0, 0, 128, 128);
  const glass = polished(0xffffff, .16, .17);
  glass.map = texture(c);
  glass.flatShading = true;
  const facets = [
    [0, 0], [.193, 0], [.239, .024], [.243, .048], [.233, .067], [.227, .168],
    [.225, .18], [.218, .192], [.178, .229], [.166, .234], [.117, .243], [0, .243]
  ];
  const flask = turned(bottle, glass, facets, 8);
  const uv = flask.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, Math.floor(i / facets.length) % 2);
  turned(bottle, brass, [
    [.232, .033], [.246, .033], [.246, .049], [.232, .049], [.232, .033]
  ], 8);
  turned(bottle, brass, [
    [0, .225], [.135, .23], [.143, .249], [.143, .261], [.13, .27],
    [.13, .311], [.145, .317], [.145, .331], [.135, .34], [.099, .34],
    [.084, .33], [.084, .27], [0, .27]
  ]);
  hoop(bottle, gilt, .139, .005, .258);
  hoop(bottle, gilt, .113, .003, .341);
  hoop(bottle, dark, .129, .003, .306);
  hoop(bottle, dark, .129, .003, .28);
  turned(bottle, polished(0x030916, .08, .11), [
    [.084, .3], [.084, .314], [.081, .312], [.077, .308], [0, .308]
  ]);
}

function fountainPen(parent, { brass, gilt, dark, jade }) {
  const pivot = place(parent, new Group(), pen[0], .07, pen[1]);
  pivot.rotation.y = -slant;
  const body = place(pivot, new Group());
  body.rotation.x = -Math.PI / 2;
  turned(body, dark, [
    [0, -.51], [.039, -.51], [.041, -.498], [.037, -.476], [.044, -.365],
    [.055, -.34], [.059, -.32], [.059, .245], [.062, .255], [.069, .26],
    [.069, .475], [.063, .593], [.052, .64], [.031, .66], [0, .665]
  ], 32);
  for (const [radius, y, width] of [
    [.041, -.506, .013], [.055, -.345, .012], [.061, -.304, .008],
    [.07, .27, .036], [.07, .31, .009], [.062, .594, .016]
  ]) mesh(body, new CylinderGeometry(radius, radius, width, 32), brass, 0, y);
  ball(body, jade, .03, 0, .644);
  const clip = mesh(body, new CylinderGeometry(.011, .007, .228, 10), gilt, -.03, .493, .068);
  clip.scale.x = 1.75;
  ball(body, brass, .017, -.03, .382, .068);
  ball(body, brass, .019, -.03, .602, .059);

  // The split nib arches over the feed, tapering to a rounded writing point.
  const shape = new BufferGeometry();
  const vertices = [], faces = [];
  for (const [y, halfWidth, height] of [
    [-.72, .005, .004], [-.65, .025, .017], [-.59, .054, .031], [-.505, .036, .038]
  ]) {
    const i = vertices.length / 3;
    vertices.push(-halfWidth, y, 0, 0, y, height, halfWidth, y, 0);
    if (i) faces.push(i-3,i-2,i, i-2,i+1,i, i-2,i-1,i+1, i-1,i+2,i+1);
  }
  shape.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  mesh(body, shape, gilt);
  ball(body, gilt, .007, 0, -.72, .003);
  ball(body, dark, .009, 0, -.589, .031);
  const split = mesh(body, new CylinderGeometry(.0025, .0015, .13, 8), dark, 0, -.654, .0185);
  split.rotation.x = .203;
}

export function createObservatory(scene) {
  const desk = place(scene, new Group(), 0, -.02);
  desk.name = 'Observatory';
  const map = leather();
  // Clamp the far edges of the texture to a solid colour outside the chart.
  map.repeat.set(32 / 8, 32 / 6);
  map.offset.set((1 - map.repeat.x) / 2, (1 - map.repeat.y) / 2);
  const surface = new MeshBasicMaterial({ map, toneMapped: false });
  mesh(desk, new PlaneGeometry(32, 32), surface).rotation.x = -Math.PI / 2;
  const finishes = {
    brass: polished(0xbd8242),
    gilt: polished(0xffda8c, .7, .23),
    jade: polished(0x137a71, .28, .18),
    dark: polished(0x08131b, .21, .22)
  };
  const rotor = armillary(desk, finishes);
  inkwell(desk, finishes);
  fountainPen(desk, finishes);
  return function tick(seconds) {
    rotor.rotation.y = seconds * .027;
  };
}
