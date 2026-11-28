package com.alkamel.goldmarket.core.preferences

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.themeDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "alkamel_theme_preferences"
)

class ThemePreferences(private val context: Context) {

    private object Keys {
        val DARK_MODE_ENABLED = booleanPreferencesKey("dark_mode_enabled")
    }

    /**
     * Default appearance is Luxury Dark Mode (true).
     * Users can switch to Light Mode at any time from Settings.
     */
    val isDarkModeFlow: Flow<Boolean> = context.themeDataStore.data.map { prefs ->
        prefs[Keys.DARK_MODE_ENABLED] ?: true
    }

    suspend fun setDarkMode(enabled: Boolean) {
        context.themeDataStore.edit { prefs ->
            prefs[Keys.DARK_MODE_ENABLED] = enabled
        }
    }
}
