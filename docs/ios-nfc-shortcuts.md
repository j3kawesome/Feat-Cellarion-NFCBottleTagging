# iPhone NFC Setup & Usage Guide

Cellarion uses NFC stickers to give each bottle a physical tag — tap the sticker with your phone and the bottle opens instantly. On **Android** this works directly in the browser. On **iPhone** it requires a one-time Shortcut install for *writing* tags; *reading* them works natively with no setup at all.

---

## What you need

| Item | Requirement |
|---|---|
| iPhone model | XS or later (NFC chip required) |
| iOS version | 13 or later |
| NFC stickers | NTAG213 stickers (widely available, ~$0.10–0.20 each) |
| Cellarion | Running and accessible from your phone's browser |

> **iPad note:** iPads do not have NFC hardware. You can use the web app to manage your cellar from an iPad, but writing and reading tags requires an iPhone.

---

## Part 1 — One-time setup (do this once)

### Step 1 — Run any existing Shortcut

Apple hides the "Allow Untrusted Shortcuts" toggle until you have run at least one Shortcut. If you've never used the Shortcuts app before:

1. Open the **Shortcuts** app on your iPhone.
2. Tap any starter shortcut in the gallery and run it once.
3. Come back here.

### Step 2 — Enable Untrusted Shortcuts

1. Open **Settings** on your iPhone.
2. Scroll down and tap **Shortcuts**.
3. Turn on **Allow Untrusted Shortcuts**.
4. Confirm when prompted.

> This toggle allows you to install shortcuts from sources other than Apple — it's the same mechanism used by countless productivity apps. Cellarion's shortcut contains no scripts, only four NFC and URL actions.

### Step 3 — Install the Cellarion Shortcut

**From the web app:**

1. Open Cellarion on your iPhone.
2. Go to **Settings** (tap your avatar or the ⚙ icon).
3. Find the **iPhone NFC setup** section and tap **Install the Cellarion Shortcut**.
4. iOS asks you to review the shortcut — tap **Add Shortcut**.

**Direct URL (alternative):**

Navigate to `https://<your-cellarion-host>/api/ios-shortcuts/link-nfc-tag.shortcut` on your iPhone. iOS will prompt you to install it automatically.

You should now see **Cellarion Link NFC Tag** in your Shortcuts app.

---

## Part 2 — Linking a tag to a bottle

This writes your bottle's unique URL to an NFC sticker. Do this once per bottle.

1. Open a bottle's detail page in Cellarion.
2. Tap the **⋮** (more) menu in the top right.
3. Tap **📡 Link NFC Tag**.
4. The dialog shows **Link via Shortcut** — tap it.
5. The Shortcuts app opens and asks you to hold your iPhone near a tag.
6. Hold the **top edge** of your iPhone against the NFC sticker.
7. You'll feel a haptic tap and hear a chime — the tag is written.
8. Shortcuts opens Safari automatically, which saves the link to your Cellarion account and returns you to the bottle page.

> The sticker is now permanently linked to that bottle. You can re-link it to a different bottle at any time by unlinking first (same menu → Unlink Tag).

---

## Part 3 — Reading a tag (opening a bottle by tapping)

No app or Shortcut needed for this — it's built into iOS.

1. Wake your iPhone (you don't need to unlock it, but the screen must be on).
2. Hold the **top edge** of your iPhone near the NFC sticker.
3. A notification banner appears at the top of the screen — tap it.
4. Safari opens and navigates directly to that bottle in Cellarion.

> On **iOS 14+** with Background App Refresh enabled, the tag is read as soon as the top edge is held near the sticker — no button to press.

---

## Part 4 — Bulk scanning (building a list by tapping multiple tags)

Use this when you want to perform an action on several bottles — move them, mark them as consumed, delete them, or add them to a pick list — without selecting them manually.

1. Open a cellar in Cellarion on your iPhone.
2. Tap **⋮** → **📡 Scan Bottles**.
3. The Scan page opens. It shows instructions and an empty list.
4. Hold your iPhone near each bottle's sticker one at a time.
   - After each tap, Safari briefly opens and immediately returns you to the Scan page.
   - The bottle is added to the list automatically.
5. Repeat for every bottle you want to include.
6. When your list is complete, tap an action button at the bottom:
   - **📦 Move** — move all scanned bottles to another cellar
   - **🍷 Drink** — mark them all as consumed
   - **🗑️ Delete** — move them to Recently Deleted
   - **📍 Pick list** — add them to a pick list
7. Complete the action in the modal that appears.

> The scan session expires after **10 minutes** of inactivity. If a tap brings you to a bottle detail page instead of returning to the Scan page, the session expired — go back to the Scan page to start a new one.

---

## Part 5 — Inventory audit (finding missing bottles in a rack)

Use this to scan every bottle in a rack and see which ones are present, missing, or in the wrong place.

1. Open a cellar and navigate to the **Racks** view.
2. Tap the **⚙ tools** menu on a rack.
3. Tap **📡 NFC Audit**.
4. The audit page loads the rack's expected contents and starts listening for taps.
5. Hold your iPhone near each bottle's sticker, one at a time, working through the rack.
6. The page updates live into three groups:

   | Group | Meaning |
   |---|---|
   | ✓ **Found** (green) | Bottle is in the rack and was scanned |
   | ✗ **Missing** (red) | Bottle is expected but hasn't been scanned yet |
   | ⚠ **Orphan** (amber) | Tag was scanned but this bottle isn't in this rack |

7. Tap any bottle row to open that bottle's detail page (to move it, consume it, etc.).
8. When finished, tap **Finish Audit**.

---

## Troubleshooting

**"The toggle for Allow Untrusted Shortcuts isn't there"**
You need to run at least one Shortcut first. Open the Shortcuts app, tap Gallery, and run any shortcut shown there.

**Tapping the sticker does nothing**
- Make sure your screen is on (not necessarily unlocked).
- Hold the **top edge** of the phone, not the bottom or the middle.
- Some cases block NFC — try removing the case.
- Cheap stickers occasionally fail to programme. Try a fresh sticker.

**Safari opens the bottle detail instead of returning to the Scan page**
Your bulk-scan session expired (10-minute limit). Go back to the Scan Bottles page and start a new session.

**"That NFC tag is already linked to another bottle"**
The sticker was previously linked. Find the other bottle (search by tag), open it, and unlink the tag from its detail page, then link it to the new bottle.

**The Shortcut fails with "Couldn't connect to the server"**
Your iPhone isn't on the same network as your Cellarion instance, or the host address in your `.env` (`HOST_IP`) doesn't match your server's current IP. Update `HOST_IP` in `.env`, rebuild the frontend (`docker compose ... up --build frontend`), and reinstall the Shortcut.

**The Shortcut runs but the callback page shows an error**
The write succeeded but the save failed. Tap **Go to Cellars**, find the bottle manually, and use Link NFC Tag again — the sticker is already written so you can tap "Mark as Linked" instead.
