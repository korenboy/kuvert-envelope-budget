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
// 3. GoogleDataTransport's upload queue (Library/Caches/google-sdks-events): Crashlytics reports
//    and Firebase Sessions events handed to GDT are uploaded by a timer that starts ~0.5 s after
//    process start, with no consent check (GDTCCTUploader +load, GDTCORUploadCoordinator). Events
//    queued by 1.0.0, or before a withdrawal, would go out on the next launch.
// Fix, at the very top of didFinishLaunching (before FirebaseApp.configure() and the GDT timer):
// - once per install: (1) := false, so 1.0.0's value never counts as consent (the JS consent
//   writes `true` again after "Allow");
// - every launch: unless (1) is `true`, remove (2), so the Info.plist default
//   (FirebaseCrashlyticsCollectionEnabled = false) decides, and empty (3).
// A withdrawal still reaches the native SDK only at the next start (JS can only write (1)).

export const RNFB_PREFERENCES_SUITE = 'io.invertase.firebase';
export const RNFB_CRASHLYTICS_KEY = 'crashlytics_auto_collection_enabled';
export const CRASHLYTICS_STICKY_KEY = 'com.crashlytics.data_collection';
export const RESET_MARKER_KEY = 'kuvert_crashlytics_consent_reset_v1';
export const GDT_QUEUE_FOLDER = 'google-sdks-events';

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
    let files = FileManager.default
    // GoogleDataTransport queue: nothing in it may leave without consent. Only its contents are
    // removed; GDT recreates the folder itself.
    if let caches = files.urls(for: .cachesDirectory, in: .userDomainMask).last {
      let queue = caches.appendingPathComponent("${GDT_QUEUE_FOLDER}", isDirectory: true)
      for item in (try? files.contentsOfDirectory(at: queue, includingPropertiesForKeys: nil)) ?? [] {
        try? files.removeItem(at: item)
      }
    }
    guard let support = files.urls(for: .applicationSupportDirectory, in: .userDomainMask).last else {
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
        try? files.setAttributes([.protectionKey: FileProtectionType.none], ofItemAtPath: file.path)
      }
    }
  }
}`;

// The first line inside didFinishLaunchingWithOptions (the opening brace of its signature).
// Everything React Native Firebase adds (FirebaseApp.configure()) comes later in that method.
const DID_FINISH_LAUNCHING = /func\s+application\(\s*_\s+application:\s*UIApplication\s*,\s*didFinishLaunchingWithOptions\b[^{]*\{[ \t]*\n/;
const CONFIGURE_CALL = 'FirebaseApp.configure()';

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
 * Adds the consent sync call as the first statement of didFinishLaunchingWithOptions (so before
 * FirebaseApp.configure(), wherever React Native Firebase puts it) in a Swift AppDelegate, and the
 * helper at the end of the file. Idempotent. Throws when no insertion point is found (a build
 * without the sync must not pass silently).
 */
export function addCrashlyticsConsentSync(appDelegate: string): string {
  let src = removeBlock(appDelegate, CALL_BEGIN, CALL_END);
  src = removeBlock(src, HELPER_BEGIN, HELPER_END);

  const signature = DID_FINISH_LAUNCHING.exec(src);
  if (signature === null) {
    throw new Error('crashlytics-consent-sync: no didFinishLaunchingWithOptions insertion point in AppDelegate.swift');
  }
  const at = signature.index + signature[0].length;
  const configureAt = src.indexOf(CONFIGURE_CALL);
  if (configureAt !== -1 && configureAt < at) {
    throw new Error('crashlytics-consent-sync: FirebaseApp.configure() runs before didFinishLaunchingWithOptions');
  }
  const call = `${CALL_BEGIN}\n${CALL_LINE}\n${CALL_END}\n`;
  src = src.slice(0, at) + call + src.slice(at);

  const trimmed = src.replace(/\s*$/, '\n');
  return `${trimmed}\n${HELPER_BEGIN}\n${HELPER_SWIFT}\n${HELPER_END}\n`;
}
