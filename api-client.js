/* Shared frontend API client for Wavelength backend (Node.js + Express + SQLite). */
(function () {
  const listeners = new Set();

  async function request(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    let body = options.body;
    if (body && !(body instanceof FormData) && typeof body === 'object') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    const res = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers,
      body
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }
    if (!res.ok) {
      const err = new Error((data && data.error) || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  const state = {
    user: null,
    loaded: false,
    progress: null,
    assignments: [],
    faculty: null,
    questions: []
  };

  function emit() {
    for (const fn of listeners) {
      try { fn(state); } catch (e) { console.error(e); }
    }
  }

  async function loadUser() {
    try {
      const data = await request('/api/auth/me');
      state.user = data.user || null;
      if (state.user) {
        if (state.user.theme) document.documentElement.dataset.theme = state.user.theme;
        document.documentElement.classList.toggle('calm', !!state.user.calmMode);
      }
    } catch {
      state.user = null;
    }
    state.loaded = true;
    emit();
    return state.user;
  }

  async function refreshAppData() {
    const jobs = [
      request('/api/assignments')
        .then((d) => { state.assignments = d.assignments || []; })
        .catch(() => { state.assignments = []; })
    ];

    if (state.user) {
      jobs.push(
        request('/api/progress')
          .then((d) => { state.progress = d; })
          .catch(() => { state.progress = null; }),
        request(state.user.role === 'faculty' ? '/api/questions?all=1' : '/api/questions')
          .then((d) => { state.questions = d.questions || []; })
          .catch(() => { state.questions = []; })
      );
      if (state.user.role === 'faculty') {
        jobs.push(
          request('/api/faculty/submissions')
            .then((d) => { state.faculty = d; })
            .catch(() => { state.faculty = null; })
        );
      } else {
        state.faculty = null;
      }
    } else {
      state.progress = null;
      state.faculty = null;
      state.questions = [];
    }

    await Promise.all(jobs);
    emit();
    return state;
  }

  const ready = (async () => {
    await loadUser();
    await refreshAppData();
    return state;
  })();

  window.wlApi = {
    state,
    ready,
    request,
    get: (url) => request(url),
    post: (url, body) => request(url, { method: 'POST', body }),
    put: (url, body) => request(url, { method: 'PUT', body }),
    patch: (url, body) => request(url, { method: 'PATCH', body }),
    del: (url) => request(url, { method: 'DELETE' }),
    upload: (url, formData) => request(url, { method: 'POST', body: formData }),
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    setUser: (u) => { state.user = u || null; emit(); },
    loadUser,
    refreshAppData
  };
})();

