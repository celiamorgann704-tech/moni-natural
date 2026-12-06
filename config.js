/*
 * Moni Natural — Supabase connection settings (used by the shop AND the admin dashboard).
 *
 * Fill in the two values from: Supabase Dashboard → Project Settings → API Keys
 *   SUPABASE_URL              e.g. "https://abcdefghijklm.supabase.co"
 *   SUPABASE_PUBLISHABLE_KEY  the "Publishable key" (starts with sb_publishable_...)
 *                             (a legacy "anon public" key also works)
 *
 * These two values are SAFE to publish — security is enforced by the database rules.
 * NEVER put the "secret" / "service_role" key here or anywhere in this website.
 *
 * While these are empty, the shop keeps showing the original built-in products.
 */
window.MONI_CONFIG = {
    SUPABASE_URL: 'https://aphnjinqjgwuybgifhbn.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_EEMaQcu70UrfKYvwGmk2Ow_Dpqn43hY'
};
