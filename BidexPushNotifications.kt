package com.bidexbank.app

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.onesignal.OneSignal

/**
 * Native user identity and permission lifecycle migrated from the wrapper's
 * OneSignal document-start bridge. Never send email or access tokens as aliases.
 */
object BidexPushNotifications {
    fun identify(userId: String?) {
        if (!userId.isNullOrBlank()) runCatching { OneSignal.login(userId) }
    }

    fun clearIdentity() {
        runCatching { OneSignal.logout() }
    }

    suspend fun requestPermissionIfNeeded(activity: Activity) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        if (ContextCompat.checkSelfPermission(
                activity,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        ) return
        OneSignal.Notifications.requestPermission(false)
    }
}
