const {
  withAndroidManifest,
  withMainActivity,
  AndroidConfig,
} = require("expo/config-plugins");

/**
 * The ringing screen is the main Android activity. These settings let it cover
 * the lock screen and wake the display where Android allows it. The same
 * activity also blocks the volume-down and mute keys while it is in front.
 */
module.exports = function withAlarmActivity(config) {
  config = withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    const activities = app.activity || [];
    const main =
      activities.find((item) => String(item.$["android:name"]).endsWith(".MainActivity")) ||
      activities[0];
    if (!main) return cfg;
    main.$["android:launchMode"] = "singleTask";
    main.$["android:showWhenLocked"] = "true";
    main.$["android:turnScreenOn"] = "true";
    main.$["android:excludeFromRecents"] = "false";
    return cfg;
  });

  config = withMainActivity(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes("VolumeKeyGuard")) {
      cfg.modResults.contents = src;
      return cfg;
    }
    if (!src.includes("import android.view.KeyEvent")) {
      src = src.replace(/^(package .*\r?\n)/m, "$1\nimport android.view.KeyEvent\nimport android.view.WindowManager\n");
    } else if (!src.includes("import android.view.WindowManager")) {
      src = src.replace("import android.view.KeyEvent", "import android.view.KeyEvent\nimport android.view.WindowManager");
    }
    if (!src.includes("setShowWhenLocked(true)")) {
      src = src.replace(
        /super\.onCreate\(null\);/,
        `super.onCreate(null);

    // Runtime lock-screen flags sit beside the manifest flags.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
          WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
      )
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);`,
      );
    }
    const override = `
  // Blocks volume down and mute while ReAwake's ringing screen is in front.
  // Volume up still works, and the keys behave normally in every other screen.
  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    if (expo.modules.restuderalarm.VolumeKeyGuard.onKeyDown(keyCode)) return true
    return super.onKeyDown(keyCode, event)
  }
`;
    const lastBrace = src.lastIndexOf("}");
    if (lastBrace === -1) {
      cfg.modResults.contents = src;
      return cfg;
    }
    src = `${src.slice(0, lastBrace)}${override}${src.slice(lastBrace)}`;
    cfg.modResults.contents = src;
    return cfg;
  });

  return config;
};
