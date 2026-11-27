package com.bidexbank.app

import android.app.Application
import com.onesignal.OneSignal

/**
 * Native OneSignal startup migrated from the Capacitor wrapper.
 * The app ID is the exact ID configured by the wrapper's startup bridge.
 */
class BidexApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        OneSignal.initWithContext(this, ONESIGNAL_APP_ID)
    }

    companion object {
        const val ONESIGNAL_APP_ID = "b654b57d-0348-44e1-8757-42ba6cd8ac16"
    }
}
