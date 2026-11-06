# Building BIDEX BANK Android

The Android debug APK is built by the GitHub Actions workflow at
`.github/workflows/android-ci.yml`.

## Trigger a build

A push to `main` or a pull request targeting `main` starts the workflow
automatically. You can also start it manually from the repository's Actions tab.

## Download the APK

After a successful run, open the workflow run and download the
`bidex-bank-debug-apk` artifact.

The artifact is a debug build for testing. It is not a signed release for
publishing to Google Play.
