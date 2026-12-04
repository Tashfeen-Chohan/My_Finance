package com.rideledger.fuelwidget.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.action.actionParametersOf
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.ContentScale
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.rideledger.fuelwidget.data.FuelGaugeData
import com.rideledger.fuelwidget.data.WidgetPrefs
import com.rideledger.fuelwidget.data.formatNumber
import com.rideledger.fuelwidget.worker.FuelSyncWorker
import java.text.SimpleDateFormat
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.Date
import java.util.Locale

private object WidgetColors {
    val bg = Color(0xFF0B0D11)
    val surface = Color(0xFF151922)
    val surfaceElevated = Color(0xFF1E2430)
    val textPrimary = Color(0xFFF8FAFC)
    val textMuted = Color(0xFF94A3B8)
    val teal = Color(0xFF14B8A6)
    val amber = Color(0xFFF59E0B)
    val red = Color(0xFFEF4444)
    val track = Color(0xFF262D3D)
    val pillBg = Color(0xFF1F2937)
}

private fun statusColor(status: String): Color = when (status) {
    "empty", "no_refill" -> WidgetColors.red
    "reserve" -> WidgetColors.amber
    else -> WidgetColors.teal
}

private fun formatUpdatedTime(epochMs: Long): String {
    if (epochMs <= 0L) return "Not synced"
    val fmt = SimpleDateFormat("h:mm a", Locale.getDefault())
    return "Synced ${fmt.format(Date(epochMs))}"
}

private fun formatRefillAge(refillDateIso: String?): String? {
    if (refillDateIso.isNullOrBlank()) return null
    val parsed = runCatching { Instant.parse(refillDateIso) }.getOrNull() ?: return null
    val days = ChronoUnit.DAYS.between(parsed, Instant.now()).coerceAtLeast(0L)
    return when (days) {
        0L -> "Today"
        1L -> "1d ago"
        else -> "${days}d ago"
    }
}

private fun formatRefillHeaderMeta(data: FuelGaugeData): String {
    val parts = mutableListOf("Refill ${formatNumber(data.refillOdometer)} ${data.unit}")
    data.stationName?.takeIf { it.isNotBlank() }?.let { parts.add(it) }
    formatRefillAge(data.refillDate)?.let { parts.add(it) }
    return parts.joinToString(" • ")
}

@Composable
private fun UnconfiguredWidgetCard(context: Context) {
    Column(
        modifier = GlanceModifier
            .fillMaxSize()
            .background(WidgetColors.bg)
            .cornerRadius(20.dp)
            .padding(14.dp)
            .clickable(actionStartActivity(buildSetupIntent(context))),
        verticalAlignment = Alignment.CenterVertically,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = "RideLedger Fuel Gauge",
            style = TextStyle(
                color = ColorProvider(WidgetColors.textPrimary),
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold,
            ),
        )
        Spacer(modifier = GlanceModifier.height(4.dp))
        Text(
            text = "Tap to link your Widget Token",
            style = TextStyle(color = ColorProvider(WidgetColors.teal), fontSize = 12.sp),
        )
    }
}

@Composable
private fun SegmentedFuelBar(data: FuelGaugeData) {
    val reserveRatio = (data.reserveDistance.toFloat() / data.fullTankDistance.coerceAtLeast(1L)).coerceIn(0f, 1f)
    val reserveSegments = (reserveRatio * 10).toInt().coerceAtLeast(2)

    Row(modifier = GlanceModifier.fillMaxWidth()) {
        for (idx in 0 until 10) {
            val threshold = (idx + 1) * 10
            val isLit = data.fuelPercent >= threshold - 5 && data.fuelPercent > 0
            val isReserveSeg = (idx + 1) <= reserveSegments
            val segColor = when {
                data.status == "empty" -> WidgetColors.red.copy(alpha = 0.35f)
                isLit && isReserveSeg -> WidgetColors.amber
                isLit -> WidgetColors.teal
                else -> WidgetColors.track
            }
            Box(
                modifier = GlanceModifier
                    .defaultWeight()
                    .height(10.dp)
                    .cornerRadius(3.dp)
                    .background(segColor),
            ) {}
            if (idx < 9) {
                Spacer(modifier = GlanceModifier.width(4.dp))
            }
        }
    }
}

@Composable
private fun ActionChip(
    label: String,
    accent: Color = WidgetColors.textPrimary,
    bgColor: Color = WidgetColors.surfaceElevated,
    modifier: GlanceModifier = GlanceModifier,
) {
    Box(
        modifier = modifier
            .background(bgColor)
            .cornerRadius(10.dp)
            .padding(horizontal = 10.dp, vertical = 6.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = label,
            style = TextStyle(color = ColorProvider(accent), fontSize = 11.sp, fontWeight = FontWeight.Medium),
        )
    }
}

// 1. MINIMAL WIDGET (2x1)
class MinimalFuelWidget : GlanceAppWidget() {
    override val sizeMode: SizeMode = SizeMode.Exact

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            val data = WidgetPrefs.getCachedGauge(context)
            if (data == null && !WidgetPrefs.isConfigured(context)) {
                UnconfiguredWidgetCard(context)
                return@provideContent
            }

            if (data == null) {
                Column(
                    modifier = GlanceModifier
                        .fillMaxSize()
                        .background(WidgetColors.bg)
                        .cornerRadius(18.dp)
                        .padding(12.dp)
                        .clickable(actionRunCallback<RefreshGaugeAction>()),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        text = WidgetPrefs.getLastError(context) ?: "Tap to load fuel gauge",
                        style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 12.sp),
                    )
                }
                return@provideContent
            }

            val accent = statusColor(data.status)
            Row(
                modifier = GlanceModifier
                    .fillMaxSize()
                    .background(WidgetColors.bg)
                    .cornerRadius(18.dp)
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(
                    modifier = GlanceModifier
                        .defaultWeight()
                        .clickable(actionStartActivity(buildWebAppIntent(context))),
                ) {
                    Text(
                        text = "${data.fuelPercent}%",
                        style = TextStyle(
                            color = ColorProvider(accent),
                            fontSize = 24.sp,
                            fontWeight = FontWeight.Bold,
                        ),
                    )
                    Text(
                        text = "${formatNumber(data.kmRemaining)} ${data.unit} left",
                        style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 11.sp),
                    )
                }

                ActionChip(
                    label = "↻",
                    accent = WidgetColors.textMuted,
                    modifier = GlanceModifier.clickable(actionRunCallback<RefreshGaugeAction>()),
                )
                Spacer(modifier = GlanceModifier.width(6.dp))
                ActionChip(
                    label = "Odo",
                    accent = WidgetColors.bg,
                    bgColor = WidgetColors.teal,
                    modifier = GlanceModifier.clickable(actionStartActivity(buildOdometerDialogIntent(context))),
                )
            }
        }
    }
}

// 2. COMPACT WIDGET (4x2)
class CompactFuelWidget : GlanceAppWidget() {
    override val sizeMode: SizeMode = SizeMode.Exact

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            val data = WidgetPrefs.getCachedGauge(context)
            val lastUpdated = WidgetPrefs.getLastUpdatedMs(context)
            if (data == null && !WidgetPrefs.isConfigured(context)) {
                UnconfiguredWidgetCard(context)
                return@provideContent
            }
            if (data == null) {
                Column(
                    modifier = GlanceModifier
                        .fillMaxSize()
                        .background(WidgetColors.bg)
                        .cornerRadius(20.dp)
                        .padding(14.dp)
                        .clickable(actionRunCallback<RefreshGaugeAction>()),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = WidgetPrefs.getLastError(context) ?: "Tap to fetch live fuel gauge",
                        style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 12.sp),
                    )
                }
                return@provideContent
            }

            val accent = statusColor(data.status)
            val gaugeBitmap = FuelGaugeBitmapRenderer.render(data)
            Column(
                modifier = GlanceModifier
                    .fillMaxSize()
                    .background(WidgetColors.bg)
                    .cornerRadius(20.dp)
                    .padding(12.dp),
            ) {
                Row(
                    modifier = GlanceModifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(
                        modifier = GlanceModifier
                            .defaultWeight()
                            .clickable(actionStartActivity(buildWebAppIntent(context))),
                    ) {
                        Text(
                            text = data.vehicleName,
                            style = TextStyle(
                                color = ColorProvider(WidgetColors.textPrimary),
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                            ),
                        )
                        Text(
                            text = "${data.statusLabel} • ${formatUpdatedTime(lastUpdated)}",
                            style = TextStyle(color = ColorProvider(accent), fontSize = 10.sp),
                        )
                    }
                    ActionChip(
                        label = "↻",
                        accent = WidgetColors.textMuted,
                        modifier = GlanceModifier.clickable(actionRunCallback<RefreshGaugeAction>()),
                    )
                    Spacer(modifier = GlanceModifier.width(6.dp))
                    ActionChip(
                        label = "Update",
                        accent = WidgetColors.bg,
                        bgColor = WidgetColors.teal,
                        modifier = GlanceModifier.clickable(actionStartActivity(buildOdometerDialogIntent(context))),
                    )
                }

                Spacer(modifier = GlanceModifier.height(6.dp))

                Row(
                    modifier = GlanceModifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(
                        modifier = GlanceModifier
                            .width(126.dp)
                            .height(82.dp)
                            .background(WidgetColors.surface)
                            .cornerRadius(12.dp)
                            .padding(4.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Image(
                            provider = ImageProvider(gaugeBitmap),
                            contentDescription = "Fuel gauge at ${data.fuelPercent}%",
                            modifier = GlanceModifier.fillMaxSize(),
                        )
                    }

                    Spacer(modifier = GlanceModifier.width(10.dp))

                    Column(modifier = GlanceModifier.defaultWeight()) {
                        SegmentedFuelBar(data)
                        Spacer(modifier = GlanceModifier.height(8.dp))
                        Text(
                            text = "Odo: ${formatNumber(data.currentOdometer)} ${data.unit}",
                            style = TextStyle(
                                color = ColorProvider(WidgetColors.textPrimary),
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                            ),
                        )
                        Text(
                            text = "Driven ${formatNumber(data.kmDriven)} / ${formatNumber(data.fullTankDistance)} ${data.unit}",
                            style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 10.sp),
                        )
                    }
                }
            }
        }
    }
}

// 3. DETAILED WIDGET (4x3 — matches /fuel Live Fuel Gauge)
class DetailedFuelWidget : GlanceAppWidget() {
    override val sizeMode: SizeMode = SizeMode.Exact

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            val data = WidgetPrefs.getCachedGauge(context)
            val lastUpdated = WidgetPrefs.getLastUpdatedMs(context)
            val lastErr = WidgetPrefs.getLastError(context)

            if (data == null && !WidgetPrefs.isConfigured(context)) {
                UnconfiguredWidgetCard(context)
                return@provideContent
            }
            if (data == null) {
                Column(
                    modifier = GlanceModifier
                        .fillMaxSize()
                        .background(WidgetColors.bg)
                        .cornerRadius(22.dp)
                        .padding(16.dp)
                        .clickable(actionRunCallback<RefreshGaugeAction>()),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = lastErr ?: "Tap to fetch live fuel gauge",
                        style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 13.sp),
                    )
                }
                return@provideContent
            }

            val accent = statusColor(data.status)
            val gaugeBitmap = FuelGaugeBitmapRenderer.render(data)
            Column(
                modifier = GlanceModifier
                    .fillMaxSize()
                    .background(WidgetColors.bg)
                    .cornerRadius(22.dp)
                    .padding(14.dp),
            ) {
                // Header
                Row(
                    modifier = GlanceModifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(
                        modifier = GlanceModifier
                            .defaultWeight()
                            .clickable(actionStartActivity(buildWebAppIntent(context))),
                    ) {
                        Text(
                            text = "${data.vehicleName} • Live Gauge",
                            style = TextStyle(
                                color = ColorProvider(WidgetColors.textPrimary),
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                            ),
                        )
                        Text(
                            text = "Refill: ${formatNumber(data.refillOdometer)} ${data.unit} • ${formatUpdatedTime(lastUpdated)}",
                            style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 10.sp),
                        )
                    }

                    Box(
                        modifier = GlanceModifier
                            .background(WidgetColors.pillBg)
                            .cornerRadius(8.dp)
                            .padding(horizontal = 8.dp, vertical = 4.dp),
                    ) {
                        Text(
                            text = data.statusLabel,
                            style = TextStyle(color = ColorProvider(accent), fontSize = 10.sp, fontWeight = FontWeight.Bold),
                        )
                    }
                }

                Spacer(modifier = GlanceModifier.height(8.dp))

                // Semi-Circular Meter Dial + Driven Summary & 10-Segment LED Bar
                Row(
                    modifier = GlanceModifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(
                        modifier = GlanceModifier
                            .width(140.dp)
                            .height(92.dp)
                            .background(WidgetColors.surface)
                            .cornerRadius(14.dp)
                            .padding(4.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Image(
                            provider = ImageProvider(gaugeBitmap),
                            contentDescription = "Fuel gauge at ${data.fuelPercent}%",
                            modifier = GlanceModifier.fillMaxSize(),
                        )
                    }

                    Spacer(modifier = GlanceModifier.width(10.dp))

                    Column(modifier = GlanceModifier.defaultWeight()) {
                        Text(
                            text = "Driven ${formatNumber(data.kmDriven)} / ${formatNumber(data.fullTankDistance)} ${data.unit}",
                            style = TextStyle(
                                color = ColorProvider(WidgetColors.textPrimary),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium,
                            ),
                        )
                        Spacer(modifier = GlanceModifier.height(6.dp))
                        SegmentedFuelBar(data)
                        Spacer(modifier = GlanceModifier.height(6.dp))
                        Text(
                            text = if (data.kmRemaining <= 0L) "Empty target passed"
                            else if (data.status == "reserve") "In reserve (${formatNumber(data.kmRemaining)} ${data.unit} left)"
                            else "${formatNumber(data.kmToReserve)} ${data.unit} to reserve",
                            style = TextStyle(color = ColorProvider(accent), fontSize = 10.sp, fontWeight = FontWeight.Medium),
                        )
                    }
                }

                Spacer(modifier = GlanceModifier.height(8.dp))

                // 3 Stat Tiles: Current Odo, Expected Reserve, Expected Empty
                Row(modifier = GlanceModifier.fillMaxWidth()) {
                    StatTile(
                        label = "Current Odo",
                        value = formatNumber(data.currentOdometer),
                        sub = "+${formatNumber(data.kmDriven)} ${data.unit}",
                        subColor = WidgetColors.teal,
                        modifier = GlanceModifier.defaultWeight(),
                    )
                    Spacer(modifier = GlanceModifier.width(6.dp))
                    StatTile(
                        label = "Reserve At",
                        value = formatNumber(data.expectedReserveOdometer),
                        sub = if (data.kmToReserve <= 0L) "Reached" else "In ${formatNumber(data.kmToReserve)}",
                        subColor = WidgetColors.amber,
                        modifier = GlanceModifier.defaultWeight(),
                    )
                    Spacer(modifier = GlanceModifier.width(6.dp))
                    StatTile(
                        label = "Empty At",
                        value = formatNumber(data.expectedEmptyOdometer),
                        sub = if (data.kmRemaining <= 0L) "Overdue" else "In ${formatNumber(data.kmRemaining)}",
                        subColor = WidgetColors.red,
                        modifier = GlanceModifier.defaultWeight(),
                    )
                }

                Spacer(modifier = GlanceModifier.height(10.dp))

                // Bottom Action Row: Refresh, +25, +50, Update
                Row(
                    modifier = GlanceModifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    ActionChip(
                        label = "↻ Refresh",
                        accent = WidgetColors.textMuted,
                        modifier = GlanceModifier.clickable(actionRunCallback<RefreshGaugeAction>()),
                    )
                    Spacer(modifier = GlanceModifier.width(6.dp))
                    ActionChip(
                        label = "+25",
                        accent = WidgetColors.textPrimary,
                        modifier = GlanceModifier.clickable(
                            actionRunCallback<QuickAddOdometerAction>(
                                actionParametersOf(KEY_DELTA_KM to 25)
                            )
                        ),
                    )
                    Spacer(modifier = GlanceModifier.width(6.dp))
                    ActionChip(
                        label = "+50",
                        accent = WidgetColors.textPrimary,
                        modifier = GlanceModifier.clickable(
                            actionRunCallback<QuickAddOdometerAction>(
                                actionParametersOf(KEY_DELTA_KM to 50)
                            )
                        ),
                    )
                    Spacer(modifier = GlanceModifier.defaultWeight())
                    ActionChip(
                        label = "Update Odo",
                        accent = WidgetColors.bg,
                        bgColor = WidgetColors.teal,
                        modifier = GlanceModifier.clickable(actionStartActivity(buildOdometerDialogIntent(context))),
                    )
                }
            }
        }
    }
}

@Composable
private fun StatTile(
    label: String,
    value: String,
    sub: String,
    subColor: Color,
    modifier: GlanceModifier = GlanceModifier,
) {
    Column(
        modifier = modifier
            .background(WidgetColors.surface)
            .cornerRadius(10.dp)
            .padding(8.dp),
    ) {
        Text(
            text = label,
            style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 10.sp),
        )
        Text(
            text = value,
            style = TextStyle(
                color = ColorProvider(WidgetColors.textPrimary),
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
            ),
        )
        Text(
            text = sub,
            style = TextStyle(color = ColorProvider(subColor), fontSize = 10.sp),
        )
    }
}

// 4. FULL-HEIGHT DASHBOARD WIDGET (4x5 — full width meter + 10-bar LED + km postfixes)
class FullScreenFuelWidget : GlanceAppWidget() {
    override val sizeMode: SizeMode = SizeMode.Exact

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            val data = WidgetPrefs.getCachedGauge(context)
            val lastUpdated = WidgetPrefs.getLastUpdatedMs(context)
            val lastErr = WidgetPrefs.getLastError(context)

            if (data == null && !WidgetPrefs.isConfigured(context)) {
                UnconfiguredWidgetCard(context)
                return@provideContent
            }
            if (data == null) {
                Column(
                    modifier = GlanceModifier
                        .fillMaxSize()
                        .background(WidgetColors.bg)
                        .cornerRadius(22.dp)
                        .padding(16.dp)
                        .clickable(actionRunCallback<RefreshGaugeAction>()),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = lastErr ?: "Tap to fetch live fuel gauge",
                        style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 13.sp),
                    )
                }
                return@provideContent
            }

            val accent = statusColor(data.status)
            val gaugeBitmap = FuelGaugeBitmapRenderer.render(data)

            Column(
                modifier = GlanceModifier
                    .fillMaxSize()
                    .background(WidgetColors.bg)
                    .cornerRadius(22.dp)
                    .padding(16.dp),
            ) {
                // Header: Vehicle Name + Status Badge + Refill • Station • d ago
                Row(
                    modifier = GlanceModifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(
                        modifier = GlanceModifier
                            .defaultWeight()
                            .clickable(actionStartActivity(buildWebAppIntent(context))),
                    ) {
                        Text(
                            text = "${data.vehicleName} • Live Gauge",
                            style = TextStyle(
                                color = ColorProvider(WidgetColors.textPrimary),
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                            ),
                        )
                        Text(
                            text = formatRefillHeaderMeta(data),
                            style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 11.sp),
                        )
                    }

                    Box(
                        modifier = GlanceModifier
                            .background(WidgetColors.pillBg)
                            .cornerRadius(8.dp)
                            .padding(horizontal = 8.dp, vertical = 4.dp),
                    ) {
                        Text(
                            text = data.statusLabel,
                            style = TextStyle(color = ColorProvider(accent), fontSize = 10.sp, fontWeight = FontWeight.Bold),
                        )
                    }
                }

                Spacer(modifier = GlanceModifier.height(12.dp))

                // Full-width Semi-Circular Fuel Gauge Meter
                Box(
                    modifier = GlanceModifier
                        .fillMaxWidth()
                        .height(190.dp)
                        .background(WidgetColors.surface)
                        .cornerRadius(16.dp)
                        .padding(8.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Image(
                        provider = ImageProvider(gaugeBitmap),
                        contentDescription = "Fuel gauge at ${data.fuelPercent}%",
                        contentScale = ContentScale.Fit,
                        modifier = GlanceModifier.fillMaxSize(),
                    )
                }

                Spacer(modifier = GlanceModifier.height(12.dp))

                // Full-width 10-Segment LED Fuel Bar Card
                Column(
                    modifier = GlanceModifier
                        .fillMaxWidth()
                        .background(WidgetColors.surface)
                        .cornerRadius(14.dp)
                        .padding(12.dp),
                ) {
                    Row(modifier = GlanceModifier.fillMaxWidth()) {
                        Text(
                            text = "Driven ${formatNumber(data.kmDriven)} / ${formatNumber(data.fullTankDistance)} ${data.unit}",
                            style = TextStyle(
                                color = ColorProvider(WidgetColors.textPrimary),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium,
                            ),
                            modifier = GlanceModifier.defaultWeight(),
                        )
                        Text(
                            text = if (data.kmRemaining <= 0L) "Empty passed"
                            else if (data.status == "reserve") "In reserve (${formatNumber(data.kmRemaining)} ${data.unit})"
                            else "${formatNumber(data.kmToReserve)} ${data.unit} to reserve",
                            style = TextStyle(color = ColorProvider(accent), fontSize = 11.sp, fontWeight = FontWeight.Medium),
                        )
                    }
                    Spacer(modifier = GlanceModifier.height(8.dp))
                    SegmentedFuelBar(data)
                    Spacer(modifier = GlanceModifier.height(6.dp))
                    Row(modifier = GlanceModifier.fillMaxWidth()) {
                        Text(
                            text = "E",
                            style = TextStyle(color = ColorProvider(WidgetColors.red), fontSize = 10.sp, fontWeight = FontWeight.Bold),
                        )
                        Spacer(modifier = GlanceModifier.defaultWeight())
                        Text(
                            text = "RESERVE (${formatNumber(data.reserveDistance)} ${data.unit})",
                            style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 10.sp),
                        )
                        Spacer(modifier = GlanceModifier.defaultWeight())
                        Text(
                            text = "F",
                            style = TextStyle(color = ColorProvider(WidgetColors.teal), fontSize = 10.sp, fontWeight = FontWeight.Bold),
                        )
                    }
                }

                Spacer(modifier = GlanceModifier.height(12.dp))

                // 3 Stat Tiles with km postfix on all readings
                Row(modifier = GlanceModifier.fillMaxWidth()) {
                    StatTile(
                        label = "Current Odo",
                        value = "${formatNumber(data.currentOdometer)} ${data.unit}",
                        sub = "+${formatNumber(data.kmDriven)} ${data.unit}",
                        subColor = WidgetColors.teal,
                        modifier = GlanceModifier.defaultWeight(),
                    )
                    Spacer(modifier = GlanceModifier.width(6.dp))
                    StatTile(
                        label = "Reserve At",
                        value = "${formatNumber(data.expectedReserveOdometer)} ${data.unit}",
                        sub = if (data.kmToReserve <= 0L) "Reached" else "In ${formatNumber(data.kmToReserve)} ${data.unit}",
                        subColor = WidgetColors.amber,
                        modifier = GlanceModifier.defaultWeight(),
                    )
                    Spacer(modifier = GlanceModifier.width(6.dp))
                    StatTile(
                        label = "Empty At",
                        value = "${formatNumber(data.expectedEmptyOdometer)} ${data.unit}",
                        sub = if (data.kmRemaining <= 0L) "Overdue" else "In ${formatNumber(data.kmRemaining)} ${data.unit}",
                        subColor = WidgetColors.red,
                        modifier = GlanceModifier.defaultWeight(),
                    )
                }

                Spacer(modifier = GlanceModifier.defaultWeight())

                // Bottom Bar: Synced time (left) & Refresh + Update buttons (right)
                Row(
                    modifier = GlanceModifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = formatUpdatedTime(lastUpdated),
                        style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 11.sp),
                        modifier = GlanceModifier.defaultWeight(),
                    )

                    ActionChip(
                        label = "↻ Refresh",
                        accent = WidgetColors.textMuted,
                        modifier = GlanceModifier.clickable(actionRunCallback<RefreshGaugeAction>()),
                    )
                    Spacer(modifier = GlanceModifier.width(6.dp))
                    ActionChip(
                        label = "Update",
                        accent = WidgetColors.bg,
                        bgColor = WidgetColors.teal,
                        modifier = GlanceModifier.clickable(actionStartActivity(buildOdometerDialogIntent(context))),
                    )
                }
            }
        }
    }
}

abstract class BaseFuelWidgetReceiver : GlanceAppWidgetReceiver() {
    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        FuelSyncWorker.schedulePeriodicSync(context)
        FuelSyncWorker.triggerImmediateSync(context)
    }
}

class MinimalFuelWidgetReceiver : BaseFuelWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = MinimalFuelWidget()
}

class CompactFuelWidgetReceiver : BaseFuelWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = CompactFuelWidget()
}

class DetailedFuelWidgetReceiver : BaseFuelWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = DetailedFuelWidget()
}

class FullScreenFuelWidgetReceiver : BaseFuelWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = FullScreenFuelWidget()
}
