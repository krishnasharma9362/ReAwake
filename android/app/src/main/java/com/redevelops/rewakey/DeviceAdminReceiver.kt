package com.redevelops.rewakey

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent

class DeviceAdminReceiver : DeviceAdminReceiver() {
  override fun onEnabled(context: Context, intent: Intent) {
    // Device admin activated by the user.
  }

  override fun onDisabled(context: Context, intent: Intent) {
    // Device admin deactivated by the user.
  }
}
