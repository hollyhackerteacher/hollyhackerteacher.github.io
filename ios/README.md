# Apothecary Quest for iPhone and iPad

This SwiftUI target uses the existing app identifier, artwork and launch screen.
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
There is no account creation or data reset in the app. Parent and teacher
portals, boss exams, companions, decorations and other advanced modes remain
on the website. Study packet ambiguities are listed in ../annastudy/SOURCE_REVIEW.md.
Have the course owner review the content before public distribution.

1. Check sign-in failures, sign in and compare stars and plots with the website.
2. Finish a name round, review due cards, plant a seed, and verify the changes
   and activity on the website. Check that class practice leaves mastery alone.
3. After login, disconnect, answer cards, quit and reopen. Reconnect and retry
   sync. Sign out and check another test student cannot see the first save.
4. Check small screens, landscape, VoiceOver and large text, plus iPad layout.
5. In App Store Connect select the same bundle ID and public availability.
   Increment the build number on subsequent uploads. Archive for Any iOS Device,
   then use Organizer → Distribute App → App Store Connect. Test the upload in
   TestFlight before submitting it for App Review. Supply a working reviewer
   student login privately, current screenshots, privacy disclosures, support
   and privacy URLs, and an accurate age rating. Explain the account requirement
   and how students receive access. Review the privacy notice for native storage.
   Never use a real student's login for review.

For the standalone logic checks, run from the repository root on macOS:

```sh
swiftc ios/App/Game.swift ios/Tests/main.swift -o /tmp/quest-tests
/tmp/quest-tests
```
