# BLACKOUT — Sigma Chi Lambda Theta Semi-Formal

The ticket website for BLACKOUT. People reserve a spot (and can add a date), then pay the Quaestor by Interac e-Transfer. Every reservation lands in a Google Sheet, and the admin page shows who's coming, how much money is in, and whether the event breaks even.

**How it fits together (think of a restaurant):**

| Piece | What it is | Restaurant version |
|---|---|---|
| GitHub Pages | The website people visit | The dining room |
| Google Apps Script | A tiny program attached to your Sheet that receives reservations | The waiter taking orders to the kitchen |
| Google Sheet | Where every reservation is stored | The order book |

The website never sees the Sheet directly. It hands everything to the Apps Script, and only someone with the admin password can read the guest list.

---

## Files

```
index.html          Event page + reservation form + payment instructions
admin.html          Admin login, dashboard, manage tickets
config.js           ← EVENT SETTINGS (price, email, venue, Apps Script link)
styles.css          Colours, fonts, layout
common.js, app.js, admin.js   Website logic
assets/bar.jpg      Back to Brooklyn photo
assets/grain.png    Film-grain texture
apps-script/Code.gs The Google Sheet backend (paste into Apps Script)
```

---

## Setup (about 15 minutes, no coding)

### Step 1 — Create the Google Sheet
1. Go to [sheets.new](https://sheets.new) and name it **BLACKOUT RSVPs**.
2. Use the chapter Google account (the same one as the Quaestor email is a good choice), so the Sheet isn't tied to one person.

### Step 2 — Add the backend script
1. In the Sheet: **Extensions → Apps Script**.
2. Delete everything in `Code.gs` and paste in the whole contents of `apps-script/Code.gs` from this folder.
3. Click the **Save** icon.
4. In the function drop-down at the top, choose **setup**, then click **Run**.
   - Google will ask for permission. Click **Review permissions → your account → Advanced → Go to (project) → Allow**. This is normal: it's your own script asking to edit your own Sheet.
   - Your Sheet now has two tabs: **RSVPs** and **Costs**.

### Step 3 — Set the admin password
1. In Apps Script, click the **gear icon (Project Settings)** on the left.
2. Scroll to **Script properties → Add script property**.
3. Property: `ADMIN_PASSWORD`, Value: a strong password only execs know. Click **Save**.

The password lives inside Google, never on the website, so nobody can find it by viewing the page's code.

### Step 4 — Publish the script as a web app
1. Click **Deploy → New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**.
4. Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).

"Anyone" only means anyone can *send* a reservation. Reading the guest list or changing payment status still needs the admin password.

### Step 5 — Connect the website
1. Open `config.js`.
2. Replace `PASTE_YOUR_APPS_SCRIPT_URL_HERE` with the URL from Step 4 (keep the quotes).
3. Optional: paste your Sheet's link into `sheetUrl` to get an "Open Sheet" button on the dashboard.

### Step 6 — Put it on GitHub Pages
1. Go to [github.com/new](https://github.com/new), name it `blackout` and set it to **Public**. GitHub Pages is free only for public repos, and nothing private is in these files.
2. Click **uploading an existing file**. Drag in **everything inside this folder** (including the `assets` folder) and click **Commit changes**.
3. Go to **Settings → Pages**. Under "Branch" pick **main** and **/(root)**, then **Save**.
4. After about a minute your site is live at `https://YOUR-USERNAME.github.io/blackout/`.
   The admin page is the same link + `admin.html`.

### Step 7 — Enter your costs
In the Sheet's **Costs** tab, list each expense (Venue, DJ, decorations…) with the amount in column B. The dashboard reads these, so add or delete rows any time.

### Step 8 — Test it
1. Reserve a ticket on the live site with your own email, and try adding a date.
2. Check the row appears in the **RSVPs** tab.
3. Log into `admin.html`, mark yourself paid and watch the dashboard update.
4. Delete your test row from the Sheet when you're done.

---

## Day-to-day use

- **Someone e-Transfers you:** admin page → Manage tickets → **Mark paid**.
- **Someone reserved but never paid:** **Remove**. They drop out of the guest list and the revenue numbers. **Restore** brings them back as unpaid.
- **Someone changes their mind about a date:** they just reserve again with the same email. Their row updates instead of creating a duplicate. If they had already paid for 1 ticket and add a date, they go back to **unpaid** so you know they owe the extra $11.
- **Door list:** filter the RSVPs tab by Status = `paid`.

## Changing event details

- **Price:** change `price` in `config.js` **and** `TICKET_PRICE` in `Code.gs`. After editing Code.gs, go to **Deploy → Manage deployments → edit (pencil) → Version: New version → Deploy**. The URL stays the same.
- **Date, time, venue, email:** edit `config.js` and upload it to GitHub again (in the repo, click the file → pencil icon → paste → Commit).

## Troubleshooting

| Problem | Fix |
|---|---|
| "The site isn't connected to the Google Sheet yet" | You haven't pasted the Web app URL into `config.js`. |
| Reservation spins, then errors | The deployment's access isn't set to **Anyone**, or you edited Code.gs without deploying a **New version**. |
| "Admin password not set yet" | Do Step 3. |
| "Too many attempts" on login | 8 wrong passwords in a row: wait 10 minutes. |
| Logged out unexpectedly | Logins last 12 hours. Change `SESSION_HOURS` in Code.gs if you want longer. |
| Changes on GitHub don't show | Wait a minute, then refresh. On a phone, close and reopen the tab. |

## Security notes

- The admin password is checked inside Google, and logins expire after 12 hours.
- The attendee list is only sent to someone who is logged in. The public page can only *add* a reservation.
- Names that start with `=`, `+`, `-` or `@` are stored as plain text, so nobody can sneak a formula into your Sheet.
- `admin.html` is hidden from search engines.
