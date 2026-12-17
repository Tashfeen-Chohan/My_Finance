package com.rideledger.fuelwidget.data

import org.json.JSONObject
import java.text.NumberFormat
import java.util.Locale

data class WidgetReminderTarget(
    val title: String,
    val minOdometer: Long?,
    val maxOdometer: Long?,
    val targetOdometer: Long,
    val kmRemaining: Long,
    val isOverdue: Boolean,
) {
    fun formatRange(unit: String): String =
        if (minOdometer != null && maxOdometer != null && minOdometer != maxOdometer) {
            "${formatNumber(minOdometer)}–${formatNumber(maxOdometer)} $unit"
        } else {
            "${formatNumber(targetOdometer)} $unit"
        }

    fun toJson(): JSONObject = JSONObject().apply {
        put("title", title)
        put("minOdometer", minOdometer ?: JSONObject.NULL)
        put("maxOdometer", maxOdometer ?: JSONObject.NULL)
        put("targetOdometer", targetOdometer)
        put("kmRemaining", kmRemaining)
        put("isOverdue", isOverdue)
    }

    companion object {
        fun fromJson(json: JSONObject?): WidgetReminderTarget? {
            if (json == null) return null
            val target = json.optLong("targetOdometer", 0L)
            if (target <= 0L) return null
            val min = if (json.isNull("minOdometer")) null else json.optLong("minOdometer", 0L).takeIf { it > 0L }
            val max = if (json.isNull("maxOdometer")) null else json.optLong("maxOdometer", 0L).takeIf { it > 0L }
            return WidgetReminderTarget(
                title = json.optString("title", ""),
                minOdometer = min,
                maxOdometer = max,
                targetOdometer = target,
                kmRemaining = json.optLong("kmRemaining", 0L),
                isOverdue = json.optBoolean("isOverdue", false),
            )
        }
    }
}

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
    val fuelTier: String = "good",
    val statusLabel: String,
    val nextOilChange: WidgetReminderTarget? = null,
    val nextService: WidgetReminderTarget? = null,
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
        put("fuelTier", fuelTier)
        put("statusLabel", statusLabel)
        put("upcomingReminders", JSONObject().apply {
            put("nextOilChange", nextOilChange?.toJson() ?: JSONObject.NULL)
            put("nextService", nextService?.toJson() ?: JSONObject.NULL)
        })
    }.toString()

    companion object {
        private fun resolveTier(status: String, fuelPercent: Int, explicitTier: String?): String {
            if (!explicitTier.isNullOrBlank()) return explicitTier
            return when {
                status == "no_refill" -> "no_refill"
                status == "empty" -> "empty"
                status == "reserve" -> "reserve"
                fuelPercent >= 80 -> "full"
                fuelPercent >= 50 -> "good"
                else -> "moderate"
            }
        }

        fun fromJson(json: JSONObject): FuelGaugeData {
            val remindersObj = json.optJSONObject("upcomingReminders")
            val fuelPct = json.optInt("fuelPercent", 0).coerceIn(0, 100)
            val status = json.optString("status", "healthy")
            val tier = resolveTier(status, fuelPct, json.optString("fuelTier", "").ifBlank { null })
            return FuelGaugeData(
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
                fuelPercent = fuelPct,
                expectedReserveOdometer = json.optLong("expectedReserveOdometer", 0L),
                expectedEmptyOdometer = json.optLong("expectedEmptyOdometer", 0L),
                status = status,
                fuelTier = tier,
                statusLabel = json.optString("statusLabel", "Good Range"),
                nextOilChange = WidgetReminderTarget.fromJson(remindersObj?.optJSONObject("nextOilChange")),
                nextService = WidgetReminderTarget.fromJson(remindersObj?.optJSONObject("nextService")),
            )
        }

        fun fromJsonString(raw: String?): FuelGaugeData? {
            if (raw.isNullOrBlank()) return null
            return runCatching { fromJson(JSONObject(raw)) }.getOrNull()
        }
    }
}

fun formatNumber(value: Long): String =
    NumberFormat.getNumberInstance(Locale.US).format(value)
