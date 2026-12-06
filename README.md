# Plant Pal

Plant Pal is a mobile game where users collect and grow virtual plants. Users can water each plant, earn coins, and spend those coins on seedlings in the Plant Shop. Each plant has its own saved progress and changes appearance as it grows from a seedling into a young and then mature plant.

I built this project to learn how to create a mobile application using React Native, Expo, and TypeScript. The app includes touch input, navigation between a plant gallery, care screen, and shop, plant illustrations, and a custom launcher icon. Plants, coins, watering times, and growth progress are stored locally using Expo SQLite's key-value storage.

The current version has **demo mode enabled**. Watering is available every **5 seconds**, and each successful watering earns **10 coins**. Plants become young after **2 total waterings** and mature after **3**. This lets users demonstrate the growth cycle without waiting several days. The Android APK has been tested on the Android Studio emulator.

## Instructions for Build and Use

Steps to build and/or run the software:

1. Install Node.js 24 and npm, download or clone this repository, and open a terminal in the project folder containing `package.json`.
2. Install the dependency versions recorded in the lockfile:

   ```bash
   npm ci
   ```

3. Run the automated tests, lint check, and TypeScript check:

   ```bash
   npm test
   npx expo lint
   npx tsc --noEmit
   ```

4. Sign in to Expo and build an installable Android APK using the existing `preview` profile:

   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest build --platform android --profile preview
   ```

   Cloud builds require an Expo account with access to the project linked in `app.json`. If you fork the repository, link your copy to an Expo project you own before building. Expo handles the native build and signing in the cloud.

5. When the build finishes, download the APK from the build page. Open it on an Android phone and follow the installation prompts. For an emulator, start the virtual phone from Android Studio's Device Manager and drag the APK onto its window. The preview APK runs independently; it does not need the development server.

**Running during development:** Build and install the `development` APK once, then start the development server:

```bash
npx eas-cli@latest build --platform android --profile development
npx expo start --dev-client
```

After installing that development APK on a running Android emulator, press **a** in the development server terminal to open the app. The development build loads the current project code from the server. The preview APK does not automatically receive source-code edits.

**Restoring daily care:** In `src/utils/garden-save.ts`, change `DEMO_MODE` to `false`. Normal mode allows one rewarded watering per plant per local calendar day, with young plants at 3 care days and mature plants at 7. Existing progress remains saved. Rebuild and install the APK for this setting to change in the standalone app.

Instructions for using the software:

1. Open **Plant Pal**. A new collection starts with one Golden pothos and **30 coins**. The **My Plants** screen displays owned plants, their growth stages, and the current coin balance.
2. Tap a plant to open its care screen. Tap **Water** when it is available to earn **10 coins** and advance that plant's growth. In demo mode, a countdown shows the five-second wait before another watering. Repeated taps during the wait do not earn extra coins.
3. Return to **My Plants**, open **Plant Shop**, and buy a Golden pothos seedling for **30 coins**. The shop shows how many more coins are needed if the balance is too low. Purchases use game coins only.
4. Open the new plant from the purchase confirmation, or return to the gallery and tap any owned plant to switch between them. Numbered names help distinguish purchased plants.
5. Close and reopen the app to continue with the saved collection, coins, and growth progress. Plants do not die or lose growth when the user is away.

## Development Environment

To recreate the development environment, you need the following software and/or libraries with the specified versions:

* **Node.js:** 24.22.3 used for development and verification.
* **npm:** 11.6.2 used with the project lockfile.
* **Expo:** 58.1.0 (SDK 58).
* **React Native:** 0.88.1.
* **React:** 19.3.0.
* **TypeScript:** 6.0.3.
* **Expo Router:** 58.0.33 for screen navigation.
* **Expo SQLite:** 58.0.18 for persistent local storage.
* **Expo Image:** 58.0.19 for displaying the plant artwork.
* **Expo Dev Client:** 58.0.22 for development builds.
* **Android Studio:** 2026.2.2 used for emulator testing, with Android SDK Platform Tools and the `Medium_Phone_API_37.0` virtual device using an Android API 37.0 system image. A physical Android phone can be used instead.
* **Expo account and EAS CLI:** Build commands use `npx eas-cli@latest`; a global EAS CLI installation is not required.

The full dependency list is in `package.json`, and `package-lock.json` records the resolved versions. Use `npm ci` to reproduce those dependencies. When adding an Expo or React Native package, use `npx expo install <package>` to select a compatible version.

## Useful Websites to Learn More

I found these websites useful in developing this software:

* [Expo SDK 58 Documentation](https://docs.expo.dev/versions/v58.0.0/) — References for the Expo libraries used in the project.
* [Set Up an Expo Development Environment](https://docs.expo.dev/get-started/set-up-your-environment/) — Instructions for running apps on a phone or emulator.
* [React Native Documentation](https://reactnative.dev/docs/getting-started) — Guides for components, user input, and mobile interfaces.
* [Introduction to Expo Router](https://docs.expo.dev/router/introduction/) — Information about navigating between screens with file-based routes.
* [Expo SQLite Documentation](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/) — Documentation for persistent storage, including the key-value storage API.
* [Expo Internal Distribution](https://docs.expo.dev/build/internal-distribution/) — Instructions for building and sharing installable Android APKs.
* [Android Emulator Command-Line Guide](https://developer.android.com/studio/run/emulator-commandline) — Options used when troubleshooting emulator startup, memory, and graphics.

## Future Work

* [ ] Add more plant species with their own illustrations and growth stages.
* [ ] Expand the shop with different pots and decorations.
* [ ] Add an in-app setting to switch between demo timing and normal daily care.
* [ ] Allow users to rename plants and remove plants from their collection.
