const moments = [
  [2017, 'The long way home', 'dunes'],
  [2018, 'Platform two', 'station'],
  [2020, 'The garden door', 'garden'],
  [2021, 'Lunch in the garden', 'table'],
  [2023, 'The Aeolian Islands', 'islands'],
  [2024, 'Across the lagoon', 'lagoon'],
  [2026, 'The room kept warm', 'notebook'],
];

const stage = document.querySelector('#timeline-stage');
const prints = document.querySelector('#timeline-prints');
const years = document.querySelector('#timeline-years');
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const status = document.querySelector('#timeline-status');
const previewDepths = [
  { interval: .19, depth: .69, name: 'Wider view' },
  { interval: .27, depth: .93, name: 'Chapter view' },
  { interval: .36, depth: 1.05, name: 'Closer view' },
];

const limit = (value, max) => Math.max(0, Math.min(value, max));
let selected = 4;
let zoom = 1;
let gesture;
let ignoreClickUntil = 0;

const yearLabel = document.querySelector('#timeline-year');
const titleLabel = document.querySelector('#timeline-title');

const cards = moments.map(([year, title, key]) => {
  const link = document.createElement('a');
  link.className = 'print';
  link.href = 'features/';
  link.draggable = false;
  link.setAttribute('aria-label', title + ', ' + year + ' — Open Memory Box features');
  const photo = document.createElement('img');
  photo.src = 'art/' + key + '.webp';
  photo.alt = '';
  photo.width = 383;
  photo.height = 339;
  photo.draggable = false;
  photo.decoding = 'async';
  link.append(photo);
  return link;
});

const yearButtons = moments.map(([year], index) => {
  const control = document.createElement('button');
  control.type = 'button';
  control.textContent = String(year).slice(2);
  control.setAttribute('aria-label', 'Jump to ' + year);
  control.addEventListener('click', () => update(index));
  return control;
});

function paint() {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const { interval, depth } = previewDepths[zoom];
  const [year, title] = moments[selected];
  stage.dataset.zoom = zoom;
  yearLabel.textContent = year;
  titleLabel.textContent = title;

  cards.forEach((card, index) => {
    const offset = index - selected;
    const distance = Math.abs(offset);
    const visible = distance <= 3;
    card.classList.toggle('is-current', distance === 0);
    card.setAttribute('aria-hidden', String(!visible));
    card.tabIndex = distance === 0 ? 0 : -1;
    card.style.setProperty('--visibility', visible ? 'visible' : 'hidden');
    card.style.setProperty('--x', Math.sign(offset) * width * interval * Math.pow(distance, .78) + 'px');
    card.style.setProperty('--y', offset * height * -.124 + 'px');
    card.style.setProperty('--r', offset * 7 + 'deg');
    card.style.setProperty('--o', [1, .88, .62, .31][distance] ?? 0);
    card.style.setProperty('--s', depth * ([1, .65, .44, .31][distance] ?? .24));
    card.style.setProperty('--layer', 10 - distance);
    yearButtons[index].setAttribute('aria-current', String(distance === 0));
  });

  previous.disabled = selected === 0;
  next.disabled = selected === moments.length - 1;
}

function update(index, depth = zoom, report = true) {
  const priorZoom = zoom;
  const priorSelection = selected;
  selected = limit(index, moments.length - 1);
  zoom = limit(depth, previewDepths.length - 1);
  if (selected === priorSelection && zoom === priorZoom) return;

  paint();
  const [year, title] = moments[selected];
  status.textContent = zoom === priorZoom ? title + ', ' + year : previewDepths[zoom].name;
  if (report && window.parent !== window) {
    window.parent.postMessage({ type: 'belmarion-preview:timeline-position', selected, zoom }, window.location.origin);
  }
}

const point = event => ({ x: event.clientX, y: event.clientY });
const separation = (first, second) => Math.hypot(first.x - second.x, first.y - second.y);

stage.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  if (!gesture) gesture = { pointers: new Map(), start: point(event), dx: 0, dy: 0 };
  if (gesture.pointers.size >= 2) return;
  gesture.pointers.set(event.pointerId, point(event));
  if (gesture.pointers.size === 2) {
    gesture.pinch = Math.max(1, separation(...gesture.pointers.values()));
    stage.classList.remove('is-dragging');
    stage.style.setProperty('--drag', '0px');
  }
});

stage.addEventListener('pointermove', event => {
  if (!gesture?.pointers.has(event.pointerId)) return;
  gesture.pointers.set(event.pointerId, point(event));

  if (gesture.pinch) {
    if (gesture.pointers.size !== 2 || gesture.zoomed) return;
    const ratio = separation(...gesture.pointers.values()) / gesture.pinch;
    if (ratio < .78 || ratio > 1.24) {
      gesture.zoomed = true;
      update(selected, zoom + (ratio > 1 ? 1 : -1));
    }
    return;
  }

  gesture.dx = event.clientX - gesture.start.x;
  gesture.dy = event.clientY - gesture.start.y;
  if (Math.hypot(gesture.dx, gesture.dy) < 9 && !gesture.dragging) return;
  if (!gesture.dragging) {
    try { stage.setPointerCapture(event.pointerId); } catch { /* Pointer is no longer active. */ }
  }
  gesture.dragging = true;
  stage.classList.add('is-dragging');
  const offset = Math.max(-45, Math.min(45, gesture.dy * .34 - gesture.dx * .12));
  stage.style.setProperty('--drag', offset + 'px');
});

function release(event) {
  if (!gesture?.pointers.has(event.pointerId)) return;
  gesture.pointers.delete(event.pointerId);
  if (gesture.pointers.size) return;

  const { dx, dy, pinch, dragging } = gesture;
  gesture = undefined;
  stage.classList.remove('is-dragging');
  stage.style.setProperty('--drag', '0px');
  if (dragging || pinch) ignoreClickUntil = performance.now() + 330;
  if (event.type === 'pointercancel' || pinch) return;
  const travel = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
  if (Math.abs(travel) >= 31) update(selected + (travel < 0 ? 1 : -1));
}

window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
stage.addEventListener('dragstart', event => event.preventDefault());
stage.addEventListener('click', event => {
  if (event.detail > 0 && performance.now() < ignoreClickUntil) event.preventDefault();
});
stage.addEventListener('keydown', event => {
  const changes = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
  if (Object.hasOwn(changes, event.key)) update(selected + changes[event.key]);
  else if (event.key === 'Home') update(0);
  else if (event.key === 'End') update(moments.length - 1);
  else if (event.key === '+' || event.key === '=') update(selected, zoom + 1);
  else if (event.key === '-') update(selected, zoom - 1);
  else return;
  if (event.target.closest('.print')) cards[selected].focus({ preventScroll: true });
  event.preventDefault();
});

previous.addEventListener('click', () => update(selected - 1));
next.addEventListener('click', () => update(selected + 1));
prints.replaceChildren(...cards);
years.replaceChildren(...yearButtons);
document.querySelector('#timeline-controls').hidden = false;
paint();
new ResizeObserver(paint).observe(stage);

if (window.parent !== window) {
  window.addEventListener('message', event => {
    const message = event.data;
    if (event.origin !== window.location.origin || event.source !== window.parent ||
        message?.type !== 'belmarion-preview:timeline-restore') return;
    if (Number.isInteger(message.selected) && Number.isInteger(message.zoom)) {
      update(message.selected, message.zoom, false);
    }
  });
  window.parent.postMessage({ type: 'belmarion-preview:timeline-ready' }, window.location.origin);
}
