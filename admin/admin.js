/* Moni Natural — Admin dashboard (vanilla JS + supabase-js). */
(function () {
    'use strict';

    const cfg = window.MONI_CONFIG || {};
    const BUCKET = 'product-images';
    const MAX_UPLOAD = 5 * 1024 * 1024;       // limit enforced by the storage bucket
    const MAX_ORIGINAL = 25 * 1024 * 1024;    // biggest photo we accept before resizing
    const MAX_DIMENSION = 1600;
    const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    const CATS = [['skin', 'Skin Care'], ['hair', 'Hair Care'], ['body', 'Body Care'], ['baby', 'Baby Care']];
    const CAT_NAME = Object.fromEntries(CATS);
    const COLLECTION_CATS = ['skin', 'hair', 'body'];

    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const cssUrl = (u) => String(u || '').replace(/["'\\()\s<>]/g, (m) => encodeURIComponent(m));
    const money = (n) => (Math.round(Number(n) * 100) / 100) + ' LE';
    const oldPrice = (price, d) => (d > 0 ? Math.round(price / (1 - d / 100)) : null);
    const sizeNum = (label) => { let n = parseInt(String(label).replace(/[^0-9]/g, '')); if (isNaN(n)) return Infinity; if (String(label).includes('لتر')) n *= 1000; return n; };

    let sb = null;
    const state = { user: null, products: [], subs: [], view: 'overview', q: '', cat: 'all', status: 'all' };

    /* ------------------------------------------------------------------ helpers */
    function showScreen(id) {
        ['view-boot', 'view-config', 'view-login', 'view-reset', 'view-app'].forEach((v) => { $('#' + v).hidden = v !== id; });
    }
    function bootMessage(msg, retry) {
        showScreen('view-boot');
        $('#boot-message').textContent = msg;
        $('#view-boot .spinner').hidden = !!retry;
        const b = $('#boot-retry'); b.hidden = !retry; b.onclick = retry || null;
    }
    function toast(msg, type = 'success', ms = 3800) {
        const t = document.createElement('div');
        t.className = 'toast ' + type; t.setAttribute('role', type === 'error' ? 'alert' : 'status');
        const span = document.createElement('span'); span.textContent = msg; t.appendChild(span);
        $('#toasts').appendChild(t);
        setTimeout(() => t.remove(), type === 'error' ? Math.max(ms, 6000) : ms);
    }
    function withTimeout(promise, ms = 30000) {
        let timer;
        return Promise.race([
            promise,
            new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('TIMEOUT')), ms); })
        ]).finally(() => clearTimeout(timer));
    }
    function errorText(err) {
        if (!err) return 'Something went wrong. Please try again.';
        const msg = String(err.message || err.msg || err.error_description || err.error || err || '');
        if (msg === 'TIMEOUT') return 'The server is taking too long to answer. Check your internet connection, then refresh the page to see whether the change was saved.';
        if (!navigator.onLine || /Failed to fetch|NetworkError|Load failed|network error|fetch failed/i.test(msg)) return "Can't reach the server. Check your internet connection and try again.";
        if (err.code === 'PGRST301' || err.code === 'PGRST303' || /JWT expired|invalid JWT|jwt malformed|refresh token/i.test(msg)) return 'SESSION';
        if (err.code === '42501' || /row-level security|permission denied|Unauthorized/i.test(msg)) return "Your account doesn't have permission to do this.";
        if (err.code === '23505') return 'An item with the same identifier already exists.';
        if (/Invalid login credentials/i.test(msg)) return 'Wrong email or password.';
        if (/Email not confirmed/i.test(msg)) return 'This email address has not been confirmed yet.';
        if (/rate limit|too many/i.test(msg)) return 'Too many attempts. Please wait a minute and try again.';
        if (/maximum allowed size|too large|Payload too large/i.test(msg)) return 'The photo is too large (maximum 5 MB).';
        if (/mime type/i.test(msg)) return 'This file type is not allowed. Please use a JPG, PNG, WebP or GIF photo.';
        return msg || 'Something went wrong. Please try again.';
    }
    /** Returns a user-friendly message; handles an expired session by going back to login. */
    function handleError(err) {
        console.error(err);
        const m = errorText(err);
        if (m === 'SESSION') { sessionExpired(); return 'Your session has expired. Please sign in again.'; }
        return m;
    }
    function setLoading(btn, loading, text) {
        if (loading) {
            btn._html = btn.innerHTML; btn.disabled = true;
            btn.innerHTML = '<span class="spinner"></span>' + esc(text || 'Please wait…');
        } else if (btn._html != null) { btn.innerHTML = btn._html; btn._html = null; btn.disabled = false; }
    }
    function alertBox(el, msg) { el.textContent = msg || ''; el.hidden = !msg; }
    function sortProducts() {
        state.products.sort((a, b) => (a.sort_order - b.sort_order) || String(a.created_at).localeCompare(String(b.created_at)));
    }
    function sortSubs() {
        state.subs.sort((a, b) => a.category.localeCompare(b.category) || (a.sort_order - b.sort_order) || a.name.localeCompare(b.name));
    }
    function storagePublicBase() { return cfg.SUPABASE_URL.replace(/\/+$/, '') + '/storage/v1/object/public/' + BUCKET + '/'; }
    function storagePathOf(url) { const base = storagePublicBase(); return url && url.startsWith(base) ? decodeURIComponent(url.slice(base.length)) : null; }
    /** Delete an uploaded photo if nothing else uses it any more (never touches the original site images). */
    async function cleanupImage(url) {
        const path = storagePathOf(url); if (!path) return;
        const used = state.products.some((p) => p.image_url === url) || state.subs.some((s) => s.image_url === url);
        if (used) return;
        try { await sb.storage.from(BUCKET).remove([path]); } catch (e) { console.warn('Could not delete old photo', e); }
    }
    function jwtRole(key) {
        try { return JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch { return null; }
    }

    /* ------------------------------------------------------------------ images */
    function checkImageFile(file) {
        if (!file) return 'No file selected.';
        if (!ALLOWED_TYPES.includes(file.type)) return 'Please choose a JPG, PNG, WebP or GIF photo.';
        if (file.size > MAX_ORIGINAL) return 'This photo is too large (maximum 25 MB).';
        return null;
    }
    function loadImage(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file), img = new Image();
            img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
            img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This photo could not be read. Please try another one.')); };
            img.src = url;
        });
    }
    /** Resize big photos so uploads are fast and under the 5 MB limit. */
    async function prepareImage(file) {
        if (file.type === 'image/gif') {
            if (file.size > MAX_UPLOAD) throw new Error('GIF images must be smaller than 5 MB.');
            return file;
        }
        const img = await loadImage(file);
        const w = img.naturalWidth, h = img.naturalHeight;
        const scale = Math.min(1, MAX_DIMENSION / Math.max(w, h));
        if (scale === 1 && file.size <= MAX_UPLOAD) return file; // already fine: keep original quality
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#faf7f2'; ctx.fillRect(0, 0, canvas.width, canvas.height); // same cream as the shop's photo frame
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.86));
        if (!blob) throw new Error('This photo could not be processed. Please try another one.');
        if (blob.size > MAX_UPLOAD) throw new Error('The photo is too large even after resizing (maximum 5 MB).');
        return blob;
    }
    async function uploadImage(blob, folder) {
        const type = blob.type || 'image/jpeg';
        const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[type] || 'jpg';
        const path = folder + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
        const { error } = await withTimeout(sb.storage.from(BUCKET).upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false }), 90000);
        if (error) throw error;
        return path;
    }
    const publicUrl = (path) => sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    function setPreview(el, url, contain, isNew) {
        el.style.backgroundImage = url ? "url('" + cssUrl(url) + "')" : '';
        el.classList.toggle('has-image', !!url);
        el.classList.toggle('contain', !!contain);
        el.innerHTML = '<span>No photo</span>' + (isNew ? '<span class="tag">New — saved when you click Save</span>' : '');
    }

    /* ------------------------------------------------------------------ modals */
    const openModals = [];
    function openModal(el) { el.hidden = false; openModals.push(el); document.body.style.overflow = 'hidden'; }
    function closeModal(el) {
        el.hidden = true; const i = openModals.indexOf(el); if (i >= 0) openModals.splice(i, 1);
        if (!openModals.length) document.body.style.overflow = '';
    }
    async function requestClose(el) {
        if (el === $('#confirm-modal')) return;
        if (el._busy) return;
        if (el._isDirty && el._isDirty()) {
            const ok = await confirmDialog({ title: 'Discard changes?', text: "Your changes haven't been saved.", okText: 'Discard changes' });
            if (!ok) return;
        }
        closeModal(el);
    }
    /** Promise-based confirm dialog. If `action` is given it runs with a spinner before closing. */
    function confirmDialog({ title, text, okText = 'Delete', action }) {
        return new Promise((resolve) => {
            const m = $('#confirm-modal'), ok = $('#confirm-ok'), cancel = $('#confirm-cancel');
            $('#confirm-title').textContent = title; $('#confirm-text').textContent = text; ok.textContent = okText;
            const done = (v) => { ok.onclick = cancel.onclick = null; m._escape = null; closeModal(m); resolve(v); };
            cancel.onclick = () => { if (!m._busy) done(false); };
            m._escape = () => { if (!m._busy) done(false); };
            ok.onclick = async () => {
                if (!action) return done(true);
                if (m._busy) return;
                m._busy = true; setLoading(ok, true, 'Deleting…'); cancel.disabled = true;
                let result = false;
                try { result = await action(); } finally { m._busy = false; setLoading(ok, false); cancel.disabled = false; }
                done(result);
            };
            openModal(m); setTimeout(() => cancel.focus(), 30);
        });
    }
    document.addEventListener('click', (e) => {
        const c = e.target.closest('[data-close]');
        if (c) { const m = c.closest('.modal'); if (m) requestClose(m); }
    });
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !openModals.length) return;
        const top = openModals[openModals.length - 1];
        if (top._escape) top._escape(); else requestClose(top);
    });
    window.addEventListener('beforeunload', (e) => {
        if (openModals.some((m) => m._isDirty && m._isDirty())) { e.preventDefault(); e.returnValue = ''; }
    });

    /* ------------------------------------------------------------------ auth */
    let forgotMode = false;
    function showLogin(msg, kind = 'error') {
        openModals.slice().forEach(closeModal);
        state.user = null;
        showScreen('view-login');
        alertBox($('#login-error'), kind === 'error' ? msg : '');
        alertBox($('#login-info'), kind === 'info' ? msg : '');
        setForgotMode(false);
        setTimeout(() => $('#login-email').focus(), 50);
    }
    function setForgotMode(on) {
        forgotMode = on;
        $('#login-password-field').hidden = on;
        $('#login-submit').textContent = on ? 'Send reset link' : 'Sign in';
        $('#forgot-toggle').textContent = on ? 'Back to sign in' : 'Forgot your password?';
        $('#view-login h1').textContent = on ? 'Reset password' : 'Admin sign in';
    }
    let expiredShown = false;
    function sessionExpired() {
        if (expiredShown) return; expiredShown = true;
        sb.auth.signOut({ scope: 'local' }).catch(() => { });
        showLogin('Your session has expired. Please sign in again.');
    }

    $('#forgot-toggle').addEventListener('click', () => { alertBox($('#login-error')); alertBox($('#login-info')); setForgotMode(!forgotMode); });

    $('#login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('#login-submit'); if (btn.disabled) return;
        const email = $('#login-email').value.trim(), password = $('#login-password').value;
        alertBox($('#login-error')); alertBox($('#login-info'));
        if (!/^\S+@\S+\.\S+$/.test(email)) return alertBox($('#login-error'), 'Please enter a valid email address.');
        if (forgotMode) {
            setLoading(btn, true, 'Sending…');
            try {
                const { error } = await withTimeout(sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }));
                if (error) throw error;
                alertBox($('#login-info'), "If this email belongs to an admin account, a reset link is on its way. Check your inbox (and spam folder).");
            } catch (err) { alertBox($('#login-error'), handleError(err)); } finally { setLoading(btn, false); }
            return;
        }
        if (!password) return alertBox($('#login-error'), 'Please enter your password.');
        setLoading(btn, true, 'Signing in…');
        try {
            const { data, error } = await withTimeout(sb.auth.signInWithPassword({ email, password }));
            if (error) throw error;
            $('#login-password').value = '';
            expiredShown = false;
            await enterApp(data.user);
        } catch (err) { alertBox($('#login-error'), handleError(err)); } finally { setLoading(btn, false); }
    });

    $('#reset-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('#reset-submit'); if (btn.disabled) return;
        const p1 = $('#reset-password').value, p2 = $('#reset-password2').value;
        if (p1.length < 8) return alertBox($('#reset-error'), 'The password must be at least 8 characters.');
        if (p1 !== p2) return alertBox($('#reset-error'), "The two passwords don't match.");
        alertBox($('#reset-error'));
        setLoading(btn, true, 'Saving…');
        try {
            const { data, error } = await withTimeout(sb.auth.updateUser({ password: p1 }));
            if (error) throw error;
            $('#reset-password').value = $('#reset-password2').value = '';
            toast('Your password has been changed.');
            await enterApp(data.user);
        } catch (err) { alertBox($('#reset-error'), handleError(err)); } finally { setLoading(btn, false); }
    });

    $('#logout-btn').addEventListener('click', async () => {
        if (openModals.some((m) => m._isDirty && m._isDirty()) && !(await confirmDialog({ title: 'Log out?', text: 'You have unsaved changes that will be lost.', okText: 'Log out' }))) return;
        try { await sb.auth.signOut(); } catch (e) { await sb.auth.signOut({ scope: 'local' }).catch(() => { }); }
        showLogin('You have been logged out.', 'info');
    });

    async function enterApp(user) {
        bootMessage('Checking your access…');
        try {
            const { data, error } = await withTimeout(sb.rpc('is_admin'));
            if (error) throw error;
            if (data !== true) {
                await sb.auth.signOut().catch(() => { });
                return showLogin('This account is not an administrator of Moni Natural.');
            }
        } catch (err) {
            const m = handleError(err); if (m.startsWith('Your session')) return;
            return bootMessage(m, () => enterApp(user));
        }
        state.user = user;
        $('#user-email').textContent = user && user.email ? user.email : '';
        bootMessage('Loading products…');
        try { await loadData(); } catch (err) {
            const m = handleError(err); if (m.startsWith('Your session')) return;
            return bootMessage(m, () => enterApp(user));
        }
        showScreen('view-app');
        const fromHash = (location.hash || '').replace('#', '');
        setView(['overview', 'products', 'collections'].includes(fromHash) ? fromHash : 'overview');
    }

    async function loadData() {
        const [p, s] = await Promise.all([
            withTimeout(sb.from('products').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true })),
            withTimeout(sb.from('subcategories').select('*').order('category', { ascending: true }).order('sort_order', { ascending: true }))
        ]);
        if (p.error) throw p.error;
        if (s.error) throw s.error;
        state.products = p.data || []; state.subs = s.data || [];
        sortProducts(); sortSubs();
        renderAll();
    }

    /* ------------------------------------------------------------------ views */
    function setView(v) {
        state.view = v;
        $$('.view').forEach((s) => { s.hidden = s.id !== 'section-' + v; });
        $$('.nav-item[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === v));
        history.replaceState(null, '', '#' + v);
        window.scrollTo(0, 0);
    }
    $$('.nav-item[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
    document.addEventListener('click', (e) => { if (e.target.closest('[data-action="new-product"]')) openProductEditor(null); });

    function renderAll() { renderOverview(); renderChips(); renderProductList(); renderCollections(); }

    function goToProducts(cat = 'all', status = 'all') {
        state.cat = cat; state.status = status; state.q = '';
        $('#search').value = ''; $('#status-filter').value = status;
        renderChips(); renderProductList(); setView('products');
    }

    function renderOverview() {
        const P = state.products;
        const stats = [
            ['Total products', P.length, () => goToProducts()],
            ['Visible in shop', P.filter((p) => p.is_active).length, () => goToProducts('all', 'active')],
            ['Hidden', P.filter((p) => !p.is_active).length, () => goToProducts('all', 'inactive')],
            ['Best Sellers', P.filter((p) => p.is_best_seller).length, () => goToProducts('best')]
        ];
        const box = $('#stats'); box.innerHTML = '';
        stats.forEach(([label, n, fn]) => {
            const b = document.createElement('button'); b.className = 'stat';
            b.innerHTML = '<div class="stat-label">' + esc(label) + '</div><div class="stat-value">' + n + '</div>';
            b.onclick = fn; box.appendChild(b);
        });
        const cb = $('#cat-breakdown'); cb.innerHTML = '';
        const tiles = CATS.map(([k, name]) => [k, name, P.filter((p) => p.category === k).length]);
        const none = P.filter((p) => !p.category).length;
        if (none) tiles.push(['none', 'Best Sellers only (no category)', none]);
        tiles.forEach(([k, name, n]) => {
            const b = document.createElement('button'); b.className = 'cat-tile';
            b.innerHTML = '<span>' + esc(name) + '</span><b>' + n + '</b>';
            b.onclick = () => goToProducts(k); cb.appendChild(b);
        });
    }

    function categoryFilters() {
        const P = state.products;
        const list = [['all', 'All', P.length]].concat(CATS.map(([k, n]) => [k, n, P.filter((p) => p.category === k).length]));
        list.push(['best', '★ Best Sellers', P.filter((p) => p.is_best_seller).length]);
        const none = P.filter((p) => !p.category).length;
        if (none || state.cat === 'none') list.push(['none', 'No category', none]);
        return list;
    }
    function renderChips() {
        const box = $('#category-chips'); box.innerHTML = '';
        categoryFilters().forEach(([k, name, n]) => {
            const b = document.createElement('button'); b.type = 'button';
            b.className = 'chip' + (state.cat === k ? ' active' : '');
            b.innerHTML = esc(name) + '<span class="n">' + n + '</span>';
            b.onclick = () => { state.cat = k; renderChips(); renderProductList(); };
            box.appendChild(b);
        });
    }
    const subName = (id) => { const s = state.subs.find((x) => x.id === id); return s ? s.name : id; };
    function filteredProducts() {
        const q = state.q.trim().toLowerCase();
        return state.products.filter((p) => {
            if (state.cat === 'best' ? !p.is_best_seller : state.cat === 'none' ? !!p.category : state.cat !== 'all' && p.category !== state.cat) return false;
            if (state.status === 'active' && !p.is_active) return false;
            if (state.status === 'inactive' && p.is_active) return false;
            if (!q) return true;
            const hay = [p.name, p.description, CAT_NAME[p.category] || ''].concat((p.subcategory_ids || []).map(subName)).join(' ').toLowerCase();
            return hay.includes(q);
        });
    }
    function priceSummary(p) {
        const sizes = Array.isArray(p.sizes) ? p.sizes : [];
        if (sizes.length) {
            const prices = sizes.map((s) => Number(s.price));
            const lo = Math.min(...prices), hi = Math.max(...prices);
            return { main: lo === hi ? money(lo) : (Math.round(lo * 100) / 100) + ' – ' + money(hi), sub: sizes.length + (sizes.length === 1 ? ' size' : ' sizes') };
        }
        return { main: p.price == null ? '—' : money(p.price), sub: 'One price' };
    }
    function renderProductList() {
        const list = $('#product-list'), items = filteredProducts();
        $('#result-count').textContent = state.products.length ? 'Showing ' + items.length + ' of ' + state.products.length + ' products' : '';
        if (!state.products.length) {
            list.innerHTML = '<div class="empty"><h4>No products yet</h4><p>Add your first product and it will appear in the shop right away.</p><button class="btn btn-primary" data-action="new-product">Add new product</button></div>';
            return;
        }
        if (!items.length) {
            list.innerHTML = '<div class="empty"><h4>Nothing found</h4><p>No products match your search or filters.</p><button class="btn btn-outline" id="clear-filters">Clear filters</button></div>';
            $('#clear-filters').onclick = () => goToProducts();
            return;
        }
        list.innerHTML = items.map((p) => {
            const pr = priceSummary(p);
            const where = p.category ? CAT_NAME[p.category] + ((p.subcategory_ids || []).length ? ' · ' + p.subcategory_ids.map(subName).join(', ') : '') : 'Best Sellers only';
            return '<div class="p-row' + (p.is_active ? '' : ' inactive') + '" data-id="' + esc(p.id) + '">' +
                '<div class="p-thumb' + (p.image_contain ? ' contain' : '') + '" style="' + (p.image_url ? "background-image:url('" + cssUrl(p.image_url) + "')" : '') + '">' + (p.image_url ? '' : 'No photo') + '</div>' +
                '<div class="p-main"><div class="p-name" dir="auto">' + esc(p.name) + '</div>' +
                '<div class="p-meta" dir="auto">' + esc(where) + '</div>' +
                '<div class="p-badges">' + (p.is_active ? '<span class="badge badge-on">Visible</span>' : '<span class="badge badge-off">Hidden</span>') +
                (p.is_best_seller ? '<span class="badge badge-star">★ Best Seller</span>' : '') + '</div></div>' +
                '<div class="p-price">' + esc(pr.main) + '<small>' + esc(pr.sub) + '</small></div>' +
                '<div class="p-actions"><button class="btn btn-outline btn-sm" data-edit>Edit</button><button class="btn btn-danger-ghost btn-sm" data-delete>Delete</button></div>' +
                '</div>';
        }).join('');
    }
    $('#product-list').addEventListener('click', (e) => {
        const row = e.target.closest('.p-row'); if (!row) return;
        const p = state.products.find((x) => x.id === row.dataset.id); if (!p) return;
        if (e.target.closest('[data-edit]')) openProductEditor(p);
        else if (e.target.closest('[data-delete]')) deleteProduct(p);
    });
    $('#search').addEventListener('input', (e) => { state.q = e.target.value; renderProductList(); });
    $('#status-filter').addEventListener('change', (e) => { state.status = e.target.value; renderProductList(); });

    function renderCollections() {
        const box = $('#collections-list');
        box.innerHTML = COLLECTION_CATS.map((cat) => {
            const subs = state.subs.filter((s) => s.category === cat);
            const cards = subs.map((s) => {
                const n = state.products.filter((p) => p.category === cat && (p.subcategory_ids || []).includes(s.id)).length;
                return '<button class="col-card" data-sub="' + esc(s.id) + '"><div class="col-img" style="' + (s.image_url ? "background-image:url('" + cssUrl(s.image_url) + "')" : '') + '"></div>' +
                    '<div class="col-body"><b dir="auto">' + esc(s.name) + '</b><small>' + n + (n === 1 ? ' product' : ' products') + '</small> ' +
                    (s.is_active ? '' : '<span class="badge badge-off">Hidden</span>') + '</div></button>';
            }).join('');
            return '<div class="col-group"><div class="col-group-head"><h3>' + CAT_NAME[cat] + '</h3>' +
                '<button class="btn btn-outline btn-sm" data-new-sub="' + cat + '"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Add collection</button></div>' +
                (cards ? '<div class="col-grid">' + cards + '</div>' : '<div class="empty"><p>No collections yet.</p></div>') + '</div>';
        }).join('');
    }
    $('#collections-list').addEventListener('click', (e) => {
        const card = e.target.closest('[data-sub]');
        if (card) return openCollectionEditor(state.subs.find((s) => s.id === card.dataset.sub));
        const add = e.target.closest('[data-new-sub]');
        if (add) openCollectionEditor(null, add.dataset.newSub);
    });

    /* ------------------------------------------------------------------ product editor */
    const pm = $('#product-modal');
    let ed = null; // editor state

    function addSizeRow(label = '', price = '') {
        const row = document.createElement('div'); row.className = 'sizes-row';
        row.innerHTML = '<input type="text" class="sz-label" dir="auto" placeholder="250 مل" aria-label="Size">' +
            '<input type="number" class="sz-price" min="0" step="0.01" inputmode="decimal" placeholder="0" aria-label="Price">' +
            '<button type="button" class="icon-btn" aria-label="Remove size" title="Remove size"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>';
        row.querySelector('.sz-label').value = label; row.querySelector('.sz-price').value = price;
        row.querySelector('button').onclick = () => { row.remove(); updatePricePreview(); };
        $('#pf-sizes').appendChild(row);
        return row;
    }
    function renderCollectionChecks(cat, selected) {
        const wrap = $('#pf-collections-wrap'), box = $('#pf-collections');
        wrap.hidden = !COLLECTION_CATS.includes(cat);
        if (wrap.hidden) { box.innerHTML = ''; return; }
        const subs = state.subs.filter((s) => s.category === cat);
        box.innerHTML = subs.length ? subs.map((s) => '<label><input type="checkbox" value="' + esc(s.id) + '"' + (selected.includes(s.id) ? ' checked' : '') + '><span dir="auto">' + esc(s.name) + '</span>' + (s.is_active ? '' : ' <small>(hidden)</small>') + '</label>').join('')
            : '<p class="hint">This category has no collections yet. Create one in the Collections page first.</p>';
    }
    function pricingMode() { const r = $('input[name="pf-pricing"]:checked'); return r ? r.value : 'single'; }
    function setPricingMode(m) {
        $$('input[name="pf-pricing"]').forEach((r) => { r.checked = r.value === m; });
        $('#pf-single-wrap').hidden = m !== 'single'; $('#pf-sizes-wrap').hidden = m !== 'sizes';
        if (m === 'sizes' && !$('#pf-sizes').children.length) addSizeRow();
        updatePricePreview();
    }
    function readSizes() {
        return $$('#pf-sizes .sizes-row').map((r) => ({ label: r.querySelector('.sz-label').value.trim(), priceRaw: r.querySelector('.sz-price').value, row: r }));
    }
    function updatePricePreview() {
        const d = parseInt($('#pf-discount').value, 10) || 0;
        let base = null;
        if (pricingMode() === 'single') { const v = parseFloat($('#pf-price').value); if (!isNaN(v)) base = v; }
        else {
            const valid = readSizes().filter((s) => s.label && s.priceRaw !== '' && !isNaN(parseFloat(s.priceRaw)));
            valid.sort((a, b) => sizeNum(a.label) - sizeNum(b.label));
            if (valid.length) base = parseFloat(valid[0].priceRaw);
        }
        const el = $('#pf-price-preview');
        if (base == null) { el.innerHTML = 'Customers will see the price here once you enter it.'; return; }
        const op = oldPrice(base, d);
        el.innerHTML = 'Customers will see: <span class="now">' + esc(money(base)) + '</span>' + (op != null ? '<span class="was">' + esc(money(op)) + '</span><span class="off">-' + d + '%</span>' : '');
    }
    function rawForm() {
        return JSON.stringify({
            name: $('#pf-name').value, description: $('#pf-description').value, category: $('#pf-category').value,
            subs: $$('#pf-collections input:checked').map((i) => i.value), mode: pricingMode(), price: $('#pf-price').value,
            sizes: readSizes().map((s) => [s.label, s.priceRaw]), discount: $('#pf-discount').value, contain: $('#pf-contain').checked,
            active: $('#pf-active').checked, best: $('#pf-bestseller').checked, order: $('#pf-order').value
        });
    }
    function clearProductErrors() {
        ['err-name', 'err-category', 'err-price', 'err-image'].forEach((id) => { $('#' + id).textContent = ''; });
        $$('#product-form .invalid').forEach((x) => x.classList.remove('invalid'));
        alertBox($('#product-form-error'));
    }

    function openProductEditor(p) {
        const isNew = !p;
        const maxOrder = state.products.reduce((m, x) => Math.max(m, x.sort_order || 0), 0);
        const src = p || {
            name: '', description: '', image_url: '', image_contain: true,
            category: CAT_NAME[state.cat] ? state.cat : 'skin', subcategory_ids: [], price: null, sizes: [],
            discount_percent: 50, is_best_seller: state.cat === 'best', is_active: true, sort_order: maxOrder + 10
        };
        ed = { product: p, file: null, previewUrl: null, removeImage: false };
        $('#product-modal-title').textContent = isNew ? 'Add new product' : 'Edit product';
        $('#pf-delete').hidden = isNew;
        $('#pf-name').value = src.name || '';
        $('#pf-description').value = src.description || '';
        $('#pf-category').value = src.category || '';
        renderCollectionChecks(src.category || '', src.subcategory_ids || []);
        $('#pf-price').value = src.price == null ? '' : src.price;
        $('#pf-sizes').innerHTML = '';
        (src.sizes || []).forEach((s) => addSizeRow(s.label, s.price));
        setPricingMode((src.sizes || []).length ? 'sizes' : 'single');
        $('#pf-discount').value = src.discount_percent == null ? 50 : src.discount_percent;
        $('#pf-contain').checked = !!src.image_contain;
        $('#pf-active').checked = !!src.is_active;
        $('#pf-bestseller').checked = !!src.is_best_seller;
        $('#pf-order').value = src.sort_order == null ? 0 : src.sort_order;
        $('#pf-image-input').value = '';
        setPreview($('#pf-image-preview'), src.image_url, src.image_contain, false);
        $('#pf-image-remove').hidden = !src.image_url;
        $('#pf-image-btn-text').textContent = src.image_url ? 'Replace photo' : 'Upload photo';
        clearProductErrors();
        updatePricePreview();
        const initial = rawForm();
        pm._isDirty = () => !!ed && (ed.file !== null || ed.removeImage || rawForm() !== initial);
        openModal(pm);
        $('#product-modal .modal-body').scrollTop = 0;
        if (isNew && window.innerWidth > 640) setTimeout(() => $('#pf-name').focus(), 50);
    }

    // Remove an error message as soon as the user edits the related field.
    const ERR_FOR = { 'pf-name': 'err-name', 'pf-category': 'err-category', 'pf-bestseller': 'err-category', 'pf-price': 'err-price', 'pf-discount': 'err-price', 'pf-order': 'err-price', 'pf-add-size': 'err-price' };
    ['input', 'change'].forEach((ev) => $('#product-form').addEventListener(ev, (e) => {
        const t = e.target; if (!t || t.type === 'file') return;
        t.classList.remove('invalid'); const f = t.closest('.field'); if (f) f.classList.remove('invalid');
        const errId = ERR_FOR[t.id] || (t.closest('#pf-collections') ? 'err-category' : t.closest('#pf-sizes') || t.name === 'pf-pricing' ? 'err-price' : null);
        if (errId) { $('#' + errId).textContent = ''; if (errId === 'err-category') $('#pf-collections').classList.remove('invalid'); }
        if (!$$('#product-form .field-error').some((x) => x.textContent)) alertBox($('#product-form-error'));
    }));
    $('#pf-category').addEventListener('change', (e) => {
        const keep = $$('#pf-collections input:checked').map((i) => i.value);
        renderCollectionChecks(e.target.value, keep.filter((id) => (state.subs.find((s) => s.id === id) || {}).category === e.target.value));
    });
    $$('input[name="pf-pricing"]').forEach((r) => r.addEventListener('change', () => setPricingMode(r.value)));
    $('#pf-add-size').addEventListener('click', () => { addSizeRow().querySelector('.sz-label').focus(); });
    ['#pf-price', '#pf-discount'].forEach((s) => $(s).addEventListener('input', updatePricePreview));
    $('#pf-sizes').addEventListener('input', updatePricePreview);
    $('#pf-contain').addEventListener('change', (e) => $('#pf-image-preview').classList.toggle('contain', e.target.checked));
    $('#pf-image-input').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0]; if (!file) return;
        const problem = checkImageFile(file);
        $('#err-image').textContent = problem || '';
        if (problem) { e.target.value = ''; return; }
        if (ed.previewUrl) URL.revokeObjectURL(ed.previewUrl);
        ed.file = file; ed.removeImage = false; ed.previewUrl = URL.createObjectURL(file);
        setPreview($('#pf-image-preview'), ed.previewUrl, $('#pf-contain').checked, true);
        $('#pf-image-remove').hidden = false; $('#pf-image-btn-text').textContent = 'Replace photo';
    });
    $('#pf-image-remove').addEventListener('click', () => {
        if (ed.previewUrl) URL.revokeObjectURL(ed.previewUrl);
        ed.file = null; ed.previewUrl = null; ed.removeImage = !!(ed.product && ed.product.image_url);
        $('#pf-image-input').value = '';
        setPreview($('#pf-image-preview'), '', false, false);
        $('#pf-image-remove').hidden = true; $('#pf-image-btn-text').textContent = 'Upload photo';
    });

    /** Validates the form; returns the row to save or null (and shows errors). */
    function collectProduct() {
        clearProductErrors();
        let firstBad = null;
        const bad = (errId, msg, el) => { $('#' + errId).textContent = msg; if (el) { (el.closest('.field') || el).classList.add('invalid'); firstBad = firstBad || el; } };
        const name = $('#pf-name').value.trim();
        if (!name) bad('err-name', 'Please enter the product name.', $('#pf-name'));
        const category = $('#pf-category').value || null;
        const subs = $$('#pf-collections input:checked').map((i) => i.value);
        const best = $('#pf-bestseller').checked;
        if (category && COLLECTION_CATS.includes(category) && !subs.length && !best) {
            bad('err-category', state.subs.some((s) => s.category === category)
                ? "Choose at least one collection — otherwise customers won't see this product."
                : 'This category has no collections yet. Create one in the Collections page first.', $('#pf-collections'));
        }
        if (!category && !best) bad('err-category', 'Without a category the product only appears in Best Sellers. Turn on "Best Seller" or choose a category.', $('#pf-category'));
        let price = ed.product ? ed.product.price : null, sizes = [];
        if (pricingMode() === 'single') {
            const raw = $('#pf-price').value, v = parseFloat(raw);
            if (raw === '' || isNaN(v) || v < 0) bad('err-price', 'Please enter a valid price.', $('#pf-price'));
            else price = Math.round(v * 100) / 100;
        } else {
            const rows = readSizes(); const seen = new Set(); let msg = '';
            if (!rows.length) msg = 'Add at least one size, or switch to "One price".';
            rows.forEach((s) => {
                const v = parseFloat(s.priceRaw);
                if (!s.label) { msg = msg || 'Every size needs a name (for example: 250 مل).'; s.row.querySelector('.sz-label').classList.add('invalid'); firstBad = firstBad || s.row.querySelector('.sz-label'); }
                else if (seen.has(s.label)) { msg = msg || 'Two sizes have the same name: ' + s.label; s.row.querySelector('.sz-label').classList.add('invalid'); firstBad = firstBad || s.row.querySelector('.sz-label'); }
                if (s.priceRaw === '' || isNaN(v) || v < 0) { msg = msg || 'Every size needs a valid price.'; s.row.querySelector('.sz-price').classList.add('invalid'); firstBad = firstBad || s.row.querySelector('.sz-price'); }
                seen.add(s.label);
                sizes.push({ label: s.label, price: Math.round(v * 100) / 100 });
            });
            if (msg) { $('#err-price').textContent = msg; firstBad = firstBad || $('#pf-add-size'); }
            if (price == null && !msg) price = null;
        }
        const discount = parseInt($('#pf-discount').value, 10);
        if (isNaN(discount) || discount < 0 || discount > 90) bad('err-price', 'The discount must be a whole number between 0 and 90.', $('#pf-discount'));
        const order = parseInt($('#pf-order').value, 10);
        if (isNaN(order)) bad('err-price', 'Display order must be a whole number.', $('#pf-order'));
        if (firstBad) { firstBad.focus(); alertBox($('#product-form-error'), 'Please fix the highlighted fields.'); return null; }
        return {
            name, description: $('#pf-description').value.trim(), category,
            subcategory_ids: category && COLLECTION_CATS.includes(category) ? subs : [],
            price: pricingMode() === 'single' ? price : (ed.product ? ed.product.price : null),
            sizes: pricingMode() === 'single' ? [] : sizes,
            discount_percent: discount, image_contain: $('#pf-contain').checked,
            is_active: $('#pf-active').checked, is_best_seller: best, sort_order: order
        };
    }

    $('#product-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('#pf-save'); if (pm._busy) return;
        const row = collectProduct(); if (!row) return;
        if (!navigator.onLine) return alertBox($('#product-form-error'), "You are offline. The product can't be saved until your internet connection is back.");
        pm._busy = true; setLoading(btn, true, ed.file ? 'Uploading photo…' : 'Saving…'); $('#pf-delete').disabled = true;
        let uploadedPath = null;
        const before = ed.product;
        try {
            if (ed.file) {
                const blob = await prepareImage(ed.file);
                uploadedPath = await uploadImage(blob, 'products');
                row.image_url = publicUrl(uploadedPath);
                btn.lastChild.textContent = 'Saving…';
            } else if (ed.removeImage) row.image_url = '';
            const res = before
                ? await withTimeout(sb.from('products').update(row).eq('id', before.id).select())
                : await withTimeout(sb.from('products').insert(row).select());
            if (res.error) throw res.error;
            if (!res.data || res.data.length !== 1) throw new Error(before ? 'The product was not saved — it may have been deleted in the meantime. Refresh the page and try again.' : 'The product was not saved. Please try again.');
            const saved = res.data[0];
            uploadedPath = null; // now owned by the saved product
            const i = state.products.findIndex((x) => x.id === saved.id);
            if (i >= 0) state.products[i] = saved; else state.products.push(saved);
            sortProducts(); renderAll();
            pm._busy = false; closeModal(pm);
            toast(before ? 'Changes saved. The shop is updated.' : 'Product added. It is now in the shop' + (saved.is_active ? '.' : ' (hidden).'));
            if (before && before.image_url && before.image_url !== saved.image_url) cleanupImage(before.image_url);
            if (ed.previewUrl) URL.revokeObjectURL(ed.previewUrl);
        } catch (err) {
            if (uploadedPath) sb.storage.from(BUCKET).remove([uploadedPath]).catch(() => { });
            const m = handleError(err);
            if (!m.startsWith('Your session')) alertBox($('#product-form-error'), 'Not saved: ' + m);
        } finally {
            pm._busy = false; setLoading(btn, false); $('#pf-delete').disabled = false;
        }
    });

    $('#pf-delete').addEventListener('click', async () => {
        if (!ed || !ed.product) return;
        const deleted = await deleteProduct(ed.product);
        if (deleted) closeModal(pm);
    });

    async function deleteProduct(p) {
        return confirmDialog({
            title: 'Delete this product?',
            text: '"' + p.name.replace(/\s+/g, ' ').slice(0, 90) + '" will be removed from the shop permanently. Tip: to hide it only for a while, edit it and turn off "Visible in shop" instead.',
            okText: 'Delete product',
            action: async () => {
                try {
                    const res = await withTimeout(sb.from('products').delete().eq('id', p.id).select('id'));
                    if (res.error) throw res.error;
                    if (!res.data || res.data.length !== 1) throw new Error('The product was not deleted. Refresh the page and try again.');
                    state.products = state.products.filter((x) => x.id !== p.id);
                    renderAll();
                    toast('Product deleted.');
                    cleanupImage(p.image_url);
                    return true;
                } catch (err) {
                    const m = handleError(err);
                    if (!m.startsWith('Your session')) toast('Not deleted: ' + m, 'error');
                    return false;
                }
            }
        });
    }

    /* ------------------------------------------------------------------ collection editor */
    const cm = $('#collection-modal');
    let ced = null;
    function productsInSub(id) { return state.products.filter((p) => (p.subcategory_ids || []).includes(id)); }
    function openCollectionEditor(s, cat) {
        const isNew = !s;
        const src = s || { name: '', description: '', image_url: '', category: cat || 'skin', is_active: true, sort_order: state.subs.filter((x) => x.category === (cat || 'skin')).reduce((m, x) => Math.max(m, x.sort_order), 0) + 10 };
        ced = { sub: s, file: null, previewUrl: null };
        const used = s ? productsInSub(s.id).length : 0;
        $('#collection-modal-title').textContent = isNew ? 'Add collection' : 'Edit collection';
        $('#cf-category').value = src.category; $('#cf-category').disabled = used > 0;
        $('#cf-name').value = src.name; $('#cf-description').value = src.description || '';
        $('#cf-order').value = src.sort_order; $('#cf-active').checked = !!src.is_active;
        $('#cf-image-input').value = '';
        setPreview($('#cf-image-preview'), src.image_url, false, false);
        $('#cf-delete').hidden = isNew;
        $('#cf-delete').disabled = used > 0;
        $('#cf-delete').title = used > 0 ? 'Move or delete its ' + used + ' product(s) first.' : '';
        ['err-cf-name', 'err-cf-image'].forEach((id) => { $('#' + id).textContent = ''; });
        alertBox($('#collection-form-error'));
        const raw = () => JSON.stringify([$('#cf-category').value, $('#cf-name').value, $('#cf-description').value, $('#cf-order').value, $('#cf-active').checked]);
        const initial = raw();
        cm._isDirty = () => !!ced && (ced.file !== null || raw() !== initial);
        openModal(cm);
        $('#collection-modal .modal-body').scrollTop = 0;
        if (isNew && window.innerWidth > 640) setTimeout(() => $('#cf-name').focus(), 50);
    }
    $('#cf-image-input').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0]; if (!file) return;
        const problem = checkImageFile(file);
        $('#err-cf-image').textContent = problem || '';
        if (problem) { e.target.value = ''; return; }
        if (ced.previewUrl) URL.revokeObjectURL(ced.previewUrl);
        ced.file = file; ced.previewUrl = URL.createObjectURL(file);
        setPreview($('#cf-image-preview'), ced.previewUrl, false, true);
    });
    $('#collection-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (cm._busy) return;
        const btn = $('#cf-save');
        const name = $('#cf-name').value.trim(), order = parseInt($('#cf-order').value, 10);
        $('#err-cf-name').textContent = ''; alertBox($('#collection-form-error'));
        if (!name) { $('#err-cf-name').textContent = 'Please enter a name.'; return $('#cf-name').focus(); }
        if (isNaN(order)) return alertBox($('#collection-form-error'), 'Display order must be a whole number.');
        if (!navigator.onLine) return alertBox($('#collection-form-error'), "You are offline. The collection can't be saved right now.");
        const row = { name, description: $('#cf-description').value.trim(), sort_order: order, is_active: $('#cf-active').checked };
        if (!$('#cf-category').disabled) row.category = $('#cf-category').value;
        cm._busy = true; setLoading(btn, true, ced.file ? 'Uploading photo…' : 'Saving…');
        let uploadedPath = null; const before = ced.sub;
        try {
            if (ced.file) {
                uploadedPath = await uploadImage(await prepareImage(ced.file), 'collections');
                row.image_url = publicUrl(uploadedPath);
            }
            let res;
            if (before) res = await withTimeout(sb.from('subcategories').update(row).eq('id', before.id).select());
            else { row.id = row.category + '-' + Date.now().toString(36); res = await withTimeout(sb.from('subcategories').insert(row).select()); }
            if (res.error) throw res.error;
            if (!res.data || res.data.length !== 1) throw new Error('The collection was not saved. Refresh the page and try again.');
            uploadedPath = null;
            const saved = res.data[0];
            const i = state.subs.findIndex((x) => x.id === saved.id);
            if (i >= 0) state.subs[i] = saved; else state.subs.push(saved);
            sortSubs(); renderAll();
            cm._busy = false; closeModal(cm);
            toast(before ? 'Collection saved.' : 'Collection added. Add products to it so it shows in the shop.');
            if (before && before.image_url && before.image_url !== saved.image_url) cleanupImage(before.image_url);
        } catch (err) {
            if (uploadedPath) sb.storage.from(BUCKET).remove([uploadedPath]).catch(() => { });
            const m = handleError(err);
            if (!m.startsWith('Your session')) alertBox($('#collection-form-error'), 'Not saved: ' + m);
        } finally { cm._busy = false; setLoading(btn, false); }
    });
    $('#cf-delete').addEventListener('click', async () => {
        const s = ced && ced.sub; if (!s) return;
        if (productsInSub(s.id).length) return alertBox($('#collection-form-error'), 'This collection still has products. Move them to another collection or delete them first.');
        const ok = await confirmDialog({
            title: 'Delete this collection?', text: '"' + s.name + '" will be removed permanently.', okText: 'Delete collection',
            action: async () => {
                try {
                    const res = await withTimeout(sb.from('subcategories').delete().eq('id', s.id).select('id'));
                    if (res.error) throw res.error;
                    if (!res.data || res.data.length !== 1) throw new Error('The collection was not deleted. Refresh the page and try again.');
                    state.subs = state.subs.filter((x) => x.id !== s.id);
                    renderAll(); toast('Collection deleted.'); cleanupImage(s.image_url);
                    return true;
                } catch (err) { const m = handleError(err); if (!m.startsWith('Your session')) toast('Not deleted: ' + m, 'error'); return false; }
            }
        });
        if (ok) closeModal(cm);
    });

    /* ------------------------------------------------------------------ start */
    function updateOnline() { $('#offline-banner').hidden = navigator.onLine; }
    window.addEventListener('online', updateOnline); window.addEventListener('offline', updateOnline); updateOnline();

    async function boot() {
        if (!cfg.SUPABASE_URL || !cfg.SUPABASE_PUBLISHABLE_KEY) return showScreen('view-config');
        const key = cfg.SUPABASE_PUBLISHABLE_KEY;
        if (/^sb_secret_/.test(key) || jwtRole(key) === 'service_role') {
            showScreen('view-config');
            $('#view-config h1').textContent = 'Wrong key in config.js — fix this now';
            $('#view-config p').innerHTML = 'config.js contains your <b>secret</b> key. Remove it immediately, put the <b>Publishable</b> key there instead, and create a new secret key in Supabase (Project Settings → API Keys) because the old one is no longer private.';
            return;
        }
        if (!window.supabase || !window.supabase.createClient) return bootMessage("The dashboard files didn't load completely. Please refresh the page.", () => location.reload());

        const hash = new URLSearchParams((location.hash || '').replace(/^#/, ''));
        const isRecovery = hash.get('type') === 'recovery';
        const linkError = hash.get('error_description');

        sb = window.supabase.createClient(cfg.SUPABASE_URL, key, {
            auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: 'moni-admin-auth' }
        });
        sb.auth.onAuthStateChange((event) => {
            setTimeout(() => {
                if (event === 'PASSWORD_RECOVERY') showScreen('view-reset');
                else if (event === 'SIGNED_OUT' && !$('#view-app').hidden) showLogin('You have been signed out.', 'info');
            }, 0);
        });

        let session = null;
        try { ({ data: { session } } = await withTimeout(sb.auth.getSession(), 20000)); } catch (err) { console.error(err); }
        if (isRecovery || linkError) history.replaceState(null, '', location.pathname);
        if (linkError) return showLogin('This link is invalid or has expired. Please request a new one.');
        if (isRecovery) {
            if (session) { showScreen('view-reset'); setTimeout(() => $('#reset-password').focus(), 50); }
            else showLogin('This reset link is invalid or has expired. Please request a new one.');
            return;
        }
        if (session) await enterApp(session.user); else showLogin();
    }
    boot();
})();
