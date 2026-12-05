# HWP and HWS desktop releases
The native apps load the current live Production and Sermon sites. Signed desktop releases separately update the installed Electron runtime, native code, and packaged assets. They do not force the software to restart during a service. This workflow never deploys a website or changes service data.

- macOS: universal (Apple Silicon and Intel), DMG installer plus ZIP for updates.
- Windows: x64, per-user NSIS installer and updates.
- Preview packages are isolated, download-only builds with no automatic updater.
- Pilot packages are signed and update from an isolated feed. Install one pilot build, publish a newer pilot build, and verify the installed version changes after quit on both platforms before releasing stable. Test HWP Audience and Stage on a second display and HWS editing and saving.
- Stable installers need to replace the old Mac previews once. The existing previews cannot silently switch to a signed production identity.

In GitHub Actions configure HWP_MAC_CSC_LINK, HWP_MAC_CSC_KEY_PASSWORD, HWP_MAC_APPLE_ID, HWP_MAC_APPLE_APP_SPECIFIC_PASSWORD, HWP_MAC_APPLE_TEAM_ID for the Apple Developer ID build. Configure DESKTOP_WIN_CSC_LINK, DESKTOP_WIN_CSC_KEY_PASSWORD and DESKTOP_WIN_PUBLISHER_NAME for a Windows Authenticode certificate and matching subject common name. Never commit credentials. Keep the signing identities consistent across updates. Run the workflow on desktop-hwp-hws-release. A stable release must be deliberately published after pilot testing; ordinary branch pushes only build previews. Release assets are uploaded before feed metadata. No credentials are baked into installers.

GitHub dispatch requires the workflow on the default branch. From this dedicated release branch, a trusted operator can instead push a release commit with the exact one-line message `Publish signed desktop pilot` or `Publish verified desktop stable`. Ordinary desktop commits build previews only.
