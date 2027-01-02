(() => {
    const S = 80, COLS = 7, ROWS = 4;
    const KIND = { wire: ['Wire'], res: ['Resistor', 1000, 'Ω'], cap: ['Capacitor', .001, 'F'], ind: ['Inductor', 1, 'H'], dc: ['Battery', 9, 'V'], ac: ['AC source', 5, 'V peak, 1 Hz'], sw: ['Switch'], led: ['LED'], dio: ['Diode'] };
    const P = (type, a, b, value) => ({ type, a, b, value: value ?? KIND[type][1], on: false, v: 0, i: 0, pv: 0, pi: 0, vd: 0, ph: 0 });
    const loop = (top, right, src) => [src || P('dc', [1, 3], [1, 1]), top[0], top[1], right, P('wire', [5, 3], [1, 3])];
    const EX = {
        'LED with a switch': () => loop([P('sw', [1, 1], [3, 1]), P('res', [3, 1], [5, 1], 470)], P('led', [5, 1], [5, 3])),
        'Voltage divider': () => loop([P('wire', [1, 1], [3, 1]), P('res', [3, 1], [5, 1])], P('res', [5, 1], [5, 3])),
        'RC charging': () => loop([P('sw', [1, 1], [3, 1]), P('res', [3, 1], [5, 1])], P('cap', [5, 1], [5, 3])),
        'Half-wave rectifier': () => loop([P('wire', [1, 1], [3, 1]), P('dio', [3, 1], [5, 1])], P('res', [5, 1], [5, 3]), P('ac', [1, 3], [1, 1]))
    };
    let parts = [], tool = 'select', first = null, sel = null, t = 0, run = true, trace = {}, frame;
    const shown = () => { const l = parts.filter(p => p.type !== 'wire' && p.type !== 'sw').slice(0, 4); if (sel && !l.includes(sel) && sel.type !== 'wire') { l.length = Math.min(l.length, 3); l.push(sel) } return l };
    const scope = () => window.wlScope(document.querySelector('#cl-scope'), shown().map(p => ({ name: KIND[p.type][0], data: trace[parts.indexOf(p)] || [] })), .016);

    function solve(A, z) { const n = z.length; for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++)if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;[A[c], A[p]] = [A[p], A[c]];[z[c], z[p]] = [z[p], z[c]]; for (let r = c + 1; r < n; r++) { const f = A[r][c] / A[c][c]; if (!f) continue; for (let k = c; k < n; k++)A[r][k] -= f * A[c][k]; z[r] -= f * z[c] } } const x = Array(n).fill(0); for (let r = n - 1; r >= 0; r--) { let s = z[r]; for (let k = r + 1; k < n; k++)s -= A[r][k] * x[k]; x[r] = s / A[r][r] } return x }
    let volts = {};
    function step(dt) {
        const id = {}, key = p => p.join(); for (const p of parts) for (const e of [p.a, p.b]) if (!(key(e) in id)) id[key(e)] = Object.keys(id).length;
        const N = Object.keys(id).length, src = parts.filter(p => p.type === 'dc' || p.type === 'ac'), n = N + src.length; if (!n) return;
        let x;
        for (let it = 0; it < 40; it++) {
            const A = Array.from({ length: n }, () => Array(n).fill(0)), z = Array(n).fill(0); let moved = 0;
            for (let k = 0; k < N; k++)A[k][k] += 1e-9;
            if (src[0]) { A[id[key(src[0].a)]][id[key(src[0].a)]] += 1e3 }
            for (const p of parts) {
                const a = id[key(p.a)], b = id[key(p.b)]; let g = 0, j = 0;
                if (p.type === 'dc' || p.type === 'ac') { const r = N + src.indexOf(p); A[b][r] -= 1; A[a][r] += 1; A[r][b] += 1; A[r][a] -= 1; A[r][r] -= .01; z[r] = p.type === 'dc' ? p.value : p.value * Math.sin(2 * Math.PI * t); continue }
                if (p.type === 'wire') g = 1000;
                if (p.type === 'sw') g = p.on ? 1000 : 1e-9;
                if (p.type === 'res') g = 1 / p.value;
                if (p.type === 'cap') { g = p.value / dt; j = -g * p.pv }
                if (p.type === 'ind') { g = dt / p.value; j = p.pi }
                if (p.type === 'led' || p.type === 'dio') { const vt = p.type === 'led' ? .05 : .026, is = p.type === 'led' ? 1e-18 : 1e-12, e = Math.exp(p.vd / vt); g = is * e / vt + 1e-9; j = is * (e - 1) - is * e / vt * p.vd }
                p.g = g; p.j = j; A[a][a] += g; A[b][b] += g; A[a][b] -= g; A[b][a] -= g; z[a] -= j; z[b] += j
            }
            x = solve(A, z);
            for (const p of parts) if (p.type === 'led' || p.type === 'dio') { const vt = p.type === 'led' ? .05 : .026, v = x[id[key(p.a)]] - x[id[key(p.b)]]; let nv = v; if (v > p.vd + 2 * vt && v > .4) nv = p.vd + vt * Math.log(1 + (v - p.vd) / vt); moved = Math.max(moved, Math.abs(nv - p.vd)); p.vd = nv }
            if (moved < 1e-5) break
        }
        volts = {}; for (const k in id) volts[k] = x[id[k]];
        for (const p of parts) { p.v = volts[key(p.a)] - volts[key(p.b)]; p.i = p.type === 'dc' || p.type === 'ac' ? x[N + src.indexOf(p)] : p.g * p.v + p.j; p.pv = p.v; p.pi = p.i }
        t += dt
    }

    const fmt = (v, u) => { const a = Math.abs(v); if (a < 1e-6) return '0 ' + u; const [m, s] = a >= 1e3 ? [1e-3, 'k'] : a >= 1 ? [1, ''] : a >= 1e-3 ? [1e3, 'm'] : [1e6, 'µ']; return +(v * m).toFixed(2) + ' ' + s + u };
    const color = v => Math.abs(v) < .05 ? 'var(--cl-zero)' : v > 0 ? '#22b573' : '#e5533d';
    function shape(p) {
        const w = Math.min(1, Math.abs(p.i) / .01);
        return {
            wire: '', res: '<path d="M-18 0l3-9 6 18 6-18 6 18 6-18 6 18 3-9" stroke="#e0912f"/>',
            cap: '<path d="M-5-14V14M5-14V14" stroke="#3b82f6"/>', ind: '<path d="M-18 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0" stroke="#a855f7"/>',
            dc: '<path d="M-5-8V8" stroke="#e5533d" stroke-width="6"/><path d="M6-16V16" stroke="#e5533d"/>',
            ac: '<circle r="17" stroke="#d946ef"/><path d="M-10 0q5-12 10 0t10 0" stroke="#d946ef"/>',
            sw: `<path d="M-16 0L${p.on ? '16 0' : '12-15'}" stroke="#0ea5a4"/><circle cx="-16" r="3"/><circle cx="16" r="3"/>`,
            led: `<circle r="22" fill="#ffd23f" stroke="none" opacity="${w}"/><path d="M-10-11V11L10 0ZM10-11V11" stroke="#e5533d"/>`,
            dio: '<path d="M-10-11V11L10 0ZM10-11V11" stroke="#64748b"/>'
        }[p.type]
    }
    function draw() {
        const svg = document.querySelector('#cl-svg'); if (!svg) return;
        let h = ''; for (let x = 0; x < COLS; x++)for (let y = 0; y < ROWS; y++)h += `<circle class="cl-dot${first && first[0] === x && first[1] === y ? ' on' : ''}" data-n="${x},${y}" cx="${x * S + 40}" cy="${y * S + 40}" r="6"/>`;
        parts.forEach((p, k) => {
            const x1 = p.a[0] * S + 40, y1 = p.a[1] * S + 40, x2 = p.b[0] * S + 40, y2 = p.b[1] * S + 40, L = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI, g = p.type === 'wire' ? 0 : 22;
            h += `<g class="cl-part${sel === p ? ' sel' : ''}" data-p="${k}" transform="translate(${x1} ${y1}) rotate(${ang})"><path d="M0 0H${L}" stroke="transparent" stroke-width="20"/><path d="M0 0H${L / 2 - g}" stroke="${color(volts[p.a.join()] || 0)}"/><path d="M${L / 2 + g} 0H${L}" stroke="${color(volts[p.b.join()] || 0)}"/><g transform="translate(${L / 2} 0)">${shape(p)}</g>`;
            if (Math.abs(p.i) > 1e-5) for (let d = ((p.ph % 20) + 20) % 20; d < L; d += 20)h += `<circle cx="${d}" r="3" fill="#ffd23f" stroke="none"/>`;
            h += '</g>'
        });
        svg.innerHTML = h;
        const info = document.querySelector('#cl-info'); info.textContent = sel ? `${KIND[sel.type][0]}: ${fmt(sel.v, 'V')}, ${fmt(sel.i, 'A')}` : 'Click a part to see its voltage and current.';
        scope();
    }
    function tick() {
        if (!document.querySelector('#cl-svg')) return;
        if (run) { for (let k = 0; k < 16; k++)step(.001); for (const p of parts) p.ph += Math.sign(p.i) * Math.min(4, Math.sqrt(Math.abs(p.i)) * 30); parts.forEach((p, k) => { const d = trace[k] || (trace[k] = []); d.push(p.v); if (d.length > 240) d.shift() }); draw() }
        frame = requestAnimationFrame(tick)
    }
    function select(p) { sel = p; const f = document.querySelector('#cl-value'); f.disabled = !(p && p.value); f.value = p && p.value ? p.value : ''; document.querySelector('#cl-unit').textContent = p && p.value ? KIND[p.type][2] : '' }
    function load(name) { parts = EX[name](); trace = {}; t = 0; first = null; volts = {}; select(null) }
    function show() {
        app.innerHTML = header('Component Workbench', 'Pick a part, then click two dots to place it. Use Select to flip switches and change values.') +
            `<div class="card cl"><div class="cl-bar"><select class="field" id="cl-ex">${Object.keys(EX).map(n => `<option>${n}</option>`).join('')}</select><button class="btn" id="cl-run">Pause</button><button class="btn" id="cl-clear">Clear</button><button class="btn light small" id="cl-save">Save</button><button class="btn light small" id="cl-load">Load saved</button></div>
 <div class="cl-bar" id="cl-tools">${[['select', 'Select'], ['erase', 'Erase'], ...Object.entries(KIND).map(([k, v]) => [k, v[0]])].map(([k, n]) => `<button class="cl-tool${k === tool ? ' on' : ''}" data-t="${k}">${n}</button>`).join('')}</div>
 <svg id="cl-svg" viewBox="0 0 ${COLS * S} ${ROWS * S}"></svg><p id="cl-info"></p>
 <label>Value <input class="field" id="cl-value" type="number" min="0" step="any" disabled> <span id="cl-unit"></span></label>
 <div id="cl-scope"></div>
 <p class="muted">Green wires are positive, red are negative, grey are near zero. Yellow dots show current. The graph shows the voltage across up to four parts.</p></div>`;
        const q = s => document.querySelector(s);
        q('#cl-ex').onchange = e => load(e.target.value);
        q('#cl-run').onclick = e => { run = !run; e.target.textContent = run ? 'Pause' : 'Run' };
        q('#cl-clear').onclick = () => { parts = []; trace = {}; volts = {}; first = null; select(null); draw() };
        q('#cl-save').onclick = async () => { const info = q('#cl-info'); if (!window.wlApi?.state?.user) { info.textContent = 'Log in to save circuits to the backend.'; return } try { const clean = parts.map(p => ({ type: p.type, a: p.a, b: p.b, value: p.value, on: p.on })); await window.wlApi.put('/api/projects/electronics/default', { data: { parts: clean } }); info.textContent = 'Circuit saved to server.' } catch (e) { info.textContent = e.message } };
        q('#cl-load').onclick = async () => { const info = q('#cl-info'); if (!window.wlApi?.state?.user) { info.textContent = 'Log in to load saved circuits.'; return } try { const res = await window.wlApi.get('/api/projects?kind=electronics'); const proj = res.projects?.[0]; if (!proj) { info.textContent = 'No saved circuit yet.'; return } parts = (proj.data.parts || []).map(p => ({ ...P(p.type, p.a, p.b, p.value), on: !!p.on })); trace = {}; volts = {}; t = 0; first = null; select(null); draw(); info.textContent = 'Loaded saved circuit.' } catch (e) { info.textContent = e.message } };
        q('#cl-tools').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; tool = b.dataset.t; first = null; document.querySelectorAll('.cl-tool').forEach(x => x.classList.toggle('on', x === b)) };
        q('#cl-value').oninput = e => { const v = +e.target.value; if (sel && v > 0) sel.value = v };
        q('#cl-svg').onpointerdown = e => {
            const d = e.target.closest('[data-n]'), g = e.target.closest('[data-p]');
            if (d && KIND[tool]) { const n = d.dataset.n.split(',').map(Number); if (!first) first = n; else { if (n.join() !== first.join()) parts.push(P(tool, first, n)); first = null } }
            else if (g) { const p = parts[g.dataset.p]; if (tool === 'erase') { parts.splice(g.dataset.p, 1); trace = {}; if (sel === p) select(null) } else { if (p.type === 'sw') p.on = !p.on; select(p) } }
            draw()
        };
        load(q('#cl-ex').value); cancelAnimationFrame(frame); draw(); tick()
    }

    const bench = document.querySelector('#nav [data-page=workbench]'); if (bench) bench.innerHTML = '<span class="ico">⚡</span>Component Workbench';
    window.circuitLab = show;

    const set = document.createElement('div'); set.className = 'cl-settings'; set.innerHTML = '<span>Theme</span><button data-th="light">☀ Light</button><button data-th="dark">☾ Dark</button>';
    document.querySelector('.side-bottom').before(set);
    const theme = m => { document.documentElement.dataset.theme = m; try { localStorage.setItem('wl-theme', m) } catch (e) { } set.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.th === m)); if (window.wlApi?.state?.user) { window.wlApi.put('/api/settings', { theme: m }).then(s => { window.wlApi.state.user.theme = s.theme }).catch(() => { }) } };
    set.onclick = e => { if (e.target.dataset.th) theme(e.target.dataset.th) };
    let saved; try { saved = localStorage.getItem('wl-theme') } catch (e) { }
    theme(saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
})();
(() => {
    const addLive = () => {
        if (page !== 'home' || document.querySelector('.live')) return; const d = document.createElement('div'); d.className = 'card live';
        const path = 'M30 30H270V100H30Z'; d.innerHTML = `<svg viewBox="0 0 300 130" aria-label="Animated LED circuit"><path class="w" d="${path}"/><path class="c" d="${path}"/><circle class="bulb" cx="270" cy="65" r="18"/><path d="M15 58H45M22 72H38" stroke="#e5533d"/></svg><div><h3>Live circuit</h3><p class="muted">Build your own and watch the current flow.</p><button class="btn">Open Component Workbench</button></div>`;
        d.querySelector('button').onclick = () => document.querySelector('#nav [data-page=workbench]').click(); app.prepend(d)
    };
    const prev = window.render; window.render = function () { const r = prev(); addLive(); return r };
    render();
})();

/* oscilloscope: traces is [{name,data}]. lanes stacks digital signals so they never hide each other. */
window.wlScope = (el, traces, dt, lanes) => {
    if (!el) return;
    const C = ['#8b7bff', '#35e04b', '#ffa600', '#ff5b5b', '#29d3ff', '#ff6bd6'], W = 560, X = 46, S = 240;
    const all = traces.flatMap(t => t.data), hi = Math.max(2, Math.ceil(Math.max(0, ...all) / 2) * 2), lo = Math.min(0, Math.floor(Math.min(0, ...all) / 2) * 2);
    const H = lanes ? Math.max(1, traces.length) * 44 + 26 : 200, x = i => X + i * (W - X - 12) / (S - 1);
    let g = '';
    if (!lanes) for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4, y = H - 26 - (H - 40) * k / 4; g += '<path d="M' + X + ' ' + y + 'H' + W + '" stroke="#333"/><text x="6" y="' + (y + 4) + '">' + (+v.toFixed(1)) + ' V</text>' }
    traces.forEach((t, n) => {
        const c = C[n % C.length], y = v => lanes ? n * 44 + 38 - v * 28 : H - 26 - (H - 40) * (v - lo) / (hi - lo);
        if (lanes) g += '<path d="M' + X + ' ' + (n * 44 + 38) + 'H' + W + '" stroke="#333"/><text x="4" y="' + (n * 44 + 30) + '" style="fill:' + c + '">' + t.name + '</text>';
        if (!t.data.length) return;
        let d = 'M' + x(0) + ' ' + y(t.data[0]);
        for (let i = 1; i < t.data.length; i++) { const a = y(t.data[i - 1]), b = y(t.data[i]), m = (x(i - 1) + x(i)) / 2; d += 'C' + m + ' ' + a + ' ' + m + ' ' + b + ' ' + x(i) + ' ' + b }
        const end = t.data.length - 1;
        g += '<path d="' + d + '" stroke="' + c + '" stroke-width="2" fill="none"/><circle cx="' + x(end) + '" cy="' + y(t.data[end]) + '" r="3.5" fill="' + c + '"/>';
    });
    const span = Math.round(.5 / dt);
    g += '<path d="M' + x(0) + ' ' + (H - 10) + 'H' + x(span) + '" stroke="#ddd" stroke-width="2"/><text x="' + (x(span) + 8) + '" y="' + (H - 6) + '">0.5 s</text>';
    const key = lanes ? '' : '<div class="wl-key">' + traces.map((t, n) => '<span style="color:' + C[n % C.length] + '">● ' + t.name + '</span>').join('') + '</div>';
    el.innerHTML = '<svg class="wl-scope" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Waveforms">' + g + '</svg>' + key;
};
