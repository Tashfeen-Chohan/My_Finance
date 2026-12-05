package com.rideledger.fuelwidget.widget

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.glance.GlanceId
import androidx.glance.action.ActionParameters
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.updateAll
import com.rideledger.fuelwidget.data.WidgetPrefs
import com.rideledger.fuelwidget.ui.OdometerInputActivity
import com.rideledger.fuelwidget.ui.SetupActivity
import com.rideledger.fuelwidget.worker.FuelSyncWorker

class RefreshGaugeAction : ActionCallback {
    override suspend fun onAction(
        context: Context,
        glanceId: GlanceId,
        parameters: ActionParameters,
    ) {
        if (WidgetPrefs.isRefreshing(context)) return

        if (WidgetPrefs.getWidgetToken(context).isBlank()) {
            WidgetPrefs.saveError(context, "Tap Setup to add widget token")
            updateAllFuelWidgets(context)
            return
        }

        // Immediately show loading state, then let expedited WorkManager perform network call safely
        WidgetPrefs.setRefreshing(context, true)
        updateAllFuelWidgets(context)
        FuelSyncWorker.triggerImmediateSync(context)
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
