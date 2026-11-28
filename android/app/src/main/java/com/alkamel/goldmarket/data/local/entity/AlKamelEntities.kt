package com.alkamel.goldmarket.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

/**
 * 1. Saved Price Quotes (Global XAU/USD Ounce, Local Sana'a Karats, USD/YER Exchange Rate).
 */
@Entity(tableName = "saved_prices")
data class SavedPriceEntity(
    @PrimaryKey val assetKey: String,
    val titleAr: String,
    val marketType: String, // "GLOBAL", "LOCAL_SANAA", "FX"
    val karat: Int? = null, // 24, 22, 21, 18, 14, 12 or null for ounce/FX
    val currency: String,   // "USD" or "YER"
    val spotPrice: Double? = null,
    val buyPrice: Double? = null,
    val sellPrice: Double? = null,
    val openPrice: Double? = null,
    val highPrice: Double? = null,
    val lowPrice: Double? = null,
    val previousPrice: Double? = null,
    val changeAmount: Double? = null,
    val changePercent: Double? = null,
    val isConfirmed: Boolean = false,
    val sourceLabel: String,
    val updatedAtMillis: Long
)

/**
 * 2. Historical Price Snapshots for Charts and Real Market Trend Calculation.
 */
@Entity(tableName = "historical_prices")
data class HistoricalPriceEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val assetKey: String,
    val openPrice: Double,
    val highPrice: Double,
    val lowPrice: Double,
    val closePrice: Double,
    val currency: String,
    val recordedAtMillis: Long
)

/**
 * 3. Forecast History Records.
 */
@Entity(tableName = "forecast_records")
data class ForecastRecordEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val assetKey: String,
    val direction: String, // "BULLISH", "BEARISH", "NEUTRAL", "UNCLEAR"
    val entryPrice: Double,
    val targetPrice: Double?,
    val timeframeLabel: String,
    val status: String, // "ACTIVE", "HIT", "MISSED", "EXPIRED"
    val notes: String,
    val createdAtMillis: Long
)

/**
 * 4. User Price & Level Alerts.
 */
@Entity(tableName = "price_alerts")
data class PriceAlertEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val assetKey: String,
    val titleAr: String,
    val condition: String, // "ABOVE", "BELOW"
    val targetPrice: Double,
    val currency: String,
    val isEnabled: Boolean = true,
    val createdAtMillis: Long
)

/**
 * 5. User Watchlist Items.
 */
@Entity(tableName = "watchlist_items")
data class WatchlistItemEntity(
    @PrimaryKey val assetKey: String,
    val titleAr: String,
    val marketType: String,
    val pinnedAtMillis: Long
)

/**
 * 6. User Settings Key-Value Store (Offline preferences, cache freshness threshold, calculator defaults).
 */
@Entity(tableName = "user_settings")
data class UserSettingEntity(
    @PrimaryKey val key: String,
    val value: String,
    val updatedAtMillis: Long
)
