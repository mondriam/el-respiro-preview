const places = {
  rio: {
    title: 'Río Torres',
    category: 'Paisaje',
    description: 'El cauce y la vegetación de sus orillas dan forma al recorrido de El Respiro.',
    alt: 'Río Torres y la vegetación de sus orillas',
    caption: 'Fotografía del sitio',
  },
  isla: {
    title: 'Isla y parque',
    category: 'Paisaje',
    description: 'Las pasarelas llevan al parque central, donde las terrazas dibujan un lugar para caminar, descansar y encontrarse.',
    alt: 'Terrazas verdes del parque central en la isla',
  },
  corriente: {
    title: 'La Corriente',
    category: 'Paseo junto al río',
    description: 'Un paseo junto al agua conecta las áreas del proyecto y abre pausas para escuchar y mirar el río.',
    alt: 'Recorrido peatonal de La Corriente junto al agua',
  },
  mercado: {
    title: 'Comercio y gastronomía',
    category: 'Vida de barrio',
    description: 'El mercado tropical, los cafés y las terrazas al aire libre extienden la vida del paseo hasta la mesa.',
    alt: 'Plaza del mercado tropical con vegetación, comercios y mesas al aire libre',
  },
  parque: {
    title: 'Juego y movimiento',
    category: 'Recreación',
    description: 'El parque familiar y el skatepark reúnen distintas maneras de moverse, jugar y pasar tiempo juntos.',
    alt: 'Parque familiar y skatepark integrados al paisaje',
  },
  oficinas: {
    title: 'Oficinas',
    category: 'Trabajo',
    description: 'Los edificios de oficinas se abren al paseo comercial con terrazas ajardinadas y recorridos entre los árboles.',
    alt: 'Oficinas con cubiertas verdes junto al paseo comercial',
  },
  residencias: {
    title: 'Residencias 24',
    category: 'Vivienda',
    description: 'Las terrazas residenciales enmarcan el bosque y permiten mirar hacia la ciudad desde el interior del proyecto.',
    alt: 'Balcón residencial con vistas a las oficinas y al paisaje de El Respiro',
  },
  nido: {
    title: 'El Nido',
    category: 'Cultura',
    description: 'Un anfiteatro entre los árboles, pensado para reunir público, música y artes escénicas al aire libre.',
    alt: 'Anfiteatro El Nido iluminado durante una función nocturna',
  },
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const markers = document.querySelectorAll('[data-place]');
const selector = document.getElementById('places');

function updateFeature(prefix, key) {
  const place = places[key];
  const image = document.getElementById(`${prefix}-image`);
  const nextSource = `media/${key}.webp`;
  document.getElementById(`${prefix}-title`).textContent = place.title;
  document.getElementById(`${prefix}-description`).textContent = place.description;
  image.alt = place.alt;
  if (image.getAttribute('src') === nextSource) return;
  image.src = nextSource;
  if (reducedMotion.matches || !image.animate) return;

  image.getAnimations().forEach(animation => animation.cancel());
  const reveal = () => {
    if (image.getAttribute('src') !== nextSource) return;
    image.animate(
      [{ opacity: 0.45, transform: 'scale(1.025)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 380, easing: 'ease-out' },
    );
  };
  if (image.decode) image.decode().then(reveal, () => {});
}

function setPlace(key) {
  markers.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.place === key)));
  selector.value = key;
  document.getElementById('place-label').textContent = places[key].caption || 'Visualización conceptual';
  updateFeature('place', key);
}

markers.forEach(button => button.addEventListener('click', () => setPlace(button.dataset.place)));
selector.addEventListener('change', () => setPlace(selector.value));

const header = document.getElementById('top');
const menuButton = header.querySelector('.menu-toggle');
const navLinks = [...header.querySelectorAll('nav a')];
const navSections = navLinks.map(link => document.querySelector(link.hash));
const filmSection = document.getElementById('recorrido');
const mobile = window.matchMedia('(max-width: 830px)');

document.documentElement.classList.add('js');

function setMenu(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  header.classList.toggle('menu-open', open);
}

menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
header.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  if (header.classList.contains('menu-open') && navLinks.includes(link)) {
    const section = document.querySelector(link.hash);
    section.focus({ preventScroll: true });
  }
  setMenu(false);
}));
mobile.addEventListener('change', () => setMenu(false));
document.addEventListener('pointerdown', event => {
  if (!header.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('menu-open')) {
    setMenu(false);
    menuButton.focus();
  }
});

function updateHeader() {
  header.classList.toggle('solid', window.scrollY > 25);
  const line = header.offsetHeight + 36;
  const sectionIndex = filmSection.getBoundingClientRect().top <= line
    ? -1
    : navSections.findLastIndex(section => section.getBoundingClientRect().top <= line);
  navLinks.forEach((link, index) => {
    if (index === sectionIndex) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

let headerFrame = 0;
window.addEventListener('scroll', () => {
  if (headerFrame) return;
  headerFrame = window.requestAnimationFrame(() => {
    updateHeader();
    headerFrame = 0;
  });
}, { passive: true });
window.addEventListener('resize', updateHeader);
updateHeader();

const film = document.getElementById('film-dialog');
const video = film.querySelector('video');
const filmTitle = document.getElementById('film-title');
let filmTrigger;

document.querySelectorAll('[data-film], [data-zone-video]').forEach(link => link.addEventListener('click', event => {
  if (!film.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  filmTrigger = link;
  if (video.getAttribute('src') !== link.getAttribute('href')) video.src = link.getAttribute('href');
  filmTitle.textContent = link.dataset.title || 'Vuelo hacia la isla';
  video.setAttribute('aria-label', filmTitle.textContent);
  video.poster = link.dataset.poster || 'media/hero-small.webp';
  film.showModal();
  video.play().catch(() => {});
}));
document.getElementById('film-close').addEventListener('click', () => film.close());
film.addEventListener('close', () => {
  video.pause();
  filmTrigger?.focus({ preventScroll: true });
});
