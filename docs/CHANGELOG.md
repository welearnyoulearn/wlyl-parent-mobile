# Changelog

## [Unreleased]

### Fixed (prototype#628)
- No technical wording on any screen. "fetch failed: java.net.UnknownHostException…", "Request failed (502)" and database text now read as plain words, in English and Telugu: no internet, slow internet, Wi-Fi that needs a sign-in, busy server. `src/lib/network.ts` is the one place this happens; the student and teacher apps carry the same file.
- Loading is tried again by itself after a dropped connection or a busy server. Anything that saves (a fee payment, a leave request) is sent once only; if the reply is lost, the parent is told to check before trying again.
- A bar at the bottom says when there is no internet. Pages that could not load fill in by themselves when it is back.
- A Wi-Fi sign-in page is no longer taken for school data, or saved in place of a textbook.
- A page that breaks shows a calm screen with Try again instead of closing the app. Links the phone cannot open say so.

### Added (dev and prod versions)
- Two versions of the app, like the website: `preview` and `development` builds are **WLYL Parent Dev** (package `com.welearnyoulearn.wlyl.dev`, dark icon with a DEV mark) on the dev platform and install beside the store app; `production` builds stay the Play Store app (`com.welearnyoulearn.wlyl`). Chosen by `APP_VARIANT` in `eas.json` through `app.config.ts`.

### Added (web parity with prototype `dev` up to 3de9ffd)
- **Teacher Chats** (platform #558, #575): a parent reads their child's chats with teachers, read only, as on the web parent portal. Teachers list (latest first) → that teacher's doubts with status → the chat, with the child on the right, sent/delivered/read ticks for both sides, messages the school hid shown and marked, and "Report" for one message or "Report to school" for the whole chat. "Tell me each time a teacher replies" switch (off = one evening summary). Shown only when the school has `teacher-chat` on (seeded off). Chat notifications get their own group and open the chat; a chat push opens Teacher chats.
- **Search** (platform #538, #549): the parent's consent for Student Search with the "18 or older, parent or guardian" confirmation, the separate consent for the "Google AI answer" button, the child's search history with an "only searches that need attention" switch and flag labels, and Delete history. Turning off or deleting asks first. Shown only when the school has `student-search` on (seeded off).

### Changed
- Notices are read as the parent (`?as=parent`, platform #537), so "seen" always belongs to this parent.
- Usage analytics name the Daily report, Teacher chats, Search and School notices screens as the web does.
- Fee bills already come oldest first from the platform (#507); the app keeps that order, so no change was needed.

> Release 1.0.8 is the first build with the new icon, launch animation and rose/teal/yellow colours. 1.0.7 (internal testing) was built before those commits.

### Added
- New launch experience: after the native splash, the app plays a short animated welcome on the brand rose. The WLYL Parent logo springs in and floats; four icons (pay fees, attendance, results, school notices) pop up in turn with a one-line benefit each, in English or Telugu; a yellow bar fills as the account loads; "WLYL · We Learn, You Learn" signs off. It lasts at least 2.8 s (`LAUNCH_MIN_MS` in `src/components/launch-screen.tsx`) and at most 8 s, then fades out. Reduced-motion phones get a still, 0.6 s version.
- Daily Report (#450, web parity): pick a day (up to 30 back), then see attendance, Daily Quiz done or not, doubts still open, the last 7 quiz days and topics taught (`GET /api/parent/daily-report`).
- Home shows the child's day as on the web (Daily Quiz done or not, doubts not clarified), opening the Daily Report; Daily report is a shortcut where the school has `daily-quiz` on. Parents follow the quiz only: there is no quiz-taking, Rewards or Doubts screen, matching the web parent portal on `dev`. Quiz and doubt notifications open the Daily Report for that child.
- Forgot password shows where the link went (masked email) or why it couldn't be sent: not registered, no email on file, several matches, too many tries (#451).

### Changed
- New app icon and brand colours: rose `#B5365A` on brand surfaces (header band, sign-in screens, launch screen, splash), teal for actions and selected states, yellow `#F5A623` for small highlights (unread dot, active-tab marker, launch progress). Danger red is unchanged so errors never look like the brand. The launcher icon, Android adaptive and themed icons, splash logo, favicon and `store/icon-512.png` use the new artwork; the sign-in logo is the new mark. The child colour set swaps rose for teal so a child's card never disappears on the rose header.
- New design across the app: Plus Jakarta Sans, light/dark themes on semantic tokens (`src/global.css`), a teal header with a child switcher, flat surfaces without gradients or shadows, colour used for meaning (tinted icon tiles per feature, tinted Home glance tiles, status colours), animated rings and bars, haptics, skeleton loading and retry states, and an Appearance setting (Auto / Light / Dark) in More. All #2–#13 features are kept.
- Sign-out asks for confirmation.
- Sign-in screens share one frame (sign in, forgot password, first-login password, birthday) with a gentle entrance and a "Step 1 of 2" marker through first login. Sign-in remembers the last account on this phone, so a returning parent only types the password ("Not you?" switches). After a reset link is sent, the screen lists the three next steps and offers Resend and "Use a different email or phone".

### Fixed
- The web build no longer crashes on push set-up or the Library screen.

## [1.0.5] — 2026-10-31

### Fixed
- Release builds use R8 shrinking and obfuscation (#13), for Play's DEX code optimisation check.

### Added
- Forgot password on the login screen (#2): sends the web reset link; the parent resets on the web and signs in here. Login shows a `?notice=` message above the form.
- Birthday: asked once after the first-login password change (optional), and Add/Edit on Profile (`PUT /api/parent/auth/date-of-birth`).
- Session, plan and usage (#3): the app keeps the session alive while open (`/me` every 60 s and on return from background) and returns to sign-in on a 401; "access revoked" signs out with the school's message (`/login?notice=`). A school whose plan has ended shows a full-screen "Portal access is paused" (Retry, Sign out), checked every 10 min (45 s while paused). Usage heartbeat every 60 s, section opens tracked, and the usage session closed on logout. `ApiError.code` exposes `PLAN_EXPIRED` / `FEATURE_DISABLED` / `access_revoked`; a `FEATURE_DISABLED` reply refreshes the enabled features.
- Home: Contact & Support card (class teacher and school administration with Call buttons, school address) and School notices (latest 4, NEW / Urgent / Action needed / Pinned badges, Telugu text when the school gave one). Unseen urgent, action-needed and greeting notices pop up one at a time; "I have read this" acknowledges (#4).
- School notices screen with search and All / Unread / Pinned / Action needed / Past filters; the section hides when the school has notices switched off (403).
- Header chips: red "N results to sign" → Exams, amber "N fee overdue" → Fees (#4).
- Fees parity with the web (#5): academic-year switcher, earlier-year dues banner and "carried from" tags, pay one / selected / all pending bills, payment history with Confirmed / Pending verification / Rejected (reason) / Cancelled, receipt number and amount after paying, and a PDF receipt for confirmed payments (one per receipt number). Payments send an `idempotency_key` per sheet opening so a double tap can't report twice. Adds `expo-print` and `expo-sharing`: needs a new native build.
- Exams (#6): today's exams banner with a live "Starts in N minutes / In progress / Done" countdown, next-60-days and completed (last 60 days) lists, day detail with time, duration and room, web exam-type colours; results show Pass/Fail and sign-off asks Confirm / Cancel.
- Attendance (#6): month switcher, four summary cards (incl. full-days streak), band message, tap-a-day detail, full legend, trend with 90/75 lines from two months, upcoming holidays. Notifications grouped by feature with "Mark all read" / "Mark these read"; taps open the exam calendar, mark sheet, fees or attendance.

### Changed
- No more "Coming soon" (#9): Home quick links and the More tab only show features the app has; the unbuilt screens stay unlinked and notification taps for them open Notifications.
- A colour per child (#10): each child's card in the teal header has its own colour (violet, orange, sky, rose, indigo, amber): solid when selected, a light tint otherwise; text passes WCAG AA. The rest of the app stays teal.
- Profile matches the web: name, email, phone and school are read-only (the platform has no `PUT /api/parent/auth/me`), plus birthday and a Change password entry.

## [1.0.3] — 2026-10-18

### Fixed
- Tester feedback FB-2 to FB-6 (see `docs/FEEDBACK_TRACKER.md`), including the academic year pill in the header on every tab (FB-6).

### Added
- Firebase/FCM push setup so Android builds can receive push notifications.
- Per-type notification sounds: exams, results, fees, absence, school messages and birthdays each have their own sound and Android channel (`exams`, `results`, `fees`, `absent`, `messages`, `birthday`), named in the chosen language. The `default` channel remains the fallback.

## [1.0.2] — 2026-10-16

### Fixed
- Library empty state now identifies the child's grade and current academic year. Parent access remains textbooks for the child's grade only; other grades and staff handbooks remain excluded by the server.
- Account and child-independent cards render before school metadata finishes. Login and the signed-in shell share one session load; class-dependent screens wait for class lookup and offer retry on failure.
- Repeated screen requests share a 30-second memory cache, including the Home and Fees fee summary. Pull-to-refresh bypasses cached results; successful writes and sign-out clear cached data. Late responses from a previous account cannot restore its data.
- Requests time out after 25 seconds with a retry message instead of waiting indefinitely.
- Added cache, account-race, timeout and Library render regression coverage.

## [1.0.1] — 2026-10-16

### Fixed
- Home and Calendar crashed on the dev platform's `{ events, weeklyOff, today, canEdit }` calendar response. Both now read its events list.
- Attendance crashed on the dev platform's month-based response. It now shows the current month, server-calculated session totals and trend, including half days and holidays.
- Added screen render regression tests using the deployed response contracts; the shipped code fails these cases and the fixes pass.

## [1.0.0]

### Fixed
- UPI payment was missing from the mobile Fees tab (dropped when the web screen was ported). (#11)

### Added
- EAS build profiles (`development`, `preview`, `production`) and a Play Store release checklist in `docs/RELEASE.md`. Dev builds keep the dev platform default; store builds also use the dev platform until the live platform runs the parent API this app needs. (#13)
- Pay fees by UPI from the Fees tab (schools with online payments on): pick the amount, open GPay/PhonePe/Paytm with the school's UPI ID and amount filled in, then enter the UTR so the school can verify it. (#11)
- Quick Links on Home: one-tap icons for every screen; features the school has turned off show greyed out as "Off", features not built yet (Receipts, Report card, Photos, Bus live tracking) show greyed out as "Soon". (#10)
- Library books open inside the app: tap to download (with progress), read offline in a built-in PDF reader with a page slider and a portrait/landscape toggle, remove a download from the reader. Downloads are cleared on sign-out. (#9)
- Real-time push notifications: registers the phone after sign-in, foreground banners, live Notifications list, tap opens the related screen, unregisters on logout. Package id `com.welearnyoulearn.parent`. (#8)
- Expo app with login, first-login password change, logout, child switcher, and Home, Attendance, Fees and Exams tabs with a per-exam mark sheet and parent sign-off. (#7)
- Talks to the dev platform by default (`EXPO_PUBLIC_API_ORIGIN`). (#7)
