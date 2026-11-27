(() => {
  const journey = document.getElementById('travesia');
  const stage = journey.querySelector('.cinema-stage');
  const cover = document.getElementById('cover-copy');
  const modelCopy = document.getElementById('model-copy');
  const clip = document.getElementById('scroll-film');
  const tour = journey.querySelector('.tour-ui');
  const markerLayer = journey.querySelector('.tour-markers');
  const popup = document.getElementById('tour-popup');
  const zoneSelect = document.getElementById('tour-zone');
  const tourExit = document.getElementById('tour-exit');
  const message = document.getElementById('orbit-message');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.getElementById('top');
  const cut = .64;
  const zones = document.getElementById('experiencias');
  const palette = ['60d952','abe3d0','2b009d','ffd3a7','af6f00','2b009d','abe3d0','ff60ce','2b009d','ffd3a7','60d952','ff9f00']
    .map(hex => hex.match(/../g).map(channel => parseInt(channel, 16)));
  const colorSections = [zones.querySelector('.zones-head'), ...zones.querySelectorAll('.zone'), document.getElementById('plano').parentElement];
  const markers = new Map();
  let scene;
  let loading;
  let mode = '';
  let trigger;
  let modelOnScreen = false;
  let pending = 0;
  let wantedFrame = 0;
  let popupZone = '';
  let filmRequested = false;
  let startupAt = null;
  let lockedAt = null;

  const clamp = value => Math.min(1, Math.max(0, value));
  const ease = value => value * value * (3 - 2 * value);
  const intro = document.getElementById('proyecto');
  const atlas = document.getElementById('plano');
  const galleries = [...document.querySelectorAll('.intro-shell, .zone')].map(zone => ({
    zone, frames: [...zone.querySelectorAll('.zone-frame')], buttons: [...zone.querySelectorAll('[data-frame]')],
    selected: 0, manualAt: null,
  }));

  function loadScript(path) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = path;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }

  function showPopup(id) {
    if (popupZone === id) return;
    popupZone = id || '';
    popup.hidden = !id;
    if (!id) return;
    document.getElementById('tour-name').textContent = markers.get(id).textContent;
    document.getElementById('tour-detail').href = '#' + id;
    zoneSelect.value = id;
  }

  function drawMarkers(items, nearby) {
    for (const item of items) {
      const marker = markers.get(item.id);
      if (!marker) continue;
      marker.hidden = !item.onScreen;
      if (!item.onScreen) continue;
      marker.style.left = item.x + '%';
      marker.style.top = item.y + '%';
    }
    showPopup(nearby);
  }

  function loadModel() {
    loading ||= (async () => {
      if (typeof WebGL2RenderingContext === 'undefined') throw new Error('WebGL 2 no disponible.');
      await Promise.all([loadScript('maqueta.bundle.js?v=10'), loadScript('media/maqueta-data.js?v=6')]);
      scene = await window.createElRespiroScene(document.getElementById('scene-three'), drawMarkers);
      delete window.elRespiroModel;
      for (const { id, title } of scene.landmarks) {
        zoneSelect.add(new Option(title, id));
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'tour-marker';
        button.textContent = title;
        button.hidden = true;
        button.addEventListener('click', () => showPopup(id));
        markers.set(id, button);
        markerLayer.append(button);
      }
      journey.classList.add('has-model');
      scene.show(modelOnScreen);
      return scene;
    })();
    return loading;
  }

  function seek() {
    if (!clip.duration || clip.seeking || Math.abs(clip.currentTime - wantedFrame) < .028) return;
    clip.currentTime = wantedFrame;
  }

  clip.addEventListener('loadeddata', () => {
    journey.classList.add('has-film');
    schedule();
  });
  clip.addEventListener('seeked', seek);

  function prepareFilm() {
    if (filmRequested || reduce.matches) return;
    filmRequested = true;
    if (location.protocol === 'file:') clip.src = clip.dataset.src;
    else fetch(clip.dataset.src)
      .then(response => {
        if (!response.ok) throw new Error('Video no disponible.');
        return response.blob();
      })
      .then(data => { clip.src = URL.createObjectURL(data); })
      .catch(() => { clip.src = clip.dataset.src; });
  }
  prepareFilm();

  function setMode(next, returnFocus = true) {
    mode = next;
    tour.hidden = !mode;
    journey.classList.toggle('is-touring', Boolean(mode));
    journey.dataset.mode = mode;
    cover.inert = modelOnScreen;
    modelCopy.inert = !modelOnScreen || Boolean(mode);
    for (const button of tour.querySelectorAll('[data-switch]')) {
      button.setAttribute('aria-pressed', String(button.dataset.switch === mode));
    }
    scene.setMode(mode);
    if (mode) {
      document.getElementById('tour-help').textContent = mode === 'walk'
        ? 'Arrastrá para mirar · WASD o flechas para caminar'
        : 'Arrastrá para mirar · WASD o flechas para volar · E y Q para subir o bajar';
    } else {
      showPopup();
      if (returnFocus && modelOnScreen) trigger?.focus({ preventScroll: true });
    }
  }

  for (const button of journey.querySelectorAll('[data-mode]')) {
    button.addEventListener('click', async () => {
      trigger = button;
      message.hidden = false;
      message.textContent = 'Cargando la maqueta…';
      try {
        await loadModel();
        message.hidden = true;
        if (!modelOnScreen) return;
        setMode(button.dataset.mode);
        tourExit.focus({ preventScroll: true });
      } catch {
        message.textContent = 'La maqueta 3D no está disponible en este navegador. Podés seguir con las galerías y el plano maestro.';
      }
    });
  }
  for (const button of tour.querySelectorAll('[data-switch]')) {
    button.addEventListener('click', () => setMode(button.dataset.switch));
  }
  tourExit.addEventListener('click', () => setMode(''));
  zoneSelect.addEventListener('change', () => scene.goTo(zoneSelect.value));
  document.getElementById('tour-detail').addEventListener('click', () => setMode('', false));

  const keys = {
    w: 'forward', a: 'left', s: 'back', d: 'right', e: 'up', q: 'down',
    arrowup: 'forward', arrowleft: 'left', arrowdown: 'back', arrowright: 'right',
  };
  document.addEventListener('keydown', event => {
    if (!mode || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape') return setMode('');
    const action = keys[event.key.toLowerCase()];
    if (action && !event.target.matches('select, input, textarea')) {
      event.preventDefault();
      scene.move(action, true);
    }
  });
  document.addEventListener('keyup', event => {
    const action = keys[event.key.toLowerCase()];
    if (mode && action) scene.move(action, false);
  });
  window.addEventListener('blur', () => scene?.stop());
  for (const button of tour.querySelectorAll('[data-move]')) {
    button.addEventListener('pointerdown', event => {
      button.setPointerCapture(event.pointerId);
      scene.move(button.dataset.move, true);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, () => scene?.move(button.dataset.move, false));
    }
    button.addEventListener('click', event => {
      if (event.detail !== 0) return;
      const action = button.dataset.move;
      scene?.move(action, true);
      window.setTimeout(() => scene?.move(action, false), 160);
    });
  }

  document.querySelector('.header-cta').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const travel = journey.offsetHeight - stage.clientHeight;
    window.scrollTo({ top: journey.offsetTop + travel * .77, behavior: 'instant' });
  });

  async function setFrame(gallery, next) {
    gallery.requested = next;
    if (gallery.fading || gallery.selected === next) return;
    gallery.fading = true;
    try {
      const incoming = gallery.frames[next];
      const outgoing = gallery.frames[gallery.selected];
      incoming.loading = 'eager';
      await incoming.decode();
      if (gallery.requested !== next) return;
      incoming.style.zIndex = '1';
      incoming.hidden = false;
      outgoing.setAttribute('aria-hidden', 'true');
      if (!reduce.matches) {
        await incoming.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 720, easing: 'cubic-bezier(.42,0,.24,1)',
        }).finished;
      }
      outgoing.hidden = true;
      outgoing.removeAttribute('aria-hidden');
      incoming.style.zIndex = '';
      gallery.selected = next;
      gallery.buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === next)));
    } catch {
      if (gallery.requested === next) gallery.requested = gallery.selected;
    } finally {
      gallery.fading = false;
      if (gallery.requested !== gallery.selected) setFrame(gallery, gallery.requested);
    }
  }

  for (const gallery of galleries) {
    gallery.buttons.forEach(button => button.addEventListener('click', () => {
      gallery.manualAt = window.scrollY;
      setFrame(gallery, Number(button.dataset.frame));
    }));
  }

  function reveal(element, rect, viewport) {
    const arrival = reduce.matches ? 0 : 1 - ease(clamp((viewport * .93 - rect.top) / (viewport * .92)));
    element.style.setProperty('--arrival', arrival.toFixed(3));
    const drift = reduce.matches ? 0 : ((viewport - rect.top) / Math.max(viewport, rect.height) - .33) * 100;
    element.style.setProperty('--drift', Math.min(115, Math.max(-100, drift)).toFixed(1) + '%');
  }

  function drawPage(viewport) {
    let color = palette[0];
    for (let i = 1; i < colorSections.length; i++) {
      const enter = ease(clamp((viewport * .86 - colorSections[i].getBoundingClientRect().top) / (viewport * .72)));
      if (!enter) break;
      color = palette[i - 1].map((channel, index) => Math.round(channel + (palette[i][index] - channel) * enter));
    }
    const luminance = color.map(channel => {
      const value = channel / 255;
      return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
    }).reduce((total, channel, index) => total + channel * [.2126,.7152,.0722][index], 0);
    zones.style.setProperty('--scene-color', `rgb(${color.join(' ')})`);
    zones.style.setProperty('--scene-ink', luminance > .179 ? '#000' : '#fff');
    for (const el of [intro, atlas]) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom >= 0 && rect.top <= viewport) reveal(el, rect, viewport);
    }
    for (const gallery of galleries) {
      const rect = gallery.zone.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > viewport) continue;
      reveal(gallery.zone, rect, viewport);
      if (gallery.zone.classList.contains('intro-shell')) {
        const passage = clamp((viewport - rect.top) / (viewport + rect.height));
        gallery.zone.style.setProperty('--cauce-x', reduce.matches ? '0%' : (17 - passage * 67) + '%');
      }
      if (reduce.matches || rect.height <= viewport + 30 || gallery.frames.length < 2) continue;
      if (gallery.manualAt !== null && Math.abs(gallery.manualAt - window.scrollY) < viewport * .23) continue;
      gallery.manualAt = null;
      const progress = clamp(-rect.top / (rect.height - viewport));
      setFrame(gallery, Math.min(gallery.frames.length - 1, Math.floor(progress * gallery.frames.length)));
    }
  }

  function update() {
    const viewport = window.innerHeight;
    const bounds = journey.getBoundingClientRect();
    const visible = bounds.bottom > 0 && bounds.top < viewport && !document.hidden;
    const travel = Math.max(1, bounds.height - stage.clientHeight);
    const progress = clamp(-bounds.top / travel);
    const starting = progress >= cut || (Boolean(mode) && progress >= .53);
    if (!starting) startupAt = null;
    if (starting && startupAt === null) startupAt = performance.now();
    const elapsed = starting ? (reduce.matches ? 1900 : performance.now() - startupAt) : 0;
    const videoOut = ease(clamp(elapsed / 290));
    const handoff = ease(clamp((elapsed - 510) / 470));
    const turn = ease(clamp((elapsed - 530) / 1210));
    const showModel = starting && (elapsed >= 1740 || Boolean(mode));
    const lockScroll = visible && starting && !showModel && !reduce.matches;
    if (lockScroll && lockedAt === null) {
      lockedAt = Math.round(window.scrollY + bounds.top + travel * cut) + 1;
      document.documentElement.classList.add('maqueta-iniciando');
    }
    if (lockScroll && Math.abs(window.scrollY - lockedAt) > 1) {
      window.scrollTo({ top: lockedAt, behavior: 'instant' });
    }
    if (!lockScroll && lockedAt !== null) {
      lockedAt = null;
      document.documentElement.classList.remove('maqueta-iniciando');
    }
    journey.style.setProperty('--video-out', videoOut);
    journey.style.setProperty('--handoff', mode ? 1 : handoff);
    journey.style.setProperty('--model-ready', ease(clamp((elapsed - 1440) / 300)));
    journey.classList.toggle('is-blackout', elapsed >= 290 && elapsed < 510);
    header.classList.toggle('is-blackout', visible && elapsed >= 290 && elapsed < 510);
    modelOnScreen = showModel && visible;
    journey.classList.toggle('at-model', showModel);
    cover.inert = showModel;
    modelCopy.inert = !showModel || Boolean(mode);
    header.classList.toggle('over-cinema', bounds.bottom > header.offsetHeight && bounds.top < header.offsetHeight);
    journey.style.setProperty('--journey-progress', progress);
    if (mode && !modelOnScreen) setMode('', false);
    scene?.show(visible && (modelOnScreen || handoff > 0), turn);
    if (visible && starting && elapsed < 1740) schedule();
    if (!scene && visible && progress > .29 && !navigator.connection?.saveData) loadModel().catch(() => {});
    if (visible && clip.duration && !reduce.matches && progress <= cut + .02) {
      wantedFrame = clamp(progress / cut) * Math.max(0, clip.duration - .05);
      seek();
    }
    drawPage(viewport);
  }

  function schedule() {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      update();
    });
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  reduce.addEventListener('change', () => {
    prepareFilm();
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  journey.classList.add('is-ready');
  update();
})();
