/* Accounts, Settings, Help, Questions, About — connected to Wavelength backend API. */
(function () {
    const $ = s => document.querySelector(s);
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const api = () => window.wlApi;
    const current = () => api()?.state?.user || null;
    const mem = {};
    const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return mem[k] ?? d } };
    const write = (k, v) => { mem[k] = v; try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } };

    /* ---------- top bar ---------- */
    function chip() {
        const box = $('.topbar .user'), u = current();
        if (!box) return;
        if (!u) { box.innerHTML = '<button class="btn light small" data-go="login">Log in</button><button class="btn small" data-go="signup">Sign up</button>'; return }
        const initials = (u.name || u.email).split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
        const roleBadge = u.role === 'faculty' ? '<span class="badge">Faculty</span>' : '';
        box.innerHTML = roleBadge + '<span>' + esc(u.name) + '</span><button class="avatar" data-go="settings" aria-label="Account settings">' + esc(initials) + '</button><button class="btn light small" id="a-out">Log out</button>';
        $('#a-out').onclick = async () => {
            try { await api().post('/api/auth/logout') } catch (e) { }
            api().setUser(null);
            await api().refreshAppData();
            window.wlSyncState?.();
            chip(); go('home');
        };
    }
    document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go) });

    /* ---------- forms ---------- */
    const field = (id, label, type, auto, value = '') => '<label>' + label + '<input class="field" id="' + id + '" type="' + type + '" autocomplete="' + auto + '" value="' + esc(value) + '"></label>';
    const msg = (text, ok) => { const m = $('#a-msg'); if (m) { m.textContent = text; m.className = ok ? 'a-ok' : 'a-err' } };
    const onEnter = (form, fn) => { const f = $(form); if (!f) return; f.onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); fn() } }; const btn = f.querySelector('[data-submit]'); if (btn) btn.onclick = fn };
    const note = '<p class="muted a-note">Accounts and progress are stored securely in the Wavelength SQLite backend.</p>';
    const demoHint = '<p class="muted a-note">Demo accounts: <b>ananya@wavelength.edu</b> / <code>student123</code> (student) · <b>faculty@wavelength.edu</b> / <code>faculty123</code> (faculty)</p>';
    const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

    async function afterAuth(user) {
        api().setUser(user);
        if (user?.theme) { document.documentElement.dataset.theme = user.theme; write('wl-theme', user.theme) }
        calmMode();
        await api().refreshAppData();
        window.wlSyncState?.();
        chip();
        go('home');
    }

    function login() {
        app.innerHTML = header('Log in', 'Welcome back.') + '<section class="card section a-box" id="a-form">' + field('a-email', 'Email', 'email', 'username') + field('a-pass', 'Password', 'password', 'current-password') + '<label class="a-check"><input type="checkbox" id="a-keep" checked> Keep me logged in</label><p id="a-msg" role="alert"></p><button class="btn" data-submit>Log in</button><p><button class="text-btn" data-go="forgot">Forgot password?</button> · <button class="text-btn" data-go="signup">Create an account</button></p>' + demoHint + note + '</section>';
        onEnter('#a-form', async () => {
            const email = $('#a-email').value.trim().toLowerCase(), password = $('#a-pass').value;
            if (!email || !password) return msg('Enter your email and password.');
            try {
                const data = await api().post('/api/auth/login', { email, password, keepLoggedIn: $('#a-keep').checked });
                await afterAuth(data.user);
            } catch (err) { msg(err.message) }
        });
    }
    function signup() {
        app.innerHTML = header('Sign up', 'Create your learning account.') + '<section class="card section a-box" id="a-form">' + field('a-name', 'Full name', 'text', 'name') + field('a-email', 'Email', 'email', 'email') + field('a-pass', 'Password (8 characters or more)', 'password', 'new-password') + field('a-pass2', 'Confirm password', 'password', 'new-password') + '<p id="a-msg" role="alert"></p><button class="btn" data-submit>Create account</button><p>Already registered? <button class="text-btn" data-go="login">Log in</button></p>' + note + '</section>';
        onEnter('#a-form', async () => {
            const name = $('#a-name').value.trim(), email = $('#a-email').value.trim().toLowerCase(), password = $('#a-pass').value;
            if (!name) return msg('Enter your name.');
            if (!validEmail(email)) return msg('Enter a valid email address.');
            if (password.length < 8) return msg('Use at least 8 characters.');
            if (password !== $('#a-pass2').value) return msg('The passwords don’t match.');
            try {
                const data = await api().post('/api/auth/signup', { name, email, password, keepLoggedIn: true });
                await afterAuth(data.user);
            } catch (err) { msg(err.message) }
        });
    }
    function forgot() {
        app.innerHTML = header('Forgot password', 'Generate a reset token to set a new password.') +
            '<section class="card section a-box" id="a-form">' + field('a-email', 'Email', 'email', 'username') + '<button class="btn" data-submit>Generate reset token</button></section>' +
            '<section class="card section a-box" id="a-reset" style="display:none"><h3>Set a new password</h3>' + field('a-token', 'Reset token', 'text', 'off') + field('a-newpass', 'New password (8+ chars)', 'password', 'new-password') + '<button class="btn" data-submit>Reset password</button></section>' +
            '<p id="a-msg" role="alert"></p>' + note;
        onEnter('#a-form', async () => {
            const email = $('#a-email').value.trim().toLowerCase();
            if (!validEmail(email)) return msg('Enter a valid email address.');
            try {
                const data = await api().post('/api/auth/forgot', { email });
                $('#a-reset').style.display = 'block';
                if (data.resetToken) { $('#a-token').value = data.resetToken; msg('Dev mode token generated and filled below. Set a new password.', true) }
                else msg(data.message, true);
            } catch (err) { msg(err.message) }
        });
        onEnter('#a-reset', async () => {
            try {
                const data = await api().post('/api/auth/reset', { token: $('#a-token').value.trim(), newPassword: $('#a-newpass').value });
                msg(data.message, true); setTimeout(() => go('login'), 800);
            } catch (err) { msg(err.message) }
        });
    }
    function settings() {
        const u = current(), dark = document.documentElement.dataset.theme === 'dark', calm = u ? !!u.calmMode : !!read('wl-calm', false);
        app.innerHTML = header('Settings', 'Appearance, account and data.') +
            '<section class="card section a-box"><h3>Appearance</h3><div class="row-actions"><button class="btn' + (dark ? ' light' : '') + '" id="s-light">☀ Light</button><button class="btn' + (dark ? '' : ' light') + '" id="s-dark">☾ Dark</button></div><label class="a-check"><input type="checkbox" id="s-calm"' + (calm ? ' checked' : '') + '> Reduce animations</label></section>' +
            (u ? '<section class="card section a-box" id="a-profile"><h3>Profile</h3><p class="muted">' + esc(u.email) + ' · ' + esc(u.role) + '</p>' + field('s-name', 'Name', 'text', 'name', u.name) + '<button class="btn" data-submit>Save name</button></section><section class="card section a-box" id="a-password"><h3>Change password</h3>' + field('s-old', 'Current password', 'password', 'current-password') + field('s-new', 'New password', 'password', 'new-password') + '<button class="btn" data-submit>Change password</button></section>' : '<section class="card section a-box"><h3>Account</h3><p>Log in to edit your profile and sync settings across devices.</p><button class="btn" data-go="login">Log in</button></section>') +
            '<section class="card section a-box"><h3>Data</h3><div class="row-actions"><button class="btn orange" id="s-reset">Reset learning progress</button>' + (u ? '<button class="btn orange" id="s-delete">Delete account</button>' : '') + '</div></section><p id="a-msg" role="alert"></p>';
        const theme = async m => {
            $('.cl-settings [data-th="' + m + '"]')?.click();
            if (u) { try { const s = await api().put('/api/settings', { theme: m }); u.theme = s.theme } catch (e) { } }
            settings();
        };
        $('#s-light').onclick = () => theme('light');
        $('#s-dark').onclick = () => theme('dark');
        $('#s-calm').onchange = async e => {
            const v = e.target.checked; write('wl-calm', v);
            if (u) { try { const s = await api().put('/api/settings', { calmMode: v }); u.calmMode = s.calmMode } catch (err) { msg(err.message) } }
            calmMode();
        };
        const twice = (id, fn) => { const b = $(id); if (!b) return; b.onclick = () => { if (b.dataset.armed) return fn(); b.dataset.armed = 1; b.textContent = 'Click again to confirm' } };
        twice('#s-reset', async () => {
            if (!u) { return msg('Log in first to reset your saved progress.') }
            try {
                await api().del('/api/progress');
                await api().refreshAppData();
                window.wlSyncState?.();
                msg('Learning progress reset.', true);
            } catch (err) { msg(err.message) }
        });
        twice('#s-delete', async () => {
            try {
                await api().del('/api/auth/account');
                api().setUser(null);
                await api().refreshAppData();
                window.wlSyncState?.();
                chip(); go('home');
            } catch (err) { msg(err.message) }
        });
        if (!u) return;
        onEnter('#a-profile', async () => {
            const name = $('#s-name').value.trim(); if (!name) return msg('Enter your name.');
            try { const data = await api().patch('/api/auth/profile', { name }); api().setUser(data.user); chip(); msg('Name saved.', true) } catch (err) { msg(err.message) }
        });
        onEnter('#a-password', async () => {
            try {
                await api().post('/api/auth/password', { oldPassword: $('#s-old').value, newPassword: $('#s-new').value });
                $('#s-old').value = $('#s-new').value = ''; msg('Password changed.', true);
            } catch (err) { msg(err.message) }
        });
    }
    const faq = (list) => list.map(([q, a]) => '<details class="card a-faq"><summary>' + q + '</summary><p>' + a + '</p></details>').join('');
    function help() {
        app.innerHTML = header('Help', 'How to use each part of the studio.') + faq([
            ['Getting started', 'Use the menu on the left. Learning paths lists topics, Continue learning opens your lesson, and Assignments shows your work.'],
            ['Electronics workbench', 'Open Component Workbench. Pick a part, then click two dots to place it. Use Select to flip switches and change values.'],
            ['VLSI workbench', 'Open the VLSI tab. Choose an example or New circuit. Click a component to add it, drag to move it, and click two square pins to wire them. Red means 1 and blue means 0.'],
            ['Embedded/IoT workbench', 'Open the Embedded/IoT tab. Choose an example or add parts, click a part pin and then a board pin, and press Run. The sketch runs a subset of Arduino C.'],
            ['Dark and light mode', 'Use the buttons at the bottom of the menu or on the Settings page. When logged in, preferences sync to the server.'],
            ['Where is my data saved?', 'When logged in, your account, progress, submissions, uploaded files, questions, and workbench projects are stored in the SQLite database on the server.']
        ]) + '<p>Still stuck? <button class="text-btn" data-go="questions">Ask a question</button></p>';
    }
    function questions() {
        const u = current(), mine = u ? (api().state.questions || []) : read('wl-questions', []);
        app.innerHTML = header('Questions', 'Common questions, and your list saved to the backend.') + faq([
            ['Do I need an account?', 'You can browse without one, and log in to save progress, submit assignments, ask questions, and sync workbench projects.'],
            ['Is my data sent anywhere?', 'Data is sent only to your own Wavelength Express + SQLite backend running locally.'],
            ['Why is a wire red or blue?', 'In the VLSI view, red carries logic 1 and blue carries logic 0.'],
            ['Can this replace Vivado or LTspice?', 'No. It is a learning simulator with ideal parts. Check real designs in your course tools.']
        ]) + '<section class="card section a-box" id="a-ask" style="margin-top:16px"><h3>' + (u && u.role === 'faculty' ? 'Student questions' : 'My questions') + '</h3><p class="muted">' + (u ? 'Saved in SQLite and visible to faculty for replies.' : 'Log in to send questions to faculty, or keep a local draft here.') + '</p><label>Question<input class="field" id="q-text" maxlength="500"></label><button class="btn" data-submit>Save question</button><p id="a-msg" role="alert"></p><ul style="padding-left:18px">' + mine.map((q, i) => {
            const text = typeof q === 'string' ? q : q.text;
            const answer = typeof q === 'object' && q.answer ? q.answer : '';
            const author = typeof q === 'object' && q.authorName ? '<small class="muted"> — ' + esc(q.authorName) + '</small>' : '';
            const id = typeof q === 'object' ? q.id : i;
            const replyForm = u && u.role === 'faculty' && typeof q === 'object' ? '<div class="row-actions" style="margin-top:6px"><input class="field" data-ans-input="' + id + '" placeholder="Write reply..." value="' + esc(answer) + '"><button class="btn light small" data-ans="' + id + '">Reply</button></div>' : '';
            return '<li style="margin:10px 0">' + esc(text) + author + (answer && !(u && u.role === 'faculty') ? '<div class="callout" style="margin:6px 0;padding:8px 10px;font-size:12px"><b>Faculty reply:</b> ' + esc(answer) + '</div>' : '') + replyForm + ' <button class="text-btn" data-del="' + id + '">Remove</button></li>';
        }).join('') + '</ul></section>';
        onEnter('#a-ask', async () => {
            const t = $('#q-text').value.trim(); if (!t) return;
            if (u) {
                try { await api().post('/api/questions', { text: t }); await api().refreshAppData(); questions() } catch (err) { msg(err.message) }
            } else {
                write('wl-questions', [...mine, t]); questions();
            }
        });
        document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
            if (u) { try { await api().del('/api/questions/' + b.dataset.del); await api().refreshAppData(); questions() } catch (err) { msg(err.message) } }
            else { mine.splice(+b.dataset.del, 1); write('wl-questions', mine); questions() }
        });
        document.querySelectorAll('[data-ans]').forEach(b => b.onclick = async () => {
            const id = b.dataset.ans, inp = document.querySelector('[data-ans-input="' + id + '"]');
            if (!inp || !inp.value.trim()) return;
            try { await api().post('/api/questions/' + id + '/answer', { answer: inp.value.trim() }); await api().refreshAppData(); questions() } catch (err) { msg(err.message) }
        });
    }
    function about() {
        app.innerHTML = header('About and privacy', 'Wavelength is a learning studio for ECE students.') + '<section class="card section a-box"><h3>About</h3><p>Lessons, assignments, a portfolio and live workbenches for electronics, embedded/IoT and VLSI backed by Node.js, Express, and SQLite.</p><h3>Privacy</h3><p>Accounts use salted scrypt password hashes and HTTP-only session cookies. Uploaded assignment files are stored privately on disk and served only to their owner and faculty.</p><h3>Terms</h3><p>For learning only. Simulations use ideal parts, so check values against datasheets before building hardware.</p></section>';
    }

    const PAGES = { login: ['Log in', login], signup: ['Sign up', signup], forgot: ['Forgot password', forgot], settings: ['Settings', settings], help: ['Help', help], questions: ['Questions', questions], about: ['About', about] };
    for (const [k, [n]] of Object.entries(PAGES)) labels[k] = n;
    for (const [k, icon] of [['settings', '⚙'], ['help', '?'], ['questions', '✉']]) { const b = document.createElement('button'); b.dataset.page = k; b.innerHTML = '<span class="ico">' + icon + '</span>' + labels[k]; $('#nav').appendChild(b) }
    const prev = window.render; window.render = function () { return PAGES[page] ? PAGES[page][1]() : prev() };
    const foot = document.createElement('footer'); foot.className = 'a-foot'; foot.innerHTML = '<span>© 2027 Wavelength</span><button class="text-btn" data-go="settings">Settings</button><button class="text-btn" data-go="help">Help</button><button class="text-btn" data-go="questions">Questions</button><button class="text-btn" data-go="about">About and privacy</button>';
    $('.main').appendChild(foot);
    const calmMode = () => { const u = current(); const on = u ? !!u.calmMode : !!read('wl-calm', false); document.documentElement.classList.toggle('calm', on) };
    calmMode(); chip();
    api()?.ready.then(() => { calmMode(); chip() });
    api()?.onChange(() => { calmMode(); chip() });
})();
