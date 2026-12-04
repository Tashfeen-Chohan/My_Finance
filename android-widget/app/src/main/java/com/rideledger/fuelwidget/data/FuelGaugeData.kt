package com.rideledger.fuelwidget.data

import org.json.JSONObject
import java.text.NumberFormat
import java.util.Locale

data class FuelGaugeData(
    val vehicleId: String,
    val vehicleName: String,
    val unit: String,
    val hasFullTankRefill: Boolean,
    val currentOdometer: Long,
    val minOdometer: Long,
    val maxOdometer: Long,
    val refillOdometer: Long,
    val refillDate: String?,
    val stationName: String?,
    val fullTankDistance: Long,
    val reserveDistance: Long,
    val kmDriven: Long,
    val kmToReserve: Long,
    val kmRemaining: Long,
    val fuelPercent: Int,
    val expectedReserveOdometer: Long,
    val expectedEmptyOdometer: Long,
    val status: String,
    val statusLabel: String,
) {
    fun toJsonString(): String = JSONObject().apply {
        put("vehicleId", vehicleId)
        put("vehicleName", vehicleName)
        put("unit", unit)
        put("hasFullTankRefill", hasFullTankRefill)
        put("currentOdometer", currentOdometer)
        put("minOdometer", minOdometer)
        put("maxOdometer", maxOdometer)
        put("refillOdometer", refillOdometer)
        put("refillDate", refillDate ?: JSONObject.NULL)
        put("stationName", stationName ?: JSONObject.NULL)
        put("fullTankDistance", fullTankDistance)
        put("reserveDistance", reserveDistance)
        put("kmDriven", kmDriven)
        put("kmToReserve", kmToReserve)
        put("kmRemaining", kmRemaining)
        put("fuelPercent", fuelPercent)
        put("expectedReserveOdometer", expectedReserveOdometer)
        put("expectedEmptyOdometer", expectedEmptyOdometer)
        put("status", status)
        put("statusLabel", statusLabel)
    }.toString()

    companion object {
        fun fromJson(json: JSONObject): FuelGaugeData = FuelGaugeData(
            vehicleId = json.optString("vehicleId", ""),
            vehicleName = json.optString("vehicleName", "Vehicle"),
            unit = json.optString("unit", "km"),
            hasFullTankRefill = json.optBoolean("hasFullTankRefill", false),
            currentOdometer = json.optLong("currentOdometer", 0L),
            minOdometer = json.optLong("minOdometer", 0L),
            maxOdometer = json.optLong("maxOdometer", 0L),
            refillOdometer = json.optLong("refillOdometer", 0L),
            refillDate = json.optString("refillDate", "").ifBlank { null },
            stationName = json.optString("stationName", "").ifBlank { null },
            fullTankDistance = json.optLong("fullTankDistance", 400L).coerceAtLeast(1L),
            reserveDistance = json.optLong("reserveDistance", 90L),
            kmDriven = json.optLong("kmDriven", 0L),
            kmToReserve = json.optLong("kmToReserve", 0L),
            kmRemaining = json.optLong("kmRemaining", 0L),
            fuelPercent = json.optInt("fuelPercent", 0).coerceIn(0, 100),
            expectedReserveOdometer = json.optLong("expectedReserveOdometer", 0L),
            expectedEmptyOdometer = json.optLong("expectedEmptyOdometer", 0L),
            status = json.optString("status", "healthy"),
            statusLabel = json.optString("statusLabel", "Healthy Range"),
        )

        fun fromJsonString(raw: String?): FuelGaugeData? {
            if (raw.isNullOrBlank()) return null
            return runCatching { fromJson(JSONObject(raw)) }.getOrNull()
        }
    }
}

fun formatNumber(value: Long): String =
    NumberFormat.getNumberInstance(Locale.US).format(value)
