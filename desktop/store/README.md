# Microsoft Store and Mac App Store
The preview installers are separate from the store builds. Store builds load the same live app and use the store's updates for the entire program. The direct updater is left out of the app menu and never activated.

## Microsoft Store
Reserve Heaven's Wake Production and Heaven's Wake Sermon in Partner Center. Copy the exact Package/Identity/Name, Package/Identity/Publisher and PublisherDisplayName for each app; configure them in the corresponding GitHub repository variables. The unsigned .appx is a Windows application package accepted by the Store; Microsoft signs the package after certification. Provide a working App Review login with the right roles, without live production data. Confirm the actual product identities before the first upload.

## Mac App Store
Confirm bundle IDs com.sioncdo.hwp and com.sioncdo.hws in the Apple team, then add the macOS app records and create matching Mac App Store distribution profiles. Build with Apple Distribution and Mac Installer Distribution identities, not Developer ID. Confirm the sandbox permits sign-in, normal operation, and HWP camera/mic, network and two-screen controls. Validate HWS opening, saving, printing and preaching with signed store builds. Use TestFlight or an approved tester setup before releasing. Prepare privacy disclosures and reviewer access; Apple requires enough functionality to justify a desktop app, not just a website shortcut.

The workflow runs package checks on branch pushes and never submits an app. A commit with the exact message Build store submission packages requests the signed Mac and publisher-specific Windows build, once account identities and certificates are configured. Packaging checks use placeholder Windows IDs and unsigned Mac bundles, neither for distribution.
