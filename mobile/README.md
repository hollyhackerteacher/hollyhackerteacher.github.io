# Apothecary Quest mobile app

This Capacitor project packages the existing game for iPhone and Android. The
website in `../annastudy/` remains the source of truth. `npm run sync` copies its
current files into the native projects. The app uses the live Apothecary Quest
account and sync API, so sign in with the same account on the website and app.
Browser storage and app storage are separate; saved progress moves between them
through the signed-in account.

The application ID is `com.fireboltservices.apothecaryquest`. The native app
starts at `https://localhost` on Android and `capacitor://localhost` on iOS.
Both origins are allowed by the deployed sync API. Android backups are disabled
for the local game data; account progress is stored by the sync service.

## Work on Windows

Install Node.js 24 or newer and Android Studio with the Android SDK. In
PowerShell, from this directory:

```powershell
npm ci
npm run sync
npx cap open android
```

In Android Studio, choose an emulator and run the `app` configuration. You can
also build the debug APK from `mobile/android`:

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
.\gradlew.bat assembleDebug
```

The APK is at `android/app/build/outputs/apk/debug/app-debug.apk`. It is a debug
build for local testing, not a signed Play Store release.

After editing the website, rerun `npm run sync` before the next native build.
To regenerate the editable, code-drawn icon and launch images, install Pillow
(`python -m pip install Pillow`) and run `python scripts/generate-branding.py`.
The generated artwork is committed, so Pillow is not needed for normal builds.

## Publish on Google Play

Google Play uses a signed Android App Bundle (`.aab`), not the debug APK above.
The Android package name is `com.fireboltservices.apothecaryquest`; keep it
stable after the first Play release. The app currently uses version code `1`
and version name `1.0` in `android/app/build.gradle`. Increase the version code
for each later Play upload.

1. Create a [Play Console](https://play.google.com/console/) developer account.
   Google currently charges a one-time US$25 fee and verifies the account
   holder's identity. New personal accounts may also have a device verification
   and closed testing requirement before public distribution. Device
   verification requires temporary access to a real, non-rooted Android phone
   running Android 10 or newer; the Windows emulator cannot complete it.
2. Complete release readiness before submission: add a prominent **Request
   account deletion** path inside the app and a public web page where a former
   user can request deletion. The current privacy page offers an email address,
   but the account screen does not yet have that direct path. Fulfill requests
   by deleting the account and its associated progress. Also prepare a separate,
   reusable student reviewer account; Play reviewers must be able to sign in
   without waiting for a class join approval or one-time code.
3. In Play Console, click **Create app**. Name it **Apothecary Quest**, classify
   it as a **Game**, choose **Free**, provide the support email, and complete
   the required declarations. Use the package name above. Fill in the dashboard
   tasks: store listing text, screenshots and graphics, app category, content
   rating, target audience, privacy policy URL, Data safety, account deletion
   URL, and **App access** reviewer credentials. Describe the actual student and
   parent email collection and progress storage accurately in Data safety.
4. In Windows PowerShell, from `mobile`, run `npm ci` and `npm run sync`. Open
   Android Studio with `npx cap open android` and wait for Gradle Sync to finish.
   Choose **Build → Generate Signed Bundle / APK**. Select **Android App
   Bundle**, then **Next**.
5. At **Key store path**, choose **Create new**. Save the upload `.jks` outside
   this repository and back it up securely. Enter a strong keystore password,
   an alias (for example `apothecary-upload`), a key password, validity, and
   your certificate identity fields. Return to the signing screen, select the
   new key and alias, choose the **release** variant, and click **Create**.
   Android Studio reports the signed `.aab` location when finished. Do not
   commit the keystore or passwords. Google Play App Signing will hold the app
   signing key; this local key is your upload key.
6. In Play Console, use **Test and release → Testing → Internal testing → Create
   new release** to upload the `.aab` first. Add a tester's Google account,
   install from the opt-in link, and test sign-in, practice, sync, and account
   deletion on a real device. The emulator check here is useful but cannot
   replace a real-device and Play-delivered build check.
7. If Play Console requires closed testing for your personal account, create a
   closed testing release and keep at least 12 testers opted in continuously
   for 14 days. Then apply for production access from the Play Console
   dashboard. Once approved, create a **Production** release using the tested
   bundle, review the declarations, and submit it for Google's review.

For later releases, increase `versionCode`, run `npm run sync`, generate a new
signed bundle with the same upload key, and submit it to the appropriate track.
The Android target SDK is currently API 37, which exceeds Google's current
minimum for new app submissions.

## First iPhone build: detailed Mac steps

These steps start from a Mac that has never opened this project. Xcode and its
command line tools are free. You will sign in with the Apple Account associated
with your paid Apple Developer membership.

1. On the Mac, open **System Settings → General → Software Update** and install
   updates needed by the latest Xcode. In the **Mac App Store**, install or
   update **Xcode** to version 27 or newer. Open Xcode once and accept its
   license and any additional component installs. Then choose **Xcode → Settings
   → Locations** and set **Command Line Tools** to the installed Xcode version.
2. Install **Node.js 24 or newer** from [nodejs.org](https://nodejs.org/). Open
   **Terminal** (Applications → Utilities → Terminal), then enter `node --version`
   and `xcodebuild -version` to check both installations.
3. In Terminal, download this repository. You can paste this entire command:

   ```sh
   git clone https://github.com/hollyhackerteacher/hollyhackerteacher.github.io.git
   ```

   If you already cloned it, open its folder in Terminal and use `git pull`
   instead. Then enter:

   ```sh
   cd hollyhackerteacher.github.io/mobile
   npm ci
   npm run sync
   npx cap open ios
   ```

   `npm run sync` copies the latest game into the iPhone project. The last
   command opens the project in Xcode. If macOS asks whether to trust it, choose
   **Trust and Open**. Allow Xcode to finish its initial package resolution.
4. In Xcode, choose **Xcode → Settings → Apple Accounts**. Click **+**, add the
   Apple Account for your developer membership, and finish the sign-in prompts.
5. In the left Project navigator, click the blue **App** project icon near the
   top. In the editor, select the **App** target (under **Targets**), then click
   **Signing & Capabilities**. Check **Automatically manage signing**, choose
   your developer **Team**, and verify **Bundle Identifier** reads
   `com.fireboltservices.apothecaryquest`. If Xcode shows **Set Up Signing**, click
   it and choose the same team. Wait for the signing warning to clear.
6. Connect the iPhone to the Mac with a cable. Unlock it and tap **Trust This
   Computer** if asked. In the Xcode toolbar near the Run triangle, click the
   device selector and select your iPhone. If it says the device is unavailable,
   wait for setup to finish. In the iPhone's **Settings → Privacy & Security →
   Developer Mode**, enable Developer Mode if Xcode asks, then restart the phone
   and confirm the prompt. If Xcode offers **Register Device**, click it.
7. Click Xcode's **Run** triangle (or press ⌘R). The first build can take a few
   minutes. When it succeeds, **Apothecary Quest** opens on the iPhone. Sign in
   with an existing game account, answer a few questions, open **Account**, and
   check that progress says **Saved** or **Progress synced**. Check the same
   account on the website to verify the answers moved across. If the build
   fails, copy the *first red error* from Xcode's Issue navigator and send it
   back; later errors are often a consequence of the first one.

## Put the iPhone build in TestFlight

1. In a browser, sign in at [App Store Connect](https://appstoreconnect.apple.com/).
   Open **Apps**, click **+ → New App**, select **iOS**, and enter **Apothecary
   Quest**. Use **com.fireboltservices.apothecaryquest** as the bundle ID. If the
   bundle ID is absent, first create it under **Certificates, Identifiers &
   Profiles → Identifiers** in the Apple Developer account, then return to App
   Store Connect. Choose a unique SKU such as `apothecary-quest-001` and click
   **Create**. If the name or identifier is already in your account, use that
   existing app record; if another account owns it, ask before changing the
   identifier in code.
2. Return to Xcode. Click the blue **App** project, choose the **App** target,
   then **General → Identity**. Confirm **Version** is `1.0` and **Build** is `1`.
   Increase **Build** for every later upload (`2`, `3`, etc.).
3. In the toolbar device selector, choose **Any iOS Device (arm64)** (or the
   equivalent generic iOS device). From the top menu, choose **Product →
   Archive**. Wait for the archive to finish; Xcode opens **Organizer**.
4. In Organizer, select the new archive, click **Distribute App**, choose **App
   Store Connect**, and follow the prompts to **Upload**. Use automatic signing
   if offered. If Xcode offers **TestFlight Internal Only**, choose it only when
   testing with App Store Connect team members; use the regular App Store
   Connect distribution to allow classmates or other external testers later.
5. Back in App Store Connect, open the app's **TestFlight** tab. Wait for the
   uploaded build to finish processing. Apple may ask for export compliance or
   other build information; answer those prompts in App Store Connect. Under
   **Internal Testing**, click **+** to make a group. Open that group, click
   **Add Builds**, select the uploaded build, and enter **What to Test**. Click
   **Invite Testers** and select your own App Store Connect user. If your name
   is absent, add it in **Users and Access** first.
6. On the iPhone, install Apple's **TestFlight** app from the App Store. Accept
   the invitation Apple emails you, then tap **Install** for Apothecary Quest.
   Launch it and repeat the sign-in and sync check. Internal testing is for
   App Store Connect users; inviting classmates as external testers is a
   separate step and can require Apple's beta review.

Keep Apple signing credentials, provisioning profiles, and certificates out of
this repository. The iOS project was generated on Windows, but its first compile,
signing, and TestFlight upload must happen on your Mac.

## Checks already run

- `npm test` for the main project: 44 passed.
- `npm audit` in this directory: 0 vulnerabilities.
- `npm run sync`: Android and iOS projects updated.
- Android `assembleDebug`: successful.
- Android emulator: sign-in page rendered; a deliberately invalid login reached
  the live API and returned the expected error.
