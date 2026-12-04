package com.rideledger.fuelwidget.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

sealed class ApiResult<out T> {
    data class Success<T>(val data: T) : ApiResult<T>()
    data class Error(val message: String) : ApiResult<Nothing>()
}

object FuelApiClient {
    private const val CONNECT_TIMEOUT_MS = 12_000
    private const val READ_TIMEOUT_MS = 15_000

    suspend fun fetchFuelGauge(apiBaseUrl: String, widgetToken: String): ApiResult<FuelGaugeData> =
        withContext(Dispatchers.IO) {
            if (widgetToken.isBlank()) {
                return@withContext ApiResult.Error("Widget token not configured")
            }

            val base = apiBaseUrl.trimEnd('/')
            val endpoint = "$base/vehicles/default/fuel-gauge"

            runCatching {
                val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = CONNECT_TIMEOUT_MS
                    readTimeout = READ_TIMEOUT_MS
                    setRequestProperty("Accept", "application/json")
                    setRequestProperty("x-widget-token", widgetToken)
                }

                try {
                    val code = conn.responseCode
                    val stream = if (code in 200..299) conn.inputStream else conn.errorStream
                    val bodyText = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
                    val json = runCatching { JSONObject(bodyText) }.getOrNull()

                    if (code !in 200..299) {
                        val err = json?.optString("error")?.takeIf { it.isNotBlank() }
                            ?: "HTTP $code"
                        return@withContext ApiResult.Error(err)
                    }

                    val dataObj = json?.optJSONObject("data")
                        ?: return@withContext ApiResult.Error("Unexpected server response")

                    ApiResult.Success(FuelGaugeData.fromJson(dataObj))
                } finally {
                    conn.disconnect()
                }
            }.getOrElse { ex ->
                ApiResult.Error(ex.message ?: "Network error")
            }
        }

    suspend fun updateOdometer(
        apiBaseUrl: String,
        widgetToken: String,
        vehicleId: String,
        newOdometer: Long,
    ): ApiResult<Unit> = withContext(Dispatchers.IO) {
        if (widgetToken.isBlank()) {
            return@withContext ApiResult.Error("Widget token not configured")
        }
        if (vehicleId.isBlank()) {
            return@withContext ApiResult.Error("Missing vehicle ID")
        }

        val base = apiBaseUrl.trimEnd('/')
        val endpoint = "$base/vehicles/$vehicleId/odometer"

        runCatching {
            val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                requestMethod = "PATCH"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Accept", "application/json")
                setRequestProperty("x-widget-token", widgetToken)
            }

            try {
                val payload = JSONObject().put("currentOdometer", newOdometer).toString()
                conn.outputStream.use { it.write(payload.toByteArray(Charsets.UTF_8)) }

                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else conn.errorStream
                val bodyText = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
                val json = runCatching { JSONObject(bodyText) }.getOrNull()

                if (code !in 200..299) {
                    val err = json?.optString("error")?.takeIf { it.isNotBlank() }
                        ?: "HTTP $code"
                    return@withContext ApiResult.Error(err)
                }

                ApiResult.Success(Unit)
            } finally {
                conn.disconnect()
            }
        }.getOrElse { ex ->
            ApiResult.Error(ex.message ?: "Network error")
        }
    }
}
