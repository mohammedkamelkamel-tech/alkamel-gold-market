package com.alkamel.goldmarket

import android.app.Application
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.os.LocaleListCompat

class AlKamelApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        // Enforce Arabic (RTL) locale across the entire application lifecycle
        val arabicLocale = LocaleListCompat.forLanguageTags("ar")
        AppCompatDelegate.setApplicationLocales(arabicLocale)
    }
}
