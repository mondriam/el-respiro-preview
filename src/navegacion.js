import { Euler, MathUtils, Raycaster, Vector3 } from 'three';

// Coordinates in the scaled Blender model. Commercial program markers identify
// the corresponding part of the conceptual plan, which uses shared volumes.
export const landmarks = [
  ['senderos', 'Senderos de la propiedad', -.76, .25, -.58],
  ['apartamentos', 'Apartamentos con vistas al río', -1.40, .46, -.27],
  ['locales-creativos', 'Locales creativos y gastronómicos', .76, .57, -1.94],
  ['anfiteatro', 'Anfiteatro El Nido', 1.29, .31, -.86],
  ['central-walkway', 'La Corriente', .34, .24, -.39],
  ['mercado-tropical', 'Mercado tropical', 1.62, .57, -2.48],
  ['edificios-oficinas', 'Edificios de oficinas', 2.08, .63, -1.34],
  ['comer-al-aire-libre', 'Comer al aire libre', .95, .50, -2.14],
  ['patio-permeable', 'Patio permeable', .21, .27, .36],
  ['zona-06', 'Skatepark y parque familiar', 1.90, .51, -2.62],
].map(([id, title, x, y, z]) => ({ id, title, point: new Vector3(x, y, z) }));

export function createNavigation({ camera, canvas, model, draw, onMarkers }) {
  const grounds = [];
  const walls = [];
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const name = mesh.name.replaceAll('_', ' ');
    if (/Terreno|Puentes/.test(name)) grounds.push(mesh);
    if (/Vidrio|Fachadas/.test(name)) walls.push(mesh);
  });
  const eyeHeight = .017;
  const angles = new Euler(0, 0, 0, 'YXZ');
  const held = new Set();
  const ray = new Raycaster();
  const origin = new Vector3();
  const down = new Vector3(0, -1, 0);
  const delta = new Vector3();
  const candidate = new Vector3();
  const forwardVector = new Vector3();
  const rightVector = new Vector3();
  const point = new Vector3();
  const direction = new Vector3();
  let mode = '';
  let pointer;
  let request = 0;
  let previous = 0;
  let currentZone = 'patio-permeable';

  function height(x, z) {
    origin.set(x, 4, z);
    ray.set(origin, down);
    ray.far = 8;
    const hit = ray.intersectObjects(grounds, false)[0];
    return hit ? hit.point.y : null;
  }

  function updateMarkers() {
    if (!mode) return;
    camera.updateMatrixWorld();
    camera.getWorldDirection(direction);
    let nearby;
    let closest = mode === 'walk' ? .47 : .72;
    const markers = landmarks.map(({ id, title, point: landmark }) => {
      const distance = Math.hypot(landmark.x - camera.position.x, landmark.z - camera.position.z);
      if (distance < closest) {
        closest = distance;
        nearby = id;
      }
      point.copy(landmark).sub(camera.position);
      const inFront = point.dot(direction) > .03;
      point.copy(landmark).project(camera);
      const onScreen = inFront && point.z < 1 && Math.abs(point.x) < .94 && point.y > -.58 && point.y < .59;
      return { id, title, onScreen, x: (1 + point.x) * 50, y: (1 - point.y) * 50, distance };
    });
    if (nearby) currentZone = nearby;
    const visible = markers.filter(marker => marker.onScreen).sort((a, b) => a.distance - b.distance);
    const placed = [];
    for (const marker of visible) {
      if (placed.some(other => Math.abs(other.x - marker.x) < 12 && Math.abs(other.y - marker.y) < 10)) marker.onScreen = false;
      else placed.push(marker);
    }
    onMarkers(markers, nearby);
  }

  function redraw() {
    updateMarkers();
    draw();
  }

  function step(now) {
    request = 0;
    if (!mode || !held.size) return;
    const dt = previous ? Math.min(.04, (now - previous) / 1000) : 1 / 60;
    previous = now;
    const east = Number(held.has('right')) - Number(held.has('left'));
    const north = Number(held.has('forward')) - Number(held.has('back'));
    const elevation = mode === 'fly' ? Number(held.has('up')) - Number(held.has('down')) : 0;
    forwardVector.set(-Math.sin(angles.y), 0, -Math.cos(angles.y));
    rightVector.set(Math.cos(angles.y), 0, -Math.sin(angles.y));
    delta.copy(forwardVector).multiplyScalar(north).addScaledVector(rightVector, east);
    delta.y = elevation;
    if (delta.lengthSq()) {
      const distance = dt * (mode === 'walk' ? .11 : .86);
      delta.normalize().multiplyScalar(distance);
      candidate.copy(camera.position).add(delta);
      if (mode === 'walk') {
        const floor = height(candidate.x, candidate.z);
        if (floor !== null) {
          candidate.y = floor + eyeHeight;
          // Allow crossings of the path and bridges while stopping at facades.
          point.copy(delta).normalize();
          ray.set(camera.position, point);
          ray.far = distance + .012;
          if (!ray.intersectObjects(walls, false).length) camera.position.copy(candidate);
        }
      } else {
        candidate.x = MathUtils.clamp(candidate.x, -4.2, 4.2);
        candidate.z = MathUtils.clamp(candidate.z, -4.45, 4.45);
        candidate.y = MathUtils.clamp(candidate.y, (height(candidate.x, candidate.z) ?? -.05) + .045, 4.25);
        camera.position.copy(candidate);
      }
      redraw();
    }
    request = requestAnimationFrame(step);
  }

  function move(action, active) {
    if (!mode) return;
    if (active) {
      held.add(action);
      if (!request) {
        previous = 0;
        request = requestAnimationFrame(step);
      }
    } else {
      held.delete(action);
    }
  }

  function stop() {
    held.clear();
    if (request) cancelAnimationFrame(request);
    request = 0;
    pointer = undefined;
  }

  function goTo(id) {
    if (!mode) return;
    const location = landmarks.find(item => item.id === id);
    if (!location) return;
    const landmark = location.point;
    currentZone = id;
    // Spawn to the south, clear of the named volume.
    camera.position.set(landmark.x - .11, 0, landmark.z + (mode === 'walk' ? .25 : .62));
    const floor = height(camera.position.x, camera.position.z) ?? .14;
    camera.position.y = floor + (mode === 'walk' ? eyeHeight : .48);
    point.copy(landmark);
    if (mode === 'walk') point.y = camera.position.y + .025;
    camera.lookAt(point);
    angles.setFromQuaternion(camera.quaternion, 'YXZ');
    redraw();
  }

  canvas.addEventListener('pointerdown', event => {
    if (!mode || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    angles.y -= (event.clientX - pointer.x) * .004;
    angles.x = MathUtils.clamp(angles.x - (event.clientY - pointer.y) * .004, -1.38, 1.38);
    camera.quaternion.setFromEuler(angles);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    redraw();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
    canvas.addEventListener(type, event => { if (pointer?.id === event.pointerId) pointer = undefined; });
  });

  return {
    move, stop, goTo, updateMarkers,
    setMode(next) {
      stop();
      const wasOpen = Boolean(mode);
      mode = next;
      canvas.style.touchAction = mode ? 'none' : 'auto';
      if (mode && !wasOpen) goTo('patio-permeable');
      else if (mode) {
        const floor = height(camera.position.x, camera.position.z);
        if (floor === null) goTo(currentZone);
        else {
          camera.position.y = floor + (mode === 'walk' ? eyeHeight : .48);
          angles.x = mode === 'walk' ? .04 : -.34;
          camera.quaternion.setFromEuler(angles);
          redraw();
        }
      }
    },
  };
}
