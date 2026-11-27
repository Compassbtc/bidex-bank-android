package com.bidexbank.app

import android.app.Application
import android.util.Log
import com.onesignal.OneSignal

/**
 * Push SDK initialization is non-critical to launching or signing in.
 * Keep SDK initialization failures from terminating the entire application.
 */
class BidexApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        try {
            OneSignal.initWithContext(this, ONESIGNAL_APP_ID)
            Log.i(TAG, "OneSignal initialization completed")
        } catch (error: Throwable) {
            // Capture the exact startup failure in Logcat; app functionality must
            // remain available even if push notification initialization fails.
            Log.e(TAG, "OneSignal initialization failed; continuing app startup", error)
        }
    }

    companion object {
        private const val TAG = "BidexStartup"
        const val ONESIGNAL_APP_ID = "b654b57d-0348-44e1-8757-42ba6cd8ac16"
    }
}
