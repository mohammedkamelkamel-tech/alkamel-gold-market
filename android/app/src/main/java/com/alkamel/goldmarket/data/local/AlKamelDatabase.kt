package com.alkamel.goldmarket.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import com.alkamel.goldmarket.data.local.dao.ForecastRecordDao
import com.alkamel.goldmarket.data.local.dao.HistoricalPriceDao
import com.alkamel.goldmarket.data.local.dao.PriceAlertDao
import com.alkamel.goldmarket.data.local.dao.SavedPriceDao
import com.alkamel.goldmarket.data.local.dao.UserSettingDao
import com.alkamel.goldmarket.data.local.dao.WatchlistDao
import com.alkamel.goldmarket.data.local.entity.ForecastRecordEntity
import com.alkamel.goldmarket.data.local.entity.HistoricalPriceEntity
import com.alkamel.goldmarket.data.local.entity.PriceAlertEntity
import com.alkamel.goldmarket.data.local.entity.SavedPriceEntity
import com.alkamel.goldmarket.data.local.entity.UserSettingEntity
import com.alkamel.goldmarket.data.local.entity.WatchlistItemEntity

@Database(
    entities = [
        SavedPriceEntity::class,
        HistoricalPriceEntity::class,
        ForecastRecordEntity::class,
        PriceAlertEntity::class,
        WatchlistItemEntity::class,
        UserSettingEntity::class
    ],
    version = 2,
    exportSchema = false
)
abstract class AlKamelDatabase : RoomDatabase() {
    abstract fun savedPriceDao(): SavedPriceDao
    abstract fun historicalPriceDao(): HistoricalPriceDao
    abstract fun forecastRecordDao(): ForecastRecordDao
    abstract fun priceAlertDao(): PriceAlertDao
    abstract fun watchlistDao(): WatchlistDao
    abstract fun userSettingDao(): UserSettingDao

    companion object {
        @Volatile
        private var INSTANCE: AlKamelDatabase? = null

        fun getInstance(context: Context): AlKamelDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    AlKamelDatabase::class.java,
                    "alkamel_gold_market.db"
                )
                    .fallbackToDestructiveMigration()
                    .build()
                INSTANCE = instance
                instance
            }
        }
    }
}
