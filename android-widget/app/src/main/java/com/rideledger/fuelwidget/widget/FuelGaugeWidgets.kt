package com.rideledger.fuelwidget.widget

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.datastore.preferences.core.Preferences
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.currentState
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
import androidx.glance.state.GlanceStateDefinition
import androidx.glance.state.PreferencesGlanceStateDefinition
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.rideledger.fuelwidget.R
import com.rideledger.fuelwidget.data.FuelGaugeData
import com.rideledger.fuelwidget.data.WidgetPrefs
import com.rideledger.fuelwidget.data.WidgetReminderTarget
import com.rideledger.fuelwidget.data.formatNumber
import com.rideledger.fuelwidget.worker.FuelSyncWorker
import java.text.SimpleDateFormat
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.Date
import java.util.Locale
import kotlin.math.abs

private object WidgetColors {
    val bg = Color(0xFF0B0D11)
    val surface = Color(0xFF151922)
    val surfaceElevated = Color(0xFF1E2430)
    val textPrimary = Color(0xFFF8FAFC)
    val textMuted = Color(0xFF94A3B8)
    val textSubtle = Color(0xFF64748B)
    val teal = Color(0xFF14B8A6)
    val emerald = Color(0xFF10B981)
    val sky = Color(0xFF0EA5E9)
    val amber = Color(0xFFF59E0B)
    val red = Color(0xFFEF4444)
    val pillBg = Color(0xFF1F2937)
}

private fun tierColor(fuelTier: String): Color = when (fuelTier) {
    "empty", "no_refill" -> WidgetColors.red
    "reserve" -> WidgetColors.amber
    "moderate" -> WidgetColors.sky
    "full" -> WidgetColors.emerald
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

private fun formatRefillRightMeta(data: FuelGaugeData): String? {
    val parts = listOfNotNull(
        data.stationName?.takeIf { it.isNotBlank() },
        formatRefillAge(data.refillDate),
    )
    return parts.takeIf { it.isNotEmpty() }?.joinToString(" • ")
}

@Composable
private fun UnconfiguredWidgetCard(context: Context) {
    Column(
        modifier = GlanceModifier
            .fillMaxSize()
            .background(WidgetColors.bg)
            .cornerRadius(22.dp)
            .padding(16.dp)
            .clickable(actionStartActivity(buildSetupIntent(context))),
        verticalAlignment = Alignment.CenterVertically,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = "RideLedger Digital Meter",
            style = TextStyle(
                color = ColorProvider(WidgetColors.textPrimary),
                fontSize = 15.sp,
                fontWeight = FontWeight.Bold,
            ),
        )
        Spacer(modifier = GlanceModifier.height(6.dp))
        Text(
            text = "Tap to link your Widget Token",
            style = TextStyle(color = ColorProvider(WidgetColors.teal), fontSize = 12.sp),
        )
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
            .padding(horizontal = 12.dp, vertical = 7.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = label,
            style = TextStyle(color = ColorProvider(accent), fontSize = 11.sp, fontWeight = FontWeight.Medium),
        )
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
            .cornerRadius(12.dp)
            .padding(10.dp),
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

@Composable
private fun ReminderStatTile(
    label: String,
    reminder: WidgetReminderTarget?,
    unit: String,
    healthyColor: Color,
    modifier: GlanceModifier = GlanceModifier,
) {
    val valueText = reminder?.formatRange(unit) ?: "Not set"
    val subText = when {
        reminder == null -> "No target"
        reminder.kmRemaining <= 0L -> "Overdue (${formatNumber(abs(reminder.kmRemaining))} $unit)"
        else -> "In ${formatNumber(reminder.kmRemaining)} $unit"
    }
    val subColor = when {
        reminder == null -> WidgetColors.textSubtle
        reminder.kmRemaining <= 0L -> WidgetColors.red
        reminder.kmRemaining <= 200L -> WidgetColors.amber
        else -> healthyColor
    }
    StatTile(
        label = label,
        value = valueText,
        sub = subText,
        subColor = subColor,
        modifier = modifier,
    )
}

// FULL-HEIGHT DASHBOARD WIDGET (4x5)
class FullScreenFuelWidget : GlanceAppWidget() {
    override val sizeMode: SizeMode = SizeMode.Single
    override val stateDefinition: GlanceStateDefinition<*> = PreferencesGlanceStateDefinition

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            val prefs = currentState<Preferences>()
            val hasGlanceState = prefs[GLANCE_SYNC_VERSION] != null

            val data = if (hasGlanceState) {
                FuelGaugeData.fromJsonString(prefs[GLANCE_GAUGE_JSON])
            } else {
                WidgetPrefs.getCachedGauge(context)
            }
            val lastUpdated = if (hasGlanceState) {
                prefs[GLANCE_UPDATED_MS] ?: 0L
            } else {
                WidgetPrefs.getLastUpdatedMs(context)
            }
            val lastErr = if (hasGlanceState) {
                prefs[GLANCE_ERROR]?.takeIf { it.isNotBlank() }
            } else {
                WidgetPrefs.getLastError(context)
            }
            val refreshing = if (hasGlanceState) {
                prefs[GLANCE_REFRESHING] == true && WidgetPrefs.isRefreshing(context)
            } else {
                WidgetPrefs.isRefreshing(context)
            }
            val configured = if (hasGlanceState) {
                prefs[GLANCE_CONFIGURED] == true
            } else {
                WidgetPrefs.isConfigured(context)
            }

            if (data == null && !configured) {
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
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        text = if (refreshing) "Syncing fuel gauge..." else (lastErr ?: "Tap to fetch live fuel gauge"),
                        style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 13.sp),
                    )
                }
                return@provideContent
            }

            val accent = tierColor(data.fuelTier)
            val ambientGlowBitmap = FuelGaugeBitmapRenderer.renderAmbientGlow(data.fuelTier)
            val gaugeBitmap = FuelGaugeBitmapRenderer.render(data)
            val ledBarBitmap = FuelGaugeBitmapRenderer.renderLedBar(data)

            Column(
                modifier = GlanceModifier
                    .fillMaxSize()
                    .background(WidgetColors.bg)
                    .cornerRadius(22.dp)
                    .padding(16.dp),
            ) {
                // 1. Header: Row 1 ([Icon] Digital Meter <-> Badge), Row 2 (Full tank <-> Station)
                Column(
                    modifier = GlanceModifier
                        .fillMaxWidth()
                        .padding(bottom = 12.dp)
                        .clickable(actionStartActivity(buildWebAppIntent(context))),
                ) {
                    Row(
                        modifier = GlanceModifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(
                            modifier = GlanceModifier.defaultWeight(),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Image(
                                provider = ImageProvider(R.drawable.ic_gauge),
                                contentDescription = null,
                                modifier = GlanceModifier.width(16.dp).height(16.dp),
                            )
                            Spacer(modifier = GlanceModifier.width(6.dp))
                            Text(
                                text = "Digital Meter",
                                style = TextStyle(
                                    color = ColorProvider(WidgetColors.textPrimary),
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                ),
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

                    Spacer(modifier = GlanceModifier.height(6.dp))

                    Row(
                        modifier = GlanceModifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "Full tank ${formatNumber(data.refillOdometer)} ${data.unit}",
                            style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 11.sp),
                            modifier = GlanceModifier.defaultWeight(),
                        )
                        formatRefillRightMeta(data)?.let { rightMeta ->
                            Text(
                                text = rightMeta,
                                style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 11.sp),
                            )
                        }
                    }
                }

                // 2. Full-width Semi-Circular Fuel Gauge Meter
                Box(
                    modifier = GlanceModifier
                        .fillMaxWidth()
                        .padding(bottom = 12.dp),
                ) {
                    Box(
                        modifier = GlanceModifier
                            .fillMaxWidth()
                            .height(190.dp)
                            .background(WidgetColors.surface)
                            .cornerRadius(16.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Image(
                            provider = ImageProvider(ambientGlowBitmap),
                            contentDescription = null,
                            contentScale = ContentScale.FillBounds,
                            modifier = GlanceModifier.fillMaxSize(),
                        )
                        Image(
                            provider = ImageProvider(gaugeBitmap),
                            contentDescription = "Fuel gauge at ${data.fuelPercent}%",
                            contentScale = ContentScale.Fit,
                            modifier = GlanceModifier.fillMaxSize(),
                        )
                    }
                }

                // 3. Full-width 10-Segment LED Fuel Bar Card (rendered as crisp Bitmap)
                Box(
                    modifier = GlanceModifier
                        .fillMaxWidth()
                        .padding(bottom = 12.dp),
                ) {
                    Column(
                        modifier = GlanceModifier
                            .fillMaxWidth()
                            .background(WidgetColors.surface)
                            .cornerRadius(14.dp)
                            .padding(12.dp),
                    ) {
                        Row(
                            modifier = GlanceModifier
                                .fillMaxWidth()
                                .padding(bottom = 8.dp),
                        ) {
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

                        Image(
                            provider = ImageProvider(ledBarBitmap),
                            contentDescription = "Fuel bar at ${data.fuelPercent}%",
                            contentScale = ContentScale.FillBounds,
                            modifier = GlanceModifier
                                .fillMaxWidth()
                                .height(12.dp),
                        )

                        Row(
                            modifier = GlanceModifier
                                .fillMaxWidth()
                                .padding(top = 6.dp),
                        ) {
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
                }

                // 4. 3 Stat Tiles with km postfix on all readings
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

                Spacer(modifier = GlanceModifier.height(10.dp))

                // 4b. 2 Main Upcoming Reminders: Next Oil Change & Next Service
                Row(modifier = GlanceModifier.fillMaxWidth()) {
                    ReminderStatTile(
                        label = "Next Oil Change",
                        reminder = data.nextOilChange,
                        unit = data.unit,
                        healthyColor = WidgetColors.teal,
                        modifier = GlanceModifier.defaultWeight(),
                    )
                    Spacer(modifier = GlanceModifier.width(6.dp))
                    ReminderStatTile(
                        label = "Next Service",
                        reminder = data.nextService,
                        unit = data.unit,
                        healthyColor = WidgetColors.sky,
                        modifier = GlanceModifier.defaultWeight(),
                    )
                }

                Spacer(modifier = GlanceModifier.defaultWeight())

                // 5. Bottom Bar: Synced time (left) & Refresh (with loading state) + Update (right)
                Row(
                    modifier = GlanceModifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = if (lastErr != null && !refreshing) "Sync failed • ${formatUpdatedTime(lastUpdated)}" else formatUpdatedTime(lastUpdated),
                        style = TextStyle(color = ColorProvider(WidgetColors.textMuted), fontSize = 11.sp),
                        modifier = GlanceModifier.defaultWeight(),
                    )

                    ActionChip(
                        label = if (refreshing) "⟳ Syncing..." else "↻ Refresh",
                        accent = if (refreshing) WidgetColors.teal else WidgetColors.textMuted,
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

class FullScreenFuelWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = FullScreenFuelWidget()

    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        FuelSyncWorker.schedulePeriodicSync(context)
        FuelSyncWorker.triggerImmediateSync(context)
    }

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) {
        super.onUpdate(context, appWidgetManager, appWidgetIds)
        FuelSyncWorker.schedulePeriodicSync(context)
        FuelSyncWorker.triggerImmediateSync(context)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            FuelSyncWorker.schedulePeriodicSync(context)
            FuelSyncWorker.triggerImmediateSync(context)
        }
    }
}
