package com.rideledger.fuelwidget.worker

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.rideledger.fuelwidget.data.ApiResult
import com.rideledger.fuelwidget.data.FuelApiClient
import com.rideledger.fuelwidget.data.WidgetPrefs
import com.rideledger.fuelwidget.widget.updateAllFuelWidgets
import java.util.concurrent.TimeUnit

class FuelSyncWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val apiUrl = WidgetPrefs.getApiBaseUrl(applicationContext)
        val token = WidgetPrefs.getWidgetToken(applicationContext)

        try {
            if (token.isBlank()) {
                WidgetPrefs.saveError(applicationContext, "Tap to configure widget token")
                return Result.success()
            }

            when (val result = FuelApiClient.fetchFuelGauge(apiUrl, token)) {
                is ApiResult.Success -> {
                    WidgetPrefs.saveCachedGauge(applicationContext, result.data)
                }
                is ApiResult.Error -> {
                    WidgetPrefs.saveError(applicationContext, result.message)
                }
            }
        } finally {
            WidgetPrefs.setRefreshing(applicationContext, false)
            updateAllFuelWidgets(applicationContext)
        }

        return Result.success()
    }

    companion object {
        private const val PERIODIC_WORK_NAME = "rideledger_fuel_periodic_sync"
        private const val IMMEDIATE_WORK_NAME = "rideledger_fuel_immediate_sync"

        fun schedulePeriodicSync(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val request = PeriodicWorkRequestBuilder<FuelSyncWorker>(60, TimeUnit.MINUTES)
                .setConstraints(constraints)
                .build()

            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                PERIODIC_WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request
            )
        }

        fun triggerImmediateSync(context: Context) {
            val request = OneTimeWorkRequestBuilder<FuelSyncWorker>().build()
            WorkManager.getInstance(context).enqueueUniqueWork(
                IMMEDIATE_WORK_NAME,
                ExistingWorkPolicy.REPLACE,
                request
            )
        }
    }
}
