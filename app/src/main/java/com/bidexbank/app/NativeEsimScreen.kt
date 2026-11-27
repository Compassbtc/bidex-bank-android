package com.bidexbank.app

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.text.NumberFormat
import java.util.Locale

private val EsimInk = Color(0xFF000000)
private val EsimMuted = Color(0xFF777777)
private val EsimRule = Color(0xFFE7E7E7)
private val EsimSoft = Color(0xFFF5F5F5)
private val EsimPaper = Color(0xFFFFFFFF)

@Composable
internal fun NativeEsimScreen(profile: BidexProfile, onRefresh: (BidexDashboard) -> Unit) {
    val scope = rememberCoroutineScope()
    var regions by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var regionCode by rememberSaveable { mutableStateOf("") }
    var packages by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var orders by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var tab by rememberSaveable { mutableStateOf("PLANS") }
    var regionsLoading by remember { mutableStateOf(false) }
    var packagesLoading by remember { mutableStateOf(false) }
    var ordersLoading by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var regionMenu by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var success by remember { mutableStateOf(false) }
    var selectedPackage by remember { mutableStateOf<JSONObject?>(null) }
    var purchaseMode by rememberSaveable { mutableStateOf("purchase") }
    var targetIccid by rememberSaveable { mutableStateOf("") }
    var pin by remember { mutableStateOf("") }
    var topupPackages by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var topupLoading by remember { mutableStateOf(false) }
    var topupVisible by remember { mutableStateOf(false) }

    fun rows(json: JSONObject, key: String): List<JSONObject> {
        val array = json.optJSONArray(key) ?: return emptyList()
        return (0 until array.length()).mapNotNull { array.optJSONObject(it) }
    }

    suspend fun loadOrders() {
        ordersLoading = true
        try {
            val result = SupabaseRepository.callNativeApi("esim.orders")
            orders = rows(result, "orders")
            if (result.optString("error").isNotBlank()) message = result.optString("error")
        } catch (cause: Throwable) {
            message = cause.message ?: "Your eSIM order history could not be loaded."
            success = false
        } finally {
            ordersLoading = false
        }
    }

    suspend fun loadTopupPackages(iccid: String) {
        if (iccid.isBlank()) return
        topupLoading = true
        message = ""
        topupVisible = true
        targetIccid = iccid
        try {
            val result = SupabaseRepository.callNativeApi("esim.topup-packages", JSONObject().put("iccid", iccid))
            topupPackages = rows(result, "packages")
            val error = result.optString("error")
            if (error.isNotBlank()) message = error
            if (topupPackages.isEmpty() && message.isBlank()) message = "No top-up plans are currently available for this eSIM."
        } catch (cause: Throwable) {
            message = cause.message ?: "Top-up plans could not be loaded."
            success = false
        } finally {
            topupLoading = false
        }
    }

    LaunchedEffect(Unit) {
        regionsLoading = true
        try {
            val result = SupabaseRepository.callNativeApi("esim.regions")
            regions = rows(result, "regions")
            val error = result.optString("error")
            if (error.isNotBlank()) message = error
            if (regionCode.isBlank()) regionCode = regions.firstOrNull()?.optString("code").orEmpty()
        } catch (cause: Throwable) {
            message = cause.message ?: "eSIM regions could not be loaded."
            success = false
        } finally {
            regionsLoading = false
        }
        loadOrders()
    }

    LaunchedEffect(regionCode) {
        if (regionCode.isBlank()) return@LaunchedEffect
        packagesLoading = true
        message = ""
        try {
            val result = SupabaseRepository.callNativeApi("esim.packages", JSONObject().put("location_code", regionCode))
            packages = rows(result, "packages")
            val error = result.optString("error")
            if (error.isNotBlank()) message = error
        } catch (cause: Throwable) {
            packages = emptyList()
            message = cause.message ?: "Packages could not be loaded."
            success = false
        } finally {
            packagesLoading = false
        }
    }

    fun openPurchase(pkg: JSONObject, mode: String, iccid: String = "") {
        selectedPackage = pkg
        purchaseMode = mode
        targetIccid = iccid
        pin = ""
        message = ""
        success = false
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Available USD balance: " + NumberFormat.getCurrencyInstance(Locale.US).format(profile.balance),
            color = EsimMuted, fontSize = 12.sp)

        Row(Modifier.fillMaxWidth().background(EsimSoft, RoundedCornerShape(6.dp)).padding(3.dp)) {
            listOf("PLANS", "MY ESIMS").forEach { value ->
                Column(Modifier.weight(1f).clickable {
                    tab = value
                    message = ""
                    success = false
                    if (value == "MY ESIMS") scope.launch { loadOrders() }
                }.background(if (tab == value) EsimPaper else Color.Transparent, RoundedCornerShape(5.dp))
                    .padding(vertical = 11.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(value, color = EsimInk, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }

        if (tab == "PLANS") {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                Text("SELECT DESTINATION", color = EsimMuted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text(if (packagesLoading || regionsLoading) "LOADING…" else "REFRESH",
                    color = EsimInk, fontSize = 11.sp, fontWeight = FontWeight.Bold,
                    modifier = Modifier.clickable(enabled = !packagesLoading && !regionsLoading) {
                        scope.launch {
                            if (regionCode.isNotBlank()) {
                                packagesLoading = true
                                runCatching {
                                    packages = rows(SupabaseRepository.callNativeApi("esim.packages", JSONObject().put("location_code", regionCode)), "packages")
                                }.onFailure { message = it.message ?: "Packages could not be refreshed."; success = false }
                                packagesLoading = false
                            }
                        }
                    }.padding(vertical = 6.dp))
            }
            Column {
                Row(Modifier.fillMaxWidth().border(1.dp, EsimRule, RoundedCornerShape(5.dp)).clickable { regionMenu = true }.padding(13.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(regions.firstOrNull { it.optString("code") == regionCode }?.optString("name").orEmpty().ifBlank { "Choose region" },
                        color = EsimInk, fontSize = 14.sp)
                    Text("⌄", color = EsimMuted, fontSize = 18.sp)
                }
                DropdownMenu(expanded = regionMenu, onDismissRequest = { regionMenu = false }) {
                    regions.forEach { row ->
                        DropdownMenuItem(text = { Text(row.optString("name")) }, onClick = {
                            regionCode = row.optString("code")
                            regionMenu = false
                        })
                    }
                }
            }
            if (packagesLoading || regionsLoading) {
                CircularProgressIndicator(color = EsimInk, modifier = Modifier.size(20.dp))
            } else if (packages.isEmpty()) {
                Text("No packages available for this destination.", color = EsimMuted, fontSize = 12.sp)
            }
            packages.forEach { pkg ->
                Column(Modifier.fillMaxWidth().border(1.dp, EsimRule, RoundedCornerShape(8.dp)).padding(13.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(pkg.optString("name").ifBlank { pkg.optString("package_code") }, color = EsimInk, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Text(formatEsimVolume(pkg.optLong("volume_bytes")) + " · " + pkg.optInt("duration") + " " + pkg.optString("duration_unit") +
                        " · " + pkg.optString("location"), color = EsimMuted, fontSize = 11.sp)
                    if (pkg.optString("speed").isNotBlank()) Text("Speed: " + pkg.optString("speed"), color = EsimMuted, fontSize = 11.sp)
                    val networkText = pkg.optJSONArray("networks")?.let { networks ->
                        (0 until networks.length()).mapNotNull { networks.optJSONObject(it)?.optString("name") }.filter { it.isNotBlank() }.joinToString(", ")
                    }.orEmpty()
                    if (networkText.isNotBlank()) Text("Networks: $networkText", color = EsimMuted, fontSize = 11.sp)
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(NumberFormat.getCurrencyInstance(Locale.US).format(pkg.optDouble("usd")), color = EsimInk, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                        Button(onClick = { openPurchase(pkg, "purchase") }, colors = ButtonDefaults.buttonColors(containerColor = EsimInk, contentColor = EsimPaper)) {
                            Text("BUY")
                        }
                    }
                }
            }
        } else {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("YOUR eSIM ORDERS", color = EsimMuted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text(if (ordersLoading) "REFRESHING…" else "REFRESH",
                    color = EsimInk, fontSize = 11.sp, fontWeight = FontWeight.Bold,
                    modifier = Modifier.clickable(enabled = !ordersLoading) { scope.launch { loadOrders() } }.padding(vertical = 6.dp))
            }
            if (ordersLoading) CircularProgressIndicator(color = EsimInk, modifier = Modifier.size(20.dp))
            if (!ordersLoading && orders.isEmpty()) Text("You have no eSIM orders yet.", color = EsimMuted, fontSize = 12.sp)
            orders.forEach { order ->
                Column(Modifier.fillMaxWidth().border(1.dp, EsimRule, RoundedCornerShape(8.dp)).padding(13.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(order.optString("package_name").ifBlank { order.optString("package_code") }, color = EsimInk, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Text(order.optString("location") + " · " + order.optString("kind") + " · " + order.optString("status").uppercase(),
                        color = EsimMuted, fontSize = 11.sp)
                    Text(NumberFormat.getCurrencyInstance(Locale.US).format(order.optDouble("charged_usd")), color = EsimInk, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    if (order.optString("iccid").isNotBlank()) Text("ICCID: " + order.optString("iccid"), color = EsimMuted, fontSize = 10.sp)
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = {
                            scope.launch {
                                busy = true
                                message = ""
                                try {
                                    SupabaseRepository.callNativeApi("esim.refresh", JSONObject().put("id", order.optString("id")))
                                    loadOrders()
                                    success = true
                                    message = "Order status refreshed."
                                } catch (cause: Throwable) {
                                    message = cause.message ?: "Order status could not be refreshed."
                                    success = false
                                } finally { busy = false }
                            }
                        }, enabled = !busy, colors = ButtonDefaults.buttonColors(containerColor = EsimInk, contentColor = EsimPaper)) { Text("REFRESH STATUS") }
                        if (order.optString("iccid").isNotBlank()) {
                            TextButton(onClick = { scope.launch { loadTopupPackages(order.optString("iccid")) } }, enabled = !busy && !topupLoading) {
                                Text("TOP UP", color = EsimInk)
                            }
                        }
                    }
                }
            }
            if (topupVisible) {
                Text("TOP-UP PLANS FOR ${targetIccid.take(12)}…", color = EsimMuted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                if (topupLoading) CircularProgressIndicator(color = EsimInk, modifier = Modifier.size(20.dp))
                if (!topupLoading && topupPackages.isEmpty()) Text(message.ifBlank { "No top-up packages available." }, color = EsimMuted, fontSize = 12.sp)
                topupPackages.forEach { pkg ->
                    Column(Modifier.fillMaxWidth().border(1.dp, EsimRule, RoundedCornerShape(8.dp)).padding(12.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Text(pkg.optString("name"), color = EsimInk, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        Text(formatEsimVolume(pkg.optLong("volume_bytes")) + " · " + pkg.optInt("duration") + " " + pkg.optString("duration_unit"),
                            color = EsimMuted, fontSize = 11.sp)
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text(NumberFormat.getCurrencyInstance(Locale.US).format(pkg.optDouble("usd")), color = EsimInk, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                            Button(onClick = { openPurchase(pkg, "topup", targetIccid) }, colors = ButtonDefaults.buttonColors(containerColor = EsimInk, contentColor = EsimPaper)) { Text("TOP UP") }
                        }
                    }
                }
            }
        }

        if (busy) CircularProgressIndicator(color = EsimInk, modifier = Modifier.size(20.dp))
        if (message.isNotBlank()) Text(message, color = if (success) Color(0xFF14532D) else Color(0xFFB00020), fontSize = 12.sp)

        if (selectedPackage != null) {
            val pkg = selectedPackage!!
            AlertDialog(
                onDismissRequest = { if (!busy) selectedPackage = null },
                title = { Text(if (purchaseMode == "topup") "Confirm eSIM top-up" else "Confirm eSIM purchase") },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(pkg.optString("name"), color = EsimInk, fontWeight = FontWeight.SemiBold)
                        Text("Amount: " + NumberFormat.getCurrencyInstance(Locale.US).format(pkg.optDouble("usd")), color = EsimInk)
                        Text("The server rechecks package pricing and your transaction PIN before debiting your account.", color = EsimMuted, fontSize = 12.sp)
                        OutlinedTextField(value = pin, onValueChange = { pin = it.filter(Char::isDigit).take(6) },
                            singleLine = true, label = { Text("Transaction PIN (4–6 digits)") },
                            visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword))
                    }
                },
                confirmButton = {
                    TextButton(enabled = !busy && pin.matches(Regex("\\d{4,6}")), onClick = {
                        val chosen = pkg
                        val mode = purchaseMode
                        val iccid = targetIccid
                        busy = true
                        message = ""
                        success = false
                        scope.launch {
                            try {
                                val data = JSONObject().put("package_code", chosen.optString("package_code"))
                                    .put("pin", pin).put("expectedUsd", chosen.optDouble("usd"))
                                val result = if (mode == "topup") {
                                    data.put("iccid", iccid)
                                    SupabaseRepository.callNativeApi("esim.topup", data)
                                } else SupabaseRepository.callNativeApi("esim.buy", data)
                                if (!result.optBoolean("ok", false)) error(result.optString("error").ifBlank { "The eSIM order was not confirmed." })
                                message = if (mode == "topup") "eSIM top-up submitted." else "eSIM purchase submitted."
                                success = true
                                selectedPackage = null
                                pin = ""
                                topupVisible = false
                                topupPackages = emptyList()
                                loadOrders()
                                runCatching { SupabaseRepository.loadDashboard() }.onSuccess(onRefresh)
                            } catch (cause: Throwable) {
                                message = cause.message ?: "The eSIM purchase outcome is unclear. Check your order history before retrying."
                                success = false
                            } finally { busy = false }
                        }
                    }) { Text(if (busy) "PROCESSING…" else "CONFIRM") }
                },
                dismissButton = { TextButton(enabled = !busy, onClick = { selectedPackage = null; pin = "" }) { Text("CANCEL") } }
            )
        }
    }
}

private fun formatEsimVolume(bytes: Long): String {
    if (bytes <= 0L) return "Data plan"
    val gb = bytes / (1024.0 * 1024.0 * 1024.0)
    return if (gb >= 1.0) String.format(Locale.US, "%.2f GB", gb).trimEnd('0').trimEnd('.') else
        String.format(Locale.US, "%.0f MB", bytes / (1024.0 * 1024.0))
}
