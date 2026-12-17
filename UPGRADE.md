# MPHS Scout live leaderboard and reliable account freezing — build 2026-12-17.2

## What's new
- Live team leaderboard ranks locally available match records by average overall, autonomous, tele-op, pollen, and nectar scored elements. These are scouting-derived averages, not official FIRST scores.
- Admins can freeze/unfreeze accounts from Manage users & teams. Freeze status is now written to the `Auth` sheet alongside authentication data and retained in Script Properties for compatibility. Freezing revokes registered sessions and blocks authenticated backend requests and new online logins. Login displays “Account frozen. Contact your admin.”
- Removed the event Schedule tab and its editor/API. Existing FIRST event rankings, qualifications, playoffs, and teams remain available. Any old `EventSchedules` sheet is left untouched and is no longer used.

## Rollout
1. Back up the spreadsheet, Apps Script source, and unsent offline records.
2. Replace the full Apps Script `Code.gs` with `backend/Code.gs`, save, and deploy the existing web app as a **New version**, preserving its URL.
3. Wait for GitHub Pages to publish the frontend/service worker. On each device, connect online and use Settings → Check for app updates.
4. Test freezing a non-admin test account while online. Confirm the Auth sheet's `frozen` column shows `1`, the account cannot sign in online, and its existing session cannot make backend requests. Unfreeze and confirm the original PIN works.
5. Confirm the Events page still has Rankings, Qualifications, Playoffs, and Teams, with no Schedule tab.

## Important limitations
- A device that is fully offline cannot learn that an account was frozen. Cached offline sign-in can still work while disconnected; the account is rejected when it next contacts the backend. Test account freezing with the device online.
- The Auth sheet now has a fourth `frozen` column. Existing PIN hashes in the first columns are preserved. If the Auth sheet already exists, the backend adds the header.
- The old `EventSchedules` sheet, if present, is not deleted; its data is no longer read or written by the app.


# Previous release: device, event and kiosk administration — build 2026-12-09.2

This release requires the matching Apps Script backend in `backend/Code.gs`. The frontend alone is not sufficient.

## What's new

- Each new sign-in creates a separate device session, labeled by device type. Users can review their signed-in devices, sign out one device, or sign out all devices.
- Admins can open a user's device list from Manage users & teams and revoke one or all of that user's sessions.
- Signed-in devices send a heartbeat approximately every 45 seconds. Admins can view recent activity; online status means a heartbeat in the last 90 seconds.
- Admins can add and remove custom FIRST event codes in Settings. The custom event list is stored centrally per team and appears in the Events selector on other devices.
- Kiosk authorizations are now per device. Admins can list authorized kiosks, revoke one, or clear all authorizations. Existing single-kiosk authorization is migrated into the new registry the first time it is read.
- Existing PINs, accounts, team ownership, and scouting records are preserved. Changing or resetting a PIN revokes the user's registered sessions.

## Rollout order

1. Sync all devices and export backups for any pending offline scouting entries. Make a copy of the Google Sheet and preserve the current Apps Script source as a rollback copy.
2. In the Apps Script project attached to the existing scouting spreadsheet, replace the entire `Code.gs` with `backend/Code.gs` from this release. Do not replace `Events.gs` unless it has changed separately.
3. Save, then Deploy → Manage deployments → edit the existing web app deployment → New version → Deploy. Keep the existing deployment URL.
4. Wait for GitHub Pages to publish the matching `index.html` and `sw.js`. Reopen the app online and use Settings → Check for app updates on each device.
5. Sign in on each device once while online. This registers that device for the session list and live activity view. Older sessions created before this update may not appear until that device signs in again.
6. Test: sign in on two devices as the same user, verify both appear under Your devices, sign out one device, and confirm the other remains signed in. Then test Sign out all devices.
7. As an admin, test adding an event, selecting it from Events on another device, revoking one kiosk, and clearing kiosk authorizations.

## Notes and limitations

- Live activity is based on app heartbeats, not a browser-wide presence detector. Devices that close the app or lose connectivity may remain listed as recently active for up to three minutes.
- A custom event must use its official FIRST event code to load official match data. Adding it to Settings does not create an event in FIRST.
- Revoking kiosk authorization blocks the next kiosk sync. A kiosk currently offline may not learn that it was revoked until it reconnects.
- The simulated backend tests do not replace testing against the live Apps Script deployment and real devices.

---

# Two-team login and PIN update

This branch requires its matching Apps Script backend. It is not a frontend-only update.

## What changes

- Team selection → home-team user list → four-digit PIN keypad, using the mountain photo and white login panels.
- Existing records and accounts belong to 17190 P.P.R.; 17300 Hiveminds starts empty.
- All admins may select either team's workspace. Admins appear only in their home team's login list. Create an account while viewing its home team.
- Scouting, targets, FTCScout snapshots, exports and transfer state are scoped by team. Server authorization rejects a scout's requests for the other team.
- Initial and reset PIN is 1111. Existing legacy passwords transition to 1111 once; users can change their own PIN under More. A reminder appears while the default is in use. Admins can reset, but cannot retrieve PINs or choose another user's custom PIN.
- The legacy shared team key is no longer required; data APIs require authenticated, team-authorized sessions. Only the minimal login directory is available before sign-in.
- PIN hashes stay on the backend, using a server-only random secret. Session tokens are random and revoked on PIN changes/reset. PINs and authentication tokens are excluded from directory, sync and backup responses.
- The existing QR exchange screen is retained. Both devices must select the same team; a shared iPad signed in as admin can switch between teams. QR exchanges transfer scouting entries only, never user roles or credentials. Backup imports also enforce team ownership.
- The unfinished Enter kiosk landing-page request is outside this change and remains unfinished.

## Rollout order

1. Before updating, sync all devices and export backups for any pending offline entries. Make a copy of the Google Sheet and preserve the current Apps Script source as a rollback copy.
2. In the spreadsheet, open Extensions → Apps Script. Replace Code.gs with backend/Code.gs from this branch.
3. Save, then Deploy → Manage deployments → edit the existing deployment → New version → Deploy. Keep the same deployment URL. Do not create a new empty spreadsheet.
4. Merge this branch into main to release the matching frontend on GitHub Pages. Old clients cannot authenticate against the new PIN backend; coordinate these two steps during a short maintenance window.
5. Reopen the app online. Choose P.P.R., select your existing admin account, and sign in with 1111. Change your PIN under More.
6. Use the admin team switch to choose Hiveminds, then create its users under More → Admin. Each starts at 1111.
7. Open each device online, refresh its team user list, sign in and test QR tools before going offline. The background and correctly named icons are included in the service-worker cache.

No scouting rows are deleted by this update. Legacy records without an org field are treated as P.P.R. on read, and receive explicit ownership when edited. The old local records are retained; sessions and PIN caches use new keys.

## Verification and limitations

Automated backend and DOM tests use simulated Apps Script services and synthetic users only. They cover migration, cross-team access and ID collisions, role escalation, four-digit validation including leading zeros, PIN reset/session revocation, login UI events, admin switching, scoped saves, QR rejection and offline login. No live scouting records were used for testing.

Run `npm install` then `npm test` with a current Node.js. A separate Playwright suite is provided as `npm run test:browser`; set CHROMIUM_PATH to a local Chromium binary. Full browser execution could not run in the development environment because Chromium's process socket was blocked. Visual appearance and physical iPhone/iPad camera transfers still require testing.

Offline PIN verification necessarily uses credentials previously cached on that device. A reset invalidates online sessions immediately, but a disconnected device learns of it only when it reconnects. After a reset, sign in online with the new PIN on each device before the next offline event. Users need an initial online login to cache access.

## Rollback

Restore the previous Apps Script deployment and revert the frontend commit together. The old Auth rows are preserved until users change/reset their PIN, so those users may need their passwords reset after a rollback. Do not discard device-local unsynced entries or overwrite the live sheet with an old copy without reconciling new entries first.


# Dual-team direct kiosk station — build 2026-12-04.1

## What changes
- Login offers P.P.R., Hiveminds, and Kiosk.
- Kiosk opens without a user PIN after this browser/device has been authorized once by an admin.
- Admin authorization issues a separate random kiosk token stored in Apps Script Script Properties and on that device. It is not an admin session and cannot access user accounts, PINs, targets, team configuration, or other non-scouting records.
- The kiosk sync endpoint accepts only field/pit scouting records for the explicitly selected team. Each team's upload history and device records remain under that team's local storage key.
- Incoming QR transfers switch the kiosk to the team ID embedded in the transfer and merge only records owned by that team. The kiosk team selector can also be used manually.
- Re-authorizing rotates the kiosk token, invalidating the previous token.

## One-time kiosk setup and rollout
1. Deploy the updated `backend/Code.gs` as a **New version** in Apps Script, keeping the existing deployment URL.
2. Update the frontend on GitHub Pages.
3. On the intended kiosk device, sign in online with an admin account once.
4. Open More → **Authorize this device as kiosk**.
5. Log out, then choose **Open Kiosk station** on the login screen. Future kiosk sessions open without a PIN.
6. If browser storage is cleared, repeat the one-time authorization. Re-authorizing rotates the kiosk token, so do it only for the kiosk device you intend to keep active.

The frontend and backend must be deployed together. The frontend build label is 2026-12-04.1.


# Kiosk unified header — build 2026-12-04.2

- Removed the top P.P.R. / Hiveminds switcher from kiosk mode. The kiosk header now identifies the shared station as serving both teams.
- QR transfers still determine their destination from the team ID in the incoming transfer. Team records and upload histories remain separated in storage; removing the manual switcher does not combine or mix the two teams.
- Normal administrator accounts retain their team switcher.
- Updated the app build label to 2026-12-04.2.


# Reliable admin team switching — build 2026-12-04.3

- Admins can switch teams immediately even while a background sync is running; the selector is no longer disabled by the sync indicator.
- Switching teams invalidates the previous team's in-flight response so it cannot overwrite the newly selected team's view.
- If a sync was already running, the app queues a fresh sync for the newly selected team after the old request finishes.
- Normal users remain restricted to their own team, and team records remain isolated.
- Updated the app build label to 2026-12-04.3.


# Force app update — build 2026-12-04.4

- Added a Force app update button to More for every signed-in user.
- The action saves local app state first, checks for a new service worker, verifies the latest published frontend build over the network, and reloads with a cache-busting URL.
- It refuses to start during an active sync and requires an internet connection; locally stored scouting records and pending offline entries are not cleared.
- Bumped the service-worker cache so old app asset caches are retired when the new worker activates.
- Updated the app build label to 2026-12-04.4.


# Fix force-update version detection — build 2026-12-04.5

- Replaced the escaped-quote regular expression in the force-update checker with a simple single-quoted build matcher to avoid a JavaScript parse error.
- Updated the app build label to 2026-12-04.5.


# Fix service-worker script parsing — build 2026-12-04.6

- Rewrote the service worker with real line breaks; the previous message handler contained literal escaped newline text that caused browser script evaluation to fail.
- Bumped the service-worker cache name so the corrected worker uses a fresh cache.
- Updated the app build label to 2026-12-04.6.


# Team profile photos and streamlined sign-in — build 2026-12-04.7

- Added self-service profile photo upload/removal from the account screen. Photos are center-cropped and compressed on-device before being saved to the user's own team account.
- The team directory now supplies profile photos to the sign-in roster. Login shows a compact four-column avatar grid; selecting a member opens their photo and the existing four-digit PIN keypad.
- Added a short photo-led sign-in transition and disabled iOS double-tap zoom on buttons using touch-action: manipulation without disabling page zoom globally.
- Added a profile shortcut beside the assigned-team label. Non-admins now use the profile screen in place of More; their existing PIN, sync, offline, export, and update tools remain available there. Admins keep More and also receive the profile shortcut and photo controls.
- Updated the Apps Script backend to save a user's own photo securely and return photos in the team directory. Deploy the updated Code.gs as a New version to enable uploads and roster photos.
- Updated the app build label and service-worker cache to 2026-12-04.7.

 
# Profile photo roster sync and login polish — build 2026-12-04.8

- Login roster names now use black text on a light, readable tile background.
- Removed the gradient fill, shadow, and decorative border from profile avatar circles so uploaded photos render as clean circular crops.
- API requests bypass browser caching; team directory refreshes include a unique refresh marker.
- An open login roster now refreshes every 20 seconds while visible, and refreshes again when the app returns to the foreground, so profile photo changes propagate to devices already sitting on the team list.
- Updated the service-worker cache name and build label.

 
# Interactive pit maps, robot ratings, and restored match scouting — build 2026-12-04.9

- Pit starting-position question now opens a touch-friendly field map with a movable single pin.
- Autonomous question now opens a field map where scouts can draw route strokes and add multiple intake and shooting markers.
- Added 1–5 star ratings for shooting, aiming, intaking, and overall driving.
- Restored match scouting using the existing field-record schema and sync model. Match scouting is available from each team's card and from the pit form; it is not a bottom-navigation tab.
- Saved match records can be reopened and edited using the restored form.
- Updated service-worker cache and app build.


# Show pit maps on team profiles and simplify match scouting — build 2026-12-05.1

- Team profiles now display the saved preferred starting-position map and autonomous route directly beneath the pit scouting details.
- Pit profile also shows the four component ratings in a compact summary; map previews are read-only and retain the saved route/point markers.
- Match scouting is reorganized into Match setup, Autonomous, Tele-op scoring, Endgame & robot behavior, and Additional notes.
- Counter controls are larger and easier to tap, yes/no choices are grouped, and the save action stays visible near the bottom.
- Existing match and pit record keys are preserved for compatibility with saved records and sync.
- Updated service-worker cache and app build.


# Crop profile photos and allow admin photo management — build 2026-12-05.2

- Profile photo selection now opens a square crop editor with drag-to-reposition and zoom controls, then saves a compressed JPEG.
- Admins can select any member of the currently selected team in More and change or remove that member's profile picture.
- Regular users can only change or remove their own picture.
- Backend profile action validates the signed-in session and enforces admin-only cross-user changes. Target photos remain stored on the target user's existing Users record.
- Updated service-worker cache and app build.


# Simplify profile and More settings — build 2026-12-05.3

- Profile avatar opens a focused Your Profile page with distinct Profile picture, Sign-in security, Sync status, and Account sections.
- Profile photo editing remains available to users for their own account; admins retain the member selector for team photo management.
- More is reorganized into Administration, Sync & connection, Offline transfer, Backups & exports, and App updates.
- Advanced backend URL and team key are tucked into an admin-only disclosure with a warning-style explanation; routine actions use plain-language labels.
- Removed the duplicate profile photo editor and PIN controls from the More dashboard; these now live on the profile page.
- Updated service-worker cache and app build.

- Renamed the admin bottom-navigation entry from More to Settings and clarified the page title to make the destination easier to recognize.


# Compact offline QR exchange — build 2026-12-09.1

- Removed the full scouting-record inventory (record hashes and timestamps) from every phone QR request. This inventory was included even when the phone had no new scouting records and could create many unnecessary QR frames.
- The phone now sends its last successful swap timestamp. The hub replies with scouting records updated after that timestamp, while the phone still sends only records newer than its last successful swap.
- The phone advances its swap watermark only after receiving and validating the hub reply, preserving retry behavior if a transfer is interrupted.
- Bumped the service-worker cache and app build label. No local scouting records, accounts, or PINs are cleared.
