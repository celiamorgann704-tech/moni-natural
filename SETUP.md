# Moni Natural — Admin Dashboard setup

You do this once, in about 20–30 minutes. You don't need to know how to code.
After this, you manage all products from **`https://YOUR-GITHUB-NAME.github.io/moni-natural/admin.html`**.

Until you finish step 6, the shop keeps working exactly as before, using the original built-in products.

---

## What's new in this folder

| File / folder | What it is |
|---|---|
| `admin.html`, `admin/` | The new Admin Dashboard |
| `config.js` | The **only** file you edit: your Supabase address and public key |
| `js/catalog-data.js` | The original product list (used for the import and as a fallback before setup) |
| `js/vendor/supabase.js` | The Supabase library (stored locally, so nothing extra to install) |
| `supabase/01_schema.sql` | Database tables, security rules and photo storage |
| `supabase/02_seed_products.sql` | Imports **all 41 original products and 9 collections** |
| `supabase/03_make_admin.sql` | Gives your account admin rights |
| `index.html` | The shop. It looks the same but now loads products from the database |

---

## 1. Create the Supabase project (free)

1. Go to **https://supabase.com** → **Start your project** and sign in (with GitHub is easiest).
2. Click **New project**.
3. **Name:** `moni-natural` · **Database password:** click *Generate a password* and save it somewhere safe · **Region:** the closest one to Egypt (for example *Central EU (Frankfurt)*).
4. Click **Create new project** and wait about 2 minutes until it's ready.

## 2. Create the database and import the products

1. In the left menu click **SQL Editor**, then **New query** (the **+** button).
2. Open `supabase/01_schema.sql` on your computer with Notepad/TextEdit, copy **everything**, paste it into the editor, then click **Run**.
   You should see *"Success. No rows returned"*.
3. Click **New query** again. Paste all of `supabase/02_seed_products.sql`, then click **Run**.
   At the bottom you should see **products: 41, collections: 9**.

Both files are safe to run again. They never create duplicates and never overwrite your edits.

## 3. Block public sign-ups

1. Left menu → **Authentication** → **Sign In / Providers**.
2. Turn **off** **"Allow new users to sign up"**, then click **Save**.

Now only accounts that you create yourself can exist.

## 4. Create your admin account

1. **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter the owner's e-mail and a **strong password** (at least 12 characters). Tick **Auto Confirm User**, then click **Create user**.
3. **SQL Editor** → **New query** → paste `supabase/03_make_admin.sql`.
4. Replace `owner@example.com` with the e-mail from step 2 (keep the quotes), then click **Run**.
   The result must show that e-mail. If it's empty, the e-mail doesn't match exactly.

To add a second admin later, repeat steps 1–4 with their e-mail.

## 5. Let "Forgot password" work

1. **Authentication** → **URL Configuration**.
2. **Site URL:** `https://YOUR-GITHUB-NAME.github.io/moni-natural/admin.html`
3. Under **Redirect URLs** → **Add URL** → enter the same address, then click **Save**.

## 6. Connect the website to Supabase

1. In Supabase click **Project Settings** (gear icon, bottom left) → **API Keys**.
   If you see **Create new API keys**, click it. Copy the **Publishable key** (it starts with `sb_publishable_`).
2. Get the **Project URL**: click the **Connect** button at the top of the dashboard. It looks like `https://abcdefghijklmnop.supabase.co`.
   You can also build it yourself from **Project Settings → General → Project ID**: `https://<Project ID>.supabase.co`.
3. Open `config.js` and fill in the two values:

```js
window.MONI_CONFIG = {
    SUPABASE_URL: 'https://abcdefghijklmnop.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_xxxxxxxxxxxxxxxx'
};
```

> ⚠️ **Never** put the **Secret** key (`sb_secret_…`) or the old **service_role** key in `config.js`. The dashboard refuses to run if you do.
> The publishable key is meant to be public. The database security rules protect everything.

## 7. Publish to GitHub Pages

1. Open your repository on **github.com** (the one named `moni-natural`).
2. Click **Add file** → **Upload files**.
3. Open the unzipped project folder on your computer and **select everything inside it** (all files **and** the folders `admin`, `js`, `supabase`, `tools`). Drag it all into the GitHub upload box.
   Files with the same name are replaced. The product photos are unchanged, so it's fine to re-upload them.
4. Scroll down, write *"Add admin dashboard"* and click **Commit changes**.
5. Check **Settings** → **Pages**: **Source** = *Deploy from a branch*, **Branch** = `main` and `/ (root)`. Your site already uses this.
6. Wait 1–3 minutes. Then open:
   - Shop: `https://YOUR-GITHUB-NAME.github.io/moni-natural/`
   - Dashboard: `https://YOUR-GITHUB-NAME.github.io/moni-natural/admin.html`

If you still see the old version, press **Ctrl + Shift + R** (Mac: **Cmd + Shift + R**).

---

## 8. Final check (5 minutes)

On the dashboard:
1. Sign in. The Overview should show **41 products, 41 visible, 5 Best Sellers**.
2. Edit a product, for example change a price, then click **Save product**. Refresh the shop: the new price shows.
3. Turn off **Visible in shop** on a product. It disappears from the shop. Turn it back on.
4. Add a test product with a photo in any collection. It appears in that collection in the shop. Then delete it.
5. In a private/incognito window, open `admin.html` and try a wrong password. You get *"Wrong email or password"*.
6. In the shop, add something to the cart and send a test order. It arrives through Formspree as before.

---

## Using the dashboard

- **Add new product:** fill in the name, choose the category and collection(s), set one price or several sizes, add a photo, and click Save. It appears in the shop immediately.
- **Edit:** click **Edit** on any product. You can change every field in one place.
- **Hide instead of delete:** turn off **Visible in shop**. The product and its data are kept.
- **Best Sellers:** turn on **Best Seller** to show a product in *Most Loved Products* on the home page. **Display order** sets the position (lower number = first).
- **Sizes:** choose **Several sizes**, then use **Add size** or **✕** to add or remove sizes. The shop shows sizes smallest first.
- **Discount badge:** the red **-50%** badge and the crossed-out old price come from this number. Set it to **0** to show only the real price.
- **Collections page:** add or rename collections (for example a new Body Care collection), change their photo and description, or hide them.
- **Photos:** you can upload straight from your phone. Big photos are resized automatically (max 5 MB after resizing).

## Security — how it is protected

- Only users listed in the `admins` table can add, edit or delete products or photos. The **database** enforces this, not the web page.
- Visitors can only **read** products that are visible. Hidden products are not even sent to their browser.
- Public sign-up is disabled, and passwords are handled by Supabase Auth. No password is stored in the website.
- Hiding `admin.html` is **not** what protects you. Anyone who finds the page still can't do anything without an admin account.

## Good to know

- **Cost:** the Supabase **Free** plan is enough for this shop.
  - Supabase pauses free projects after **about 7 days with no database activity**. Every shop visit counts as activity, so a shop with regular visitors stays awake.
  - If it ever pauses, open the Supabase dashboard and click **Resume project**. Returning visitors keep seeing the last loaded products in the meantime.
  - The Pro plan ($25/month) never pauses and adds daily backups. It's optional.
- **Old carts:** if a customer has a product in their cart that you later hide, delete, or remove the size of, the cart shows *"No longer available — please remove"*. That item is left out of the order and the total. Cart prices update automatically when you change a price.
- **Before you finish setup:** while `config.js` is empty, the shop shows the original built-in products, so it never breaks.

## Troubleshooting

| Message | Fix |
|---|---|
| *"Dashboard not connected yet"* | `config.js` is still empty, or the new `config.js` wasn't uploaded. |
| *"This account is not an administrator"* | Run `03_make_admin.sql` with the exact e-mail of that user. |
| *"Wrong email or password"* | Use **Forgot your password?** (step 5 must be done), or set a new password in Supabase → Authentication → Users → ⋯ → *Send password recovery*. |
| The shop says *"We couldn't load the products"* | Check that the Supabase project isn't paused, and that both values in `config.js` are correct. |
| *"Your account doesn't have permission"* | You're signed in with an account that isn't in the admin list. See step 4. |

`tools/generate-seed.mjs` is only for developers. It rebuilds `02_seed_products.sql` from `js/catalog-data.js`.
