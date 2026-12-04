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
