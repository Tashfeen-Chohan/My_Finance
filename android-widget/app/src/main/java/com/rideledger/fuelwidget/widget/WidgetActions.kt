package com.rideledger.fuelwidget.widget

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.glance.GlanceId
import androidx.glance.action.ActionParameters
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.state.updateAppWidgetState
import com.rideledger.fuelwidget.data.ApiResult
import com.rideledger.fuelwidget.data.FuelApiClient
import com.rideledger.fuelwidget.data.WidgetPrefs
import com.rideledger.fuelwidget.ui.OdometerInputActivity
import com.rideledger.fuelwidget.ui.SetupActivity

val GLANCE_SYNC_VERSION = longPreferencesKey("sync_version")
val GLANCE_REFRESHING = booleanPreferencesKey("is_refreshing")
val GLANCE_GAUGE_JSON = stringPreferencesKey("gauge_json")
val GLANCE_UPDATED_MS = longPreferencesKey("updated_ms")
val GLANCE_ERROR = stringPreferencesKey("last_error")
val GLANCE_CONFIGURED = booleanPreferencesKey("is_configured")

class RefreshGaugeAction : ActionCallback {
    override suspend fun onAction(
        context: Context,
        glanceId: GlanceId,
        parameters: ActionParameters,
    ) {
        if (WidgetPrefs.isRefreshing(context)) return

        val apiUrl = WidgetPrefs.getApiBaseUrl(context)
        val token = WidgetPrefs.getWidgetToken(context)

        if (token.isBlank()) {
            WidgetPrefs.saveError(context, "Tap Setup to add widget token")
            updateAllFuelWidgets(context)
            return
        }

        WidgetPrefs.setRefreshing(context, true)
        updateAllFuelWidgets(context)

        try {
            when (val result = FuelApiClient.fetchFuelGauge(apiUrl, token)) {
                is ApiResult.Success -> WidgetPrefs.saveCachedGauge(context, result.data)
                is ApiResult.Error -> WidgetPrefs.saveError(context, result.message)
            }
        } finally {
            WidgetPrefs.setRefreshing(context, false)
            updateAllFuelWidgets(context)
        }
    }
}

suspend fun updateAllFuelWidgets(context: Context) {
    val manager = GlanceAppWidgetManager(context)
    val glanceIds = manager.getGlanceIds(FullScreenFuelWidget::class.java)

    val cached = WidgetPrefs.getCachedGauge(context)
    val gaugeJson = cached?.toJsonString().orEmpty()
    val updatedMs = WidgetPrefs.getLastUpdatedMs(context)
    val errorMsg = WidgetPrefs.getLastError(context).orEmpty()
    val refreshing = WidgetPrefs.isRefreshing(context)
    val configured = WidgetPrefs.isConfigured(context)
    val version = System.nanoTime()

    for (glanceId in glanceIds) {
        updateAppWidgetState(context, glanceId) { prefs ->
            prefs[GLANCE_SYNC_VERSION] = version
            prefs[GLANCE_REFRESHING] = refreshing
            prefs[GLANCE_GAUGE_JSON] = gaugeJson
            prefs[GLANCE_UPDATED_MS] = updatedMs
            prefs[GLANCE_ERROR] = errorMsg
            prefs[GLANCE_CONFIGURED] = configured
        }
        FullScreenFuelWidget().update(context, glanceId)
    }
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
