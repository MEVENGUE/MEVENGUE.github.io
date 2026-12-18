import type { PlanetEngine } from './planet-engine';
import type { PlanetManifest, PlanetUiCopy } from './types';

export function mountPanel(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-planet-canvas]');
  const source = root.querySelector('[data-planet-manifest]')?.textContent;
  if (!canvas || !source || root.dataset.initialized) return;
  root.dataset.initialized = 'true';
  const manifest: PlanetManifest = JSON.parse(source);
  const copy: PlanetUiCopy = JSON.parse(root.dataset.copy || '{}');
  const status = root.querySelector<HTMLElement>('[data-planet-status]')!;
  const tour = root.querySelector<HTMLButtonElement>('[data-tour]')!;
  const sound = root.querySelector<HTMLButtonElement>('[data-sound]')!;
  const groups = [...root.querySelectorAll<HTMLDetailsElement>('[data-directory-zone]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const { signal } = events;
  let engine: PlanetEngine | undefined;
  let audio: AudioContext | undefined;
  let ready = false;
  let generation = 0;

  const announce = (message: string) => { status.textContent = message; };
  const onTourChange = (active: boolean) => {
    tour.setAttribute('aria-pressed', String(active));
    tour.textContent = (active ? tour.dataset.stop : tour.dataset.start) || '';
  };
  const onFocus = (zoneId: string) => {
    for (const group of groups) group.open = group.dataset.directoryZone === zoneId;
  };
  const tone = () => {
    if (!audio || audio.state !== 'running') return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.setValueAtTime(420, audio.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(630, audio.currentTime + .12);
    gain.gain.setValueAtTime(.035, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + .2);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + .21);
  };
  sound.hidden = !window.AudioContext;
  sound.addEventListener('click', async () => {
    try {
      audio ??= new AudioContext();
      if (sound.getAttribute('aria-pressed') === 'true') await audio.suspend();
      else await audio.resume();
      const enabled = audio.state === 'running';
      const label = (enabled ? sound.dataset.off : sound.dataset.on) || '';
      sound.setAttribute('aria-pressed', String(enabled));
      sound.setAttribute('aria-label', label);
      sound.title = label;
      if (enabled) tone();
    } catch {
      sound.hidden = true;
    }
  }, { signal });

  tour.addEventListener('click', () => engine?.toggleTour(), { signal });
  canvas.addEventListener('keydown', event => {
    if (event.code !== 'Space' || !engine) return;
    event.preventDefault();
    if (!event.repeat) engine.toggleTour();
  }, { signal });
  groups.forEach(group => {
    const interrupt = () => {
      if (tour.getAttribute('aria-pressed') === 'true') engine?.toggleTour();
    };
    group.addEventListener('focusin', interrupt, { signal });
    group.addEventListener('pointerenter', interrupt, { signal });
    group.querySelector('summary')?.addEventListener('click', () => {
      if (group.open || !group.dataset.directoryZone) return;
      // Let the native details action run before synchronizing the model.
      requestAnimationFrame(() => {
        if (group.open) engine?.focusZone(group.dataset.directoryZone!);
      });
    }, { signal });
  });

  function stop() {
    generation++;
    engine?.dispose();
    engine = undefined;
    onTourChange(false);
  }
  async function load() {
    stop();
    if (!ready || reduced.matches || signal.aborted) return;
    const ticket = generation;
    try {
      if (!canvas!.getContext('webgl2', { alpha: true, antialias: true })) {
        announce(copy.webglUnavailable);
        return;
      }
      const { createPlanetEngine } = await import('./planet-engine');
      if (generation !== ticket) return;
      engine = createPlanetEngine({ root, canvas: canvas!, manifest, copy, announce, onTourChange, onFocus, sound: tone });
      const open = groups.find(group => group.open);
      if (open && open !== groups[0]) engine.focusZone(open.dataset.directoryZone!);
    } catch {
      stop();
      announce(copy.webglUnavailable);
    }
  }
  const lazy = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    lazy.disconnect();
    ready = true;
    void load();
  }, { rootMargin: '280px' });
  lazy.observe(canvas);
  reduced.addEventListener('change', load, { signal });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    stop();
    announce(copy.webglUnavailable);
  }, { signal });
  canvas.addEventListener('webglcontextrestored', load, { signal });
  document.addEventListener('astro:before-swap', () => {
    stop();
    lazy.disconnect();
    events.abort();
    void audio?.close();
  }, { once: true });
}
