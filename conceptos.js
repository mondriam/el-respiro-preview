(() => {
  const scenes = [...document.querySelectorAll('.concepto')];
  if (!scenes.length) return;
  const portrait = matchMedia('(orientation: portrait)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const near = new Set();
  const visible = new Set();
  const sources = new WeakMap();
  let frame = 0;

  const clamp = value => Math.min(1, Math.max(0, value));

  function update() {
    frame = 0;
    for (const scene of near) {
      const rect = scene.getBoundingClientRect();
      const height = scene.querySelector('.concepto-escena').clientHeight;
      const progress = clamp(-rect.top / Math.max(1, rect.height - height));
      const flare = scene.querySelector('.corriente-destello');
      if (flare && !reduced.matches) {
        const photo = scene.querySelector('picture img');
        const width = photo.clientWidth;
        if (width && photo.naturalWidth) {
          const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
          const tall = photo.naturalHeight > photo.naturalWidth;
          const x = width / 2 + (tall ? .486 : .475) * photo.naturalWidth * scale;
          const y = height / 2 + (tall ? -.138 : -.255) * photo.naturalHeight * scale;
          flare.style.setProperty('--sol-x', x + 'px');
          flare.style.setProperty('--sol-y', y + 'px');
          const pulse = Math.sin(progress * Math.PI);
          flare.style.setProperty('--apertura', 3.15 + pulse * 1.65);
          flare.style.setProperty('--brillo', .66 + pulse * .27);
          flare.style.setProperty('--velo-lente', .30 + pulse * .23);
        }
      }
      scene.style.setProperty('--texto-y', reduced.matches ? '0px' : `${(0.5 - progress) * 32}px`);
    }
  }

  function request() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function media(scene) {
    const video = scene.querySelector('video');
    if (!video || !visible.has(scene) || reduced.matches) {
      video?.pause();
      return;
    }
    const source = portrait.matches ? video.dataset.alto : video.dataset.ancho;
    if (sources.get(video) !== source) {
      scene.classList.remove('con-video');
      sources.set(video, source);
      video.src = source;
    }
    video.play().catch(() => {});
  }

  const nearObserver = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) near.add(target);
      else near.delete(target);
    }
    request();
  }, {rootMargin: '25% 0px'});

  const visibleObserver = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      const scene = target.parentElement;
      if (isIntersecting) visible.add(scene);
      else visible.delete(scene);
      if (scene.hasAttribute('data-respiracion')) scene.classList.toggle('respirando', isIntersecting);
      media(scene);
    }
  });

  for (const scene of scenes) {
    const night = scene.querySelector('.concepto-noche img');
    if (night) {
      const ready = () => scene.classList.toggle('noche-lista', night.complete && night.naturalWidth > 0);
      night.addEventListener('load', ready);
      night.addEventListener('error', ready);
      ready();
    }
    scene.querySelector('[data-plano=fijo] img')?.addEventListener('load', request);
    nearObserver.observe(scene);
    visibleObserver.observe(scene.querySelector('.concepto-escena'));
    const video = scene.querySelector('video');
    if (!video) continue;
    video.addEventListener('playing', () => scene.classList.add('con-video'));
    video.addEventListener('error', () => scene.classList.remove('con-video'));
  }

  window.addEventListener('scroll', request, {passive: true});
  window.addEventListener('resize', request);
  for (const query of [portrait, reduced]) query.addEventListener('change', () => {
    scenes.forEach(scene => {
      media(scene);
    });
    request();
  });
  const nido = document.querySelector('[data-luciernagas]');
  const canvas = nido?.querySelector('canvas');
  const context = canvas?.getContext('2d');
  if (!context) return;
  const stage = nido.querySelector('.concepto-escena');
  const colors = ['255,190,100', '251,224,165', '170,227,207'];
  const random = (i, offset) => {
    const n = Math.sin(i * 78.233 + offset * 19.179) * 43758.5453;
    return n - Math.floor(n);
  };
  const motes = Array.from({length: 64}, (_, i) => ({
    x: random(i, 1) * .85 + .15,
    y: random(i, 2),
    depth: random(i, 3),
    phase: random(i, 4) * Math.PI * 2,
    color: colors[Math.floor(random(i, 5) * colors.length)],
  }));
  let active = false;
  let animation = 0;
  let width = 0;
  let height = 0;

  function resizeMotes() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawMotes(now) {
    animation = 0;
    if (!active || reduced.matches || document.hidden || !width || !height) return;
    context.clearRect(0, 0, width, height);
    const progress = clamp(-nido.getBoundingClientRect().top / Math.max(1, nido.offsetHeight - height));
    const time = now / 1000;
    const count = width < 650 ? 38 : motes.length;
    for (let i = 0; i < count; i++) {
      const mote = motes[i];
      const {depth, phase, color} = mote;
      const x = width * mote.x + Math.sin(time * (.22 + depth * .15) + phase) * (9 + depth * 26);
      const y = height * mote.y + Math.cos(time * .34 + phase) * (7 + 21 * depth)
        - (progress - .5) * height * (.045 + .30 * depth);
      const radius = .65 + 2.1 * depth;
      const flicker = .24 + .52 * (.5 + .5 * Math.sin(time * (1.15 + depth) + phase));
      const edge = clamp(Math.min(y, height - y, width - x) / 42);
      const alpha = flicker * edge * (mote.x < .46 ? .43 : 1);
      const glow = context.createRadialGradient(x, y, 0, x, y, radius * 4);
      glow.addColorStop(0, 'rgba(' + color + ',' + alpha + ')');
      glow.addColorStop(.24, 'rgba(' + color + ',' + alpha * .72 + ')');
      glow.addColorStop(.53, 'rgba(' + color + ',' + alpha * .19 + ')');
      glow.addColorStop(1, 'rgba(' + color + ',0)');
      context.fillStyle = glow;
      context.fillRect(x - radius * 4, y - radius * 4, radius * 8, radius * 8);
    }
    animation = requestAnimationFrame(drawMotes);
  }

  function syncMotes() {
    if (active && !reduced.matches && !document.hidden) {
      if (!animation) animation = requestAnimationFrame(drawMotes);
    } else if (animation) {
      cancelAnimationFrame(animation);
      animation = 0;
    }
  }

  resizeMotes();
  new ResizeObserver(() => { resizeMotes(); syncMotes(); }).observe(stage);
  new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting;
    syncMotes();
  }).observe(stage);
  reduced.addEventListener('change', syncMotes);
  document.addEventListener('visibilitychange', syncMotes);
})();