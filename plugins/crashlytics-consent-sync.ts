// Config plugin code (pure: no Expo imports, so node --test can run it). app.config.ts wraps
// addCrashlyticsConsentSync() in withAppDelegate.
//
// Why: crash reports may only leave the device after the user tapped "Allow". Two native copies
// of the Crashlytics switch survive an update and are read inside FirebaseApp.configure(), before
// any JS runs (verified in React Native Firebase 27.1 / firebase-ios-sdk sources, 2026-12-01):
// 1. React Native Firebase's preference `crashlytics_auto_collection_enabled` (UserDefaults suite
//    `io.invertase.firebase`). JS setCrashlyticsCollectionEnabled() only writes it; it beats
//    firebase.json and Info.plist at the next launch. 1.0.0 (opt-out) wrote `true` for everyone
//    who kept analytics on.
// 2. Crashlytics' own sticky copy `com.crashlytics.data_collection` (CLSUserDefaults.plist),
//    written by React Native Firebase at every launch from (1). FIRCrashlytics reads it in its
//    initializer and, when it says enabled, fetches settings and uploads unsent reports right
//    away, before (1) is applied. So it always lags one launch behind the consent.
// Fix, before FirebaseApp.configure():
// - once per install: (1) := false, so 1.0.0's value never counts as consent (the JS consent
//   writes `true` again after "Allow");
// - every launch: unless (1) is `true`, remove (2), so the Info.plist default
//   (FirebaseCrashlyticsCollectionEnabled = false) decides.

export const RNFB_PREFERENCES_SUITE = 'io.invertase.firebase';
export const RNFB_CRASHLYTICS_KEY = 'crashlytics_auto_collection_enabled';
export const CRASHLYTICS_STICKY_KEY = 'com.crashlytics.data_collection';
export const RESET_MARKER_KEY = 'kuvert_crashlytics_consent_reset_v1';

const TAG = 'kuvert-crashlytics-consent';
const CALL_BEGIN = `// @generated begin ${TAG}-call - Kuvert config plugin (DO NOT MODIFY)`;
const CALL_END = `// @generated end ${TAG}-call`;
const HELPER_BEGIN = `// @generated begin ${TAG}-helper - Kuvert config plugin (DO NOT MODIFY)`;
const HELPER_END = `// @generated end ${TAG}-helper`;

export const CALL_LINE = 'KuvertCrashlyticsConsent.syncBeforeFirebaseConfigure()';

const HELPER_SWIFT = `/// Keeps Crashlytics off until the user taps "Allow" (see plugins/crashlytics-consent-sync.ts).
/// Never throws and never crashes: every step is optional.
enum KuvertCrashlyticsConsent {
  static func syncBeforeFirebaseConfigure() {
    let standard = UserDefaults.standard
    let rnfb = UserDefaults(suiteName: "${RNFB_PREFERENCES_SUITE}")
    if !standard.bool(forKey: "${RESET_MARKER_KEY}") {
      rnfb?.set(false, forKey: "${RNFB_CRASHLYTICS_KEY}")
      standard.set(true, forKey: "${RESET_MARKER_KEY}")
    }
    if (rnfb?.object(forKey: "${RNFB_CRASHLYTICS_KEY}") as? Bool) == true { return }
    guard let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).last else {
      return
    }
    // Device: Application Support/<bundle id>/com.crashlytics; simulator: Application Support/com.crashlytics.
    var folders = [support]
    if let bundleId = Bundle.main.bundleIdentifier {
      folders.append(support.appendingPathComponent(bundleId, isDirectory: true))
    }
    for folder in folders {
      let file = folder.appendingPathComponent("com.crashlytics/CLSUserDefaults.plist", isDirectory: false)
      guard let stored = NSDictionary(contentsOf: file) as? [String: Any],
            stored["${CRASHLYTICS_STICKY_KEY}"] != nil else { continue }
      var updated = stored
      updated.removeValue(forKey: "${CRASHLYTICS_STICKY_KEY}")
      if (updated as NSDictionary).write(to: file, atomically: true) {
        // Crashlytics keeps this file readable while the device is locked.
        try? FileManager.default.setAttributes([.protectionKey: FileProtectionType.none], ofItemAtPath: file.path)
      }
    }
  }
}`;

// RNFB's generated FirebaseApp.configure() block, or the line RNFB anchors on when it has not
// run yet (it then inserts configure() right above that line, i.e. below our call).
const RNFB_BLOCK = /^[ \t]*\/\/ @generated begin @react-native-firebase\/app-didFinishLaunchingWithOptions\b.*$/m;
const CONFIGURE_LINE = /^[ \t]*FirebaseApp\.configure\(\)[ \t]*$/m;
const RETURN_SUPER = /^[ \t]*return\s+super\.application\(\s*application\s*,\s*didFinishLaunchingWithOptions:\s*launchOptions\s*\)/m;

function removeBlock(src: string, begin: string, end: string): string {
  const start = src.indexOf(begin);
  if (start === -1) return src;
  const stop = src.indexOf(end, start);
  if (stop === -1) return src;
  let after = stop + end.length;
  if (src[after] === '\n') after += 1;
  return src.slice(0, start) + src.slice(after);
}

/**
 * Adds the consent sync call right before FirebaseApp.configure() in a Swift AppDelegate, and the
 * helper at the end of the file. Idempotent. Throws when no insertion point is found (a build
 * without the sync must not pass silently).
 */
export function addCrashlyticsConsentSync(appDelegate: string): string {
  let src = removeBlock(appDelegate, CALL_BEGIN, CALL_END);
  src = removeBlock(src, HELPER_BEGIN, HELPER_END);

  const anchor = RNFB_BLOCK.exec(src) ?? CONFIGURE_LINE.exec(src) ?? RETURN_SUPER.exec(src);
  if (anchor === null) {
    throw new Error('crashlytics-consent-sync: no FirebaseApp.configure() insertion point in AppDelegate.swift');
  }
  const call = `${CALL_BEGIN}\n${CALL_LINE}\n${CALL_END}\n`;
  src = src.slice(0, anchor.index) + call + src.slice(anchor.index);

  const trimmed = src.replace(/\s*$/, '\n');
  return `${trimmed}\n${HELPER_BEGIN}\n${HELPER_SWIFT}\n${HELPER_END}\n`;
}
