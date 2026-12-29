# Apothecary Quest for iPhone and iPad

This SwiftUI target uses the existing app identifier and launch screen with a new Quest icon.
It runs without Capacitor. The build reads the same packet data as the website.
From the repository root on a Mac with Xcode and Node 22 or later:

```sh
node ios/catalog.mjs
open ios/ApothecaryQuest.xcodeproj
```

Regenerate the ignored catalog after pulling study data changes. The app needs
iOS 16 or later. Select the ApothecaryQuest target, select your Apple Developer
team under Signing & Capabilities, keep automatic signing enabled and verify
`com.fireboltservices.apothecaryquest`. Run on a connected iPhone. Keep local
team settings, profiles and signing keys out of commits.

## Check before release

Use a dedicated test student. Login, progress and logout use the live service.
There is no account creation or data reset in the app. Build 2 includes student teacher-sharing controls, study library, arena, pass-off,
wardrobe and garden. Teachers review reports on the website. Build 1 does not
include those new student controls. Practice resets on sign-in and uses memory only
in Build 2. The app removes legacy practice saves on startup. Study packet ambiguities are listed in ../annastudy/SOURCE_REVIEW.md.
Have the course owner review the content before public distribution.

1. Check the privacy manifest against the data disclosed in App Store Connect,
   including optional teacher invitations, family messages and usage summaries.
   Check sign-in failures, sign in and compare stars and plots with the website.
2. Finish a name round, review due cards, plant a seed, and verify the changes
   and activity on the website. Check that class practice leaves mastery alone.
3. After login, disconnect, answer cards, quit and reopen. Reconnect and retry
   sync. Sign out and check another test student cannot see the first save.
4. Check small screens, landscape, VoiceOver and large text, plus iPad layout.
5. In App Store Connect select the same bundle ID and public availability.
   Increment the build number on subsequent uploads. Archive for Any iOS Device,
   then use Organizer → Distribute App → App Store Connect. Test the upload in
   TestFlight before submitting it for App Review. Supply a working reviewer
   student and linked parent logins privately, current screenshots, privacy disclosures, support
   and privacy URLs, and an accurate age rating. Explain the account requirement
   and how students receive access. Review the privacy notice for native storage.
   Never use a real student's login for review.

For the standalone logic checks, run from the repository root on macOS:

```sh
swiftc ios/App/Game.swift ios/Tests/main.swift -o /tmp/quest-tests
/tmp/quest-tests
```

## Family features and optional Apple alerts

Sign in with a linked parent login to open Report, Goals and Account. A student
login opens the game and Family. The server determines the relationship.
The app only records reward promises. Parents handle any allowance, screen
time or treat outside the game.

In-game nudges work without Apple credentials. To add lock-screen alerts:

1. Enable Push Notifications on the explicit App ID for
   `com.fireboltservices.apothecaryquest`. Check the capability and automatic
   signing in Xcode. Use Debug for sandbox devices and a distribution-signed
   Release for TestFlight or the App Store. No background execution mode is
   needed for these visible alerts.
2. Create an APNs signing key in Apple Developer and store its .p8 file
   securely outside the checkout and public site. Configure the Ubuntu
   aipc-anna service with APNS_KEY_FILE pointing to a read-only credential
   file, APNS_TEAM_ID and APNS_KEY_ID. Allow outbound HTTP/2 over port 443
   to api.push.apple.com and api.sandbox.push.apple.com. Verify the public
   and /_sync proxies forward POST /family. Enable this only in a reviewed
   deployment. Keep private keys, tokens and family data out of Git and logs.
3. On a physical phone with a test student, skip alerts and verify the game
   and Family inbox. Open Account → Study reminders, opt in, lock the phone
   and send a nudge from a linked test parent. Check the generic lock screen
   text and the signed-in message. Check acknowledgement on the parent
   screen. Repeat with alerts disabled. Apple acceptance does not guarantee
   delivery. Use a second test family to check account isolation.
4. Before public release update App Store privacy disclosures for family
   content and device identifiers. Test both APNs environments and sign-out.
   Review support procedures for deleting progress and device registrations.

## Immersive battles

Dungeon Run, Potion Rush, Speed Round, Relaxed Study, Daily Mystery and card/Arena
challenges use the shared native battlefield in `App/Battle.swift`. Questions and
four spell choices overlay the forest, with live health, guard, combo and answer
feedback. Navigation tabs stay hidden during combat. Pause offers Resume or Leave;
Speed Round's countdown stops while paused. Accessibility text sizes and short portrait screens use a scrolling
layout; the largest text sizes stack meters and spell choices vertically. Landscape
places controls alongside the battlefield. Reduce Motion
removes moving sprites and projectiles. Artwork provenance is in `ARTWORK.md`.

When changing this screen, use the isolated practice account and check a correct
answer, a miss, enemy defeat/reward, repeated input, next card and final results.
Also check pause/resume, the timed round, long medication names, landscape, large
text and the owl hint. Store and Quest rules remain in their existing owners.

Build 4 carries this battle presentation and the Dungeon Run answer-state fix.
The web game shares the forest/viper assets and uses `annastudy/battle-ui.js` and
`battle-ui.css` for the overlay, spell feedback and pause dialog. Test both study
and solo battles; paused time is excluded from the speed deadline and answer time.

## Build 5 verification

Use a detached checkout of the candidate on the local Mac. Run the catalog, Swift tests and unsigned Release build before testing on the simulator.
Check small phones at XXL and XXXL, landscape at AX5 and a narrow iPad window. Scroll to Pause, Resume and Leave. With VoiceOver, verify the paused battle is hidden, feedback receives focus, and Next returns to the question. Check Reduce Motion, timer suspension on lock, and the visible exit during brewing.
Leave Dungeon Run after the sixth hit before Results. Verify the medal and vault remain. Check that Potion Rush waits for brewing and that a second daily victory does not repeat the bounty.
For an offline mobile web pass, run `node tests/battle-ui.cjs` from the root with Chrome and Playwright available to Node. All requests are intercepted and the session is synthetic.
