package com.alkamel.goldmarket.data.local.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import com.alkamel.goldmarket.data.local.entity.ForecastRecordEntity
import com.alkamel.goldmarket.data.local.entity.HistoricalPriceEntity
import com.alkamel.goldmarket.data.local.entity.PriceAlertEntity
import com.alkamel.goldmarket.data.local.entity.SavedPriceEntity
import com.alkamel.goldmarket.data.local.entity.UserSettingEntity
import com.alkamel.goldmarket.data.local.entity.WatchlistItemEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface SavedPriceDao {
    @Query("SELECT * FROM saved_prices ORDER BY updatedAtMillis DESC")
    fun observeAllPrices(): Flow<List<SavedPriceEntity>>

    @Query("SELECT * FROM saved_prices WHERE assetKey = :assetKey LIMIT 1")
    suspend fun getByAssetKey(assetKey: String): SavedPriceEntity?

    @Query("SELECT MAX(updatedAtMillis) FROM saved_prices")
    fun observeLastUpdatedAt(): Flow<Long?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(prices: List<SavedPriceEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(price: SavedPriceEntity)

    @Query("DELETE FROM saved_prices")
    suspend fun clearAll()
}

@Dao
interface HistoricalPriceDao {
    @Query("SELECT * FROM historical_prices WHERE assetKey = :assetKey ORDER BY recordedAtMillis ASC")
    fun observeHistoryForAsset(assetKey: String): Flow<List<HistoricalPriceEntity>>

    @Query("SELECT * FROM historical_prices ORDER BY recordedAtMillis DESC LIMIT 60")
    fun observeRecentHistory(): Flow<List<HistoricalPriceEntity>>

    @Query("SELECT COUNT(*) FROM historical_prices")
    fun observeCount(): Flow<Int>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(point: HistoricalPriceEntity)

    @Query("DELETE FROM historical_prices")
    suspend fun clearAll()
}

@Dao
interface ForecastRecordDao {
    @Query("SELECT * FROM forecast_records ORDER BY createdAtMillis DESC")
    fun observeAll(): Flow<List<ForecastRecordEntity>>

    @Query("SELECT COUNT(*) FROM forecast_records")
    fun observeCount(): Flow<Int>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(record: ForecastRecordEntity)

    @Query("DELETE FROM forecast_records")
    suspend fun clearAll()
}

@Dao
interface PriceAlertDao {
    @Query("SELECT * FROM price_alerts ORDER BY createdAtMillis DESC")
    fun observeAll(): Flow<List<PriceAlertEntity>>

    @Query("SELECT COUNT(*) FROM price_alerts")
    fun observeCount(): Flow<Int>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(alert: PriceAlertEntity)

    @Query("DELETE FROM price_alerts WHERE id = :id")
    suspend fun deleteById(id: Long)

    @Query("DELETE FROM price_alerts")
    suspend fun clearAll()
}

@Dao
interface WatchlistDao {
    @Query("SELECT * FROM watchlist_items ORDER BY pinnedAtMillis DESC")
    fun observeAll(): Flow<List<WatchlistItemEntity>>

    @Query("SELECT COUNT(*) FROM watchlist_items")
    fun observeCount(): Flow<Int>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: WatchlistItemEntity)

    @Query("DELETE FROM watchlist_items WHERE assetKey = :assetKey")
    suspend fun remove(assetKey: String)

    @Query("DELETE FROM watchlist_items")
    suspend fun clearAll()
}

@Dao
interface UserSettingDao {
    @Query("SELECT * FROM user_settings")
    fun observeAll(): Flow<List<UserSettingEntity>>

    @Query("SELECT value FROM user_settings WHERE `key` = :key LIMIT 1")
    fun observeValue(key: String): Flow<String?>

    @Query("SELECT * FROM user_settings WHERE `key` = :key LIMIT 1")
    suspend fun getByKey(key: String): UserSettingEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(setting: UserSettingEntity)

    @Query("DELETE FROM user_settings")
    suspend fun clearAll()
}
