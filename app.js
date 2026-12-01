/* OpenAir KZ — frontend. Чистый JS + Leaflet + Chart.js.
   API-контракт (Backend, участник №2):
     GET /api/v1/sensors                                   -> [{sensor_id,name,lat,lon,(pm25,pm10,timestamp)}]
     GET /api/v1/measurements?limit=N                      -> [{sensor_id,lat,lon,pm25,pm10,timestamp}]
     GET /api/v1/measurements?sensor_id=X&from=ISO&to=ISO  -> история датчика (без sensor_id — по всей сети)
   Ответ может быть массивом или {items|measurements|sensors|data: [...]}. */

const API = (window.OPENAIR_API_BASE || '').replace(/\/$/, '');
const DEMO_OK = window.OPENAIR_DEMO_FALLBACK !== false;
const $ = id => document.getElementById(id);

/* ---------- Шкала качества воздуха (US EPA) ---------- */
const LEVELS = [
  { key: 'good',      label: 'Хорошо',           color: '#2e9e5b', pm25: 12,   pm10: 54,  advice: 'Воздух чистый, можно гулять и заниматься спортом на улице.' },
  { key: 'moderate',  label: 'Умеренно',         color: '#d9a800', pm25: 35.4, pm10: 154, advice: 'Приемлемо для большинства; очень чувствительным людям стоит быть осторожнее.' },
  { key: 'sensitive', label: 'Вредно для чувствительных', color: '#f08a24', pm25: 55.4, pm10: 254, advice: 'Детям, пожилым и людям с болезнями дыхания лучше сократить время на улице.' },
  { key: 'unhealthy', label: 'Вредно',           color: '#d9453b', pm25: 150.4, pm10: 354, advice: 'Сократите прогулки, проветривайте помещения осторожно.' },
  { key: 'very',      label: 'Очень вредно',     color: '#8e3fa8', pm25: 250.4, pm10: 424, advice: 'Избегайте выхода на улицу, используйте маску и очиститель воздуха.' },
  { key: 'hazard',    label: 'Опасно',           color: '#6b1f3a', pm25: Infinity, pm10: Infinity, advice: 'Опасный уровень. Оставайтесь в помещении.' }
];
const lvl = (v, k = 'pm25') => LEVELS.find(l => v <= l[k]);
const AQI_BP = [[0,12,0,50],[12.1,35.4,51,100],[35.5,55.4,101,150],[55.5,150.4,151,200],[150.5,250.4,201,300],[250.5,500.4,301,500]];
function aqi(pm) {
  const c = Math.floor(pm * 10) / 10, b = AQI_BP.find(x => c <= x[1]) || AQI_BP[5];
  return Math.round((b[3] - b[2]) / (b[1] - b[0]) * (Math.min(c, 500.4) - b[0]) + b[2]);
}

/* ---------- Утилиты ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => (v === null || v === undefined || v === '') ? NaN : Number(v);
const f1 = v => Number.isFinite(v) ? v.toFixed(1) : '—';
const pad = n => String(n).padStart(2, '0');
function ago(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (!Number.isFinite(m)) return '—';
  if (m < 1) return 'только что'; if (m < 60) return `${m} мин назад`;
  const h = Math.round(m / 60); if (h < 48) return `${h} ч назад`;
  return new Date(ts).toLocaleDateString('ru-RU');
}
const rowsOf = p => Array.isArray(p) ? p : (p.items || p.measurements || p.sensors || p.data || []);
function norm(r) {
  const t = Date.parse(r.timestamp || r.created_at || r.ts || r.time || '');
  const id = r.sensor_id ?? r.id;
  return { id: id == null ? null : String(id), name: r.name || r.sensor_name || null, lat: num(r.lat ?? r.latitude), lon: num(r.lon ?? r.lng ?? r.longitude),
           pm25: num(r.pm25 ?? r.pm_25), pm10: num(r.pm10 ?? r.pm_10), ts: Number.isFinite(t) ? t : NaN };
}
async function api(path) {
  const r = await fetch(API + path, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

/* ---------- Демо-данные (только если API недоступен) ---------- */
const DEMO = [
  ['alm-001', 'Центр (пр. Абая)', 43.2387, 76.9455, 18], ['alm-002', 'Медеу', 43.1572, 77.0590, 9],
  ['alm-003', 'Ауэзовский р-н', 43.2360, 76.8660, 31], ['alm-004', 'Бостандыкский р-н', 43.2050, 76.9000, 14],
  ['alm-005', 'Алатауский р-н', 43.2670, 76.8270, 46], ['alm-006', 'Турксибский р-н', 43.3090, 76.9660, 24],
  ['alm-007', 'Жетысуский р-н', 43.2900, 76.9300, 38], ['alm-008', 'Наурызбайский р-н', 43.2080, 76.7800, 12]
];
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let demoCache = null;
function demoData() {
  if (demoCache) return demoCache;
  const H = 3600e3, end = Math.floor(Date.now() / H) * H, out = [];
  DEMO.forEach(([id, name, lat, lon, base], si) => {
    const r = rng(si * 977 + 13);
    for (let i = 720; i >= 0; i--) {
      const ts = end - i * H, hr = new Date(ts).getHours(), day = ts / 864e5;
      const k = (1 + .25 * Math.cos((hr - 20) / 24 * 2 * Math.PI)) * (1 + .35 * Math.sin(day * 0.9 + si)) * (.9 + .2 * r());
      const pm25 = Math.max(2, base * k), pm10 = pm25 * (1.55 + .25 * r());
      out.push({ id, name, lat, lon, pm25: +pm25.toFixed(1), pm10: +pm10.toFixed(1), ts });
    }
  });
  return demoCache = out;
}

/* ---------- Состояние ---------- */
const S = { stations: [], mode: 'api', selected: null, period: '24h', map: null, markers: {}, chart: null, chartRows: [], sort: { k: 'pm25', dir: -1 } };

/* ---------- Загрузка данных ---------- */
async function loadLatest() {
  const meta = {}; let rows = [];
  try { rowsOf(await api('/api/v1/sensors')).map(norm).forEach(s => { if (s.id) meta[s.id] = s; }); } catch (e) {}
  try { rows = rowsOf(await api('/api/v1/measurements?limit=2000')).map(norm); } catch (e) {}
  const latest = {};
  [...Object.values(meta), ...rows].forEach(r => {
    if (!r.id || !Number.isFinite(r.pm25) || !Number.isFinite(r.pm10)) return;
    const p = latest[r.id];
    if (!p || (r.ts || 0) >= (p.ts || 0)) latest[r.id] = { ...(p || {}), ...r };
  });
  return Object.values(latest).map(s => {
    const m = meta[s.id] || {};
    return { ...s, name: m.name || s.name || s.id, lat: Number.isFinite(s.lat) ? s.lat : m.lat, lon: Number.isFinite(s.lon) ? s.lon : m.lon };
  }).filter(s => Number.isFinite(s.lat) && Number.isFinite(s.lon));
}
const PERIODS = { '24h': 24 * 3600e3, '7d': 7 * 864e5, '30d': 30 * 864e5 };
async function loadHistory(id, period) {
  const to = Date.now(), from = to - PERIODS[period];
  if (S.mode === 'demo') return demoData().filter(r => r.ts >= from && (!id || r.id === id));
  const q = `/api/v1/measurements?${id ? 'sensor_id=' + encodeURIComponent(id) + '&' : ''}from=${new Date(from).toISOString()}&to=${new Date(to).toISOString()}&limit=5000`;
  return rowsOf(await api(q)).map(norm).filter(r => Number.isFinite(r.ts) && r.ts >= from && Number.isFinite(r.pm25) && (!id || r.id === id));
}
function bucket(rows, period) {
  const size = period === '24h' ? 3600e3 : period === '7d' ? 6 * 3600e3 : 864e5, m = new Map();
  rows.forEach(r => { const k = Math.floor(r.ts / size) * size; const b = m.get(k) || { a: 0, b: 0, n: 0 }; b.a += r.pm25; b.b += r.pm10; b.n++; m.set(k, b); });
  return [...m.entries()].sort((x, y) => x[0] - y[0]).map(([t, b]) => ({ t, pm25: b.a / b.n, pm10: b.b / b.n }));
}
const fmtLabel = (t, p) => { const d = new Date(t); return p === '24h' ? `${pad(d.getHours())}:00` : p === '7d' ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:00` : `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`; };

async function refresh() {
  $('refresh').disabled = true;
  try {
    const st = await loadLatest();
    if (!st.length) throw new Error('API вернул пустой список измерений');
    S.stations = st; S.mode = 'api';
  } catch (e) {
    console.info('OpenAir KZ: API недоступен —', e.message);
    if (!DEMO_OK) { S.stations = []; S.mode = 'error'; }
    else { S.mode = 'demo'; const d = demoData(), last = {}; d.forEach(r => last[r.id] = r); S.stations = Object.values(last).map(r => ({ ...r, ts: Date.now() - (r.id.charCodeAt(5) % 9 + 1) * 60000 })); }
  }
  if (S.selected && !S.stations.find(s => s.id === S.selected)) S.selected = null;
  $('updated').textContent = new Date().toLocaleTimeString('ru-RU');
  const t = $('source-tag');
  t.textContent = S.mode === 'api' ? 'LIVE · API' : S.mode === 'demo' ? 'ДЕМО-ДАННЫЕ' : 'API НЕДОСТУПЕН';
  t.className = 'tag ' + (S.mode === 'api' ? 'live' : S.mode === 'error' ? 'err' : '');
  t.title = S.mode === 'demo' ? 'Бэкенд не отвечает. Показаны иллюстративные значения, не реальные измерения.' : '';
  renderAll(); $('refresh').disabled = false;
}

/* ---------- Рендер: сводка и карточки ---------- */
function renderSummary() {
  const st = S.stations, n = st.length;
  const avg = k => n ? st.reduce((a, s) => a + s[k], 0) / n : NaN;
  const a25 = avg('pm25'), a10 = avg('pm10');
  const L = n ? lvl(a25) : null, card = $('aqi-card');
  card.style.setProperty('--c', L ? L.color : '#ccc');
  $('aqi-num').textContent = n ? aqi(a25) : '—';
  $('aqi-status').textContent = L ? L.label : 'Нет данных';
  $('aqi-advice').textContent = L ? L.advice : 'Данные от датчиков пока не получены.';
  $('pm25-avg').textContent = f1(a25); $('pm10-avg').textContent = f1(a10);
  const pill = (el, l) => { el.textContent = l ? l.label : '—'; el.style.background = l ? l.color : '#999'; };
  pill($('pm25-pill'), n ? lvl(a25) : null); pill($('pm10-pill'), n ? lvl(a10, 'pm10') : null);
  const sorted = [...st].sort((a, b) => a.pm25 - b.pm25), best = sorted[0], worst = sorted[n - 1];
  $('best-name').textContent = best ? best.name : '—'; $('best-val').textContent = best ? `PM2.5: ${f1(best.pm25)} µg/m³` : '';
  $('worst-name').textContent = worst ? worst.name : '—'; $('worst-val').textContent = worst ? `PM2.5: ${f1(worst.pm25)} µg/m³` : '';
  $('count').textContent = n; $('count-sub').textContent = S.mode === 'demo' ? 'демо-сеть' : 'в сети';
}
function renderLegend() { $('legend').innerHTML = LEVELS.slice(0, 5).map(l => `<span><i style="background:${l.color}"></i>${l.label.split(' ')[0]}</span>`).join(''); }

/* ---------- Карта ---------- */
function initMap() {
  if (!window.L) { $('map').innerHTML = '<div class="empty">Не удалось загрузить библиотеку карты. Проверьте интернет-соединение.</div>'; return; }
  S.map = L.map('map', { scrollWheelZoom: false }).setView([43.2389, 76.9455], 11);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© участники <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(S.map);
  S.map.on('click', () => { /* клик по пустому месту ничего не сбрасывает */ });
}
function renderMarkers() {
  if (!S.map) return;
  Object.values(S.markers).forEach(m => m.remove()); S.markers = {};
  S.stations.forEach(s => {
    const l = lvl(s.pm25);
    const icon = L.divIcon({ className: '', iconSize: [30, 30], iconAnchor: [15, 15],
      html: `<div class="pin ${s.id === S.selected ? 'sel' : ''}" style="background:${l.color}">${Math.round(s.pm25)}</div>` });
    const m = L.marker([s.lat, s.lon], { icon, title: s.name }).addTo(S.map);
    m.bindPopup(`<b>${esc(s.name)}</b><br>PM2.5: <b>${f1(s.pm25)}</b> µg/m³<br>PM10: <b>${f1(s.pm10)}</b> µg/m³<br>${esc(l.label)}`);
    m.on('click', () => select(s.id, false));
    S.markers[s.id] = m;
  });
  if (S.stations.length && !S._fitted) { S.map.fitBounds(L.latLngBounds(S.stations.map(s => [s.lat, s.lon])).pad(.25)); S._fitted = true; }
}

/* ---------- Панель датчика ---------- */
async function renderDetail() {
  const el = $('detail'), s = S.stations.find(x => x.id === S.selected);
  if (!s) {
    const cnt = LEVELS.map(l => ({ l, n: S.stations.filter(x => lvl(x.pm25) === l).length })).filter(x => x.n);
    el.innerHTML = `<h2>Информация о датчике</h2><div class="empty">Выберите датчик на карте или в таблице, чтобы увидеть подробности.</div>` +
      (cnt.length ? `<h3>Распределение по уровням</h3>` + cnt.map(x => `<div style="margin:6px 0"><span class="pill" style="background:${x.l.color}">${x.l.label}</span> &nbsp;${x.n} дат.</div>`).join('') : '');
    return;
  }
  const l25 = lvl(s.pm25), l10 = lvl(s.pm10, 'pm10');
  el.innerHTML = `<p class="d-title">${esc(s.name)}</p><div class="d-sub">ID: ${esc(s.id)} · ${s.lat.toFixed(4)}, ${s.lon.toFixed(4)}<br>Обновлено: ${Number.isFinite(s.ts) ? ago(s.ts) : '—'}</div>
    <div class="aqi-advice" style="margin-bottom:8px">${esc(l25.advice)}</div>
    <div class="d-vals">
      <div class="d-val" style="border-color:${l25.color}">PM2.5<b style="color:${l25.color}">${f1(s.pm25)}</b><span class="pill" style="background:${l25.color}">${l25.label}</span></div>
      <div class="d-val" style="border-color:${l10.color}">PM10<b style="color:${l10.color}">${f1(s.pm10)}</b><span class="pill" style="background:${l10.color}">${l10.label}</span></div>
    </div>
    <h3>За последние 24 часа</h3><table class="d-stats" id="d-stats"><tr><td colspan="4" class="muted">Загрузка…</td></tr></table>
    <div class="d-actions"><button class="btn" id="exp-csv">⬇ CSV</button><button class="btn" id="exp-json">⬇ JSON</button><button class="btn" id="d-clear">Показать всю сеть</button></div>`;
  $('exp-csv').onclick = () => exportData('csv'); $('exp-json').onclick = () => exportData('json'); $('d-clear').onclick = () => select(null);
  try {
    const rows = await loadHistory(s.id, '24h'); if (S.selected !== s.id) return;
    const st = k => { const v = rows.map(r => r[k]); return v.length ? [Math.min(...v), v.reduce((a, b) => a + b, 0) / v.length, Math.max(...v)] : [NaN, NaN, NaN]; };
    const a = st('pm25'), b = st('pm10');
    $('d-stats').innerHTML = `<tr><th></th><th>мин</th><th>сред</th><th>макс</th></tr><tr><td>PM2.5</td><td>${f1(a[0])}</td><td>${f1(a[1])}</td><td>${f1(a[2])}</td></tr><tr><td>PM10</td><td>${f1(b[0])}</td><td>${f1(b[1])}</td><td>${f1(b[2])}</td></tr>`;
  } catch (e) { const t = $('d-stats'); if (t) t.innerHTML = '<tr><td class="muted">История недоступна</td></tr>'; }
}

/* ---------- График ---------- */
async function renderChart() {
  const id = S.selected, msg = $('chart-msg'); msg.style.display = 'none';
  const name = id ? (S.stations.find(s => s.id === id) || {}).name : 'среднее по городу';
  $('chart-title').textContent = `Динамика PM2.5 и PM10 — ${name || id}`;
  let rows = [];
  try { rows = await loadHistory(id, S.period); } catch (e) { msg.textContent = 'Не удалось загрузить историю измерений.'; msg.style.display = 'grid'; }
  if (id !== S.selected) return;
  S.chartRows = rows;
  const pts = bucket(rows, S.period);
  if (!pts.length && msg.style.display === 'none') { msg.textContent = 'Нет данных за выбранный период.'; msg.style.display = 'grid'; }
  if (!window.Chart) { msg.textContent = 'Не удалось загрузить библиотеку графиков.'; msg.style.display = 'grid'; return; }
  const ds = (label, key, color) => ({ label, data: pts.map(p => +p[key].toFixed(1)), borderColor: color, backgroundColor: color + '22', borderWidth: 2, pointRadius: pts.length > 40 ? 0 : 2.5, tension: .3, fill: key === 'pm25' });
  const cfg = { labels: pts.map(p => fmtLabel(p.t, S.period)), datasets: [ds('PM2.5', 'pm25', '#7b4fd1'), ds('PM10', 'pm10', '#2f86c9')] };
  if (S.chart) { S.chart.data = cfg; S.chart.update(); return; }
  S.chart = new Chart($('chart'), { type: 'line', data: cfg, options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
    scales: { y: { beginAtZero: true, title: { display: true, text: 'µg/m³' } }, x: { ticks: { maxTicksLimit: 10 } } },
    plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y} µg/m³` } } } } });
}

/* ---------- Таблица и выбор ---------- */
function renderTable() {
  const q = $('search').value.trim().toLowerCase(), { k, dir } = S.sort;
  const rows = S.stations.filter(s => `${s.name} ${s.id}`.toLowerCase().includes(q))
    .sort((a, b) => k === 'name' ? dir * a.name.localeCompare(b.name, 'ru') : dir * ((a[k] || 0) - (b[k] || 0)));
  $('rows').innerHTML = rows.map(s => { const l = lvl(s.pm25);
    return `<tr data-id="${esc(s.id)}"><td><b>${esc(s.name)}</b><span class="sid">${esc(s.id)}</span></td><td>${f1(s.pm25)}</td><td>${f1(s.pm10)}</td><td><span class="pill" style="background:${l.color}">${l.label}</span></td><td>${Number.isFinite(s.ts) ? ago(s.ts) : '—'}</td></tr>`; }).join('')
    || '<tr><td colspan="5" class="empty">Датчики не найдены</td></tr>';
  $('table-count').textContent = `Показано ${rows.length} из ${S.stations.length}`;
  $('rows').querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = () => { select(tr.dataset.id, true); $('map-section').scrollIntoView({ behavior: 'smooth' }); });
}
function renderSelect() {
  const sel = $('chart-sensor');
  sel.innerHTML = '<option value="">Вся сеть (среднее)</option>' + S.stations.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  sel.value = S.selected || '';
}
function select(id, fly = true) {
  S.selected = id || null;
  $('chart-sensor').value = S.selected || '';
  renderMarkers(); renderDetail(); renderChart();
  const s = S.stations.find(x => x.id === id);
  if (s && S.map && fly) { S.map.flyTo([s.lat, s.lon], Math.max(S.map.getZoom(), 13), { duration: .6 }); S.markers[id] && S.markers[id].openPopup(); }
}

/* ---------- Экспорт (текущий период графика) ---------- */
function exportData(fmt) {
  const rows = S.chartRows.length ? S.chartRows : [];
  if (!rows.length) { alert('Нет данных для экспорта'); return; }
  const data = rows.map(r => ({ sensor_id: r.id, lat: r.lat, lon: r.lon, pm25: r.pm25, pm10: r.pm10, timestamp: new Date(r.ts).toISOString() }));
  const body = fmt === 'json' ? JSON.stringify(data, null, 2)
    : 'sensor_id,lat,lon,pm25,pm10,timestamp\n' + data.map(r => [r.sensor_id, r.lat, r.lon, r.pm25, r.pm10, r.timestamp].join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type: fmt === 'json' ? 'application/json' : 'text/csv' }));
  a.download = `openair-kz-${S.selected || 'all'}-${S.period}${S.mode === 'demo' ? '-DEMO' : ''}.${fmt}`; a.click(); URL.revokeObjectURL(a.href);
}

function renderAll() { renderSummary(); renderMarkers(); renderTable(); renderSelect(); renderDetail(); renderChart(); }

/* ---------- Инициализация ---------- */
$('refresh').onclick = refresh;
$('search').oninput = renderTable;
$('chart-sensor').onchange = e => select(e.target.value || null);
$('periods').onclick = e => { const b = e.target.closest('button'); if (!b) return; document.querySelectorAll('#periods button').forEach(x => x.classList.remove('on')); b.classList.add('on'); S.period = b.dataset.p; renderChart(); };
document.querySelectorAll('th[data-sort]').forEach(th => th.onclick = () => { const k = th.dataset.sort; S.sort = { k, dir: S.sort.k === k ? -S.sort.dir : (k === 'name' ? 1 : -1) }; renderTable(); });
window.addEventListener('resize', () => S.map && S.map.invalidateSize());
renderLegend(); initMap(); refresh(); setInterval(refresh, 60000);
