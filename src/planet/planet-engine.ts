import * as THREE from 'three';
import { createGlobe } from './globe';
import type { PlanetManifest, PlanetUiCopy } from './types';

export interface PlanetEngine {
  dispose(): void;
  focusZone(zoneId: string): void;
  advanceTour(): void;
  toggleTour(): void;
}

interface EngineOptions {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  manifest: PlanetManifest;
  copy: PlanetUiCopy;
  announce(message: string): void;
  onTourChange(active: boolean): void;
  onFocus?(zoneId: string): void;
  sound(): void;
}

export function createPlanetEngine(options: EngineOptions): PlanetEngine {
  const { root, canvas, manifest, copy, announce, onTourChange, onFocus, sound } = options;
  const compact = matchMedia('(pointer: coarse), (max-width: 720px)').matches || navigator.hardwareConcurrency <= 4;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.4 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 50);
  const { world, zones, pick, highlight, animate } = createGlobe(manifest, compact);
  const key = new THREE.DirectionalLight(0xffefd7, 3.25);
  key.position.set(-4, 6, 5);
  const rim = new THREE.DirectionalLight(0x43f4ff, 4.1);
  rim.position.set(3, 1, -3);
  scene.add(world, key, rim, new THREE.HemisphereLight(0xe4faff, 0x7d9bb5, 1.5));

  const events = new AbortController();
  const { signal } = events;
  const labels = zones.map(({ zone }) => root.querySelector<HTMLElement>('[data-zone-label="' + zone.id + '"]'));
  const motion = root.querySelector<HTMLButtonElement>('[data-motion]');
  const ray = new THREE.Raycaster();
  const projected = new THREE.Vector3();
  const pointers = new Map<number, THREE.Vector2>();
  const clamp = THREE.MathUtils.clamp;
  const rad = THREE.MathUtils.degToRad;
  const firstZone = zones[0]?.zone;
  const homeYaw = -rad(firstZone?.longitude ?? 0) - .29;
  const homePitch = rad(firstZone?.latitude ?? 0) - .42;
  let yaw = homeYaw;
  let pitch = homePitch;
  let distance = 8.65;
  let elevation = 0;
  let selected = 0;
  let tour = false;
  let rotating = true;
  let elapsed = 0;
  let nextZone = 0;
  let visible = false;
  let frame = 0;
  let last = 0;
  let width = 1;
  let height = 1;
  world.rotation.set(pitch, yaw, 0);
  camera.position.z = distance;

  function invalidate() {
    if (!frame && visible && !document.hidden && !signal.aborted) frame = requestAnimationFrame(draw);
  }
  function setMotion(active: boolean) {
    rotating = active;
    motion?.setAttribute('aria-pressed', String(active));
    invalidate();
  }
  function stopTour() {
    if (!tour) return;
    tour = false;
    onTourChange(false);
    announce(copy.guidedStopped);
  }
  function manual() {
    stopTour();
    setMotion(false);
  }
  function select(index: number) {
    const item = zones[index];
    if (!item) return;
    selected = index;
    highlight(index);
    onFocus?.(item.zone.id);
    // Keep the path short after an arbitrary number of full rotations.
    const delta = -rad(item.zone.longitude) - world.rotation.y;
    yaw = world.rotation.y + Math.atan2(Math.sin(delta), Math.cos(delta));
    pitch = rad(item.zone.latitude) - .77;
    elevation = 1.64;
    distance = 5;
    announce(item.zone.title + ' · ' + item.zone.projects.length);
    sound();
    invalidate();
  }
  function focusZone(id: string) {
    manual();
    select(zones.findIndex(item => item.zone.id === id));
  }
  function advanceTour() {
    if (!zones.length) return;
    const starting = !tour;
    setMotion(false);
    tour = true;
    onTourChange(true);
    select(starting ? selected : (selected + 1) % zones.length);
    if (starting) announce(copy.guidedStarted + ' · ' + zones[selected].zone.title);
    nextZone = elapsed + 6;
  }
  function toggleTour() {
    if (tour) stopTour();
    else advanceTour();
  }
  function reset() {
    manual();
    yaw = world.rotation.y + Math.atan2(Math.sin(homeYaw - world.rotation.y), Math.cos(homeYaw - world.rotation.y));
    pitch = homePitch;
    distance = 8.65;
    elevation = 0;
    selected = 0;
    highlight(0);
    if (firstZone) onFocus?.(firstZone.id);
  }
  function zoom(delta: number) {
    manual();
    distance = clamp(distance + delta, elevation ? 3.65 : 4.4, 11);
  }
  function hit(event: PointerEvent) {
    const bounds = canvas.getBoundingClientRect();
    const point = new THREE.Vector2(
      2 * (event.clientX - bounds.left) / bounds.width - 1,
      1 - 2 * (event.clientY - bounds.top) / bounds.height,
    );
    ray.setFromCamera(point, camera);
    return pick(ray.ray);
  }

  let moved = false;
  let startX = 0;
  let startY = 0;
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, new THREE.Vector2(event.clientX, event.clientY));
    startX = event.clientX;
    startY = event.clientY;
    moved = pointers.size > 1;
    canvas.style.cursor = 'grabbing';
    manual();
  }, { signal });
  canvas.addEventListener('pointermove', event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) {
      if (event.pointerType === 'mouse') canvas.style.cursor = hit(event) >= 0 ? 'pointer' : 'grab';
      return;
    }
    const current = new THREE.Vector2(event.clientX, event.clientY);
    const other = [...pointers.values()].find(point => point !== previous);
    if (other) {
      zoom((previous.distanceTo(other) - current.distanceTo(other)) * .016);
    } else {
      moved ||= Math.hypot(event.clientX - startX, event.clientY - startY) > 5;
      yaw += (current.x - previous.x) * .008;
      pitch = clamp(pitch + (current.y - previous.y) * .006, -1.5, 1.5);
    }
    previous.copy(current);
    invalidate();
  }, { signal });
  function release(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return;
    if (event.type === 'pointerup' && !moved) select(hit(event));
    if (!pointers.size) canvas.style.cursor = 'grab';
  }
  canvas.addEventListener('pointerup', release, { signal });
  canvas.addEventListener('pointercancel', release, { signal });
  canvas.addEventListener('lostpointercapture', release, { signal });
  canvas.addEventListener('wheel', event => {
    if (!event.shiftKey || event.ctrlKey) return;
    event.preventDefault();
    zoom((event.deltaY || event.deltaX) * .004);
  }, { signal, passive: false });
  canvas.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    switch (event.key) {
      case 'ArrowLeft': case 'ArrowUp':
      case 'ArrowRight': case 'ArrowDown':
        manual();
        select((selected + (['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1) + zones.length) % zones.length);
        break;
      case '+': case '=': zoom(-.8); break;
      case '-': zoom(.8); break;
      case 'Home': case 'Escape': reset(); break;
      default: return;
    }
    event.preventDefault();
  }, { signal });
  labels.forEach((label, index) => {
    label?.addEventListener('click', () => focusZone(zones[index].zone.id), { signal });
  });
  motion?.addEventListener('click', () => {
    stopTour();
    setMotion(!rotating);
  }, { signal });
  root.querySelector('[data-reset]')?.addEventListener('click', reset, { signal });
  root.querySelector('[data-zoom-in]')?.addEventListener('click', () => zoom(-.85), { signal });
  root.querySelector('[data-zoom-out]')?.addEventListener('click', () => zoom(.85), { signal });

  function draw(now: number) {
    frame = 0;
    if (signal.aborted || document.hidden || !visible) return;
    const dt = Math.min(.06, (now - last) / 1000);
    last = now;
    if (tour || rotating) elapsed += dt;
    if (tour && elapsed >= nextZone) advanceTour();
    if (rotating) yaw += dt * .044;
    const blend = 1 - Math.exp(-7 * dt);
    world.rotation.y += (yaw - world.rotation.y) * blend;
    world.rotation.x += (pitch - world.rotation.x) * blend;
    camera.position.z += (distance - camera.position.z) * blend;
    camera.position.y += (elevation - camera.position.y) * blend;
    animate(elapsed);
    renderer.render(scene, camera);
    const occupied: { x: number; y: number }[] = [];
    zones.forEach(({ anchor, model }, i) => {
      const label = labels[i];
      if (!label) return;
      projected.copy(anchor).applyMatrix4(world.matrixWorld);
      const facing = projected.z > .47;
      projected.set(0, .04, .39).applyMatrix4(model.matrixWorld).project(camera);
      const x = (projected.x + 1) * width / 2;
      const y = (1 - projected.y) * height / 2 + 22;
      const hide = !facing || x < 20 || x > width - 20 || y < 20 || y > height - 20
        || occupied.some(other => Math.hypot(x - other.x, y - other.y) < 40);
      label.toggleAttribute('data-hidden', hide);
      if (hide) return;
      occupied.push({ x, y });
      label.toggleAttribute('data-selected', i === selected);
      label.style.transform = 'translate3d(' + (x - 18) + 'px,' + (y - 18) + 'px,0)';
    });
    const error = Math.abs(yaw - world.rotation.y) + Math.abs(pitch - world.rotation.x)
      + Math.abs(distance - camera.position.z) + Math.abs(elevation - camera.position.y);
    if (rotating || tour || error > .0001) invalidate();
  }
  const resize = new ResizeObserver(() => {
    width = Math.max(canvas.clientWidth, 1);
    height = Math.max(canvas.clientHeight, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.zoom = Math.min(1, camera.aspect);
    camera.updateProjectionMatrix();
    invalidate();
  });
  resize.observe(canvas);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    invalidate();
  });
  intersection.observe(canvas);
  document.addEventListener('visibilitychange', invalidate, { signal });
  root.classList.add('planet-webgl-ready');

  function dispose() {
    if (signal.aborted) return;
    events.abort();
    cancelAnimationFrame(frame);
    resize.disconnect();
    intersection.disconnect();
    const resources = new Set<THREE.BufferGeometry | THREE.Material>();
    scene.traverse(object => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
        resources.add(object.geometry);
        for (const material of [object.material].flat()) resources.add(material);
      }
    });
    resources.forEach(resource => resource.dispose());
    renderer.dispose();
    root.classList.remove('planet-webgl-ready');
  }
  return { advanceTour, focusZone, toggleTour, dispose };
}
