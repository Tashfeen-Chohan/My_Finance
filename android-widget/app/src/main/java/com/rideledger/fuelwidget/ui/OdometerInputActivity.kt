package com.rideledger.fuelwidget.ui

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.rideledger.fuelwidget.data.ApiResult
import com.rideledger.fuelwidget.data.FuelApiClient
import com.rideledger.fuelwidget.data.WidgetPrefs
import com.rideledger.fuelwidget.data.formatNumber
import com.rideledger.fuelwidget.widget.updateAllFuelWidgets
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

class OdometerInputActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = Color(0xFF14B8A6),
                    surface = Color(0xFF151922),
                )
            ) {
                OdometerDialogContent(onClose = { finish() })
            }
        }
    }
}

@Composable
private fun OdometerDialogContent(onClose: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val cached = remember { WidgetPrefs.getCachedGauge(context) }

    var input by remember { mutableStateOf(cached?.currentOdometer?.toString().orEmpty()) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var isSaving by remember { mutableStateOf(false) }

    val parsed = input.trim().toLongOrNull()
    val unit = cached?.unit ?: "km"
    val minOdo = cached?.minOdometer ?: 0L
    val maxOdo = cached?.maxOdometer ?: Long.MAX_VALUE
    val outOfBounds = parsed == null || parsed < minOdo || parsed > maxOdo

    val previewPercent = if (cached != null && parsed != null && cached.hasFullTankRefill) {
        val driven = (parsed - cached.refillOdometer).coerceAtLeast(0L)
        val remaining = (cached.fullTankDistance - driven).coerceAtLeast(0L)
        ((remaining.toFloat() / cached.fullTankDistance) * 100f).roundToInt().coerceIn(0, 100)
    } else null

    Card(
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF151922)),
        modifier = Modifier
            .fillMaxWidth()
            .padding(12.dp),
    ) {
        Column(
            modifier = Modifier.padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(
                text = "Update Odometer • ${cached?.vehicleName ?: "Vehicle"}",
                color = Color(0xFFF8FAFC),
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold,
            )

            OutlinedTextField(
                value = input,
                onValueChange = {
                    input = it.filter { ch -> ch.isDigit() }
                    errorMsg = null
                },
                label = { Text("Current Odometer ($unit)") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )

            if (cached != null) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = "Min: ${formatNumber(minOdo)} $unit",
                        color = Color(0xFF94A3B8),
                        fontSize = 11.sp,
                    )
                    Text(
                        text = "Max: ${formatNumber(maxOdo)} $unit",
                        color = Color(0xFF94A3B8),
                        fontSize = 11.sp,
                    )
                }

                // Quick-add chips (+25, +50, +75, +100)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    listOf(25, 50, 75, 100).forEach { inc ->
                        OutlinedButton(
                            onClick = {
                                val base = parsed ?: cached.currentOdometer
                                input = (base + inc).coerceIn(minOdo, maxOdo).toString()
                                errorMsg = null
                            },
                            modifier = Modifier.weight(1f),
                            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 4.dp, vertical = 6.dp),
                        ) {
                            Text("+$inc", fontSize = 11.sp, maxLines = 1)
                        }
                    }
                }
            }

            if (cached != null && parsed != null) {
                val delta = parsed - cached.currentOdometer
                val deltaText = if (delta >= 0L) "+${formatNumber(delta)} $unit" else "${formatNumber(delta)} $unit"
                val deltaColor = if (delta >= 0L) Color(0xFF14B8A6) else Color(0xFFF59E0B)

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = "Change: $deltaText",
                        color = deltaColor,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    if (previewPercent != null) {
                        Text(
                            text = "Gauge Preview: $previewPercent%",
                            color = Color(0xFF14B8A6),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
            }

            if (parsed != null && parsed < minOdo) {
                Text(
                    text = "Cannot be less than ${formatNumber(minOdo)} $unit",
                    color = Color(0xFFEF4444),
                    fontSize = 11.sp,
                )
            } else if (parsed != null && parsed > maxOdo) {
                Text(
                    text = "Cannot exceed ${formatNumber(maxOdo)} $unit",
                    color = Color(0xFFEF4444),
                    fontSize = 11.sp,
                )
            }

            errorMsg?.let { msg ->
                Text(text = msg, color = Color(0xFFEF4444), fontSize = 12.sp)
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                OutlinedButton(
                    onClick = onClose,
                    enabled = !isSaving,
                    modifier = Modifier.weight(1f),
                ) {
                    Text("Cancel")
                }

                Button(
                    onClick = {
                        if (cached == null || parsed == null) return@Button
                        scope.launch {
                            isSaving = true
                            errorMsg = null
                            val apiUrl = WidgetPrefs.getApiBaseUrl(context)
                            val token = WidgetPrefs.getWidgetToken(context)

                            when (val res = FuelApiClient.updateOdometer(apiUrl, token, cached.vehicleId, parsed)) {
                                is ApiResult.Success -> {
                                    when (val gaugeRes = FuelApiClient.fetchFuelGauge(apiUrl, token)) {
                                        is ApiResult.Success -> WidgetPrefs.saveCachedGauge(context, gaugeRes.data)
                                        is ApiResult.Error -> WidgetPrefs.saveError(context, gaugeRes.message)
                                    }
                                    updateAllFuelWidgets(context)
                                    onClose()
                                }
                                is ApiResult.Error -> {
                                    errorMsg = res.message
                                    isSaving = false
                                }
                            }
                        }
                    },
                    enabled = !isSaving && !outOfBounds && cached != null,
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF14B8A6), contentColor = Color(0xFF0B0D11)),
                    modifier = Modifier.weight(1f),
                ) {
                    Text(if (isSaving) "Saving..." else "Save", fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}
