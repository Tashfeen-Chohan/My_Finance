package com.rideledger.fuelwidget.ui

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.rideledger.fuelwidget.data.ApiResult
import com.rideledger.fuelwidget.data.FuelApiClient
import com.rideledger.fuelwidget.data.FuelGaugeData
import com.rideledger.fuelwidget.data.WidgetPrefs
import com.rideledger.fuelwidget.data.formatNumber
import com.rideledger.fuelwidget.widget.updateAllFuelWidgets
import com.rideledger.fuelwidget.worker.FuelSyncWorker
import kotlinx.coroutines.launch

class SetupActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = Color(0xFF14B8A6),
                    background = Color(0xFF0B0D11),
                    surface = Color(0xFF151922),
                )
            ) {
                SetupScreen()
            }
        }
    }
}

@Composable
private fun SetupScreen() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var apiUrl by remember { mutableStateOf(WidgetPrefs.getApiBaseUrl(context)) }
    var token by remember { mutableStateOf(WidgetPrefs.getWidgetToken(context)) }
    var webUrl by remember { mutableStateOf(WidgetPrefs.getWebAppUrl(context)) }
    var preview by remember { mutableStateOf<FuelGaugeData?>(WidgetPrefs.getCachedGauge(context)) }
    var statusMsg by remember { mutableStateOf<String?>(null) }
    var isError by remember { mutableStateOf(false) }
    var isSaving by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0B0D11))
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Spacer(modifier = Modifier.height(12.dp))
        Text(
            text = "RideLedger Fuel Gauge",
            color = Color(0xFFF8FAFC),
            fontSize = 22.sp,
            fontWeight = FontWeight.Bold,
        )
        Text(
            text = "Paste your Widget Token from RideLedger Settings → Android Home Screen Widget, then add any of the 3 widgets (Minimal, Compact, Detailed) to your home screen.",
            color = Color(0xFF94A3B8),
            fontSize = 13.sp,
        )

        OutlinedTextField(
            value = apiUrl,
            onValueChange = { apiUrl = it },
            label = { Text("API Base URL") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )

        OutlinedTextField(
            value = token,
            onValueChange = { token = it },
            label = { Text("Widget Token (rlw_...)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )

        OutlinedTextField(
            value = webUrl,
            onValueChange = { webUrl = it },
            label = { Text("PWA URL (on widget tap)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Button(
                onClick = {
                    scope.launch {
                        isSaving = true
                        statusMsg = null
                        isError = false
                        WidgetPrefs.saveConfig(context, apiUrl, token, webUrl)

                        when (val res = FuelApiClient.fetchFuelGauge(apiUrl, token)) {
                            is ApiResult.Success -> {
                                WidgetPrefs.saveCachedGauge(context, res.data)
                                preview = res.data
                                FuelSyncWorker.schedulePeriodicSync(context)
                                updateAllFuelWidgets(context)
                                statusMsg = "Connected! Widgets updated."
                                isError = false
                            }
                            is ApiResult.Error -> {
                                WidgetPrefs.saveError(context, res.message)
                                statusMsg = "Error: ${res.message}"
                                isError = true
                            }
                        }
                        isSaving = false
                    }
                },
                enabled = !isSaving && token.isNotBlank(),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF14B8A6), contentColor = Color(0xFF0B0D11)),
                modifier = Modifier.weight(1f),
            ) {
                Text(if (isSaving) "Connecting..." else "Save & Sync", fontWeight = FontWeight.SemiBold)
            }

            OutlinedButton(
                onClick = {
                    scope.launch {
                        updateAllFuelWidgets(context)
                        statusMsg = "Widgets refreshed."
                        isError = false
                    }
                },
            ) {
                Text("Refresh")
            }
        }

        statusMsg?.let { msg ->
            Text(
                text = msg,
                color = if (isError) Color(0xFFEF4444) else Color(0xFF14B8A6),
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
            )
        }

        preview?.let { data ->
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = Color(0xFF151922)),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = "${data.vehicleName} • ${data.statusLabel}",
                        color = Color(0xFFF8FAFC),
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp,
                    )
                    Text(
                        text = "Fuel: ${data.fuelPercent}% (${formatNumber(data.kmRemaining)} ${data.unit} remaining)",
                        color = Color(0xFF14B8A6),
                        fontSize = 13.sp,
                    )
                    Text(
                        text = "Current Odometer: ${formatNumber(data.currentOdometer)} ${data.unit}",
                        color = Color(0xFF94A3B8),
                        fontSize = 12.sp,
                    )
                    Text(
                        text = "Reserve at ${formatNumber(data.expectedReserveOdometer)} • Empty at ${formatNumber(data.expectedEmptyOdometer)} ${data.unit}",
                        color = Color(0xFF94A3B8),
                        fontSize = 12.sp,
                    )
                }
            }
        }
    }
}
