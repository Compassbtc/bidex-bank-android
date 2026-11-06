package com.bidexbank.app

import android.os.Bundle
import android.content.Intent
import android.net.Uri
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.layout.ContentScale
import coil.compose.AsyncImage
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import kotlinx.coroutines.launch
import java.text.NumberFormat
import java.util.Locale

private val Ink = Color(0xFF000000)
private val Paper = Color(0xFFFFFFFF)
private val Muted = Color(0xFF777777)
private val Rule = Color(0xFFE7E7E7)
private val Soft = Color(0xFFF5F5F5)

private enum class AppTab(val label: String, val glyph: String) {
    Home("Home", "⌂"),
    History("History", "↻"),
    Socials("Socials", "@"),
    Security("Security", "◇"),
    Account("Account", "○")
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface(modifier = Modifier.fillMaxSize(), color = Paper) {
                    BidexApp()
                }
            }
        }
    }
}

@Composable
private fun BidexApp() {
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var profile by remember { mutableStateOf<BidexProfile?>(null) }
    var transactions by remember { mutableStateOf<List<BidexTransaction>>(emptyList()) }
    var investments by remember { mutableStateOf<List<BidexInvestment>>(emptyList()) }
    var beneficiaries by remember { mutableStateOf<List<BidexBeneficiary>>(emptyList()) }
    var wallet by remember { mutableStateOf<BidexWallet?>(null) }
    var socialOrders by remember { mutableStateOf<List<BidexSocialOrder>>(emptyList()) }
    var adminData by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf("") }
    var selectedTab by rememberSaveable { mutableStateOf(AppTab.Home.name) }
    var selectedAction by rememberSaveable { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    LaunchedEffect(Unit) {
        val userId = SupabaseRepository.currentUserId()
        if (userId != null) {
            loading = true
            runCatching { SupabaseRepository.loadDashboard() }
                .onSuccess {
                    profile = it.profile
                    transactions = it.transactions
                    investments = it.investments
                    beneficiaries = it.beneficiaries
                    wallet = it.wallet
                    socialOrders = it.socialOrders
                    adminData = runCatching { SupabaseRepository.loadAdminData() }.getOrDefault("")
                }
                .onFailure { errorMessage = it.message ?: "Unable to load your BIDEX account." }
            loading = false
        }
    }

    if (profile == null) {
        LoginScreen(
            email = email,
            password = password,
            loading = loading,
            errorMessage = errorMessage,
            onEmailChange = { email = it },
            onPasswordChange = { password = it },
            onLogin = {
                errorMessage = ""
                scope.launch {
                    loading = true
                    runCatching { SupabaseRepository.signIn(email.trim(), password) }
                        .onSuccess {
                            profile = it.profile
                            transactions = it.transactions
                            investments = it.investments
                            beneficiaries = it.beneficiaries
                            wallet = it.wallet
                            socialOrders = it.socialOrders
                            adminData = runCatching { SupabaseRepository.loadAdminData() }.getOrDefault("")
                        }
                        .onFailure { errorMessage = it.message ?: "Sign in failed. Check your details." }
                    loading = false
                }
            },
            onRegistered = { dashboard ->
                profile = dashboard.profile
                transactions = dashboard.transactions
                investments = dashboard.investments
                beneficiaries = dashboard.beneficiaries
                wallet = dashboard.wallet
                socialOrders = dashboard.socialOrders
                scope.launch { adminData = runCatching { SupabaseRepository.loadAdminData() }.getOrDefault("") }
            }
        )
    } else {
        val activeTab = AppTab.valueOf(selectedTab)
        Column(modifier = Modifier.fillMaxSize().background(Paper)) {
            Header(profile?.fullName.orEmpty())
            if (activeTab == AppTab.Home && selectedAction.isEmpty()) {
                HomeScreen(profile!!, transactions, showAdmin = adminData.isNotBlank(), onAction = { selectedAction = it })
            } else {
                SecondaryScreen(
                    title = if (selectedAction.isNotEmpty()) selectedAction else activeTab.label,
                    profile = profile!!,
                    transactions = transactions,
                    investments = investments,
                    beneficiaries = beneficiaries,
                    wallet = wallet,
                    socialOrders = socialOrders,
                    adminData = adminData,
                    onRefresh = { dashboard ->
                        profile = dashboard.profile
                        transactions = dashboard.transactions
                        investments = dashboard.investments
                        beneficiaries = dashboard.beneficiaries
                        wallet = dashboard.wallet
                        socialOrders = dashboard.socialOrders
                    },
                    onBack = { selectedAction = "" },
                    onSignOut = {
                        scope.launch {
                            SupabaseRepository.signOut()
                            profile = null
                            transactions = emptyList()
                            investments = emptyList()
                            beneficiaries = emptyList()
                            wallet = null
                            socialOrders = emptyList()
                            adminData = ""
                            selectedTab = AppTab.Home.name
                        }
                    }
                )
            }
            BottomNavigation(selected = activeTab, onSelect = {
                selectedTab = it.name
                selectedAction = ""
            })
        }
    }
}

@Composable
private fun LoginScreen(
    email: String,
    password: String,
    loading: Boolean,
    errorMessage: String,
    onEmailChange: (String) -> Unit,
    onPasswordChange: (String) -> Unit,
    onLogin: () -> Unit,
    onRegistered: (BidexDashboard) -> Unit
) {
    val context = LocalContext.current
    val preferences = remember { context.getSharedPreferences("bidex_auth", android.content.Context.MODE_PRIVATE) }
    var activeTab by rememberSaveable { mutableStateOf("LOGIN") }
    var showPassword by rememberSaveable { mutableStateOf(false) }
    var rememberMe by rememberSaveable { mutableStateOf(true) }

    LaunchedEffect(Unit) {
        if (email.isBlank()) {
            preferences.getString("remembered_email", null)?.let(onEmailChange)
        }
    }

    fun openWeb(path: String) {
        runCatching {
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://app.bidexbank.com$path")))
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Paper)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(Modifier.height(6.dp))
        Box(Modifier.fillMaxWidth().height(6.dp).background(Paper))
        Box(
            modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                "BIDEX BANK",
                color = Ink,
                fontSize = 27.sp,
                fontWeight = FontWeight.Black,
                letterSpacing = (-1.4).sp
            )
            AsyncImage(
                model = "https://app.bidexbank.com/login-logo.webp",
                contentDescription = "Bidex Bank",
                modifier = Modifier.size(220.dp),
                contentScale = ContentScale.Fit
            )
        }

        Spacer(Modifier.height(2.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(44.dp)
                .clip(RoundedCornerShape(6.dp))
                .background(Color(0xFFF2F2F2))
                .padding(3.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            listOf("LOGIN", "CREATE ACCOUNT").forEach { tab ->
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clip(RoundedCornerShape(5.dp))
                        .background(if (activeTab == tab) Paper else Color.Transparent)
                        .clickable { activeTab = tab },
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        tab,
                        color = Ink,
                        fontSize = 13.sp,
                        fontWeight = if (activeTab == tab) FontWeight.Bold else FontWeight.Medium
                    )
                }
            }
        }

        if (activeTab == "LOGIN") {
            Column(
                modifier = Modifier.fillMaxWidth().padding(top = 25.dp, bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(13.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    Text("Email", color = Ink, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                    OutlinedTextField(
                        value = email,
                        onValueChange = onEmailChange,
                        modifier = Modifier.fillMaxWidth().height(58.dp),
                        placeholder = { Text("you@example.com", color = Muted) },
                        singleLine = true,
                        shape = RoundedCornerShape(5.dp),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = Ink,
                            unfocusedBorderColor = Rule,
                            focusedLabelColor = Ink,
                            cursorColor = Ink
                        )
                    )
                }

                Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    Text("Password", color = Ink, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                    OutlinedTextField(
                        value = password,
                        onValueChange = onPasswordChange,
                        modifier = Modifier.fillMaxWidth().height(58.dp),
                        placeholder = { Text("••••••••", color = Muted) },
                        singleLine = true,
                        shape = RoundedCornerShape(5.dp),
                        visualTransformation = if (showPassword) androidx.compose.ui.text.input.VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = {
                            Text(
                                if (showPassword) "HIDE" else "SHOW",
                                modifier = Modifier.clickable { showPassword = !showPassword }.padding(horizontal = 8.dp),
                                color = Muted,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold
                            )
                        },
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = Ink,
                            unfocusedBorderColor = Rule,
                            focusedLabelColor = Ink,
                            cursorColor = Ink
                        )
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth().clickable { rememberMe = !rememberMe },
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Checkbox(
                        checked = rememberMe,
                        onCheckedChange = { rememberMe = it },
                        colors = androidx.compose.material3.CheckboxDefaults.colors(
                            checkedColor = Ink,
                            uncheckedColor = Muted,
                            checkmarkColor = Paper
                        )
                    )
                    Text("Remember me", color = Muted, fontSize = 14.sp)
                }

                if (errorMessage.isNotBlank()) {
                    Text(errorMessage, color = Color(0xFFB00020), fontSize = 12.sp)
                }

                Button(
                    onClick = {
                        if (rememberMe) {
                            preferences.edit().putString("remembered_email", email.trim()).apply()
                        } else {
                            preferences.edit().remove("remembered_email").apply()
                        }
                        onLogin()
                    },
                    enabled = !loading && email.isNotBlank() && password.isNotBlank(),
                    modifier = Modifier.fillMaxWidth().height(44.dp),
                    shape = RoundedCornerShape(5.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Ink,
                        contentColor = Paper,
                        disabledContainerColor = Color(0xFF777777),
                        disabledContentColor = Paper
                    )
                ) {
                    if (loading) {
                        CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Paper, strokeWidth = 2.dp)
                    } else {
                        Text("LOGIN", fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    }
                }

                Text(
                    "Forgot PIN or Password?",
                    modifier = Modifier.fillMaxWidth().clickable { openWeb("/forgot-password") }.padding(top = 3.dp),
                    color = Ink,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center
                )
            }
        } else {
            var fullName by rememberSaveable { mutableStateOf("") }
            var registerEmail by rememberSaveable { mutableStateOf("") }
            var registerPassword by remember { mutableStateOf("") }
            var confirmPassword by remember { mutableStateOf("") }
            var transactionPin by remember { mutableStateOf("") }
            var confirmPin by remember { mutableStateOf("") }
            var verificationCode by remember { mutableStateOf("") }
            var registerStep by rememberSaveable { mutableStateOf("DETAILS") }
            var registerBusy by rememberSaveable { mutableStateOf(false) }
            var registerError by rememberSaveable { mutableStateOf("") }
            val registerScope = rememberCoroutineScope()

            Column(
                modifier = Modifier.fillMaxWidth().padding(top = 25.dp, bottom = 30.dp),
                verticalArrangement = Arrangement.spacedBy(11.dp)
            ) {
                Text(
                    if (registerStep == "DETAILS") "Open your BIDEX account" else "Verify your email",
                    color = Ink, fontSize = 23.sp, fontWeight = FontWeight.Bold
                )
                Text(
                    if (registerStep == "DETAILS")
                        "Create your account and choose a secure 4-digit transaction PIN."
                    else "Enter the 6-digit code sent to $registerEmail. The code expires in 10 minutes.",
                    color = Muted, fontSize = 13.sp
                )

                if (registerStep == "DETAILS") {
                    OutlinedTextField(
                        value = fullName, onValueChange = { fullName = it },
                        modifier = Modifier.fillMaxWidth(), singleLine = true,
                        label = { Text("Full name") }, shape = RoundedCornerShape(5.dp)
                    )
                    OutlinedTextField(
                        value = registerEmail, onValueChange = { registerEmail = it.trim() },
                        modifier = Modifier.fillMaxWidth(), singleLine = true,
                        label = { Text("Email address") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                        shape = RoundedCornerShape(5.dp)
                    )
                    OutlinedTextField(
                        value = registerPassword, onValueChange = { registerPassword = it },
                        modifier = Modifier.fillMaxWidth(), singleLine = true,
                        label = { Text("Password (minimum 6 characters)") },
                        visualTransformation = PasswordVisualTransformation(), shape = RoundedCornerShape(5.dp)
                    )
                    OutlinedTextField(
                        value = confirmPassword, onValueChange = { confirmPassword = it },
                        modifier = Modifier.fillMaxWidth(), singleLine = true,
                        label = { Text("Confirm password") },
                        visualTransformation = PasswordVisualTransformation(), shape = RoundedCornerShape(5.dp)
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                        OutlinedTextField(
                            value = transactionPin, onValueChange = { transactionPin = it.filter(Char::isDigit).take(4) },
                            modifier = Modifier.weight(1f), singleLine = true,
                            label = { Text("4-digit PIN") },
                            visualTransformation = PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            shape = RoundedCornerShape(5.dp)
                        )
                        OutlinedTextField(
                            value = confirmPin, onValueChange = { confirmPin = it.filter(Char::isDigit).take(4) },
                            modifier = Modifier.weight(1f), singleLine = true,
                            label = { Text("Confirm PIN") },
                            visualTransformation = PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            shape = RoundedCornerShape(5.dp)
                        )
                    }
                    Button(
                        onClick = {
                            registerError = when {
                                fullName.isBlank() -> "Enter your full name."
                                !registerEmail.contains("@") -> "Enter a valid email address."
                                registerPassword.length < 6 -> "Password must be at least 6 characters."
                                registerPassword != confirmPassword -> "Passwords do not match."
                                !transactionPin.matches(Regex("[0-9]{4}")) -> "PIN must be exactly 4 digits."
                                transactionPin != confirmPin -> "PINs do not match."
                                else -> ""
                            }
                            if (registerError.isBlank() && !registerBusy) {
                                registerBusy = true
                                registerScope.launch {
                                    runCatching { SupabaseRepository.sendSignupOtp(registerEmail.trim()) }
                                        .onSuccess {
                                            verificationCode = ""
                                            registerStep = "CODE"
                                            registerError = ""
                                        }
                                        .onFailure { registerError = it.message ?: "Could not send your verification code." }
                                    registerBusy = false
                                }
                            }
                        },
                        enabled = !registerBusy,
                        modifier = Modifier.fillMaxWidth().height(46.dp),
                        shape = RoundedCornerShape(5.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
                    ) {
                        if (registerBusy) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Paper, strokeWidth = 2.dp)
                        else Text("SEND VERIFICATION CODE", fontSize = 13.sp, fontWeight = FontWeight.Bold)
                    }
                } else {
                    OutlinedTextField(
                        value = verificationCode,
                        onValueChange = { verificationCode = it.filter(Char::isDigit).take(6) },
                        modifier = Modifier.fillMaxWidth(), singleLine = true,
                        label = { Text("6-digit verification code") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                        shape = RoundedCornerShape(5.dp)
                    )
                    Button(
                        onClick = {
                            registerError = if (!verificationCode.matches(Regex("[0-9]{6}"))) "Enter the 6-digit code from your email." else ""
                            if (registerError.isBlank() && !registerBusy) {
                                registerBusy = true
                                registerScope.launch {
                                    runCatching {
                                        SupabaseRepository.completeSignup(
                                            email = registerEmail.trim(),
                                            code = verificationCode,
                                            password = registerPassword,
                                            fullName = fullName.trim(),
                                            pin = transactionPin
                                        )
                                    }.onSuccess { dashboard ->
                                        onRegistered(dashboard)
                                    }.onFailure {
                                        registerError = it.message ?: "Could not complete registration."
                                    }
                                    registerBusy = false
                                }
                            }
                        },
                        enabled = !registerBusy,
                        modifier = Modifier.fillMaxWidth().height(46.dp),
                        shape = RoundedCornerShape(5.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
                    ) {
                        if (registerBusy) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Paper, strokeWidth = 2.dp)
                        else Text("VERIFY EMAIL AND CREATE ACCOUNT", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                    Text(
                        "Resend code",
                        modifier = Modifier.fillMaxWidth().clickable(enabled = !registerBusy) {
                            registerBusy = true
                            registerScope.launch {
                                runCatching { SupabaseRepository.sendSignupOtp(registerEmail.trim()) }
                                    .onSuccess { registerError = "A new verification code has been sent." }
                                    .onFailure { registerError = it.message ?: "Could not resend the code." }
                                registerBusy = false
                            }
                        }.padding(vertical = 6.dp),
                        color = Ink, fontSize = 13.sp, fontWeight = FontWeight.Bold
                    )
                    Text(
                        "Change account details",
                        modifier = Modifier.fillMaxWidth().clickable { registerStep = "DETAILS"; registerError = "" },
                        color = Muted, fontSize = 12.sp
                    )
                }

                if (registerError.isNotBlank()) {
                    Text(registerError, color = if (registerError.startsWith("A new")) Muted else Color(0xFFB00020), fontSize = 12.sp)
                }
                if (errorMessage.isNotBlank() && activeTab == "CREATE ACCOUNT") {
                    Text(errorMessage, color = Color(0xFFB00020), fontSize = 12.sp)
                }
                Text(
                    "Your PIN is securely hashed by BIDEX and is never stored in plain text.",
                    color = Muted, fontSize = 11.sp
                )
            }
        }

        Spacer(Modifier.weight(1f, fill = false))
        Text(
            "🔒Your data is secured with AES-256 encryption",
            modifier = Modifier.fillMaxWidth().padding(bottom = 24.dp, top = 8.dp),
            color = Muted,
            fontSize = 12.sp,
            textAlign = androidx.compose.ui.text.style.TextAlign.Center
        )
    }
}
@Composable
private fun Header(accountName: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(start = 20.dp, end = 20.dp, top = 18.dp, bottom = 16.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(verticalAlignment = Alignment.Bottom) {
            Text("BIDEX", color = Ink, fontSize = 24.sp, fontWeight = FontWeight.Black, letterSpacing = (-1.5).sp)
            Text("APP", modifier = Modifier.padding(start = 6.dp), color = Ink, fontSize = 24.sp, fontWeight = FontWeight.Black, letterSpacing = (-1.5).sp)
        }
        Column(horizontalAlignment = Alignment.End) {
            Text(accountName.ifBlank { "Welcome" }, color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            Text("Empowering Finance", color = Muted, fontSize = 10.sp)
        }
    }
}

@Composable
private fun ColumnScope.HomeScreen(profile: BidexProfile, transactions: List<BidexTransaction>, showAdmin: Boolean, onAction: (String) -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxHeight(0.78f)
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(bottom = 18.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(Ink)
                .padding(horizontal = 20.dp, vertical = 27.dp)
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Text(
                    "USD BALANCE",
                    color = Paper,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = (-0.6).sp
                )
                Spacer(Modifier.height(7.dp))
                Text(
                    NumberFormat.getCurrencyInstance(Locale.US).format(profile.balance),
                    color = Paper,
                    fontSize = 34.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = (-1.1).sp,
                    fontFamily = FontFamily.SansSerif
                )
                Spacer(Modifier.height(14.dp))
                Text(
                    "Welcome back, ${profile.fullName}",
                    color = Paper,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = (-0.5).sp
                )
                Spacer(Modifier.height(17.dp))
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(6.dp))
                        .background(Color(0xFF292929))
                        .clickable { onAction("Deposit") }
                        .padding(vertical = 9.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text("+  Add Money", color = Paper, fontSize = 17.sp, fontWeight = FontWeight.ExtraBold)
                }
            }
        }

        Spacer(Modifier.height(22.dp))
        val actions = listOf(
            Triple("Deposit", "↓", "Deposit"),
            Triple("Transfer", "↗", "Transfer"),
            Triple("Investment", "⌁", "Investment"),
            Triple("Marketplace", "▦", "Marketplace"),
            Triple("Utility", "▣", "Utility"),
            Triple("E-SIM", "▤", "E-SIM")
        ) + if (showAdmin) listOf(Triple("Admin", "⌘", "Admin")) else emptyList()
        Column(
            modifier = Modifier.padding(horizontal = 20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            actions.chunked(3).forEach { group ->
                Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    group.forEach { (label, glyph, target) ->
                        ActionTile(label, glyph, Modifier.weight(1f)) { onAction(target) }
                    }
                }
            }
        }

        Spacer(Modifier.height(27.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Recent activity", color = Ink, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
            Text("View all", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold,
                modifier = Modifier.clickable { onAction("History") })
        }
        Spacer(Modifier.height(12.dp))
        Column(
            modifier = Modifier
                .padding(horizontal = 20.dp)
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .background(Soft)
                .padding(16.dp)
        ) {
            if (transactions.isEmpty()) {
                Text("No transactions yet.", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(4.dp))
                Text("Your account activity will appear here.", color = Muted, fontSize = 12.sp)
            } else {
                transactions.take(5).forEachIndexed { index, item ->
                    if (index > 0) Spacer(Modifier.height(12.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(item.description.ifBlank { item.type }, color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                            Text(item.status, color = Muted, fontSize = 11.sp)
                        }
                        Text(
                            (if (item.direction.equals("credit", true)) "+" else "−") +
                                NumberFormat.getCurrencyInstance(Locale.US).format(item.amount),
                            color = Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }
    }
}


@Composable
private fun AdminDashboardScreen(data: String) {
    var section by rememberSaveable { mutableStateOf("Users") }
    val root = remember(data) { runCatching { org.json.JSONObject(data) }.getOrNull() }
    val tabs = listOf("Users", "Txs", "Fixed deposits", "Rates", "Settings")
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("ADMIN CONSOLE", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            tabs.forEach { tab ->
                Box(
                    modifier = Modifier.clip(RoundedCornerShape(5.dp))
                        .background(if (section == tab) Ink else Soft)
                        .clickable { section = tab }
                        .padding(horizontal = 10.dp, vertical = 9.dp)
                ) {
                    Text(tab, color = if (section == tab) Paper else Ink, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
        if (root == null) {
            Text("Admin data is unavailable. Refresh your session and try again.", color = Muted, fontSize = 13.sp)
        } else {
            when (section) {
                "Users" -> AdminJsonList(root.optJSONArray("users"), "No users found") { item ->
                    val name = item.optString("full_name").ifBlank { item.optString("email") }
                    val state = if (item.optBoolean("frozen")) "FROZEN" else "ACTIVE"
                    Triple(name, item.optString("email") + " · " + state, NumberFormat.getCurrencyInstance(Locale.US).format(item.optDouble("balance")))
                }
                "Txs" -> AdminJsonList(root.optJSONArray("transactions"), "No transactions found") { item ->
                    Triple(item.optString("description").ifBlank { item.optString("type") },
                        item.optString("status").uppercase() + " · " + item.optString("created_at").take(10),
                        (if (item.optString("direction") == "credit") "+" else "−") + NumberFormat.getCurrencyInstance(Locale.US).format(item.optDouble("amount")))
                }
                "Fixed deposits" -> AdminJsonList(root.optJSONArray("investments"), "No fixed deposits found") { item ->
                    Triple("${item.optInt("term_days")}-day fixed deposit", item.optString("status").uppercase() + " · " + item.optString("user_id").take(8),
                        NumberFormat.getCurrencyInstance(Locale.US).format(item.optDouble("amount")))
                }
                "Rates" -> AdminJsonList(root.optJSONArray("rates"), "No currency rates found") { item ->
                    Triple(item.optString("code") + " · " + item.optString("name"),
                        "Deposit ${item.optDouble("deposit_rate")} · Withdrawal ${item.optDouble("withdraw_rate")}",
                        (if (item.optBoolean("deposit_enabled")) "Deposit on" else "Deposit off") + " / " + (if (item.optBoolean("withdraw_enabled")) "Transfer on" else "Transfer off"))
                }
                else -> {
                    val settings = root.optJSONObject("settings")
                    if (settings == null) Text("Settings are unavailable.", color = Muted, fontSize = 13.sp)
                    else {
                        val keys = listOf("deposit_enabled", "withdraw_enabled", "transfer_enabled", "invest_enabled", "store_enabled", "utility_enabled", "esim_enabled",
                            "deposit_fee_percent", "deposit_fee_flat", "withdraw_fee_percent", "withdraw_fee_flat", "store_markup_percent",
                            "ngn_deposit_provider", "ngn_withdraw_provider", "foreign_deposit_provider", "foreign_withdraw_provider")
                        keys.forEach { key ->
                            val value = settings.opt(key)?.toString()?.takeIf { it != "null" } ?: "—"
                            DataRow(key.replace("_", " ").uppercase(), value, "")
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AdminJsonList(
    items: org.json.JSONArray?,
    emptyMessage: String,
    row: (org.json.JSONObject) -> Triple<String, String, String>
) {
    if (items == null || items.length() == 0) {
        Text(emptyMessage, color = Muted, fontSize = 13.sp)
        return
    }
    Text("${items.length()} RECORDS", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
    for (index in 0 until items.length()) {
        val item = items.optJSONObject(index) ?: continue
        val (title, subtitle, value) = row(item)
        DataRow(title, subtitle, value)
    }
}

@Composable
private fun ActionTile(label: String, glyph: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(11.dp))
            .background(Paper)
            .clickable(onClick = onClick)
            .padding(vertical = 11.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Box(
            modifier = Modifier
                .size(42.dp)
                .clip(RoundedCornerShape(11.dp))
                .background(Ink),
            contentAlignment = Alignment.Center
        ) {
            Text(glyph, color = Paper, fontSize = 23.sp, fontWeight = FontWeight.Medium)
        }
        Text(label, color = Ink, fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun ColumnScope.SecondaryScreen(
    title: String,
    profile: BidexProfile,
    transactions: List<BidexTransaction>,
    investments: List<BidexInvestment>,
    beneficiaries: List<BidexBeneficiary>,
    wallet: BidexWallet?,
    socialOrders: List<BidexSocialOrder>,
    adminData: String,
    onRefresh: (BidexDashboard) -> Unit,
    onBack: () -> Unit,
    onSignOut: () -> Unit
) {
    val context = LocalContext.current
    val actionScope = rememberCoroutineScope()
    fun refreshAccountQuietly() {
        actionScope.launch {
            runCatching { SupabaseRepository.loadDashboard() }.onSuccess(onRefresh)
        }
    }
    var transferEmail by remember { mutableStateOf("") }
    var transferAmount by remember { mutableStateOf("") }
    var transferNote by remember { mutableStateOf("") }
    var transferPin by remember { mutableStateOf("") }
    var investmentAmount by remember { mutableStateOf("") }
    var investmentTerm by rememberSaveable { mutableStateOf(90) }
    var investmentPin by remember { mutableStateOf("") }
    var transactionBusy by remember { mutableStateOf(false) }
    var transactionMessage by remember { mutableStateOf("") }
    var transactionSucceeded by remember { mutableStateOf(false) }
    val pagePath = when (title) {
        "Deposit" -> "/deposit"
        "Transfer" -> "/transfer"
        "Investment" -> "/investment"
        "Marketplace" -> "/marketplace"
        "Utility" -> "/utility"
        "E-SIM" -> "/E-Sim"
        "History" -> "/history"
        "Socials" -> "/socials"
        "Security" -> "/security"
        "Account" -> "/account"
        else -> "/home"
    }
    Column(
        modifier = Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 24.dp)
    ) {
        Text(title, color = Ink, fontSize = 28.sp, fontWeight = FontWeight.Black, letterSpacing = (-0.8).sp)
        Spacer(Modifier.height(12.dp))
        Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
        Spacer(Modifier.height(18.dp))
        when (title) {
            "Admin" -> AdminDashboardScreen(adminData)
            "History" -> {
                Text("TRANSACTION HISTORY", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                if (transactions.isEmpty()) EmptyState("No transactions yet", "Your account activity will appear here.")
                transactions.forEach { item ->
                    DataRow(item.description.ifBlank { item.type }, item.status.uppercase() + " · " + item.createdAt.take(10),
                        (if (item.direction.equals("credit", true)) "+" else "−") + NumberFormat.getCurrencyInstance(Locale.US).format(item.amount))
                }
            }
            "Transfer" -> {
                Text("BIDEX-TO-BIDEX TRANSFER", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text("Available balance: " + NumberFormat.getCurrencyInstance(Locale.US).format(profile.balance),
                    color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                OutlinedTextField(
                    value = transferEmail, onValueChange = { transferEmail = it.trim() },
                    modifier = Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text("Recipient's BIDEX email") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    shape = RoundedCornerShape(5.dp)
                )
                OutlinedTextField(
                    value = transferAmount, onValueChange = { transferAmount = it.filter { ch -> ch.isDigit() || ch == '.' }.take(14) },
                    modifier = Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text("Amount (USD)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    shape = RoundedCornerShape(5.dp)
                )
                OutlinedTextField(
                    value = transferNote, onValueChange = { transferNote = it.take(120) },
                    modifier = Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text("Note (optional)") }, shape = RoundedCornerShape(5.dp)
                )
                OutlinedTextField(
                    value = transferPin, onValueChange = { transferPin = it.filter(Char::isDigit).take(4) },
                    modifier = Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text("4-digit transaction PIN") },
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    shape = RoundedCornerShape(5.dp)
                )
                Button(
                    onClick = {
                        val amount = transferAmount.toDoubleOrNull()
                        transactionMessage = when {
                            !transferEmail.contains("@") -> "Enter the recipient's BIDEX email."
                            amount == null || !amount.isFinite() || amount <= 0 -> "Enter a valid amount."
                            !transferPin.matches(Regex("[0-9]{4}")) -> "Enter your 4-digit transaction PIN."
                            else -> ""
                        }
                        transactionSucceeded = false
                        if (transactionMessage.isBlank() && !transactionBusy) {
                            transactionBusy = true
                            actionScope.launch {
                                runCatching {
                                    SupabaseRepository.internalTransfer(transferEmail, amount!!, transferPin, transferNote)
                                }.onSuccess {
                                    refreshAccountQuietly()
                                    transferAmount = ""
                                    transferNote = ""
                                    transferPin = ""
                                    transactionMessage = "Transfer completed successfully."
                                    transactionSucceeded = true
                                }.onFailure {
                                    transactionMessage = it.message ?: "Transfer could not be completed."
                                }
                                transactionBusy = false
                            }
                        }
                    },
                    enabled = !transactionBusy,
                    modifier = Modifier.fillMaxWidth().height(46.dp),
                    shape = RoundedCornerShape(5.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
                ) {
                    if (transactionBusy) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Paper, strokeWidth = 2.dp)
                    else Text("SEND MONEY", fontSize = 13.sp, fontWeight = FontWeight.Bold)
                }
                if (transactionMessage.isNotBlank()) {
                    Text(transactionMessage, color = if (transactionSucceeded) Ink else Color(0xFFB00020), fontSize = 12.sp)
                }
                Text("Transfers are validated by BIDEX and processed instantly between eligible accounts.",
                    color = Muted, fontSize = 12.sp)
            }
            "Investment" -> {
                Text("OPEN A FIXED DEPOSIT", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text("Available balance: " + NumberFormat.getCurrencyInstance(Locale.US).format(profile.balance),
                    color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                OutlinedTextField(
                    value = investmentAmount, onValueChange = { investmentAmount = it.filter { ch -> ch.isDigit() || ch == '.' }.take(14) },
                    modifier = Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text("Investment amount (minimum $100)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    shape = RoundedCornerShape(5.dp)
                )
                Text("Choose term", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(90, 180, 365).forEach { term ->
                        Box(
                            modifier = Modifier.weight(1f).clip(RoundedCornerShape(5.dp))
                                .background(if (investmentTerm == term) Ink else Soft)
                                .clickable { investmentTerm = term }
                                .padding(vertical = 12.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("$term DAYS", color = if (investmentTerm == term) Paper else Ink,
                                fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
                val plannedAmount = investmentAmount.toDoubleOrNull()
                if (plannedAmount != null && plannedAmount >= 100) {
                    val estimatedReturn = plannedAmount * (1.0 + 0.10 * investmentTerm / 365.0)
                    Text("Estimated maturity value: " + NumberFormat.getCurrencyInstance(Locale.US).format(estimatedReturn),
                        color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                }
                OutlinedTextField(
                    value = investmentPin, onValueChange = { investmentPin = it.filter(Char::isDigit).take(4) },
                    modifier = Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text("4-digit transaction PIN") },
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    shape = RoundedCornerShape(5.dp)
                )
                Button(
                    onClick = {
                        val amount = investmentAmount.toDoubleOrNull()
                        transactionMessage = when {
                            amount == null || !amount.isFinite() || amount < 100 -> "The minimum investment is $100."
                            !investmentPin.matches(Regex("[0-9]{4}")) -> "Enter your 4-digit transaction PIN."
                            else -> ""
                        }
                        transactionSucceeded = false
                        if (transactionMessage.isBlank() && !transactionBusy) {
                            transactionBusy = true
                            actionScope.launch {
                                runCatching {
                                    SupabaseRepository.subscribeInvestment(amount!!, investmentTerm, investmentPin)
                                }.onSuccess {
                                    refreshAccountQuietly()
                                    investmentAmount = ""
                                    investmentPin = ""
                                    transactionMessage = "Fixed deposit created successfully."
                                    transactionSucceeded = true
                                }.onFailure {
                                    transactionMessage = it.message ?: "Investment could not be created."
                                }
                                transactionBusy = false
                            }
                        }
                    },
                    enabled = !transactionBusy,
                    modifier = Modifier.fillMaxWidth().height(46.dp),
                    shape = RoundedCornerShape(5.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
                ) {
                    if (transactionBusy) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Paper, strokeWidth = 2.dp)
                    else Text("CREATE FIXED DEPOSIT", fontSize = 13.sp, fontWeight = FontWeight.Bold)
                }
                if (transactionMessage.isNotBlank()) {
                    Text(transactionMessage, color = if (transactionSucceeded) Ink else Color(0xFFB00020), fontSize = 12.sp)
                }
                Spacer(Modifier.height(12.dp))
                Text("YOUR INVESTMENTS", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                if (investments.isEmpty()) EmptyState("No investments yet", "Your fixed deposits and returns will appear here.")
                investments.forEach { item ->
                    DataRow(NumberFormat.getCurrencyInstance(Locale.US).format(item.amount),
                        item.termDays.toString() + "-day term · " + item.apy + "% APY · " + item.status,
                        "Return " + NumberFormat.getCurrencyInstance(Locale.US).format(item.totalReturn))
                    val matured = item.maturityAt?.let { maturity ->
                        runCatching { java.time.Instant.parse(maturity).isBefore(java.time.Instant.now()) }.getOrDefault(false)
                    } ?: false
                    if (item.status.equals("active", true) && matured) {
                        Button(
                            onClick = {
                                transactionBusy = true
                                transactionMessage = ""
                                transactionSucceeded = false
                                actionScope.launch {
                                    runCatching { SupabaseRepository.withdrawInvestment(item.id, investmentPin) }
                                        .onSuccess {
                                            refreshAccountQuietly()
                                            investmentPin = ""
                                            transactionMessage = "Investment maturity payout completed."
                                            transactionSucceeded = true
                                        }.onFailure {
                                            transactionMessage = it.message ?: "Investment withdrawal failed."
                                        }
                                    transactionBusy = false
                                }
                            },
                            enabled = !transactionBusy,
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
                        ) { Text("WITHDRAW MATURED PLAN") }
                    }
                }
            }
            "Socials" -> {
                Text("SOCIAL ORDER HISTORY", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                if (socialOrders.isEmpty()) EmptyState("No social orders yet", "Your social media orders will appear here.")
                socialOrders.forEach { item ->
                    DataRow(item.serviceName, (item.platform ?: "") + " · " + (item.target ?: "") + " · " + item.quantity + " units · " + item.status,
                        NumberFormat.getCurrencyInstance(Locale.US).format(item.chargedUsd))
                }
            }
            "Security" -> {
                InfoRow("Account status", if (profile.frozen) "Restricted — contact support" else "Active")
                InfoRow("Biometric preference", if (profile.biometricsEnabled) "Enabled on account" else "Not enabled")
                InfoRow("Authentication", "Supabase secure session")
                Text("Native biometric unlock and transaction PIN management are still being connected.", color = Muted, fontSize = 13.sp)
                Button(onClick = { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://app.bidexbank.com/security"))) },
                    modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)) {
                    Text("OPEN SECURITY SETTINGS")
                }
            }
            "Account" -> {
                InfoRow("Full name", profile.fullName)
                InfoRow("Email", profile.email)
                InfoRow("Country", profile.country ?: "Not provided")
                InfoRow("Phone", profile.phone ?: "Not provided")
                InfoRow("Referral code", profile.referralCode ?: "Not available")
                Spacer(Modifier.height(12.dp))
                Text("SAVED BENEFICIARIES", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                if (beneficiaries.isEmpty()) Text("No beneficiaries saved.", color = Muted, fontSize = 13.sp)
                beneficiaries.forEach { item ->
                    DataRow(item.label.ifBlank { item.accountName }, item.bankName + " · " + item.accountNumber + " · " + item.currency, "")
                }
                Spacer(Modifier.height(12.dp))
                Text("SOLANA WALLET", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text(wallet?.address ?: "No wallet linked", color = Ink, fontSize = 12.sp)
                Spacer(Modifier.height(22.dp))
                Button(onClick = onSignOut, modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)) { Text("SIGN OUT") }
            }
            else -> {
                Text("Continue to this service through your secure BIDEX account. Native payment flows are being connected in stages.",
                    color = Muted, fontSize = 14.sp)
                Spacer(Modifier.height(18.dp))
                Button(onClick = {
                    runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://app.bidexbank.com" + pagePath))) }
                }, modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)) { Text("CONTINUE TO BIDEX") }
            }
        }
        Spacer(Modifier.height(24.dp))
        Text("Back", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clickable { onBack() })
    }
}

@Composable
private fun EmptyState(title: String, message: String) {
    Column(modifier = Modifier.fillMaxWidth().padding(vertical = 18.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(title, color = Ink, fontSize = 15.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(4.dp))
        Text(message, color = Muted, fontSize = 12.sp)
    }
}

@Composable
private fun InfoRow(label: String, value: String) {
    Column(modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
        Text(label.uppercase(), color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
        Text(value, color = Ink, fontSize = 14.sp, fontWeight = FontWeight.Medium)
        Spacer(Modifier.height(7.dp))
        Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
    }
}

@Composable
private fun DataRow(title: String, subtitle: String, value: String) {
    Column(modifier = Modifier.fillMaxWidth().padding(vertical = 10.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Top) {
            Column(modifier = Modifier.weight(1f)) {
                Text(title, color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(3.dp))
                Text(subtitle, color = Muted, fontSize = 11.sp)
            }
            if (value.isNotBlank()) Text(value, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.height(9.dp))
        Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
    }
}

@Composable
private fun BottomNavigation(selected: AppTab, onSelect: (AppTab) -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(Paper)
            .windowInsetsPadding(WindowInsets.navigationBars)
    ) {
        Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 11.dp),
            horizontalArrangement = Arrangement.SpaceAround,
            verticalAlignment = Alignment.CenterVertically
        ) {
            AppTab.values().forEach { tab ->
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(8.dp))
                        .clickable { onSelect(tab) }
                        .padding(vertical = 2.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    Text(tab.glyph, color = if (tab == selected) Ink else Muted, fontSize = 21.sp, fontWeight = if (tab == selected) FontWeight.Bold else FontWeight.Normal)
                    Text(tab.label, color = if (tab == selected) Ink else Muted, fontSize = 10.sp, fontWeight = if (tab == selected) FontWeight.Bold else FontWeight.Medium)
                }
            }
        }
    }
}
