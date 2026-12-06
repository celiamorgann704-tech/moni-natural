/*
 * Moni Natural — cleans up and checks the values in config.js (loaded right after config.js
 * by the shop and the dashboard). You never need to edit this file.
 *
 * It silently fixes the most common copy/paste mistakes:
 *   - spaces, quotes or line breaks around the values
 *   - the Supabase *dashboard* link pasted instead of the Project URL
 *     (https://supabase.com/dashboard/project/abc...  →  https://abc....supabase.co)
 *   - only the Project ID pasted, or a URL with /rest/v1 or a trailing slash
 * and reports problems it can't fix in window.MONI_CONFIG_PROBLEM = { code, ar, en }.
 */
(function () {
    var c = window.MONI_CONFIG = window.MONI_CONFIG || {};
    var clean = function (v) { return String(v == null ? '' : v).replace(/[\s"'<>`]+/g, ''); };
    var url = clean(c.SUPABASE_URL), key = clean(c.SUPABASE_PUBLISHABLE_KEY), fixes = [], problem = null;

    if (url) {
        var dash = url.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/i);
        if (dash) { url = 'https://' + dash[1].toLowerCase() + '.supabase.co'; fixes.push('dashboard link → Project URL'); }
        else if (/^[a-z0-9]{15,30}$/i.test(url)) { url = 'https://' + url.toLowerCase() + '.supabase.co'; fixes.push('Project ID → Project URL'); }
        if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
        try {
            var u = new URL(url);
            if (u.origin !== url) fixes.push('removed "' + url.slice(u.origin.length) + '" from the URL');
            url = u.origin;
            if (/(^|\.)supabase\.com$/i.test(u.hostname))
                problem = { code: 'url', en: 'SUPABASE_URL is not the Project URL.', ar: 'الرابط في config.js مش الـ Project URL. لازم يكون بالشكل ده: https://xxxxxxxx.supabase.co (من زرار Connect في Supabase).' };
        } catch (e) {
            problem = { code: 'url', en: 'SUPABASE_URL is not a valid web address.', ar: 'الرابط في config.js مكتوب غلط. لازم يكون بالشكل ده: https://xxxxxxxx.supabase.co' };
        }
    }

    function jwtRole(k) { try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch (e) { return null; } }
    if (key && !problem) {
        if (/^sb_secret_/.test(key) || jwtRole(key) === 'service_role')
            problem = { code: 'secret', en: 'config.js contains the SECRET key.', ar: 'حاطط الـ Secret key في config.js — شيله فورًا وحط الـ Publishable key (اللي بيبدأ بـ sb_publishable_)، واعمل Secret key جديد من Supabase.' };
        else if (!/^sb_publishable_/.test(key) && !/^eyJ/.test(key))
            problem = { code: 'key', en: 'SUPABASE_PUBLISHABLE_KEY looks wrong.', ar: 'المفتاح في config.js شكله غلط. لازم يبدأ بـ sb_publishable_ (أو eyJ لو المفتاح القديم anon).' };
    }

    if (c.SUPABASE_URL !== url && url) fixes.unshift('cleaned SUPABASE_URL');
    c.SUPABASE_URL = url;
    c.SUPABASE_PUBLISHABLE_KEY = key;
    window.MONI_CONFIG_PROBLEM = problem;
    if (fixes.length) console.warn('Moni Natural: config.js was auto-corrected (' + fixes.join(', ') + '). Using ' + url);
    if (problem) console.error('Moni Natural: ' + problem.en);
})();
