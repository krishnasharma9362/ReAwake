package expo.modules.restuderalarm

import android.view.KeyEvent

/**
 * Blocks the volume-down and mute keys while ReAwake's ringing screen is the
 * foreground app. It is switched on by the JavaScript ring screen and off when
 * the screen closes, so it never fights the phone outside a ring.
 *
 * Volume up is never blocked, and the guard does nothing while another app is
 * in front. Android gives no app a way to keep keys after it loses the screen.
 */
object VolumeKeyGuard {
  @Volatile
  var active: Boolean = false

  /** Called from the module to send a small event to the ring screen. */
  var onBlocked: (() -> Unit)? = null

  fun onKeyDown(keyCode: Int): Boolean {
    if (!active) return false
    if (keyCode == KeyEvent.KEYCODE_VOLUME_DOWN || keyCode == KeyEvent.KEYCODE_VOLUME_MUTE) {
      onBlocked?.invoke()
      return true
    }
    return false
  }
}
