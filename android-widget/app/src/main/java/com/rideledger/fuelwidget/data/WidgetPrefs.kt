package com.rideledger.fuelwidget.data

import android.content.Context

object WidgetPrefs {
    private const val PREFS_NAME = "rideledger_widget_prefs"
    private const val KEY_API_URL = "api_base_url"
    private const val KEY_WIDGET_TOKEN = "widget_token"
    private const val KEY_WEB_APP_URL = "web_app_url"
    private const val KEY_CACHED_GAUGE = "cached_gauge_json"
    private const val KEY_LAST_UPDATED_MS = "last_updated_ms"
    private const val KEY_LAST_ERROR = "last_error"
    private const val KEY_IS_REFRESHING = "is_refreshing"

    const val DEFAULT_API_URL = "https://my-finance-api-three.vercel.app/api"
    const val DEFAULT_WEB_APP_URL = "https://my-finance-vault.vercel.app/fuel"

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun getApiBaseUrl(context: Context): String =
        prefs(context).getString(KEY_API_URL, DEFAULT_API_URL)?.trim().orEmpty()
            .ifBlank { DEFAULT_API_URL }
            .trimEnd('/')

    fun getWidgetToken(context: Context): String =
        prefs(context).getString(KEY_WIDGET_TOKEN, "")?.trim().orEmpty()

    fun getWebAppUrl(context: Context): String =
        prefs(context).getString(KEY_WEB_APP_URL, DEFAULT_WEB_APP_URL)?.trim().orEmpty()
            .ifBlank { DEFAULT_WEB_APP_URL }

    fun isConfigured(context: Context): Boolean = getWidgetToken(context).isNotBlank()

    fun saveConfig(context: Context, apiUrl: String, widgetToken: String, webAppUrl: String) {
        prefs(context).edit()
            .putString(KEY_API_URL, apiUrl.trim().trimEnd('/'))
            .putString(KEY_WIDGET_TOKEN, widgetToken.trim())
            .putString(KEY_WEB_APP_URL, webAppUrl.trim().ifBlank { DEFAULT_WEB_APP_URL })
            .apply()
    }

    fun getCachedGauge(context: Context): FuelGaugeData? =
        FuelGaugeData.fromJsonString(prefs(context).getString(KEY_CACHED_GAUGE, null))

    fun saveCachedGauge(context: Context, data: FuelGaugeData) {
        prefs(context).edit()
            .putString(KEY_CACHED_GAUGE, data.toJsonString())
            .putLong(KEY_LAST_UPDATED_MS, System.currentTimeMillis())
            .remove(KEY_LAST_ERROR)
            .apply()
    }

    fun getLastUpdatedMs(context: Context): Long =
        prefs(context).getLong(KEY_LAST_UPDATED_MS, 0L)

    fun getLastError(context: Context): String? =
        prefs(context).getString(KEY_LAST_ERROR, null)

    fun saveError(context: Context, message: String?) {
        prefs(context).edit().apply {
            if (message.isNullOrBlank()) remove(KEY_LAST_ERROR)
            else putString(KEY_LAST_ERROR, message)
        }.apply()
    }

    fun isRefreshing(context: Context): Boolean =
        prefs(context).getBoolean(KEY_IS_REFRESHING, false)

    fun setRefreshing(context: Context, refreshing: Boolean) {
        prefs(context).edit().putBoolean(KEY_IS_REFRESHING, refreshing).apply()
    }
}
