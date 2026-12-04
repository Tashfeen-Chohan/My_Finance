package com.rideledger.fuelwidget.widget

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.glance.GlanceId
import androidx.glance.action.ActionParameters
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.updateAll
import com.rideledger.fuelwidget.data.ApiResult
import com.rideledger.fuelwidget.data.FuelApiClient
import com.rideledger.fuelwidget.data.WidgetPrefs
import com.rideledger.fuelwidget.ui.OdometerInputActivity
import com.rideledger.fuelwidget.ui.SetupActivity

val KEY_DELTA_KM = ActionParameters.Key<Int>("delta_km")

class RefreshGaugeAction : ActionCallback {
    override suspend fun onAction(
        context: Context,
        glanceId: GlanceId,
        parameters: ActionParameters,
    ) {
        val apiUrl = WidgetPrefs.getApiBaseUrl(context)
        val token = WidgetPrefs.getWidgetToken(context)

        if (token.isBlank()) {
            WidgetPrefs.saveError(context, "Tap Setup to add widget token")
            updateAllFuelWidgets(context)
            return
        }

        when (val result = FuelApiClient.fetchFuelGauge(apiUrl, token)) {
            is ApiResult.Success -> WidgetPrefs.saveCachedGauge(context, result.data)
            is ApiResult.Error -> WidgetPrefs.saveError(context, result.message)
        }
        updateAllFuelWidgets(context)
    }
}

class QuickAddOdometerAction : ActionCallback {
    override suspend fun onAction(
        context: Context,
        glanceId: GlanceId,
        parameters: ActionParameters,
    ) {
        val delta = parameters[KEY_DELTA_KM] ?: return
        val cached = WidgetPrefs.getCachedGauge(context) ?: return
        val apiUrl = WidgetPrefs.getApiBaseUrl(context)
        val token = WidgetPrefs.getWidgetToken(context)

        val targetOdo = (cached.currentOdometer + delta).coerceIn(cached.minOdometer, cached.maxOdometer)
        if (targetOdo == cached.currentOdometer) return

        when (val updateRes = FuelApiClient.updateOdometer(apiUrl, token, cached.vehicleId, targetOdo)) {
            is ApiResult.Success -> {
                when (val fetchRes = FuelApiClient.fetchFuelGauge(apiUrl, token)) {
                    is ApiResult.Success -> WidgetPrefs.saveCachedGauge(context, fetchRes.data)
                    is ApiResult.Error -> WidgetPrefs.saveError(context, fetchRes.message)
                }
            }
            is ApiResult.Error -> WidgetPrefs.saveError(context, updateRes.message)
        }
        updateAllFuelWidgets(context)
    }
}

suspend fun updateAllFuelWidgets(context: Context) {
    MinimalFuelWidget().updateAll(context)
    CompactFuelWidget().updateAll(context)
    DetailedFuelWidget().updateAll(context)
    FullScreenFuelWidget().updateAll(context)
}

fun buildOdometerDialogIntent(context: Context): Intent =
    Intent(context, OdometerInputActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }

fun buildSetupIntent(context: Context): Intent =
    Intent(context, SetupActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }

fun buildWebAppIntent(context: Context): Intent =
    Intent(Intent.ACTION_VIEW, Uri.parse(WidgetPrefs.getWebAppUrl(context))).apply {
        flags = Intent.FLAG_ACTIVITY_NEW_TASK
    }
