package com.bidexbank.app

import android.os.Bundle
import android.Manifest
import android.content.pm.PackageManager
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.os.Handler
import android.os.Looper
import android.content.Intent
import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Network
import android.content.ClipboardManager
import android.content.ClipData
import android.net.Uri
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.TextButton
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.layout.ContentScale
import coil.compose.AsyncImage
import coil.ImageLoader
import coil.decode.SvgDecoder
import androidx.activity.ComponentActivity
import androidx.fragment.app.FragmentActivity
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.lifecycleScope
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.compose.setContent
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.Icon
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Fingerprint
import androidx.compose.material.icons.outlined.AlternateEmail
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.PersonOutline
import androidx.compose.material.icons.outlined.Security
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import kotlinx.coroutines.launch
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import java.text.NumberFormat
import java.util.Locale
import java.util.concurrent.atomic.AtomicBoolean

private val Ink = Color(0xFF000000) // Web: --foreground
private val Paper = Color(0xFFFFFFFF) // Web: --background
private val Muted = Color(0xFF5C5C5C) // Web: muted-foreground, oklch(0.44 0 0)
private val Rule = Color(0xFFDEDEDE) // Web: border, black at 12%
private val Soft = Color(0xFFF0F0F0) // Web: secondary/muted, oklch(0.96 0 0)
private val BrandGreen = Color(0xFF14532D) // Web: --primary / --brand
private val BrandPanel = Color(0xFF052E16) // Web: dashboard balance and dark account panels

@OptIn(ExperimentalTextApi::class)
private val InterFont = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
    FontFamily(
        Font(R.font.inter_variable, weight = FontWeight.Thin, variationSettings = FontVariation.Settings(FontVariation.weight(100))),
        Font(R.font.inter_variable, weight = FontWeight.ExtraLight, variationSettings = FontVariation.Settings(FontVariation.weight(200))),
        Font(R.font.inter_variable, weight = FontWeight.Light, variationSettings = FontVariation.Settings(FontVariation.weight(300))),
        Font(R.font.inter_variable, weight = FontWeight.Normal, variationSettings = FontVariation.Settings(FontVariation.weight(400))),
        Font(R.font.inter_variable, weight = FontWeight.Medium, variationSettings = FontVariation.Settings(FontVariation.weight(500))),
        Font(R.font.inter_variable, weight = FontWeight.SemiBold, variationSettings = FontVariation.Settings(FontVariation.weight(600))),
        Font(R.font.inter_variable, weight = FontWeight.Bold, variationSettings = FontVariation.Settings(FontVariation.weight(700))),
        Font(R.font.inter_variable, weight = FontWeight.ExtraBold, variationSettings = FontVariation.Settings(FontVariation.weight(800))),
        Font(R.font.inter_variable, weight = FontWeight.Black, variationSettings = FontVariation.Settings(FontVariation.weight(900)))
    )
} else FontFamily.SansSerif

@OptIn(ExperimentalTextApi::class)
private val JetBrainsMonoFont = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
    FontFamily(
        Font(R.font.jetbrains_mono_variable, weight = FontWeight.Thin, variationSettings = FontVariation.Settings(FontVariation.weight(100))),
        Font(R.font.jetbrains_mono_variable, weight = FontWeight.ExtraLight, variationSettings = FontVariation.Settings(FontVariation.weight(200))),
        Font(R.font.jetbrains_mono_variable, weight = FontWeight.Light, variationSettings = FontVariation.Settings(FontVariation.weight(300))),
        Font(R.font.jetbrains_mono_variable, weight = FontWeight.Normal, variationSettings = FontVariation.Settings(FontVariation.weight(400))),
        Font(R.font.jetbrains_mono_variable, weight = FontWeight.Medium, variationSettings = FontVariation.Settings(FontVariation.weight(500))),
        Font(R.font.jetbrains_mono_variable, weight = FontWeight.SemiBold, variationSettings = FontVariation.Settings(FontVariation.weight(600))),
        Font(R.font.jetbrains_mono_variable, weight = FontWeight.Bold, variationSettings = FontVariation.Settings(FontVariation.weight(700))),
        Font(R.font.jetbrains_mono_variable, weight = FontWeight.ExtraBold, variationSettings = FontVariation.Settings(FontVariation.weight(800)))
    )
} else FontFamily.Monospace

private val BidexTypography = Typography().let { base ->
    base.copy(
        displayLarge = base.displayLarge.copy(fontFamily = InterFont),
        displayMedium = base.displayMedium.copy(fontFamily = InterFont),
        displaySmall = base.displaySmall.copy(fontFamily = InterFont),
        headlineLarge = base.headlineLarge.copy(fontFamily = InterFont),
        headlineMedium = base.headlineMedium.copy(fontFamily = InterFont),
        headlineSmall = base.headlineSmall.copy(fontFamily = InterFont),
        titleLarge = base.titleLarge.copy(fontFamily = InterFont),
        titleMedium = base.titleMedium.copy(fontFamily = InterFont),
        titleSmall = base.titleSmall.copy(fontFamily = InterFont),
        bodyLarge = base.bodyLarge.copy(fontFamily = InterFont),
        bodyMedium = base.bodyMedium.copy(fontFamily = InterFont),
        bodySmall = base.bodySmall.copy(fontFamily = InterFont),
        labelLarge = base.labelLarge.copy(fontFamily = InterFont),
        labelMedium = base.labelMedium.copy(fontFamily = InterFont),
        labelSmall = base.labelSmall.copy(fontFamily = InterFont)
    )
}
private val BidexColorScheme = lightColorScheme(
    primary = BrandGreen,
    onPrimary = Paper,
    primaryContainer = Color(0xFFEAF3EC),
    onPrimaryContainer = BrandGreen,
    secondary = BrandGreen,
    onSecondary = Paper,
    background = Paper,
    onBackground = Ink,
    surface = Paper,
    onSurface = Ink,
    surfaceVariant = Soft,
    onSurfaceVariant = Muted,
    outline = Rule,
    outlineVariant = Rule,
    error = Color(0xFFB00020),
    onError = Paper
)

private enum class AppTab(val label: String, val icon: ImageVector) {
    Home("Home", Icons.Outlined.Home),
    History("History", Icons.Outlined.History),
    Socials("Socials", Icons.Outlined.AlternateEmail),
    Security("Security", Icons.Outlined.Security),
    Account("Account", Icons.Outlined.PersonOutline)
}

class MainActivity : FragmentActivity() {
    private var recoveryLinkPending by mutableStateOf(false)

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        recoveryLinkPending = intent?.data?.scheme == "bidex"
        lifecycleScope.launch { runCatching { SupabaseRepository.handleDeeplinks(intent) } }
        // Disable Android view click/touch sound effects across the whole app window.
        window.decorView.isSoundEffectsEnabled = false
        // Native equivalent of the wrapper's Android input-window patch: prevent
        // password-manager autofill strips and resize content cleanly for the IME.
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            window.decorView.importantForAutofill =
                android.view.View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
        }
        window.setSoftInputMode(
            android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE or
                android.view.WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN
        )
        window.statusBarColor = android.graphics.Color.WHITE
        window.navigationBarColor = android.graphics.Color.WHITE
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
            window.isStatusBarContrastEnforced = false
            window.isNavigationBarContrastEnforced = false
        }
        setContent {
            var showFullSplash by rememberSaveable { mutableStateOf(true) }
            LaunchedEffect(Unit) {
                delay(800)
                showFullSplash = false
            }
            MaterialTheme(colorScheme = BidexColorScheme, typography = BidexTypography) {
                Surface(modifier = Modifier.fillMaxSize(), color = Paper) {
                    if (showFullSplash) {
                        Image(
                            painter = painterResource(id = R.drawable.bidex_splash),
                            contentDescription = "BIDEX APP",
                            modifier = Modifier.fillMaxSize(),
                            contentScale = ContentScale.Fit
                        )
                    } else {
                        BidexApp(recoveryLinkPending = recoveryLinkPending)
                    }
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        recoveryLinkPending = intent.data?.scheme == "bidex"
        lifecycleScope.launch { runCatching { SupabaseRepository.handleDeeplinks(intent) } }
    }
}

@Composable
private fun BidexApp(recoveryLinkPending: Boolean = false) {
    val appRootView = LocalView.current
    SideEffect {
        // Keep Compose and its hosted controls silent on touch. This affects
        // click/touch effects only; microphone, speech, media and navigation
        // audio remain available.
        appRootView.isSoundEffectsEnabled = false
        (appRootView.parent as? android.view.View)?.isSoundEffectsEnabled = false
    }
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
    var offline by remember { mutableStateOf(false) }
    var showBiometricEnrollment by remember { mutableStateOf(false) }
    val hostActivity = LocalContext.current as? FragmentActivity
    var selectedTab by rememberSaveable { mutableStateOf(AppTab.Home.name) }
    var selectedAction by rememberSaveable { mutableStateOf("") }
    var voiceSubTab by rememberSaveable { mutableStateOf("") }
    var voiceTabRequest by remember { mutableStateOf(0) }
    var biometricSignInRequest by remember { mutableStateOf(0) }
    var showRecoveryRequest by rememberSaveable { mutableStateOf(false) }
    var recoveryLinkPendingState by rememberSaveable { mutableStateOf(recoveryLinkPending) }
    var recoverySessionReady by remember { mutableStateOf(SupabaseRepository.currentUserId() != null) }
    var manualNavigationSignal by remember { mutableStateOf(0) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(recoveryLinkPendingState) {
        if (recoveryLinkPendingState) {
            repeat(40) {
                if (SupabaseRepository.currentUserId() != null) {
                    recoverySessionReady = true
                    return@LaunchedEffect
                }
                delay(250)
            }
        }
    }

    NativeVoiceNavigation(isSignedIn = profile != null, manualNavigationSignal = manualNavigationSignal) { destination ->
        when (destination) {
            "SignOut" -> {
                if (profile != null) scope.launch {
                    BidexPushNotifications.clearIdentity()
                    SupabaseRepository.signOut()
                    profile = null
                    transactions = emptyList()
                    investments = emptyList()
                    beneficiaries = emptyList()
                    wallet = null
                    socialOrders = emptyList()
                    adminData = ""
                    selectedTab = AppTab.Home.name
                    selectedAction = ""
                    voiceSubTab = ""
                    password = ""
                }
            }
            "SignIn" -> if (profile == null) biometricSignInRequest++
            "ResetPassword" -> {
                if (profile == null) {
                    showRecoveryRequest = true
                    errorMessage = ""
                } else {
                    selectedTab = AppTab.Security.name
                    selectedAction = AppTab.Security.label
                    voiceSubTab = "SECURITY"
                }
            }
            else -> {
                val parts = destination.split("|", limit = 2)
                val page = parts[0]
                voiceTabRequest += 1
                voiceSubTab = "${parts.getOrNull(1).orEmpty()}#$voiceTabRequest"
                val tab = runCatching { AppTab.valueOf(page) }.getOrNull()
                if (tab != null) {
                    selectedTab = tab.name
                    selectedAction = if (tab == AppTab.Home) "" else tab.label
                } else {
                    selectedTab = AppTab.Home.name
                    selectedAction = page
                }
            }
        }
    }

    fun applyDashboard(dashboard: BidexDashboard) {
        profile = dashboard.profile
        transactions = dashboard.transactions
        investments = dashboard.investments
        beneficiaries = dashboard.beneficiaries
        wallet = dashboard.wallet
        socialOrders = dashboard.socialOrders
    }

    suspend fun refreshDashboard() {
        applyDashboard(SupabaseRepository.loadDashboard())
    }

    LaunchedEffect(Unit) {
        SupabaseRepository.currentUserId()?.let {
            BidexPushNotifications.identify(it)
            if (hostActivity != null) runCatching {
                BidexPushNotifications.requestPermissionIfNeeded(hostActivity)
            }
        }
        if (!recoveryLinkPendingState && SupabaseRepository.currentUserId() != null) {
            loading = true
            runCatching { refreshDashboard() }
                .onFailure {
                    if (isConnectivityFailure(it)) offline = true
                    else errorMessage = it.message ?: "Unable to load your BIDEX account."
                }
            if (profile != null) {
                adminData = runCatching { SupabaseRepository.loadAdminData() }.getOrDefault("")
            }
            loading = false
        }
    }

    if (offline) {
        NativeOfflineScreen(
            onRetry = {
                scope.launch {
                    loading = true
                    if (!hasValidatedInternet(hostActivity)) {
                        loading = false
                    } else {
                        runCatching {
                            if (SupabaseRepository.currentUserId() != null) refreshDashboard()
                            offline = false
                        }.onFailure { errorMessage = it.message ?: "BIDEX is still unavailable." }
                        loading = false
                    }
                }
            }
        )
    } else if (profile == null && recoveryLinkPendingState && !recoverySessionReady) {
        Column(Modifier.fillMaxSize().background(Paper), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
            CircularProgressIndicator(color = BrandGreen)
            Text("Verifying your recovery link…", modifier = Modifier.padding(top = 16.dp), color = Muted, fontSize = 14.sp)
        }
    } else if (profile == null && recoveryLinkPendingState) {
        NativeResetCredentialsScreen(
            loading = loading,
            message = errorMessage,
            onSave = { newPassword, newPin ->
                errorMessage = ""
                scope.launch {
                    loading = true
                    runCatching { SupabaseRepository.completePasswordRecovery(newPassword, newPin) }
                        .onSuccess {
                            recoveryLinkPendingState = false
                            showRecoveryRequest = false
                            errorMessage = "Your credentials were updated. Please sign in again."
                        }
                        .onFailure { errorMessage = it.message ?: "Could not update your credentials." }
                    loading = false
                }
            }
        )
    } else if (profile == null && showRecoveryRequest) {
        NativeForgotPasswordScreen(
            loading = loading,
            message = errorMessage,
            onBack = { showRecoveryRequest = false; errorMessage = "" },
            onSubmit = { recoveryEmail ->
                errorMessage = ""
                scope.launch {
                    loading = true
                    runCatching { SupabaseRepository.sendPasswordRecovery(recoveryEmail) }
                        .onSuccess { errorMessage = "Recovery email sent if the address is registered. Check your inbox and spam folder." }
                        .onFailure { errorMessage = it.message ?: "Could not send the recovery email." }
                    loading = false
                }
            }
        )
    } else if (profile == null) {
        if (loading) {
            Box(Modifier.fillMaxSize().background(Paper), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = Ink)
            }
        } else {
            LoginScreen(
                email = email,
                password = password,
                loading = loading,
                errorMessage = errorMessage,
                biometricSignInRequest = biometricSignInRequest,
                onEmailChange = { email = it },
                onPasswordChange = { password = it },
                onLogin = {
                    errorMessage = ""
                    scope.launch {
                        loading = true
                        runCatching { SupabaseRepository.signIn(email.trim(), password) }
                            .onSuccess {
                                applyDashboard(it)
                                BidexPushNotifications.identify(it.profile.id)
                                if (hostActivity != null) runCatching {
                                    BidexPushNotifications.requestPermissionIfNeeded(hostActivity)
                                }
                                adminData = runCatching { SupabaseRepository.loadAdminData() }.getOrDefault("")
                                if (hostActivity != null && !BiometricCredentialVault.hasCredentials(hostActivity)) {
                                    showBiometricEnrollment = true
                                }
                            }
                            .onFailure {
                                if (isConnectivityFailure(it)) offline = true
                                else errorMessage = it.message ?: "Sign in failed. Check your details."
                            }
                        loading = false
                    }
                },
                onForgotPassword = { showRecoveryRequest = true; errorMessage = "" },
                onBiometricLogin = {
                    if (hostActivity == null) {
                        errorMessage = "Biometric login is unavailable in this activity."
                    } else {
                        scope.launch {
                            errorMessage = ""
                            loading = true
                            runCatching {
                                val credentials = BiometricCredentialVault.unlock(hostActivity)
                                SupabaseRepository.signIn(credentials.email, credentials.password)
                            }.onSuccess {
                                applyDashboard(it)
                                BidexPushNotifications.identify(it.profile.id)
                                if (hostActivity != null) runCatching {
                                    BidexPushNotifications.requestPermissionIfNeeded(hostActivity)
                                }
                                email = it.profile.email
                                adminData = runCatching { SupabaseRepository.loadAdminData() }.getOrDefault("")
                            }.onFailure {
                                if (isConnectivityFailure(it)) offline = true
                                else errorMessage = it.message ?: "Fingerprint sign-in failed."
                            }
                            loading = false
                        }
                    }
                },
                onRegistered = { dashboard, registeredEmail, registeredPassword ->
                    applyDashboard(dashboard)
                    email = registeredEmail
                    password = registeredPassword
                    BidexPushNotifications.identify(dashboard.profile.id)
                    if (hostActivity != null) {
                        if (!BiometricCredentialVault.hasCredentials(hostActivity)) showBiometricEnrollment = true
                        scope.launch {
                            runCatching { BidexPushNotifications.requestPermissionIfNeeded(hostActivity) }
                        }
                    }
                    scope.launch { adminData = runCatching { SupabaseRepository.loadAdminData() }.getOrDefault("") }
                }
            )
        }
    } else {
        val activeTab = runCatching { AppTab.valueOf(selectedTab) }.getOrDefault(AppTab.Home)
        // Native equivalent of the wrapper's Android backButton -> browser popstate behavior.
        // Return to the dashboard root instead of leaving a stale secondary tab selected.
        BackHandler(enabled = selectedAction.isNotBlank() || selectedTab != AppTab.Home.name) {
            selectedAction = ""
            selectedTab = AppTab.Home.name
        }
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(Paper)
        ) {
            Spacer(Modifier.height(6.dp))
            Header(profile!!.fullName, profile!!.country.orEmpty(), showBrand = selectedAction.isBlank() && activeTab == AppTab.Home, showAccountDetails = selectedAction.isBlank())
            if (selectedAction.isBlank()) {
                HomeScreen(
                    profile = profile!!,
                    transactions = transactions,
                    investments = investments,
                    onAction = { action ->
                        manualNavigationSignal++
                        voiceSubTab = ""
                        selectedAction = action
                    }
                )
            } else {
                SecondaryScreen(
                    title = selectedAction,
                    voiceSubTab = voiceSubTab,
                    profile = profile!!,
                    transactions = transactions,
                    investments = investments,
                    beneficiaries = beneficiaries,
                    wallet = wallet,
                    socialOrders = socialOrders,
                    adminData = adminData,
                    onAdminRefresh = {
                        scope.launch {
                            adminData = runCatching { SupabaseRepository.loadAdminData() }.getOrDefault("")
                        }
                    },
                    onAdminOpen = {
                        selectedAction = "Admin"
                        voiceSubTab = ""
                        scope.launch { adminData = runCatching { SupabaseRepository.loadAdminData() }.getOrDefault("") }
                    },
                    onRefresh = { dashboard -> applyDashboard(dashboard) },
                    onBack = { voiceSubTab = ""; selectedAction = "" },
                    onSignOut = {
                        scope.launch {
                            BidexPushNotifications.clearIdentity()
                            SupabaseRepository.signOut()
                            profile = null
                            transactions = emptyList()
                            investments = emptyList()
                            beneficiaries = emptyList()
                            wallet = null
                            socialOrders = emptyList()
                            adminData = ""
                            selectedTab = AppTab.Home.name
                            selectedAction = ""
                            password = ""
                        }
                    }
                )
            }
            if (WindowInsets.ime.getBottom(LocalDensity.current) == 0) {
                BottomNavigation(activeTab) { tab ->
                    manualNavigationSignal++
                    voiceSubTab = ""
                    selectedTab = tab.name
                    selectedAction = if (tab == AppTab.Home) "" else tab.label
                }
            }
        }
    }
    if (showBiometricEnrollment && profile != null) {
        AlertDialog(
            onDismissRequest = { showBiometricEnrollment = false },
            title = { Text("Enable fingerprint login?") },
            text = { Text("Save your BIDEX login encrypted in Android Keystore so you can sign in with a strong fingerprint or face biometric on this device. This is optional.") },
            confirmButton = {
                TextButton(onClick = {
                    showBiometricEnrollment = false
                    val activity = hostActivity
                    if (activity != null) scope.launch {
                        runCatching { BiometricCredentialVault.save(activity, email, password) }
                            .onFailure { errorMessage = it.message ?: "Could not enable fingerprint login." }
                    }
                }) { Text("ENABLE") }
            },
            dismissButton = {
TextButton(onClick = { showBiometricEnrollment = false }) { Text("NOT NOW") }
            }
        )
    }
}

@Composable
private fun NativeVoiceNavigation(
    isSignedIn: Boolean,
    manualNavigationSignal: Int,
    onNavigate: (String) -> Unit
) {
    val context = LocalContext.current
    val manualPauseCallback = remember { mutableStateOf<(() -> Unit)?>(null) }

    LaunchedEffect(manualNavigationSignal) {
        if (manualNavigationSignal > 0) manualPauseCallback.value?.invoke()
    }
    val lifecycleOwner = context as? LifecycleOwner
    var hasMicrophonePermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) ==
                PackageManager.PERMISSION_GRANTED
        )
    }
    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted -> hasMicrophonePermission = granted }

    LaunchedEffect(isSignedIn, hasMicrophonePermission) {
        if (!hasMicrophonePermission) {
            permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    
    DisposableEffect(isSignedIn, hasMicrophonePermission, lifecycleOwner) {
        if (!hasMicrophonePermission || lifecycleOwner == null ||
            !SpeechRecognizer.isRecognitionAvailable(context)
        ) {
            onDispose { }
        } else {
            val handler = Handler(Looper.getMainLooper())
            var active = false
            var disposed = false
            var currentRecognizer: SpeechRecognizer? = null
            var startCycle: (() -> Unit)? = null
            var manuallyPaused = false
            var resumeAfterManualNavigation: Runnable? = null

            fun destroyCurrent() {
                val recognizer = currentRecognizer
                currentRecognizer = null
                if (recognizer != null) {
                    runCatching { recognizer.cancel() }
                    runCatching { recognizer.destroy() }
                }
            }

            fun scheduleRestart(delayMs: Long = 400L) {
                handler.removeCallbacksAndMessages(null)
                if (!disposed && active && !manuallyPaused) {
                    handler.postDelayed({ startCycle?.invoke() }, delayMs)
                }
            }

            startCycle = {
                if (!disposed && active && !manuallyPaused &&
                    lifecycleOwner.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)
                ) {
                    destroyCurrent()
                    val recognizer = runCatching {
                        SpeechRecognizer.createSpeechRecognizer(context)
                    }.getOrNull()

                    if (recognizer == null) {
                        scheduleRestart(1_000L)
                    } else {
                        currentRecognizer = recognizer
                        val finished = AtomicBoolean(false)
                        val watchdog = Runnable {
                            if (currentRecognizer === recognizer && finished.compareAndSet(false, true)) {
                                destroyCurrent()
                                scheduleRestart(350L)
                            }
                        }
                        handler.postDelayed(watchdog, 15_000L)

                        fun finishAndRestart(delayMs: Long = 400L) {
                            if (finished.compareAndSet(false, true)) {
                                handler.removeCallbacks(watchdog)
                                destroyCurrent()
                                scheduleRestart(delayMs)
                            }
                        }

                        recognizer.setRecognitionListener(object : RecognitionListener {
                            override fun onReadyForSpeech(params: Bundle?) = Unit
                            override fun onBeginningOfSpeech() = Unit
                            override fun onRmsChanged(rmsdB: Float) = Unit
                            override fun onBufferReceived(buffer: ByteArray?) = Unit
                            override fun onEndOfSpeech() = Unit
                            override fun onEvent(eventType: Int, params: Bundle?) = Unit
                            override fun onPartialResults(partialResults: Bundle?) {
                                // Some Android speech services never deliver a useful final
                                // result for short commands. Navigate as soon as a complete
                                // destination phrase appears in any partial hypothesis.
                                if (finished.get()) return
                                val alternatives = partialResults
                                    ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                                    .orEmpty()
                                val destination = alternatives.firstNotNullOfOrNull(::resolveNativeVoiceDestination)
                                if (destination != null && finished.compareAndSet(false, true)) {
                                    onNavigate(destination)
                                    handler.removeCallbacks(watchdog)
                                    destroyCurrent()
                                    scheduleRestart(350L)
                                }
                            }

                            override fun onResults(results: Bundle?) {
                                if (!finished.get()) {
                                    val alternatives = results
                                        ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                                        .orEmpty()
                                    // Try every speech alternative; the first may be inaccurate.
                                    alternatives.firstNotNullOfOrNull(::resolveNativeVoiceDestination)
                                        ?.let(onNavigate)
                                }
                                finishAndRestart()
                            }

                            override fun onError(error: Int) {
                                // Recreate the recognizer after every error; some Android speech
                                // services stop responding when the same instance is reused.
                                finishAndRestart(if (error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY) 900L else 450L)
                            }
                        })

                        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-NG")
                            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "en-NG")
                            // Give quieter speech a little more capture time and keep
                            // partial hypotheses enabled for Android speech-service adaptation.
                            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5)
                            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 1_500L)
                            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 900L)
                            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1_500L)
                            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.packageName)
                        }

                        runCatching { recognizer.startListening(intent) }
                            .onFailure { finishAndRestart(700L) }
                    }
                }
            }

            val pauseForManualNavigation: () -> Unit = {
                if (!disposed && active) {
                    manuallyPaused = true
                    handler.removeCallbacksAndMessages(null)
                    destroyCurrent()
                    resumeAfterManualNavigation?.let(handler::removeCallbacks)
                    val resume = Runnable {
                        resumeAfterManualNavigation = null
                        manuallyPaused = false
                        if (active && lifecycleOwner.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) {
                            scheduleRestart(100L)
                        }
                    }
                    resumeAfterManualNavigation = resume
                    handler.postDelayed(resume, 2_500L)
                }
            }
            manualPauseCallback.value = pauseForManualNavigation

            val lifecycleObserver = LifecycleEventObserver { _, event ->
                when (event) {
                    Lifecycle.Event.ON_RESUME -> {
                        active = true
                        scheduleRestart(100L)
                    }
                    Lifecycle.Event.ON_PAUSE -> {
                        active = false
                        manuallyPaused = false
                        resumeAfterManualNavigation = null
                        handler.removeCallbacksAndMessages(null)
                        destroyCurrent()
                    }
                    else -> Unit
                }
            }
            lifecycleOwner.lifecycle.addObserver(lifecycleObserver)
            if (lifecycleOwner.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) {
                active = true
                scheduleRestart(100L)
            }

            onDispose {
                disposed = true
                active = false
                manuallyPaused = false
                resumeAfterManualNavigation = null
                manualPauseCallback.value = null
                handler.removeCallbacksAndMessages(null)
                lifecycleOwner.lifecycle.removeObserver(lifecycleObserver)
                destroyCurrent()
            }
        }
    }
}

private fun resolveNativeVoiceDestination(phrase: String): String? {
    val spoken = phrase.lowercase(Locale.ROOT)
        .replace(Regex("[^a-z0-9 ]"), " ")
        .replace(Regex("\\s+"), " ")
        .trim()
        .replace(Regex("^(please |can you |could you )?(open |go to |navigate to |switch to |show me |take me to )"), "")
        .replace(Regex(" (tab|page|screen)$"), "")
        .trim()
    if (spoken.isBlank()) return null
    if (Regex("^(sign ?out|log ?out)$").matches(spoken)) return "SignOut"
    if (Regex("^(sign ?in|log ?in)$").matches(spoken)) return "SignIn"
    if (Regex("^(reset|forgot).*(password|pin)|(password|pin).*(reset|forgot)$").containsMatchIn(spoken)) return "ResetPassword"
    val commands = listOf(
        "Deposit|crypto" to listOf("deposit and crypto", "deposit crypto", "crypto"),
        "Deposit|fiat" to listOf("bank deposit"),
        "Transfer|INTERNAL" to listOf("transfer and bidex user", "transfer bidex user", "bidex user transfer", "bidex user", "bidex users", "buy dex user", "buy decks user", "by dex user", "internal transfer", "internal"),
        "Transfer|BANK" to listOf("bank transfer"),
        "Marketplace|SOCIAL" to listOf("social media"),
        "Marketplace|SMS" to listOf("virtual phone numbers", "virtual phone number", "virtual number", "virtual numbers", "virtual no", "virtual phone", "phone number", "sms number", "virtual sms number", "receive sms", "buy number", "app store", "sms"),
        "Utility|DATA" to listOf("data and airtime", "data"),
        "Utility|AIRTIME" to listOf("airtime"),
        "Sports|BETTING" to listOf("betting"),
        "Sports|LIVESCORE" to listOf("livescore", "live score"),
        "Account|RATES" to listOf("currency exchange rates", "currency exchange", "foreign exchange", "exchange rate", "exchange rates", "account and rates", "account rates", "currency rates", "rate of exchange", "forex", "fx", "rates", "rate"),
        "Account|ACCOUNT" to listOf("account"),
        "Socials" to listOf("socials", "social"),
        "Security" to listOf("security"),
        "History" to listOf("history", "transactions"),
        "Home" to listOf("homepage", "home", "dashboard"),
        "Investment" to listOf("investment", "investments", "invest", "fixed deposit"),
        "Exchange" to listOf("swap", "swap balances", "stablecoin swap", "exchange balances", "stablecoin exchange"),
        "Marketplace" to listOf("marketplace"),
        "Utility" to listOf("utility", "utilities"),
        "Sports" to listOf("sports", "football", "scores"),
        "Transfer" to listOf("transfer", "transfers", "send money"),
        "Deposit" to listOf("deposit", "deposits", "add money", "fund account")
    )
    return commands.flatMap { (destination, aliases) -> aliases.map { it to destination } }
        .sortedByDescending { it.first.length }
        .firstOrNull { (alias, _) ->
            spoken == alias || spoken.contains(" $alias ") ||
                spoken.startsWith("$alias ") || spoken.endsWith(" $alias")
        }?.second
}

private fun isConnectivityFailure(error: Throwable): Boolean {
    var current: Throwable? = error
    repeat(8) {
        if (current is java.io.IOException) return true
        current = current?.cause
    }
    return false
}

private fun hasValidatedInternet(context: Context?): Boolean {
    if (context == null) return false
    val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        ?: return false
    val network = manager.activeNetwork ?: return false
    val capabilities = manager.getNetworkCapabilities(network) ?: return false
    return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
        capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
}

private suspend fun probeBidexReachability(): Boolean = withContext(Dispatchers.IO) {
    val connection = runCatching {
        (java.net.URL("https://web.bidexmobileapp.com/?offline-check=" + System.currentTimeMillis())
            .openConnection() as java.net.HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 2200
            readTimeout = 2200
            useCaches = false
            setRequestProperty("Cache-Control", "no-cache")
        }
    }.getOrNull() ?: return@withContext false
    try {
        connection.responseCode in 200..599
    } catch (_: Exception) {
        false
    } finally {
        connection.disconnect()
    }
}

@Composable
private fun NativeOfflineScreen(onRetry: () -> Unit) {
    val context = LocalContext.current
    var statusMessage by rememberSaveable { mutableStateOf("No internet connection detected") }
    LaunchedEffect(context, onRetry) {
        while (true) {
            delay(2500)
            if (!hasValidatedInternet(context)) {
                statusMessage = "No internet connection detected"
                continue
            }
            statusMessage = "Internet detected. Waiting for BIDEX to respond..."
            if (probeBidexReachability()) {
                statusMessage = "Internet detected. Reopening BIDEX..."
                onRetry()
                delay(5000)
            }
        }
    }
    DisposableEffect(context, onRetry) {
        val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) {
                if (
                    capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
                    capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
                ) {
                    statusMessage = "Internet detected. Reconnecting to BIDEX..."
                    onRetry()
                } else {
                    statusMessage = "No internet connection detected"
                }
            }
        }
        runCatching { manager?.registerDefaultNetworkCallback(callback) }
        onDispose { runCatching { manager?.unregisterNetworkCallback(callback) } }
    }
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Paper)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 30.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("BIDEX", color = Ink, fontSize = 34.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = 5.sp)
            Text(" APP", color = Ink, fontSize = 34.sp, fontWeight = FontWeight.Normal, letterSpacing = 5.sp)
        }
        Spacer(Modifier.height(54.dp))
        Box(
            modifier = Modifier
                .size(155.dp)
                .clip(RoundedCornerShape(100.dp))
                .background(Color(0xFFF3F4F5)),
            contentAlignment = Alignment.Center
        ) {
            Image(
                painter = painterResource(id = R.drawable.ic_wifi_off),
                contentDescription = null,
                modifier = Modifier.size(82.dp)
            )
        }
        Spacer(Modifier.height(28.dp))
        Text(
            "You're Offline",
            color = Ink,
            fontSize = 42.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = (-1.5).sp
        )
        Spacer(Modifier.height(28.dp))
        Row(
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(Modifier.size(15.dp).clip(RoundedCornerShape(50)).background(Ink))
            Spacer(Modifier.width(12.dp))
            Text(statusMessage, color = Color(0xFF111111), fontSize = 14.sp)
        }
        Spacer(Modifier.height(38.dp))
        Button(
            onClick = {
                statusMessage = "Checking whether BIDEX is reachable..."
                onRetry()
            },
            modifier = Modifier.fillMaxWidth().height(70.dp),
            shape = RoundedCornerShape(100.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
        ) {
            Text("TRY AGAIN", fontSize = 19.sp, fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.height(34.dp))
        Text(
            "Check your Wi-Fi or mobile data.\nYour account remains protected.",
            color = Ink,
            fontSize = 16.sp,
            lineHeight = 28.sp,
            textAlign = androidx.compose.ui.text.style.TextAlign.Center
        )
        Spacer(Modifier.height(46.dp))
        androidx.compose.foundation.layout.Box(
            Modifier.fillMaxWidth().padding(top = 18.dp)
        ) {
            androidx.compose.foundation.Canvas(
                Modifier.fillMaxWidth().height(1.dp)
            ) {
                drawLine(
                    color = Color(0xFF999999),
                    start = androidx.compose.ui.geometry.Offset.Zero,
                    end = androidx.compose.ui.geometry.Offset(size.width, 0f),
                    strokeWidth = 1.dp.toPx()
                )
            }
        }
        Spacer(Modifier.height(26.dp))
        Row(
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("BIDEX APP", color = Ink, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = 2.sp)
            Text("  •  ", color = Ink, fontSize = 16.sp)
            Text("EMPOWERING FINANCE", color = Ink, fontSize = 11.sp, letterSpacing = 2.sp)
        }
    }
}


@Composable
private fun NativeForgotPasswordScreen(
    loading: Boolean,
    message: String,
    onBack: () -> Unit,
    onSubmit: (String) -> Unit
) {
    var email by rememberSaveable { mutableStateOf("") }
    Column(
        Modifier.fillMaxSize().background(Paper).verticalScroll(rememberScrollState()).padding(horizontal = 24.dp, vertical = 48.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("RECOVER ACCESS", modifier = Modifier.fillMaxWidth(), color = Ink, fontSize = 25.sp, fontWeight = FontWeight.Black)
        Text("We’ll email you a secure link. Open it on this device to set a new password or PIN.", modifier = Modifier.fillMaxWidth().padding(top = 8.dp), color = Muted, fontSize = 15.sp)
        Spacer(Modifier.height(30.dp))
        OutlinedTextField(
            value = email, onValueChange = { email = it.trim() },
            modifier = Modifier.fillMaxWidth(), singleLine = true,
            label = { Text("Email address") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            shape = RoundedCornerShape(5.dp)
        )
        if (message.isNotBlank()) Text(message, modifier = Modifier.fillMaxWidth().padding(top = 14.dp), color = if (message.startsWith("Recovery email")) BrandGreen else Color(0xFFB00020), fontSize = 13.sp)
        Spacer(Modifier.height(24.dp))
        Button(
            onClick = { onSubmit(email.trim()) },
            enabled = !loading && email.contains("@") && email.contains("."),
            modifier = Modifier.fillMaxWidth().height(48.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
        ) { Text(if (loading) "SENDING…" else "SEND RECOVERY LINK", fontSize = 14.sp, fontWeight = FontWeight.Bold) }
        Text("Back to login", modifier = Modifier.fillMaxWidth().clickable { onBack() }.padding(top = 32.dp), color = Ink, fontSize = 17.sp, fontWeight = FontWeight.SemiBold, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
    }
}

@Composable
private fun NativeResetCredentialsScreen(
    loading: Boolean,
    message: String,
    onSave: (String, String) -> Unit
) {
    var password by rememberSaveable { mutableStateOf("") }
    var confirmPassword by rememberSaveable { mutableStateOf("") }
    var pin by rememberSaveable { mutableStateOf("") }
    var confirmPin by rememberSaveable { mutableStateOf("") }
    var validation by rememberSaveable { mutableStateOf("") }
    Column(
        Modifier.fillMaxSize().background(Paper).verticalScroll(rememberScrollState()).padding(horizontal = 24.dp, vertical = 48.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("NEW CREDENTIALS", modifier = Modifier.fillMaxWidth(), color = Ink, fontSize = 25.sp, fontWeight = FontWeight.Black)
        Text("Fill in only what you want to change.", modifier = Modifier.fillMaxWidth().padding(top = 8.dp), color = Muted, fontSize = 15.sp)
        Spacer(Modifier.height(28.dp))
        OutlinedTextField(value = password, onValueChange = { password = it }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("New password") }, visualTransformation = PasswordVisualTransformation(), shape = RoundedCornerShape(5.dp))
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(value = confirmPassword, onValueChange = { confirmPassword = it }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("Confirm password") }, visualTransformation = PasswordVisualTransformation(), shape = RoundedCornerShape(5.dp))
        Spacer(Modifier.height(12.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            OutlinedTextField(value = pin, onValueChange = { pin = it.filter(Char::isDigit).take(4) }, modifier = Modifier.weight(1f), singleLine = true, label = { Text("New PIN") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword), visualTransformation = PasswordVisualTransformation(), shape = RoundedCornerShape(5.dp))
            OutlinedTextField(value = confirmPin, onValueChange = { confirmPin = it.filter(Char::isDigit).take(4) }, modifier = Modifier.weight(1f), singleLine = true, label = { Text("Confirm PIN") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword), visualTransformation = PasswordVisualTransformation(), shape = RoundedCornerShape(5.dp))
        }
        val feedback = validation.ifBlank { message }
        if (feedback.isNotBlank()) Text(feedback, modifier = Modifier.fillMaxWidth().padding(top = 14.dp), color = Color(0xFFB00020), fontSize = 13.sp)
        Spacer(Modifier.height(24.dp))
        Button(onClick = {
            validation = when {
                password.isBlank() && pin.isBlank() -> "Set a new password, a new PIN, or both."
                password.isNotBlank() && password.length < 6 -> "Password must be at least 6 characters."
                password != confirmPassword -> "Passwords do not match."
                pin.isNotBlank() && !pin.matches(Regex("[0-9]{4}")) -> "PIN must be exactly 4 digits."
                pin != confirmPin -> "PINs do not match."
                else -> ""
            }
            if (validation.isBlank()) onSave(password, pin)
        }, enabled = !loading, modifier = Modifier.fillMaxWidth().height(48.dp), colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)) {
            Text(if (loading) "SAVING…" else "SAVE CHANGES", fontSize = 14.sp, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun LoginScreen(
    email: String,
    password: String,
    loading: Boolean,
    errorMessage: String,
    biometricSignInRequest: Int,
    onEmailChange: (String) -> Unit,
    onPasswordChange: (String) -> Unit,
    onLogin: () -> Unit,
    onBiometricLogin: () -> Unit,
    onForgotPassword: () -> Unit,
    onRegistered: (BidexDashboard, String, String) -> Unit
) {
    val context = LocalContext.current
    val logoImageLoader = remember(context) {
        ImageLoader.Builder(context)
            .components { add(SvgDecoder.Factory()) }
            .build()
    }
    val preferences = remember { context.getSharedPreferences("bidex_auth", android.content.Context.MODE_PRIVATE) }
    var activeTab by rememberSaveable { mutableStateOf("LOGIN") }
    var showPassword by rememberSaveable { mutableStateOf(false) }
    var rememberMe by rememberSaveable { mutableStateOf(true) }

    LaunchedEffect(biometricSignInRequest) {
        if (biometricSignInRequest > 0) onBiometricLogin()
    }

    LaunchedEffect(Unit) {
        if (email.isBlank()) {
            preferences.getString("remembered_email", null)?.let(onEmailChange)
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
            AsyncImage(
                model = "https://web.bidexmobileapp.com/login-logo-green.svg",
                contentDescription = "Bidex App",
                modifier = Modifier.offset(y = (-16).dp).size(220.dp),
                contentScale = ContentScale.Fit,
                imageLoader = logoImageLoader
            )
        }

        Spacer(Modifier.height(2.dp))
        Row(
            modifier = Modifier
                .offset(y = if (activeTab == "LOGIN") (-48).dp else 0.dp)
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
                        .background(if (activeTab == tab) BrandGreen else Color.Transparent)
                        .clickable { activeTab = tab },
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        tab,
                        color = if (activeTab == tab) Paper else Ink,
                        fontSize = 15.5.sp,
                        fontWeight = if (activeTab == tab) FontWeight.SemiBold else FontWeight.Medium
                    )
                }
            }
        }

        if (activeTab == "LOGIN") {
            Column(
                modifier = Modifier.fillMaxWidth().padding(top = 6.dp, bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(13.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    Text("Email", color = Ink, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                    OutlinedTextField(
                        value = email,
                        onValueChange = onEmailChange,
                        modifier = Modifier.fillMaxWidth().height(48.dp),
                        textStyle = androidx.compose.ui.text.TextStyle(fontSize = 18.sp, color = Ink),
                        placeholder = { Text("you@example.com", color = Muted, fontSize = 18.sp) },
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
                        modifier = Modifier.fillMaxWidth().height(48.dp),
                        textStyle = androidx.compose.ui.text.TextStyle(fontSize = 18.sp, color = Ink),
                        placeholder = { Text("••••••••", color = Muted, fontSize = 18.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(5.dp),
                        visualTransformation = if (showPassword) androidx.compose.ui.text.input.VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(
                                    if (showPassword) "HIDE" else "SHOW",
                                    modifier = Modifier.clickable { showPassword = !showPassword },
                                    color = Muted,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Box(
                                    modifier = Modifier.size(34.dp).clip(RoundedCornerShape(10.dp))
                                        .background(Color(0xFFEAF3EC))
                                        .border(1.dp, BrandGreen.copy(alpha = 0.30f), RoundedCornerShape(10.dp))
                                        .clickable(enabled = !loading) { onBiometricLogin() },
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(Icons.Filled.Fingerprint, contentDescription = "Sign in with biometrics",
                                        tint = BrandGreen, modifier = Modifier.size(23.dp))
                                }
                            }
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
                            checkedColor = BrandGreen,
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
                        containerColor = BrandGreen,
                        contentColor = Paper,
                        disabledContainerColor = BrandGreen,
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
                    modifier = Modifier.fillMaxWidth().clickable { onForgotPassword() }.padding(top = 30.dp),
                    color = Ink,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center
                )
            }
        } else {
            var fullName by rememberSaveable { mutableStateOf("") }
            var registerEmail by rememberSaveable { mutableStateOf("") }
            var registerPassword by remember { mutableStateOf("") }
            var transactionPin by remember { mutableStateOf("") }
            var showRegisterPassword by rememberSaveable { mutableStateOf(false) }
            var showRegisterPin by rememberSaveable { mutableStateOf(false) }
            var referralCode by rememberSaveable { mutableStateOf("") }
            var verificationCode by remember { mutableStateOf("") }
            var registerStep by rememberSaveable { mutableStateOf("DETAILS") }
            var registerBusy by rememberSaveable { mutableStateOf(false) }
            var registerError by rememberSaveable { mutableStateOf("") }
            val registerScope = rememberCoroutineScope()

            Column(
                modifier = Modifier.fillMaxWidth().padding(top = 24.dp, bottom = 30.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                if (registerStep == "CODE") {
                    Column(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFFEAF3EC)).border(1.dp, BrandGreen.copy(alpha = 0.25f), RoundedCornerShape(12.dp))
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text("Check your email", color = BrandGreen, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                        Text("We sent a 6-digit code to ${registerEmail.trim()}. Enter it below to finish creating your account.",
                            color = Muted, fontSize = 12.sp)
                    }
                }
                if (registerStep == "DETAILS") {
                    OutlinedTextField(
                        value = fullName, onValueChange = { fullName = it },
                        modifier = Modifier.fillMaxWidth().height(56.dp), singleLine = true,
                        textStyle = androidx.compose.ui.text.TextStyle(fontSize = 18.sp, color = Ink),
                        label = { Text("Full name") }, shape = RoundedCornerShape(5.dp)
                    )
                    OutlinedTextField(
                        value = registerEmail, onValueChange = { registerEmail = it.trim() },
                        modifier = Modifier.fillMaxWidth().height(56.dp), singleLine = true,
                        textStyle = androidx.compose.ui.text.TextStyle(fontSize = 18.sp, color = Ink),
                        label = { Text("Email address") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email), shape = RoundedCornerShape(5.dp)
                    )
                    OutlinedTextField(
                        value = transactionPin, onValueChange = { transactionPin = it.filter(Char::isDigit).take(4) },
                        modifier = Modifier.fillMaxWidth().height(56.dp), singleLine = true,
                        textStyle = androidx.compose.ui.text.TextStyle(fontSize = 18.sp, color = Ink),
                        label = { Text("PIN (4 digits)") },
                        visualTransformation = if (showRegisterPin) androidx.compose.ui.text.input.VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = { Text(if (showRegisterPin) "HIDE" else "SHOW",
                            modifier = Modifier.clickable { showRegisterPin = !showRegisterPin },
                            color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                        shape = RoundedCornerShape(5.dp)
                    )
                    OutlinedTextField(
                        value = registerPassword, onValueChange = { registerPassword = it },
                        modifier = Modifier.fillMaxWidth().height(56.dp), singleLine = true,
                        textStyle = androidx.compose.ui.text.TextStyle(fontSize = 18.sp, color = Ink),
                        label = { Text("Password") },
                        visualTransformation = if (showRegisterPassword) androidx.compose.ui.text.input.VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = { Text(if (showRegisterPassword) "HIDE" else "SHOW",
                            modifier = Modifier.clickable { showRegisterPassword = !showRegisterPassword },
                            color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                        shape = RoundedCornerShape(5.dp)
                    )
                    OutlinedTextField(
                        value = referralCode, onValueChange = { referralCode = it.uppercase().take(32) },
                        modifier = Modifier.fillMaxWidth().height(56.dp), singleLine = true,
                        textStyle = androidx.compose.ui.text.TextStyle(fontSize = 18.sp, color = Ink),
                        label = { Text("Referral code (optional)") },
                        shape = RoundedCornerShape(5.dp)
                    )
                    Button(
                        onClick = {
                            registerError = when {
                                fullName.isBlank() -> "Enter your full name."
                                !registerEmail.contains("@") -> "Enter a valid email address."
                                registerPassword.length < 6 -> "Password must be at least 6 characters."
                                !transactionPin.matches(Regex("[0-9]{4}")) -> "PIN must be exactly 4 digits."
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
                        modifier = Modifier.fillMaxWidth().height(44.dp),
                        shape = RoundedCornerShape(5.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = BrandGreen, contentColor = Paper)
                    ) {
                        if (registerBusy) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Paper, strokeWidth = 2.dp)
                        else Text("REGISTER", fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    }
                } else {
                    OutlinedTextField(
                        value = verificationCode,
                        onValueChange = { verificationCode = it.filter(Char::isDigit).take(6) },
                        modifier = Modifier.fillMaxWidth(), singleLine = true,
                        label = { Text("Verification code") },
                        placeholder = { Text("000000") },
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
                                            pin = transactionPin,
                                            referralCode = referralCode.trim()
                                        )
                                    }.onSuccess { dashboard ->
                                        onRegistered(dashboard, registerEmail.trim(), registerPassword)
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
                        colors = ButtonDefaults.buttonColors(containerColor = BrandGreen, contentColor = Paper)
                    ) {
                        if (registerBusy) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Paper, strokeWidth = 2.dp)
                        else Text("Verify and continue", fontSize = 14.sp, fontWeight = FontWeight.Bold)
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
                        "Change details",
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
            }
        }

        Spacer(Modifier.weight(1f, fill = false))
    }
}
@Composable
private fun Header(accountName: String, country: String, showBrand: Boolean, showAccountDetails: Boolean) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .then(if (showBrand) Modifier.offset(y = (-4).dp) else Modifier)
            .padding(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 16.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        if (showBrand) Row(verticalAlignment = Alignment.Bottom) {
            Text("BIDEX", color = Ink, fontSize = 24.sp, fontWeight = FontWeight.Black, letterSpacing = (-1.5).sp)
            Text("APP", modifier = Modifier.padding(start = 6.dp), color = Ink, fontSize = 24.sp, fontWeight = FontWeight.Black, letterSpacing = (-1.5).sp)
        } else Spacer(Modifier.width(1.dp))
        if (showAccountDetails) Column(horizontalAlignment = Alignment.End) {
            Text(accountName.substringBefore(" ").ifBlank { "Welcome" }, color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
            if (country.isNotBlank()) Text(country, color = Muted, fontSize = 11.sp, fontFamily = JetBrainsMonoFont)
        }
    }
}

@Composable
private fun ColumnScope.HomeScreen(profile: BidexProfile, transactions: List<BidexTransaction>, investments: List<BidexInvestment>, onAction: (String) -> Unit) {
    var balanceVisible by rememberSaveable { mutableStateOf(true) }
    Column(
        modifier = Modifier
            .weight(1f)
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(bottom = 18.dp)
    ) {
        Spacer(Modifier.height(17.dp))
        Box(
            modifier = Modifier
                .offset(y = (-8).dp)
                .fillMaxWidth()
                .padding(horizontal = 12.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(BrandPanel)
                .padding(start = 20.dp, top = 22.dp, end = 20.dp, bottom = 20.dp)
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Text(
                    "USD BALANCE",
                    color = Paper,
                    fontSize = 22.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = (-0.6).sp
                )
                Spacer(Modifier.height(4.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        if (balanceVisible) NumberFormat.getCurrencyInstance(Locale.US).format(profile.balance).replace(",", ".") else "••••••",
                        modifier = Modifier.weight(1f),
                        color = Paper,
                        fontSize = 27.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = (-0.9).sp,
                        fontFamily = InterFont
                    )
                    Text(
                        if (balanceVisible) "◉" else "○",
                        modifier = Modifier.clickable { balanceVisible = !balanceVisible }.padding(8.dp),
                        color = Paper,
                        fontSize = 19.sp
                    )
                }
                Spacer(Modifier.height(12.dp))
                val fixedDeposit = investments.filter { it.status == "active" }.sumOf { it.amount }
                Text(
                    NumberFormat.getCurrencyInstance(Locale.US).format(fixedDeposit).replace(",", ".") + " 🔒",
                    color = Paper,
                    fontSize = 25.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = (-0.8).sp
                )
                Spacer(Modifier.height(16.dp))
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(6.dp))
                        .border(1.dp, Color(0x40FFFFFF), RoundedCornerShape(6.dp))
                        .background(Color(0x1AFFFFFF))
                        .clickable { onAction("Deposit") }
                        .padding(vertical = 5.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text("+  Add Money", color = Paper, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
                }
            }
        }

        Spacer(Modifier.height(20.dp))
        val actions = listOf(
            Triple("Deposit", "↙", "Deposit"),
            Triple("Transfer", "↗", "Transfer"),
            Triple("Investment", "⌁", "Investment"),
            Triple("Marketplace", "▦", "Marketplace"),
            Triple("Utility", "▣", "Utility"),
            Triple("Football", "⚽", "Sports")
        )
        Column(
            modifier = Modifier.offset(y = (-20).dp).padding(horizontal = 20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            actions.chunked(3).forEach { group ->
                Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    group.forEach { (label, glyph, target) ->
                        ActionTile(label, glyph, Modifier.weight(1f), highlight = label == "Investment") { onAction(target) }
                    }
                }
            }
        }

        Spacer(Modifier.height(6.dp))
        Column {
        Row(
            modifier = Modifier
                .offset(y = (-43).dp)
                .fillMaxWidth()
                .padding(horizontal = 20.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Recent activity", color = Ink, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
            Text("View all", color = BrandGreen, fontSize = 15.sp, fontWeight = FontWeight.SemiBold,
                modifier = Modifier.clickable { onAction("History") })
        }
        Spacer(Modifier.height(2.dp))
        Column(
            modifier = Modifier
                .offset(y = (-1).dp)
                .padding(horizontal = 20.dp)
                .fillMaxWidth()
        ) {
            if (transactions.isEmpty()) {
                Text("No transactions yet. Fund your USD balance to get started.", color = Muted, fontSize = 14.sp)
            } else {
                transactions.take(6).forEachIndexed { index, item ->
                    if (index > 0) Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
                    Row(modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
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
}


@Composable
private fun AdminDashboardScreen(data: String, onRefresh: () -> Unit, onBack: () -> Unit) {
    var section by rememberSaveable { mutableStateOf("Users") }
    val root = remember(data) { runCatching { org.json.JSONObject(data) }.getOrNull() }
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var selectedUser by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var selectedTransaction by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var selectedInvestment by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var selectedRate by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var showRateDialog by remember { mutableStateOf(false) }
    var confirmCurrencyDelete by remember { mutableStateOf(false) }
    var amount by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var pin by remember { mutableStateOf("") }
    var rateCode by remember { mutableStateOf("") }
    var rateName by remember { mutableStateOf("") }
    var rateSymbol by remember { mutableStateOf("") }
    var depositRate by remember { mutableStateOf("") }
    var withdrawRate by remember { mutableStateOf("") }
    var depositEnabled by remember { mutableStateOf(true) }
    var withdrawEnabled by remember { mutableStateOf(true) }
    var confirmDelete by remember { mutableStateOf(false) }
    var confirmUserDelete by remember { mutableStateOf(false) }
    var confirmUserNgnReset by remember { mutableStateOf(false) }
    var confirmTransactionDelete by remember { mutableStateOf(false) }
    var userSearch by rememberSaveable { mutableStateOf("") }
    var txSearch by rememberSaveable { mutableStateOf("") }
    var feeEdits by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    var serviceProvider by rememberSaveable { mutableStateOf("vtpass") }
    var serviceProviderMenu by remember { mutableStateOf(false) }
    var serviceCode by rememberSaveable { mutableStateOf("") }
    var serviceName by rememberSaveable { mutableStateOf("") }
    var serviceRefreshResults by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var txSubsection by rememberSaveable { mutableStateOf("Transactions") }
    val tabs = listOf("Users", "Txs", "Rates", "Settings")
    fun runAction(payload: org.json.JSONObject, success: String, close: (() -> Unit)? = null) {
        if (busy) return
        val action = payload.optString("action")
        val requiredId = when (action) {
            "adjust_balance", "set_frozen", "reset_pin", "reset_ngn_account", "delete_user" -> "user_id"
            "set_transaction_status", "delete_transaction" -> "transaction_id"
            "delete_investment" -> "investment_id"
            "delete_currency" -> "code"
            else -> ""
        }
        if (requiredId.isNotBlank() && payload.optString(requiredId).isBlank()) {
            message = "This admin operation is missing its required identifier."
            return
        }
        if (action == "adjust_balance" && (!payload.optDouble("amount").isFinite() || payload.optDouble("amount") == 0.0)) {
            message = "Enter a valid non-zero balance adjustment."
            return
        }
        if (action == "reset_pin" && !payload.optString("pin").matches(Regex("[0-9]{4}"))) {
            message = "PIN reset requires exactly four digits."
            return
        }
        if (action == "set_transaction_status" && payload.optString("status") !in listOf("pending", "completed", "declined", "cancelled", "failed")) {
            message = "Select a supported transaction status."
            return
        }
        if (action == "update_settings" && (payload.optJSONObject("patch")?.length() ?: 0) == 0) {
            message = "No settings changes were supplied."
            return
        }
        scope.launch {
            busy = true
            message = ""
            try {
                val response = SupabaseRepository.performAdminAction(payload)
                val result = runCatching { org.json.JSONObject(response) }.getOrNull()
                if (result != null && !(result.optBoolean("ok") || result.optBoolean("success"))) {
                    error(result.optString("error").ifBlank { result.optString("message").ifBlank { "Admin operation was not confirmed." } })
                }
                if (action == "refresh_services") {
                    val rows = result?.optJSONArray("results")
                    serviceRefreshResults = if (rows == null) emptyList() else
                        (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
                }
                message = success
                close?.invoke()
                onRefresh()
            } catch (cause: Throwable) {
                message = cause.message ?: "Admin action failed."
            } finally {
                busy = false
            }
        }
    }
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
            Text("ADMIN CONSOLE", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
            Row {
                TextButton(onClick = onBack, enabled = !busy) { Text("Back to app", color = Ink) }
                TextButton(onClick = onRefresh, enabled = !busy) { Text("Refresh", color = Ink) }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState())) {
            tabs.forEach { tab ->
                Box(Modifier.clip(RoundedCornerShape(5.dp)).background(if (section == tab) Ink else Soft)
                    .clickable { section = tab }.padding(horizontal = 10.dp, vertical = 9.dp)) {
                    Text(tab, color = if (section == tab) Paper else Ink, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
        if (message.isNotBlank()) Text(message, color = Muted, fontSize = 12.sp)
        if (root == null) {
            Text("Admin data is unavailable. Refresh your session and try again.", color = Muted, fontSize = 13.sp)
        } else when (section) {
            "Users" -> {
                val users = root.optJSONArray("users")
                OutlinedTextField(
                    value = userSearch, onValueChange = { userSearch = it },
                    modifier = Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text("Search users by name or email") }, shape = RoundedCornerShape(5.dp)
                )
                val query = userSearch.trim().lowercase()
                val filteredUsers = if (users == null) emptyList() else
                    (0 until users.length()).mapNotNull { users.optJSONObject(it) }.filter { user ->
                        query.isBlank() || user.optString("full_name").lowercase().contains(query) ||
                            user.optString("email").lowercase().contains(query)
                    }
                Text("${filteredUsers.size} ACCOUNTS", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                if (filteredUsers.isEmpty()) Text("No users found", color = Muted)
                else filteredUsers.forEach { user ->
                    val frozen = user.optBoolean("frozen")
                    Column(Modifier.fillMaxWidth().clickable {
                        selectedUser = user
                        amount = ""; note = ""; pin = ""
                        confirmUserDelete = false; confirmUserNgnReset = false
                    }) {
                        DataRow(user.optString("full_name").ifBlank { user.optString("email") },
                            user.optString("email") + " · Joined " + user.optString("created_at").take(10) + " · " + if (frozen) "FROZEN" else "ACTIVE",
                            NumberFormat.getCurrencyInstance(Locale.US).format(user.optDouble("balance")))
                    }
                }
            }
            "Txs" -> {
                Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(5.dp)).background(Soft).padding(3.dp)) {
                    listOf("Transactions", "Fixed deposits").forEach { tab ->
                        Box(Modifier.weight(1f).clip(RoundedCornerShape(4.dp))
                            .background(if (txSubsection == tab) BrandGreen else Color.Transparent)
                            .clickable { txSubsection = tab }.padding(vertical = 9.dp), contentAlignment = Alignment.Center) {
                            Text(tab, color = if (txSubsection == tab) Paper else Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
                if (txSubsection == "Transactions") {
                    val txs = root.optJSONArray("transactions")
                    val profiles = root.optJSONArray("users")
                    OutlinedTextField(
                        value = txSearch, onValueChange = { txSearch = it },
                        modifier = Modifier.fillMaxWidth(), singleLine = true,
                        label = { Text("Search by email, type or status") }, shape = RoundedCornerShape(5.dp)
                    )
                    val query = txSearch.trim().lowercase()
                    val filteredTxs = if (txs == null) emptyList() else
                        (0 until txs.length()).mapNotNull { txs.optJSONObject(it) }.filter { tx ->
                            val owner = if (profiles == null) null else
                                (0 until profiles.length()).mapNotNull { profiles.optJSONObject(it) }.firstOrNull { it.optString("id") == tx.optString("user_id") }
                            query.isBlank() || tx.optString("type").lowercase().contains(query) ||
                                tx.optString("status").lowercase().contains(query) ||
                                tx.optString("description").lowercase().contains(query) ||
                                owner?.optString("email").orEmpty().lowercase().contains(query)
                        }
                    Text("${filteredTxs.size} TRANSACTIONS", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    if (filteredTxs.isEmpty()) Text("No transactions found", color = Muted)
                    else filteredTxs.forEach { tx ->
                        val owner = if (profiles == null) null else
                            (0 until profiles.length()).mapNotNull { profiles.optJSONObject(it) }.firstOrNull { it.optString("id") == tx.optString("user_id") }
                        Column(Modifier.fillMaxWidth().clickable { selectedTransaction = tx; confirmTransactionDelete = false }) {
                            DataRow(tx.optString("description").ifBlank { tx.optString("type") },
                                (owner?.optString("full_name").orEmpty().ifBlank { owner?.optString("email").orEmpty().ifBlank { tx.optString("user_id").take(8) } }) +
                                    " · " + tx.optString("created_at").take(10) + " · " + tx.optString("status"),
                                (if (tx.optString("direction").equals("credit", true)) "+" else "−") +
                                    NumberFormat.getCurrencyInstance(Locale.US).format(tx.optDouble("amount")))
                        }
                    }
                } else {
                    val investments = root.optJSONArray("investments")
                    Text("${investments?.length() ?: 0} FIXED DEPOSITS", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    if (investments == null || investments.length() == 0) Text("No fixed deposits found", color = Muted)
                    else for (i in 0 until investments.length()) {
                        val item = investments.optJSONObject(i) ?: continue
                        Column(Modifier.fillMaxWidth().clickable { selectedInvestment = item; confirmDelete = false }) {
                            DataRow("${item.optInt("term_days")}-day fixed deposit",
                                item.optString("status").uppercase() + " · " + item.optString("user_id").take(8),
                                NumberFormat.getCurrencyInstance(Locale.US).format(item.optDouble("amount")))
                        }
                    }
                }
            }
            "Rates" -> {
                val rates = root.optJSONArray("rates")
                Text("CURRENCY AVAILABILITY & RATES", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                Button(onClick = {
                    selectedRate = null; showRateDialog = true; confirmCurrencyDelete = false; rateCode = ""; rateName = ""; rateSymbol = ""
                    depositRate = ""; withdrawRate = ""; depositEnabled = true; withdrawEnabled = true
                }, enabled = !busy, modifier = Modifier.fillMaxWidth()) { Text("Add currency") }
                if (rates != null) for (i in 0 until rates.length()) {
                    val rate = rates.optJSONObject(i) ?: continue
                    Column(Modifier.fillMaxWidth().clickable {
                        selectedRate = rate
                        showRateDialog = true
                        confirmCurrencyDelete = false
                        rateCode = rate.optString("code"); rateName = rate.optString("name"); rateSymbol = rate.optString("symbol")
                        depositRate = rate.optString("deposit_rate"); withdrawRate = rate.optString("withdraw_rate")
                        depositEnabled = rate.optBoolean("deposit_enabled"); withdrawEnabled = rate.optBoolean("withdraw_enabled")
                    }) {
                        DataRow(rate.optString("code") + " · " + rate.optString("name"),
                            "Deposit ${rate.optDouble("deposit_rate")} · Withdrawal ${rate.optDouble("withdraw_rate")}",
                            "EDIT")
                    }
                }
            }
            else -> {
                val settings = root.optJSONObject("settings")
                if (settings == null) Text("Settings are unavailable.", color = Muted)
                else {
                    val switches = listOf("deposit_enabled" to "Deposits",
                        "transfer_enabled" to "Transfers", "invest_enabled" to "Investments",
                        "store_enabled" to "Marketplace", "utility_enabled" to "Utility",
                        "esim_enabled" to "E-SIM")
                    switches.forEach { (key, label) ->
                        val enabled = settings.optBoolean(key)
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                            Column(Modifier.weight(1f)) {
                                Text(label, color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                                Text(if (enabled) "Enabled for customers" else "Paused for customers", color = Muted, fontSize = 11.sp)
                            }
                            Button(onClick = { runAction(org.json.JSONObject().put("action", "update_settings").put("patch", org.json.JSONObject().put(key, !enabled)), "$label ${if (!enabled) "enabled" else "paused"}") }, enabled = !busy) {
                                Text(if (enabled) "Turn off" else "Turn on")
                            }
                        }
                        Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
                    }
                    val feeKeys = listOf("deposit_fee_percent", "deposit_fee_flat", "withdraw_fee_percent", "withdraw_fee_flat",
                        "investment_roi_percent", "store_markup_percent", "vtpass_airtime_markup_percent", "vtpass_data_markup_percent",
                        "vtpass_pin_markup_percent", "esim_markup_percent", "activestore_markup_percent",
                        "betting_markup_percent", "service_ngn_rate")
                    feeKeys.forEach { key ->
                        val current = feeEdits[key] ?: settings.opt(key)?.toString().orEmpty().ifBlank {
                            if (key == "investment_roi_percent") "20" else ""
                        }
                        val label = when (key) {
                            "deposit_fee_percent" -> "Deposit fee (%)"
                            "deposit_fee_flat" -> "Deposit flat fee"
                            "withdraw_fee_percent" -> "Withdrawal fee (%)"
                            "withdraw_fee_flat" -> "Withdrawal flat fee"
                            "investment_roi_percent" -> "Annual ROI (%)"
                            "store_markup_percent" -> "Virtual number markup (%)"
                            "vtpass_airtime_markup_percent" -> "Airtime markup (%)"
                            "vtpass_data_markup_percent" -> "Data markup (%)"
                            "vtpass_pin_markup_percent" -> "Mobile PIN / Voucher markup (%)"
                            "esim_markup_percent" -> "eSIM markup (%)"
                            "activestore_markup_percent" -> "Social Media markup (%)"
                            "betting_markup_percent" -> "Betting markup (%)"
                            "service_ngn_rate" -> "NGN per $1"
                            else -> key.replace("_", " ").uppercase()
                        }
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            OutlinedTextField(
                                value = current,
                                onValueChange = { feeEdits = feeEdits + (key to it) },
                                label = { Text(label) },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Button(enabled = !busy, modifier = Modifier.fillMaxWidth(), onClick = {
                                val value = current.toDoubleOrNull()
                                val maximum = when (key) {
                                    "investment_roi_percent" -> 1000.0
                                    "service_ngn_rate" -> 100000.0
                                    "store_markup_percent" -> 100000.0
                                    else -> if (key.contains("percent")) 200.0 else 10000.0
                                }
                                if (value == null || !value.isFinite() || value < 0 || value > maximum) message = "Enter a valid value for ${key.replace("_", " ")}."
                                else runAction(org.json.JSONObject().put("action", "update_settings")
                                    .put("patch", org.json.JSONObject().put(key, value)), "${key.replace("_", " ")} saved")
                            }) { Text("Save") }
                        }
                    }
                    Text("Payment services", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Text("Choose which service handles each deposit and withdrawal route.", color = Muted, fontSize = 11.sp)
                    val providerKeys = listOf(
                        "ngn_deposit_provider" to "NGN deposits",
                        "ngn_withdraw_provider" to "NGN withdrawals",
                        "foreign_deposit_provider" to "Foreign deposits",
                        "foreign_withdraw_provider" to "Foreign withdrawals"
                    )
                    providerKeys.forEach { (key, label) ->
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween) {
                            Column(Modifier.weight(1f)) {
                                Text(label, color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                Text("Current: " + settings.optString(key), color = Muted, fontSize = 11.sp)
                            }
                            Button(
                                enabled = !busy,
                                onClick = { runAction(org.json.JSONObject().put("action", "update_settings")
                                    .put("patch", org.json.JSONObject().put(key, "flutterwave")),
                                    "$label now use flutterwave") },
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = if (settings.optString(key) == "flutterwave") BrandGreen else Soft,
                                    contentColor = if (settings.optString(key) == "flutterwave") Paper else Ink
                                )
                            ) { Text("Flutterwave", fontSize = 11.sp) }
                        }
                        Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
                    }
                    Spacer(Modifier.height(10.dp))
                    Text("App performance & speed", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Text("Android does not use browser Cache Storage. Refresh to reload current account, settings and service data from the server.", color = Muted, fontSize = 11.sp)
                    Button(onClick = onRefresh, enabled = !busy, modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = Soft, contentColor = Ink)) {
                        Text("REFRESH APP DATA")
                    }
                    Text("Betting provider", color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("bigisub", "payvessel").forEach { provider ->
                            Button(enabled = !busy, onClick = {
                                runAction(org.json.JSONObject().put("action", "update_settings")
                                    .put("patch", org.json.JSONObject().put("betting_provider", provider)),
                                    "Betting provider set to $provider")
                            }) { Text(provider.replaceFirstChar { it.uppercase() }) }
                        }
                    }

                    Text("API SERVICE LISTS", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    Button(
                        onClick = { runAction(org.json.JSONObject().put("action", "refresh_services"), "Service catalogue refresh finished") },
                        enabled = !busy,
                        modifier = Modifier.fillMaxWidth()
                    ) { Text(if (busy) "REFRESHING SERVICES…" else "REFRESH ALL API SERVICE LISTS") }
                    serviceRefreshResults.forEach { result ->
                        DataRow(result.optString("name"), result.optString("message"), if (result.optBoolean("ok")) "OK" else "FAILED")
                    }
                    Text("Gift Cards remain unavailable until the provider supports API access.", color = Muted, fontSize = 11.sp)
                    Spacer(Modifier.height(8.dp))
                    Text("REMOVE A SERVICE", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    val providers = listOf(
                        "vtpass" to "VTpass · Airtime & Data",
                        "textverified" to "TextVerified · Virtual numbers",
                        "activestore" to "Active Store · Social Media",
                        "payvessel-esim" to "PayVessel · eSIM",
                        "bigisub" to "Bigisub · Betting",
                        "payvessel-betting" to "PayVessel · Betting",
                        "flutterwave" to "Flutterwave · Banks"
                    )
                    Box {
                        OutlinedTextField(
                            value = providers.firstOrNull { it.first == serviceProvider }?.second.orEmpty(),
                            onValueChange = {}, readOnly = true, modifier = Modifier.fillMaxWidth().clickable { serviceProviderMenu = true },
                            label = { Text("Provider") }, trailingIcon = { Text("⌄", modifier = Modifier.clickable { serviceProviderMenu = true }.padding(8.dp)) },
                            shape = RoundedCornerShape(5.dp)
                        )
                        DropdownMenu(expanded = serviceProviderMenu, onDismissRequest = { serviceProviderMenu = false }) {
                            providers.forEach { (value, label) ->
                                DropdownMenuItem(text = { Text(label) }, onClick = { serviceProvider = value; serviceProviderMenu = false })
                            }
                        }
                    }
                    OutlinedTextField(
                        value = serviceCode, onValueChange = { serviceCode = it.take(200) },
                        modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("Service code or ID") },
                        placeholder = { Text("e.g. variation code, service name, bank code") }, shape = RoundedCornerShape(5.dp)
                    )
                    OutlinedTextField(
                        value = serviceName, onValueChange = { serviceName = it.take(300) },
                        modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("Display name (optional)") },
                        shape = RoundedCornerShape(5.dp)
                    )
                    Button(
                        onClick = {
                            if (serviceCode.isBlank()) message = "Enter the service code to remove."
                            else runAction(
                                org.json.JSONObject().put("action", "remove_service").put("provider", serviceProvider)
                                    .put("service_code", serviceCode.trim()).put("service_name", serviceName.trim()),
                                "Service removed. It will stay hidden after catalogue refreshes."
                            ) { serviceCode = ""; serviceName = "" }
                        },
                        enabled = !busy && serviceCode.isNotBlank(), modifier = Modifier.fillMaxWidth()
                    ) { Text("REMOVE SERVICE PERMANENTLY") }
                    Spacer(Modifier.height(8.dp))
                    Text("REMOVED SERVICES", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    val removed = root.optJSONArray("removedServices")
                    if (removed == null || removed.length() == 0) {
                        EmptyState("No services removed", "Removed services stay hidden from customer catalogues until restored.")
                    } else {
                        for (i in 0 until removed.length()) {
                            val item = removed.optJSONObject(i) ?: continue
                            val providerLabel = providers.firstOrNull { it.first == item.optString("provider") }?.second ?: item.optString("provider")
                            Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text(item.optString("service_name").ifBlank { item.optString("service_code") }, color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                    Text(providerLabel + " · " + item.optString("service_code"), color = Muted, fontSize = 10.sp)
                                }
                                TextButton(
                                    onClick = { runAction(org.json.JSONObject().put("action", "restore_service").put("id", item.optString("id")), "Service restored") },
                                    enabled = !busy
                                ) { Text("RESTORE", color = Ink) }
                            }
                            Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
                        }
                    }
                
                }
            }
        }
    }

    selectedUser?.let { user ->
        AlertDialog(
            onDismissRequest = { if (!busy) selectedUser = null },
            title = { Text(user.optString("full_name").ifBlank { user.optString("email") }) },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(user.optString("email") + " · " + NumberFormat.getCurrencyInstance(Locale.US).format(user.optDouble("balance")), color = Muted, fontSize = 12.sp)
                    OutlinedTextField(value = amount, onValueChange = { amount = it }, label = { Text("Amount in USD") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), singleLine = true)
                    OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text("History note (optional)") }, singleLine = true)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(enabled = !busy, onClick = {
                            val v = amount.toDoubleOrNull()
                            if (v == null || v <= 0) message = "Enter an amount greater than zero."
                            else runAction(org.json.JSONObject().put("action", "adjust_balance").put("user_id", user.optString("id")).put("amount", v).put("note", note), "Account funded")
                        }, modifier = Modifier.weight(1f)) { Text("Fund") }
                        Button(enabled = !busy, onClick = {
                            val v = amount.toDoubleOrNull()
                            if (v == null || v <= 0) message = "Enter an amount greater than zero."
                            else runAction(org.json.JSONObject().put("action", "adjust_balance").put("user_id", user.optString("id")).put("amount", -v).put("note", note), "Account debited")
                        }, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = Soft, contentColor = Ink)) { Text("Defund") }
                    }
                    Button(enabled = !busy, modifier = Modifier.fillMaxWidth(), onClick = {
                        runAction(org.json.JSONObject().put("action", "set_frozen").put("user_id", user.optString("id")).put("frozen", !user.optBoolean("frozen")), if (user.optBoolean("frozen")) "Account unfrozen" else "Account frozen")
                    }) { Text(if (user.optBoolean("frozen")) "Unfreeze account" else "Freeze account") }
                    OutlinedTextField(value = pin, onValueChange = { pin = it.filter(Char::isDigit).take(4) }, label = { Text("New 4-digit transaction PIN") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword), singleLine = true)
                    Button(enabled = !busy && pin.length == 4, modifier = Modifier.fillMaxWidth(), onClick = {
                        runAction(org.json.JSONObject().put("action", "reset_pin").put("user_id", user.optString("id")).put("pin", pin), "PIN reset")
                    }) { Text("Reset transaction PIN") }
                    if (confirmUserNgnReset) {
                        Text("Reset this user's NGN virtual account? They will need to enter their BVN or NIN again.", color = Muted, fontSize = 12.sp)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(enabled = !busy, modifier = Modifier.weight(1f), onClick = {
                                runAction(org.json.JSONObject().put("action", "reset_ngn_account").put("user_id", user.optString("id")), "NGN virtual account reset") { confirmUserNgnReset = false }
                            }) { Text("Confirm reset") }
                            TextButton(enabled = !busy, onClick = { confirmUserNgnReset = false }) { Text("Cancel") }
                        }
                    } else {
                        Button(enabled = !busy, modifier = Modifier.fillMaxWidth(), onClick = { confirmUserNgnReset = true }) { Text("Reset NGN account") }
                    }
                    if (confirmUserDelete) {
                        Text("Delete this account permanently? This cannot be undone.", color = Color(0xFFB00020), fontSize = 12.sp)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(enabled = !busy, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFB00020)), onClick = {
                                runAction(org.json.JSONObject().put("action", "delete_user").put("user_id", user.optString("id")), "User account deleted") { selectedUser = null; confirmUserDelete = false }
                            }) { Text("Confirm delete") }
                            TextButton(enabled = !busy, onClick = { confirmUserDelete = false }) { Text("Cancel") }
                        }
                    } else {
                        Button(enabled = !busy, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFB00020)), onClick = { confirmUserDelete = true }) {
                            Text("Delete user account")
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { selectedUser = null }, enabled = !busy) { Text("Close") } }
        )
    }
    selectedTransaction?.let { tx ->
        AlertDialog(
            onDismissRequest = { if (!busy) selectedTransaction = null },
            title = { Text("Manage transaction") },
            text = { Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(tx.optString("description").ifBlank { tx.optString("type") }, color = Ink)
                Text("Current status: ${tx.optString("status")}", color = Muted, fontSize = 12.sp)
                listOf("pending", "completed", "declined", "cancelled", "failed").forEach { status ->
                    Button(enabled = !busy, modifier = Modifier.fillMaxWidth(), onClick = {
                        runAction(org.json.JSONObject().put("action", "set_transaction_status").put("transaction_id", tx.optString("id")).put("status", status), "Transaction status set to $status") { selectedTransaction = null }
                    }) { Text("Set $status") }
                }
                if (confirmTransactionDelete) {
                    Text("The balance change will be reversed and this entry removed from the customer's history. This cannot be undone.", color = Muted, fontSize = 12.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(enabled = !busy, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFB00020)), onClick = {
                            runAction(org.json.JSONObject().put("action", "delete_transaction").put("transaction_id", tx.optString("id")), "Transaction deleted") { selectedTransaction = null; confirmTransactionDelete = false }
                        }) { Text("Confirm delete") }
                        TextButton(enabled = !busy, onClick = { confirmTransactionDelete = false }) { Text("Cancel") }
                    }
                } else {
                    Button(enabled = !busy, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFB00020)), onClick = { confirmTransactionDelete = true }) {
                        Text("Delete transaction")
                    }
                }
            } },
            confirmButton = { TextButton(onClick = { selectedTransaction = null }, enabled = !busy) { Text("Close") } }
        )
    }
    selectedInvestment?.let { item ->
        AlertDialog(
            onDismissRequest = { if (!busy) selectedInvestment = null },
            title = { Text("Delete fixed deposit?") },
            text = { Text("${NumberFormat.getCurrencyInstance(Locale.US).format(item.optDouble("amount"))} · ${item.optString("status")}. This permanently removes the investment. The web app does not issue a refund.", color = Muted) },
            confirmButton = { TextButton(enabled = !busy, onClick = {
                runAction(org.json.JSONObject().put("action", "delete_investment").put("investment_id", item.optString("id")), "Fixed deposit deleted") { selectedInvestment = null }
            }) { Text("Delete") } },
            dismissButton = { TextButton(onClick = { selectedInvestment = null }, enabled = !busy) { Text("Cancel") } }
        )
    }
    if (showRateDialog) {
        AlertDialog(
            onDismissRequest = { if (!busy) { selectedRate = null; showRateDialog = false; confirmCurrencyDelete = false } },
            title = { Text(if (selectedRate == null) "Add currency" else "Edit ${rateCode}") },
            text = { Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                OutlinedTextField(value = rateCode, onValueChange = { rateCode = it.uppercase().take(8) }, label = { Text("Currency code") }, enabled = selectedRate == null, singleLine = true)
                OutlinedTextField(value = rateName, onValueChange = { rateName = it }, label = { Text("Currency name") }, singleLine = true)
                OutlinedTextField(value = rateSymbol, onValueChange = { rateSymbol = it }, label = { Text("Currency symbol") }, singleLine = true)
                OutlinedTextField(value = depositRate, onValueChange = { depositRate = it }, label = { Text("Deposit rate per USD") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), singleLine = true)
                OutlinedTextField(value = withdrawRate, onValueChange = { withdrawRate = it }, label = { Text("Withdrawal rate per USD") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), singleLine = true)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = depositEnabled, onCheckedChange = { depositEnabled = it }, enabled = !busy)
                    Text("Available for deposits", color = Ink, fontSize = 12.sp)
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = withdrawEnabled, onCheckedChange = { withdrawEnabled = it }, enabled = !busy)
                    Text("Available for transfers", color = Ink, fontSize = 12.sp)
                }
                if (selectedRate != null) {
                    if (confirmCurrencyDelete) {
                        Text("Delete $rateCode from all deposit and withdrawal lists? You can add it again later.", color = Muted, fontSize = 12.sp)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(enabled = !busy, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFB00020)), onClick = {
                                runAction(org.json.JSONObject().put("action", "delete_currency").put("code", rateCode), "Currency deleted") {
                                    selectedRate = null; showRateDialog = false; confirmCurrencyDelete = false
                                }
                            }) { Text("Confirm delete") }
                            TextButton(enabled = !busy, onClick = { confirmCurrencyDelete = false }) { Text("Cancel") }
                        }
                    } else {
                        TextButton(enabled = !busy, onClick = { confirmCurrencyDelete = true }) {
                            Text("Delete currency", color = Color(0xFFB00020))
                        }
                    }
                }
            } },
            confirmButton = { TextButton(enabled = !busy, onClick = {
                val d = depositRate.toDoubleOrNull(); val w = withdrawRate.toDoubleOrNull()
                if (rateCode.isBlank() || rateName.isBlank() || rateSymbol.isBlank() || d == null || w == null || d <= 0 || w <= 0) message = "Enter valid currency details and rates."
                else runAction(org.json.JSONObject().put("action", "set_fx_rate").put("code", rateCode).put("name", rateName).put("symbol", rateSymbol).put("deposit_rate", d).put("withdraw_rate", w).put("deposit_enabled", depositEnabled).put("withdraw_enabled", withdrawEnabled), "Currency rates saved") { selectedRate = null; showRateDialog = false }
            }) { Text("Save") } },
            dismissButton = { TextButton(enabled = !busy, onClick = { selectedRate = null; showRateDialog = false }) { Text("Cancel") } }
        )
    }
}

@Composable
private fun ActionTile(label: String, glyph: String, modifier: Modifier = Modifier, highlight: Boolean = false, onClick: () -> Unit) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(18.dp))
            .background(Paper)
            .border(1.dp, Rule, RoundedCornerShape(18.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(RoundedCornerShape(11.dp))
                .background(BrandGreen),
            contentAlignment = Alignment.Center
        ) {
            Text(glyph, color = Paper, fontSize = 23.sp, fontWeight = FontWeight.Medium)
        }
        Text(label, color = Ink, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun ColumnScope.SecondaryScreen(
    title: String,
    voiceSubTab: String,
    profile: BidexProfile,
    transactions: List<BidexTransaction>,
    investments: List<BidexInvestment>,
    beneficiaries: List<BidexBeneficiary>,
    wallet: BidexWallet?,
    socialOrders: List<BidexSocialOrder>,
    adminData: String,
    onAdminRefresh: () -> Unit,
    onAdminOpen: () -> Unit,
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
    var investmentRoi by remember { mutableStateOf(20.0) }
    var investmentView by rememberSaveable { mutableStateOf("FIXED DEPOSIT") }
    var accountSection by rememberSaveable(voiceSubTab) { mutableStateOf(voiceSubTab.substringBefore("#").ifBlank { "ACCOUNT" }) }
    var referralCount by remember { mutableStateOf<Int?>(null) }
    var referralCountBusy by remember { mutableStateOf(false) }
    var referralCountMessage by remember { mutableStateOf("") }
    LaunchedEffect(title) {
        if (title == "Account") {
            referralCountBusy = true
            referralCountMessage = ""
            runCatching { SupabaseRepository.loadReferralCount() }
                .onSuccess { referralCount = it }
                .onFailure { referralCountMessage = it.message ?: "Referral statistics unavailable." }
            referralCountBusy = false
        }
    }
    LaunchedEffect(title) {
        if (title == "Investment") {
            runCatching { SupabaseRepository.loadInvestmentRoi() }
                .onSuccess { investmentRoi = it }
        }
    }
    var accountRates by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var accountRatesBusy by remember { mutableStateOf(false) }
    var transactionBusy by remember { mutableStateOf(false) }
    var transactionMessage by remember { mutableStateOf("") }
    var transactionSucceeded by remember { mutableStateOf(false) }
    fun refreshAccountRates() {
        if (accountRatesBusy) return
        accountRatesBusy = true
        actionScope.launch {
            try {
                val data = SupabaseRepository.loadDepositConfig()
                val rows = data.optJSONArray("rates") ?: error("The rate service returned no currency rates.")
                val parsed = mutableListOf<org.json.JSONObject>()
                for (i in 0 until rows.length()) rows.optJSONObject(i)?.let(parsed::add)
                accountRates = parsed
                transactionMessage = "Rates updated."
                transactionSucceeded = true
            } catch (cause: Throwable) {
                transactionMessage = cause.message ?: "Rates could not be refreshed."
                transactionSucceeded = false
            } finally {
                accountRatesBusy = false
            }
        }
    }
    LaunchedEffect(title, accountSection) {
        if (title == "Account" && accountSection == "RATES" && accountRates.isEmpty() && !accountRatesBusy) refreshAccountRates()
    }
    Column(
        modifier = Modifier.weight(1f).fillMaxWidth()
            .verticalScroll(rememberScrollState()).padding(horizontal = 20.dp)
    ) {
        Spacer(Modifier.height(if (title == "Account") 20.dp else 6.dp))
        if (title != "Account") {
            Text((if (title == "Exchange") "SWAP" else title.uppercase()), color = BrandGreen, fontSize = 24.sp,
                fontWeight = FontWeight.Black, letterSpacing = (-0.6).sp)
    when (title) {
                "Deposit" -> Text("Fund your USD balance, with fiat and crypto.", color = Muted, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
                "Exchange" -> Text("Swap between your USD, USDT and BIDEX balances.", color = Muted, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
                "History" -> Text("Every credit and debit on your USD balance.", color = Muted, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
                "Socials" -> Text("Follow us for updates, market news and announcements — contact support directly.", color = Muted, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
                "Security" -> Text("Toggle biometrics, change password and email.", color = Muted, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
            }
            Spacer(Modifier.height(14.dp))
        }
        when (title) {
            "Admin" -> AdminDashboardScreen(adminData, onAdminRefresh, onBack)
            "Deposit" -> NativeDepositScreen(profile, onRefresh, voiceSubTab)
            "Exchange" -> NativeExchangeScreen(profile, onRefresh)
            "History" -> {
                var selectedTransaction by remember { mutableStateOf<BidexTransaction?>(null) }
                Spacer(Modifier.height(16.dp))
                val grouped = transactions.sortedByDescending { item -> item.createdAt }.groupBy { item ->
                    runCatching {
                        java.time.LocalDate.parse(item.createdAt.take(10)).format(java.time.format.DateTimeFormatter.ofPattern("MMM.d.yyyy", Locale.US))
                    }.getOrDefault(item.createdAt.take(10))
                }
                if (grouped.isEmpty()) EmptyState("No transactions yet", "Fund your USD balance to get started.")
                grouped.forEach { (date, items) ->
                    Text(date, color = Muted, fontSize = 11.sp, fontFamily = JetBrainsMonoFont, letterSpacing = 1.sp)
                    Spacer(Modifier.height(5.dp))
                    items.forEachIndexed { index, item ->
                        val credit = item.direction.equals("credit", true)
                        val time = runCatching {
                            java.time.Instant.parse(item.createdAt).atZone(java.time.ZoneId.systemDefault())
                                .format(java.time.format.DateTimeFormatter.ofPattern("hh:mm a", Locale.US))
                        }.getOrDefault("")
                        Row(
                            Modifier.fillMaxWidth().clickable { selectedTransaction = item }.padding(vertical = 12.dp),
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                Modifier.size(40.dp).clip(RoundedCornerShape(8.dp))
                                    .background(if (credit) Color(0xFFEAF3EC) else BrandGreen),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(if (credit) "+" else "−", color = if (credit) BrandGreen else Paper,
                                    fontSize = 16.sp, fontWeight = FontWeight.Bold)
                            }
                            Column(Modifier.weight(1f)) {
                                Text(item.description.ifBlank { item.type }, color = Ink, fontSize = 14.sp,
                                    fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(
                                    (if (item.status.equals("pending", true)) "Pending · " else if (item.status.equals("cancelled", true)) "Cancelled · " else "") + time,
                                    color = Muted, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis
                                )
                            }
                            Text(
                                (if (credit) "+" else "−") + NumberFormat.getCurrencyInstance(Locale.US).format(item.amount),
                                color = if (credit) BrandGreen else Ink,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                fontFamily = JetBrainsMonoFont
                            )
                        }
                        if (index < items.lastIndex) Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
                    }
                    Spacer(Modifier.height(16.dp))
                }

                selectedTransaction?.let { item ->
                    val credit = item.direction.equals("credit", true)
                    val amount = (if (credit) "+" else "−") + NumberFormat.getCurrencyInstance(Locale.US).format(item.amount)
                    val dateText = runCatching {
                        java.time.Instant.parse(item.createdAt).atZone(java.time.ZoneId.systemDefault())
                            .format(java.time.format.DateTimeFormatter.ofPattern("MMM d, yyyy · hh:mm a", Locale.US))
                    }.getOrDefault(item.createdAt)
                    val typeText = item.type.replace("_", " ").replaceFirstChar { it.uppercase(Locale.US) }
                    val receipt = buildString {
                        appendLine("BIDEX APP · TRANSACTION RECEIPT")
                        appendLine(item.description.ifBlank { typeText })
                        appendLine("Provider: Bidex")
                        appendLine("Amount: $amount")
                        appendLine("Type: $typeText")
                        appendLine("Direction: ${if (credit) "Credit" else "Debit"}")
                        appendLine("Status: ${item.status}")
                        appendLine("Date: $dateText")
                        appendLine("Reference: ${item.id}")
                    }
                    AlertDialog(
                        onDismissRequest = { selectedTransaction = null },
                        title = { Text(item.description.ifBlank { typeText }, color = Ink, fontWeight = FontWeight.Bold) },
                        text = {
                            Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()),
                                verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text("Transaction details", color = Muted, fontSize = 13.sp)
                                listOf(
                                    "Provider" to "Bidex",
                                    "Amount" to amount,
                                    "Type" to typeText,
                                    "Direction" to if (credit) "Credit" else "Debit",
                                    "Status" to item.status.replaceFirstChar { it.uppercase(Locale.US) },
                                    "Date" to dateText,
                                    "Reference" to item.id
                                ).forEach { (label, value) ->
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.Top) {
                                        Text(label, color = Muted, fontSize = 12.sp)
                                        Text(value, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.SemiBold,
                                            modifier = Modifier.weight(1f), textAlign = androidx.compose.ui.text.style.TextAlign.End)
                                    }
                                    Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
                                }
                                Text("Bidex App · Transaction Receipt", color = Muted, fontSize = 11.sp,
                                    modifier = Modifier.fillMaxWidth(), textAlign = androidx.compose.ui.text.style.TextAlign.Center)
                            }
                        },
                        confirmButton = {
                            TextButton(onClick = { selectedTransaction = null }) { Text("CLOSE", color = BrandGreen) }
                        },
                        dismissButton = {
                            TextButton(onClick = {
                                runCatching {
                                    val send = Intent(Intent.ACTION_SEND).apply {
                                        type = "text/plain"
                                        putExtra(Intent.EXTRA_TEXT, receipt)
                                    }
                                    context.startActivity(Intent.createChooser(send, "Share transaction receipt"))
                                }
                            }) { Text("SHARE RECEIPT", color = BrandGreen) }
                        }
                    )
                }
            }
            "Sports" -> NativeSportsScreen(profile, onRefresh, voiceSubTab)
            "Transfer" -> NativeTransferScreen(profile, beneficiaries, onRefresh, voiceSubTab)
            "Investment" -> {
                Row(
                    Modifier.fillMaxWidth().padding(bottom = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf("FIXED DEPOSIT", "MATURITY").forEach { tab ->
                        Box(
                            Modifier.weight(1f).height(40.dp)
                                .clip(RoundedCornerShape(6.dp))
                                .background(if (investmentView == tab) BrandGreen else Soft)
                                .clickable { investmentView = tab },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                tab,
                                color = if (investmentView == tab) Paper else Ink,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }

                if (investmentView == "FIXED DEPOSIT") {
                    Text(
                        "Lock USD for a fixed term of ${investmentRoi}% ROI annually. Minimum $100 — principal and interest is paid after investment maturity.",
                        color = Muted,
                        fontSize = 15.sp
                    )
                    Spacer(Modifier.height(8.dp))
                    Text("Available balance: " + NumberFormat.getCurrencyInstance(Locale.US).format(profile.balance),
                        color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("Amount (USD)", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        Text("MAX  " + NumberFormat.getCurrencyInstance(Locale.US).format(profile.balance),
                            color = BrandGreen, fontSize = 12.sp, fontWeight = FontWeight.Bold,
                            modifier = Modifier.clickable { investmentAmount = String.format(Locale.US, "%.2f", profile.balance) }.padding(vertical = 6.dp))
                    }
                    OutlinedTextField(
                        value = investmentAmount, onValueChange = { investmentAmount = it.filter { ch -> ch.isDigit() || ch == '.' }.take(14) },
                        modifier = Modifier.fillMaxWidth(), singleLine = true,
                        label = { Text("Minimum $100") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        shape = RoundedCornerShape(5.dp)
                    )
                    Text("Choose term", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(90 to "3 MONTHS", 180 to "6 MONTHS", 365 to "12 MONTHS").forEach { (term, label) ->
                            Box(
                                modifier = Modifier.weight(1f).clip(RoundedCornerShape(5.dp))
                                    .background(if (investmentTerm == term) Ink else Soft)
                                    .clickable { investmentTerm = term }
                                    .padding(vertical = 12.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text("$term DAYS", color = if (investmentTerm == term) Paper else Ink,
                                        fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                    Text(label, color = if (investmentTerm == term) Paper else Muted,
                                        fontSize = 9.sp, fontWeight = FontWeight.Medium)
                                }
                            }
                        }
                    }
                    val plannedAmount = investmentAmount.toDoubleOrNull()
                    if (plannedAmount != null && plannedAmount >= 100) {
                        val estimatedReturn = kotlin.math.round(plannedAmount * (1.0 + (investmentRoi / 100.0) * investmentTerm / 365.0) * 100.0) / 100.0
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
                                amount > profile.balance -> "Insufficient USD balance."
                                kotlin.math.round(amount * 100.0) / 100.0 != amount -> "Investment amounts must have no more than 2 decimal places."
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
                    Button(
                        onClick = {
                            val amount = investmentAmount.toDoubleOrNull()
                            transactionMessage = when {
                                amount == null || !amount.isFinite() || amount < 100 -> "The minimum investment is $100."
                                amount > profile.balance -> "Insufficient USD balance."
                                kotlin.math.round(amount * 100.0) / 100.0 != amount -> "Investment amounts must have no more than 2 decimal places."
                                !profile.biometricsEnabled -> "Enable biometric authorization in Security first."
                                else -> ""
                            }
                            transactionSucceeded = false
                            if (transactionMessage.isBlank() && !transactionBusy) {
                                val activity = context.findBidexActivity()
                                if (activity == null) transactionMessage = "Native biometric prompt is unavailable."
                                else {
                                    transactionBusy = true
                                    actionScope.launch {
                                        runCatching {
                                            SupabaseRepository.subscribeInvestmentBiometric(activity, amount!!, investmentTerm)
                                        }.onSuccess {
                                            refreshAccountQuietly()
                                            investmentAmount = ""
                                            transactionMessage = "Fixed deposit created successfully."
                                            transactionSucceeded = true
                                        }.onFailure {
                                            transactionMessage = it.message ?: "Biometric investment could not be created."
                                        }
                                        transactionBusy = false
                                    }
                                }
                            }
                        },
                        enabled = !transactionBusy,
                        modifier = Modifier.fillMaxWidth().height(46.dp),
                        shape = RoundedCornerShape(5.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF333333), contentColor = Paper)
                    ) {
                        Text("AUTHORIZE WITH BIOMETRICS", fontSize = 13.sp, fontWeight = FontWeight.Bold)
                    }
                    if (transactionMessage.isNotBlank()) {
                        Text(transactionMessage, color = if (transactionSucceeded) Ink else Color(0xFFB00020), fontSize = 12.sp)
                    }
                } else {
                    val activeInvestments = investments.filter { it.status.equals("active", true) }
                    val completedInvestments = investments.filterNot { it.status.equals("active", true) }
                    if (activeInvestments.isNotEmpty()) {
                        Text("ACTIVE DEPOSITS", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        val hasMatured = activeInvestments.any { item ->
                            item.maturityAt?.let { runCatching { java.time.Instant.parse(it).toEpochMilli() <= System.currentTimeMillis() }.getOrDefault(false) } ?: false
                        }
                        if (hasMatured) {
                            OutlinedTextField(
                                value = investmentPin,
                                onValueChange = { investmentPin = it.filter(Char::isDigit).take(4) },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                label = { Text("4-digit transaction PIN") },
                                visualTransformation = PasswordVisualTransformation(),
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                                shape = RoundedCornerShape(5.dp)
                            )
                        }
                        activeInvestments.forEach { item ->
                            val matured = item.maturityAt?.let {
                                runCatching { java.time.Instant.parse(it).toEpochMilli() <= System.currentTimeMillis() }.getOrDefault(false)
                            } ?: false
                            Column(
                                Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp))
                                    .border(1.dp, Rule, RoundedCornerShape(16.dp)).padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Top) {
                                    Column(Modifier.weight(1f)) {
                                        Text("${item.termDays}-day fixed deposit", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.ExtraBold)
                                        Text("Matures ${item.maturityAt?.take(10).orEmpty()}", color = Muted, fontSize = 13.sp, fontFamily = JetBrainsMonoFont)
                                    }
                                    Column(horizontalAlignment = Alignment.End) {
                                        Text("MATURITY VALUE", color = Muted, fontSize = 10.sp, fontFamily = JetBrainsMonoFont)
                                        Text(NumberFormat.getCurrencyInstance(Locale.US).format(item.totalReturn), color = BrandGreen, fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFamily = JetBrainsMonoFont)
                                    }
                                }
                                Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text(NumberFormat.getCurrencyInstance(Locale.US).format(item.amount) + " locked · ${item.apy}% APY",
                                        color = Muted, fontSize = 11.sp, fontFamily = JetBrainsMonoFont)
                                    if (matured) {
                                        Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Button(
                                                onClick = {
                                                    if (!investmentPin.matches(Regex("[0-9]{4}"))) {
                                                        transactionMessage = "Enter your 4-digit transaction PIN."
                                                        transactionSucceeded = false
                                                    } else if (!transactionBusy) {
                                                        transactionBusy = true
                                                        transactionMessage = ""
                                                        transactionSucceeded = false
                                                        actionScope.launch {
                                                            runCatching { SupabaseRepository.withdrawInvestment(item.id, investmentPin) }
                                                                .onSuccess {
                                                                    refreshAccountQuietly()
                                                                    investmentPin = ""
                                                                    transactionMessage = "Paid out " + NumberFormat.getCurrencyInstance(Locale.US).format(item.totalReturn) + " to your balance."
                                                                    transactionSucceeded = true
                                                                }.onFailure {
                                                                    transactionMessage = it.message ?: "Investment withdrawal failed."
                                                                }
                                                            transactionBusy = false
                                                        }
                                                    }
                                                },
                                                enabled = !transactionBusy,
                                                shape = RoundedCornerShape(5.dp),
                                                colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
                                            ) { Text("WITHDRAW WITH PIN", fontSize = 10.sp, fontWeight = FontWeight.Bold) }
                                            if (profile.biometricsEnabled) {
                                                OutlinedButton(
                                                    onClick = {
                                                        val activity = context.findBidexActivity()
                                                        if (activity == null) {
                                                            transactionMessage = "Native biometric prompt is unavailable."
                                                            transactionSucceeded = false
                                                        } else if (!transactionBusy) {
                                                            transactionBusy = true
                                                            transactionMessage = ""
                                                            transactionSucceeded = false
                                                            actionScope.launch {
                                                                runCatching {
                                                                    SupabaseRepository.withdrawInvestmentBiometric(activity, item.id)
                                                                }.onSuccess {
                                                                    refreshAccountQuietly()
                                                                    investmentPin = ""
                                                                    transactionMessage = "Paid out " + NumberFormat.getCurrencyInstance(Locale.US).format(item.totalReturn) + " to your balance."
                                                                    transactionSucceeded = true
                                                                }.onFailure {
                                                                    transactionMessage = it.message ?: "Biometric investment withdrawal failed."
                                                                }
                                                                transactionBusy = false
                                                            }
                                                        }
                                                    },
                                                    enabled = !transactionBusy,
                                                    shape = RoundedCornerShape(5.dp)
                                                ) { Text("BIOMETRIC", fontSize = 10.sp, fontWeight = FontWeight.Bold) }
                                            }
                                        }
                                    } else {
                                        Text("LOCKED UNTIL MATURITY", color = Muted, fontSize = 10.sp, fontFamily = JetBrainsMonoFont)
                                    }
                                }
                            }
                        }
                    } else {
                        EmptyState("No active deposits", "Your active fixed deposits will appear here.")
                    }
                    if (completedInvestments.isNotEmpty()) {
                        Spacer(Modifier.height(16.dp))
                        Text("COMPLETED", color = Ink, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
                        completedInvestments.forEach { item ->
                            DataRow(
                                "${item.termDays}-day fixed deposit",
                                "Matured ${item.maturityAt?.take(10).orEmpty()} · ${item.status}",
                                NumberFormat.getCurrencyInstance(Locale.US).format(item.totalReturn)
                            )
                        }
                    }
                    if (transactionMessage.isNotBlank()) {
                        Text(transactionMessage, color = if (transactionSucceeded) BrandGreen else Color(0xFFB00020), fontSize = 12.sp)
                    }
                }
            }
            "Security" -> NativeSecurityScreen(profile, onRefresh = { refreshAccountQuietly() })
            "Account" -> {
                Row(Modifier.fillMaxWidth().padding(bottom = 14.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("ACCOUNT", "RATES").forEach { tab ->
                        Box(Modifier.weight(1f).clip(RoundedCornerShape(5.dp))
                            .background(if (accountSection == tab) BrandGreen else Soft)
                            .clickable { accountSection = tab }.padding(vertical = 11.dp), contentAlignment = Alignment.Center) {
                            Text(tab, color = if (accountSection == tab) Paper else Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
                if (accountSection == "ACCOUNT") {
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(BrandPanel).padding(28.dp)) {
                        Text("Account Holder", color = Color(0xCCFFFFFF), fontSize = 16.sp, fontWeight = FontWeight.ExtraBold)
                        Text(profile.fullName.ifBlank { "—" }, color = Paper, fontSize = 16.sp, fontWeight = FontWeight.ExtraBold)
                        Text(profile.email.ifBlank { "—" }, color = Color(0xCCFFFFFF), fontSize = 16.sp, fontWeight = FontWeight.ExtraBold)
                        val memberSince = profile.createdAt?.let { raw ->
                            runCatching { java.time.LocalDate.parse(raw.take(10)).format(java.time.format.DateTimeFormatter.ofPattern("MMM.d.yyyy", Locale.US)) }.getOrDefault("—")
                        } ?: "—"
                        Text("Member Since $memberSince", color = Paper, fontSize = 16.sp, fontWeight = FontWeight.ExtraBold)
                    }
                    Spacer(Modifier.height(16.dp))
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).border(1.dp, Rule, RoundedCornerShape(12.dp)).padding(16.dp)) {
                        Text("Your referral code", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(10.dp))
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(profile.referralCode ?: "", modifier = Modifier.weight(1f), color = Ink, fontFamily = JetBrainsMonoFont, fontSize = 13.sp)
                            Text("Copy", modifier = Modifier.clip(RoundedCornerShape(5.dp)).border(1.dp, Rule, RoundedCornerShape(5.dp)).clickable {
                                val clipboard = context.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                                clipboard.setPrimaryClip(android.content.ClipData.newPlainText("Referral code", profile.referralCode.orEmpty()))
                                transactionMessage = "Referral code copied"
                                transactionSucceeded = true
                            }.padding(horizontal = 14.dp, vertical = 9.dp), color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(if (referralCountBusy) "Loading referral statistics…" else "${referralCount ?: 0} friends joined with your code", color = Muted, fontSize = 12.sp)
                    if (referralCountMessage.isNotBlank()) Text(referralCountMessage, color = Muted, fontSize = 11.sp)
                    Spacer(Modifier.height(12.dp))
                    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).border(1.dp, Rule, RoundedCornerShape(12.dp))
                        .clickable { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/6282144261382"))) }
                        .padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column {
                            Text("Customer service", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                            Text("Chat with us on WhatsApp", color = Muted, fontSize = 12.sp)
                        }
                    }
                    Spacer(Modifier.height(16.dp))
                    Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(BrandPanel).padding(16.dp)) {
                        Button(onClick = onSignOut, modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.buttonColors(containerColor = Paper, contentColor = Ink)) { Text("Sign out", fontSize = 15.sp) }
                    }
                    if (transactionMessage == "Referral code copied") Text(transactionMessage, color = Muted, fontSize = 12.sp)
                } else {
                    val displayOrder = listOf("USD", "EUR", "GBP", "NGN", "BRL", "MXN", "COP", "BIDEX", "SOL", "USDT", "USDC")
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("Currency Per $1", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        Text(if (accountRatesBusy) "REFRESHING…" else "REFRESH", color = Ink, fontSize = 11.sp, fontWeight = FontWeight.Bold,
                            modifier = Modifier.clickable(enabled = !accountRatesBusy) { refreshAccountRates() }.padding(vertical = 6.dp))
                    }
                    if (transactionMessage.isNotBlank() && accountSection == "RATES") Text(transactionMessage, color = Muted, fontSize = 11.sp)
                    Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Currency", modifier = Modifier.weight(1f), color = Muted, fontSize = 11.sp)
                        Text("Deposit", modifier = Modifier.weight(1f), color = Muted, fontSize = 11.sp, textAlign = androidx.compose.ui.text.style.TextAlign.End)
                        Text("Withdrawal", modifier = Modifier.weight(1f), color = Muted, fontSize = 11.sp, textAlign = androidx.compose.ui.text.style.TextAlign.End)
                    }
                    if (accountRatesBusy) CircularProgressIndicator(color = Ink)
                    displayOrder.forEach { code ->
                        val rate = accountRates.firstOrNull { it.optString("code").equals(code, true) }
                        val fiat = code in listOf("USD", "EUR", "GBP", "NGN", "BRL", "MXN", "COP")
                        val deposit = when (code) {
                            "USD" -> "1"
                            "USDT", "USDC", "BIDEX", "SOL" -> rate?.optDouble("deposit_rate")?.takeIf { it > 0 }?.let { String.format(Locale.US, "%.6f", it) } ?: "—"
                            else -> rate?.optDouble("deposit_rate")?.takeIf { it > 0 }?.let { String.format(Locale.US, "%.6f", it) } ?: "—"
                        }
                        val withdrawal = when (code) {
                            "BIDEX", "USDT", "SOL", "USDC" -> rate?.optDouble("withdraw_rate")?.takeIf { it > 0 }?.let { String.format(Locale.US, "%.6f", it) } ?: "—"
                            "USD" -> rate?.optDouble("withdraw_rate")?.takeIf { it > 0 }?.let { String.format(Locale.US, "%.6f", it) } ?: "—"
                            else -> rate?.optDouble("withdraw_rate")?.takeIf { it > 0 }?.let { String.format(Locale.US, "%.6f", it) } ?: "—"
                        }
                        Row(Modifier.fillMaxWidth().padding(vertical = 11.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                            Column(Modifier.weight(1f)) {
                                Text(if (code in listOf("BIDEX", "SOL", "USDT", "USDC")) "$" + code else code, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                                Text(rate?.optString("name").orEmpty().ifBlank { if (code == "BIDEX") "Bidex App" else code }, color = Muted, fontSize = 10.sp)
                            }
                            Text(deposit, modifier = Modifier.weight(1f), color = Ink, fontSize = 11.sp, textAlign = androidx.compose.ui.text.style.TextAlign.End)
                            Text(withdrawal, modifier = Modifier.weight(1f), color = Ink, fontSize = 11.sp, textAlign = androidx.compose.ui.text.style.TextAlign.End)
                        }
                        Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
                    }
                }
            }
            "Socials" -> {
                val links = listOf(
                    Triple("Website", "bidexbank.com", "https://bidexbank.com"),
                    Triple("Telegram", "t.me/bidexmobileapp", "https://t.me/bidexmobileapp"),
                    Triple("X (Twitter)", "@bidexmobileapp", "https://x.com/bidexmobileapp"),
                    Triple("Customer service", "Chat with us on WhatsApp", "https://wa.me/6282144261382"),
                    Triple("Email", "support@bidexbank.com", "mailto:support@bidexbank.com"),
                    Triple("Instagram", "@bidexmobileapp", "https://instagram.com/bidexmobileapp"),
                    Triple("TikTok", "@bidexmobileapp", "https://www.tiktok.com/@bidexmobileapp")
                )
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).border(1.dp, Rule, RoundedCornerShape(16.dp))) {
                    links.forEachIndexed { index, (label, handle, url) ->
                        val glyph = when (label) {
                            "Website" -> "↗"
                            "Telegram" -> "➤"
                            "X (Twitter)" -> "@"
                            "Customer service" -> "◉"
                            "Email" -> "✉"
                            "Instagram" -> "◎"
                            else -> "♪"
                        }
                        Row(
                            Modifier.fillMaxWidth()
                                .clickable { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                                .padding(horizontal = 16.dp, vertical = 16.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Box(
                                Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xFFEAF3EC)),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(glyph, color = BrandGreen, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                            }
                            Column(Modifier.weight(1f)) {
                                Text(label, color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                                Text(handle, color = Muted, fontSize = 12.sp, fontFamily = JetBrainsMonoFont, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Text("OPEN", color = BrandGreen, fontSize = 10.sp, fontWeight = FontWeight.Bold, fontFamily = JetBrainsMonoFont, letterSpacing = 1.sp)
                        }
                        if (index < links.lastIndex) Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
                    }
                }
                if (adminData.isNotBlank()) {
                    Spacer(Modifier.height(12.dp))
                    Row(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp))
                            .border(1.dp, Rule, RoundedCornerShape(12.dp))
                            .clickable { onAdminOpen() }.padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text("✓", color = BrandGreen, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                        Column {
                            Text("Admin dashboard", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                            Text("Manage accounts, money and rates", color = Muted, fontSize = 12.sp)
                        }
                    }
                }
            }
            "Utility" -> NativeUtilityScreen(profile, onRefresh, voiceSubTab)
            "Marketplace" -> NativeMarketplaceScreen(profile, socialOrders, onRefresh, voiceSubTab)
            else -> EmptyState(
                "Feature unavailable",
                "This screen has not been implemented in the native app yet."
            )
        }
    }
}




private fun android.content.Context.findBidexActivity(): FragmentActivity? {
    var current: android.content.Context = this
    while (current is android.content.ContextWrapper) {
        if (current is FragmentActivity) return current
        current = current.baseContext
    }
    return current as? FragmentActivity
}

@Composable
private fun NativeSecurityScreen(profile: BidexProfile, onRefresh: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var biometricEnabled by rememberSaveable { mutableStateOf(profile.biometricsEnabled) }
    var newPassword by remember { mutableStateOf("") }
    var confirmPassword by remember { mutableStateOf("") }
    var passwordPin by remember { mutableStateOf("") }
    var newEmail by rememberSaveable { mutableStateOf("") }
    var emailPin by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var success by remember { mutableStateOf(false) }

    fun runSecurityAction(action: suspend () -> Unit) {
        if (busy) return
        busy = true
        message = ""
        scope.launch {
            try {
                action()
                success = true
                onRefresh()
            } catch (cause: Throwable) {
                success = false
                message = cause.message ?: "Security update failed."
            } finally {
                busy = false
            }
        }
    }

    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).border(1.dp, Rule, RoundedCornerShape(12.dp)).padding(16.dp)) {
            Text("Enable Face ID / Biometrics", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            Text("Use your device fingerprint or face to confirm security changes.", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 5.dp))
            Row(Modifier.fillMaxWidth().padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                Text(if (biometricEnabled) "ACTIVE" else "OFF", color = if (biometricEnabled) BrandGreen else Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                androidx.compose.material3.Switch(
                    checked = biometricEnabled,
                    enabled = !busy,
                    onCheckedChange = { next ->
                        runSecurityAction {
                            val activity = context.findBidexActivity() ?: error("Native biometric prompt is unavailable.")
                            if (next) {
                                // The server requires the profile flag before it will issue
                                // a one-time registration challenge. Roll it back if signing fails.
                                SupabaseRepository.setBiometricsEnabled(true)
                                try {
                                    SupabaseRepository.registerNativeBiometricDevice(activity)
                                } catch (error: Throwable) {
                                    runCatching { SupabaseRepository.setBiometricsEnabled(false) }
                                    throw error
                                }
                            } else {
                                runCatching { SupabaseRepository.revokeNativeBiometricDevice(context) }
                                SupabaseRepository.setBiometricsEnabled(false)
                            }
                            biometricEnabled = next
                            message = if (next) "Biometric authorization enabled." else "Biometric authorization disabled."
                        }
                    }
                )
            }
        }

        if (BiometricCredentialVault.hasCredentials(context)) {
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).border(1.dp, Rule, RoundedCornerShape(12.dp)).padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Biometric login vault", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                Text("Your login is encrypted with Android Keystore and requires a strong biometric to unlock.", color = Muted, fontSize = 12.sp)
                NativeActionButton("DISABLE FINGERPRINT LOGIN", primary = false, disabled = busy) {
                    BiometricCredentialVault.disable(context)
                    message = "Fingerprint login disabled on this device."
                    success = true
                }
            }
        }

        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).border(1.dp, Rule, RoundedCornerShape(12.dp)).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("Change password", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            Text("Confirmed with your transaction PIN", color = Muted, fontSize = 12.sp)
            OutlinedTextField(value = newPassword, onValueChange = { newPassword = it }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("New password") }, visualTransformation = PasswordVisualTransformation(), shape = RoundedCornerShape(5.dp))
            OutlinedTextField(value = confirmPassword, onValueChange = { confirmPassword = it }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("Confirm new password") }, visualTransformation = PasswordVisualTransformation(), shape = RoundedCornerShape(5.dp))
            OutlinedTextField(value = passwordPin, onValueChange = { passwordPin = it.filter(Char::isDigit).take(4) }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("4-digit transaction PIN") }, visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword), shape = RoundedCornerShape(5.dp))
            NativeActionButton("UPDATE PASSWORD", primary = true, disabled = busy) {
                when {
                    newPassword.length < 6 -> message = "Password must be at least 6 characters."
                    newPassword != confirmPassword -> message = "Passwords do not match."
                    !passwordPin.matches(Regex("[0-9]{4}")) -> message = "Enter your 4-digit transaction PIN."
                    else -> runSecurityAction {
                        SupabaseRepository.changePassword(passwordPin, newPassword)
                        newPassword = ""; confirmPassword = ""; passwordPin = ""
                        message = "Password updated."
                    }
                }
            }
        }

        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).border(1.dp, Rule, RoundedCornerShape(12.dp)).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("Change email", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            Text("Confirmed with your transaction PIN", color = Muted, fontSize = 12.sp)
            OutlinedTextField(value = profile.email, onValueChange = {}, modifier = Modifier.fillMaxWidth(), singleLine = true, enabled = false, label = { Text("Current email") }, shape = RoundedCornerShape(5.dp))
            OutlinedTextField(value = newEmail, onValueChange = { newEmail = it.trim() }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("New email") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email), shape = RoundedCornerShape(5.dp))
            OutlinedTextField(value = emailPin, onValueChange = { emailPin = it.filter(Char::isDigit).take(4) }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("4-digit transaction PIN") }, visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword), shape = RoundedCornerShape(5.dp))
            NativeActionButton("UPDATE EMAIL", primary = true, disabled = busy) {
                if (!android.util.Patterns.EMAIL_ADDRESS.matcher(newEmail.trim()).matches()) {
                    message = "Enter a valid email address."
                } else if (newEmail.trim().equals(profile.email, true)) {
                    message = "That is already your email."
                } else if (!emailPin.matches(Regex("[0-9]{4}"))) {
                    message = "Enter your 4-digit transaction PIN."
                } else {
                    runSecurityAction {
                        SupabaseRepository.changeEmail(emailPin, newEmail.trim())
                        newEmail = ""; emailPin = ""
                        message = "Email update submitted. Check your inbox if confirmation is required."
                    }
                }
            }
        }
        if (busy) CircularProgressIndicator(color = Ink, modifier = Modifier.size(20.dp))
        if (message.isNotBlank()) Text(message, color = if (success) BrandGreen else Color(0xFFB00020), fontSize = 12.sp)
    }
}

private suspend fun authenticateNativeBiometric(activity: FragmentActivity, title: String, subtitle: String) {
    suspendCancellableCoroutine<Unit> { continuation ->
        val executor = ContextCompat.getMainExecutor(activity)
        val prompt = BiometricPrompt(activity, executor, object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                if (continuation.isActive) continuation.resume(Unit)
            }
            override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                if (continuation.isActive) continuation.resumeWithException(IllegalStateException(errString.toString()))
            }
            override fun onAuthenticationFailed() {
                // Keep the Android prompt open so the user can retry.
            }
        })
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle(title)
            .setSubtitle(subtitle)
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG or BiometricManager.Authenticators.DEVICE_CREDENTIAL)
            .build()
        continuation.invokeOnCancellation { prompt.cancelAuthentication() }
        prompt.authenticate(info)
    }
}

private data class NativeSportMatch(
    val home: String,
    val away: String,
    val homeLogo: String,
    val awayLogo: String,
    val homeScore: String,
    val awayScore: String,
    val status: String,
    val time: String,
    val group: String,
    val slug: String,
    val league: String = ""
)


@Composable
private fun NativeBettingScreen(profile: BidexProfile, onRefresh: (BidexDashboard) -> Unit) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var provider by remember { mutableStateOf("") }
    var billers by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var items by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var billerId by rememberSaveable { mutableStateOf("") }
    var itemId by rememberSaveable { mutableStateOf("") }
    var account by rememberSaveable { mutableStateOf("") }
    var amount by rememberSaveable { mutableStateOf("") }
    var pin by rememberSaveable { mutableStateOf("") }
    var quote by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var requestId by rememberSaveable { mutableStateOf("") }
    var loading by remember { mutableStateOf(true) }
    var busy by remember { mutableStateOf(false) }
    var billerMenu by remember { mutableStateOf(false) }
    var itemMenu by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var succeeded by remember { mutableStateOf(false) }
    var bettingOrders by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var bettingOrdersLoading by remember { mutableStateOf(false) }
    var bettingOrderMessage by remember { mutableStateOf("") }

    suspend fun loadBettingOrders() {
        bettingOrdersLoading = true
        try {
            val result = SupabaseRepository.callNativeApi("betting.orders")
            val array = result.optJSONArray("result")
            bettingOrders = if (array == null) emptyList() else (0 until array.length()).mapNotNull { array.optJSONObject(it) }
            bettingOrderMessage = ""
        } catch (cause: Throwable) {
            bettingOrderMessage = cause.message ?: "Betting order history could not be loaded."
        } finally {
            bettingOrdersLoading = false
        }
    }

    val selectedBiller = billers.firstOrNull { it.optString("biller_id") == billerId }
    val selectedItem = items.firstOrNull { it.optString("item_id") == itemId }
    val fixedAmount = selectedItem?.optBoolean("is_fixed_amount", false) == true
    val amountNgn = if (fixedAmount) selectedItem?.optDouble("amount", 0.0)?.toInt() ?: 0 else amount.toDoubleOrNull()?.toInt() ?: 0
    val minAmount = maxOf(1, selectedBiller?.optInt("min_amount", 1) ?: 1, selectedItem?.optInt("min_amount", 1) ?: 1)
    val maxAmount = minOf(selectedBiller?.optInt("max_amount", Int.MAX_VALUE) ?: Int.MAX_VALUE,
        selectedItem?.optInt("max_amount", Int.MAX_VALUE) ?: Int.MAX_VALUE)
    val validAmount = amountNgn in minAmount..maxAmount

    suspend fun refreshDashboard() {
        runCatching { SupabaseRepository.loadDashboard() }
            .onSuccess(onRefresh)
            .onFailure {
                message = it.message ?: "Marketplace account/order refresh failed."
                succeeded = false
            }
        loadBettingOrders()
    }

    fun clearQuote() {
        quote = null
        requestId = ""
    }

    LaunchedEffect(Unit) {
        runCatching { SupabaseRepository.callNativeApi("betting.billers") }
            .onSuccess { result ->
                provider = result.optString("provider")
                val rows = result.optJSONArray("billers")
                billers = if (rows == null) emptyList() else (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
                if (result.optString("error").isNotBlank()) message = result.optString("error")
                if (billerId.isBlank()) billerId = billers.firstOrNull { it.optString("biller_name").contains("sportybet", true) }?.optString("biller_id")
                    ?: billers.firstOrNull()?.optString("biller_id").orEmpty()
            }
            .onFailure { message = it.message ?: "Betting providers could not be loaded." }
        loadBettingOrders()
        loading = false
    }

    LaunchedEffect(billerId) {
        if (billerId.isBlank()) {
            items = emptyList()
            itemId = ""
            return@LaunchedEffect
        }
        runCatching {
            SupabaseRepository.callNativeApi("betting.items", org.json.JSONObject().put("billerId", billerId))
        }.onSuccess { result ->
            val rows = result.optJSONArray("items")
            items = if (rows == null) emptyList() else (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
            itemId = items.firstOrNull { it.optString("item_name").contains("sporty bet", true) }?.optString("item_id")
                ?: items.firstOrNull()?.optString("item_id").orEmpty()
        }.onFailure {
            message = it.message ?: "Betting services could not be loaded."
            items = emptyList()
        }
    }

    Column(Modifier.offset(y = (-8).dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("FUND A BETTING ACCOUNT", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.Bold)
        Text("Your USD balance is converted using the current service rate and markup.", color = Muted, fontSize = 12.sp)
        if (loading) {
            CircularProgressIndicator(color = Ink, modifier = Modifier.size(20.dp))
        } else if (billers.isEmpty()) {
            Text(message.ifBlank { "No betting providers are available right now." }, color = Muted, fontSize = 13.sp)
        } else {
            Box {
                OutlinedTextField(
                    value = selectedBiller?.optString("biller_name").orEmpty(),
                    onValueChange = {}, readOnly = true, modifier = Modifier.fillMaxWidth().clickable { billerMenu = true },
                    label = { Text("Betting provider") },
                    trailingIcon = { Text("⌄", modifier = Modifier.clickable { billerMenu = true }.padding(8.dp)) },
                    shape = RoundedCornerShape(5.dp)
                )
                DropdownMenu(expanded = billerMenu, onDismissRequest = { billerMenu = false }) {
                    billers.forEach { row ->
                        DropdownMenuItem(text = { Text(row.optString("biller_name")) }, onClick = {
                            billerId = row.optString("biller_id"); itemId = ""; clearQuote(); billerMenu = false
                        })
                    }
                }
            }
            Box {
                OutlinedTextField(
                    value = selectedItem?.optString("item_name").orEmpty(),
                    onValueChange = {}, readOnly = true, modifier = Modifier.fillMaxWidth().clickable { itemMenu = true },
                    label = { Text("Service") },
                    trailingIcon = { Text("⌄", modifier = Modifier.clickable { itemMenu = true }.padding(8.dp)) },
                    shape = RoundedCornerShape(5.dp)
                )
                DropdownMenu(expanded = itemMenu, onDismissRequest = { itemMenu = false }) {
                    items.forEach { row ->
                        DropdownMenuItem(text = { Text(row.optString("item_name")) }, onClick = {
                            itemId = row.optString("item_id"); amount = ""; clearQuote(); itemMenu = false
                        })
                    }
                }
            }
            OutlinedTextField(
                value = account, onValueChange = { account = it.take(30); clearQuote() },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                label = { Text("Betting account ID") }, shape = RoundedCornerShape(5.dp)
            )
            if (!fixedAmount) {
                OutlinedTextField(
                    value = amount, onValueChange = { amount = it.filter(Char::isDigit).take(10); clearQuote() },
                    modifier = Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text("Amount (NGN) · ₦$minAmount–₦$maxAmount") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    shape = RoundedCornerShape(5.dp)
                )
            } else {
                Text("Service amount: ₦" + amountNgn.toString(), color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            }
            Button(
                onClick = {
                    message = when {
                        provider !in listOf("bigisub", "payvessel") -> "Betting provider is unavailable."
                        billerId.isBlank() || itemId.isBlank() -> "Choose a provider and service."
                        account.trim().isBlank() -> "Enter your betting account ID."
                        !validAmount -> "Enter an amount between ₦$minAmount and ₦$maxAmount."
                        else -> ""
                    }
                    succeeded = false
                    if (message.isBlank() && !busy) {
                        busy = true
                        scope.launch {
                            runCatching {
                                SupabaseRepository.callNativeApi(
                                    "betting.quote",
                                    org.json.JSONObject()
                                        .put("provider", provider)
                                        .put("billerId", billerId)
                                        .put("itemId", itemId)
                                        .put("account", account.trim())
                                        .put("amountNgn", amountNgn)
                                )
                            }.onSuccess {
                                quote = it
                                requestId = java.util.UUID.randomUUID().toString()
                                message = "Account verified. Review the amount below before authorizing."
                                succeeded = true
                            }.onFailure {
                                quote = null; requestId = ""
                                message = it.message ?: "Could not verify the betting account."
                            }
                            busy = false
                        }
                    }
                },
                enabled = !busy && !loading, modifier = Modifier.fillMaxWidth().height(44.dp),
                shape = RoundedCornerShape(5.dp), colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
            ) {
                if (busy) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Paper, strokeWidth = 2.dp)
                else Text("VERIFY ACCOUNT & GET QUOTE", fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
            quote?.let { current ->
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(5.dp)).background(Soft).padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    Text(current.optString("billerName").ifBlank { selectedBiller?.optString("biller_name").orEmpty() }, color = Ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                    Text("Account: " + current.optString("accountName"), color = Muted, fontSize = 12.sp)
                    Text("Amount: ₦" + amountNgn.toString(), color = Ink, fontSize = 13.sp)
                    Text("You pay: " + NumberFormat.getCurrencyInstance(Locale.US).format(current.optDouble("usd", 0.0)), color = Ink, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
                }
                OutlinedTextField(
                    value = pin, onValueChange = { pin = it.filter(Char::isDigit).take(4) },
                    modifier = Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text("4-digit transaction PIN") },
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    shape = RoundedCornerShape(5.dp)
                )
                Button(
                    onClick = {
                        if (!pin.matches(Regex("[0-9]{4}"))) {
                            message = "Enter your 4-digit transaction PIN."; succeeded = false
                        } else if (!busy) {
                            busy = true
                            scope.launch {
                                runCatching {
                                    SupabaseRepository.callNativeApi(
                                        "betting.purchase",
                                        org.json.JSONObject()
                                            .put("provider", provider).put("billerId", billerId)
                                            .put("itemId", itemId).put("account", account.trim())
                                            .put("accountName", current.optString("accountName"))
                                            .put("amountNgn", amountNgn).put("expectedUsd", current.optDouble("usd"))
                                            .put("validationRef", current.opt("validationRef") ?: org.json.JSONObject.NULL)
                                            .put("requestId", requestId).put("pin", pin)
                                    )
                                }.onSuccess { result ->
                                    val status = result.optString("status")
                                    message = when (status) {
                                        "completed" -> "Betting account funded successfully."
                                        "refunded" -> "Betting payment failed. Your USD payment was refunded."
                                        else -> "Payment is processing. Check transaction history for updates."
                                    }
                                    succeeded = status == "completed"
                                    quote = null; requestId = ""; amount = ""; pin = ""
                                    refreshDashboard()
                                }.onFailure {
                                    message = it.message ?: "Payment response was unclear. Check transaction history before retrying."
                                    succeeded = false
                                }
                                busy = false
                            }
                        }
                    },
                    enabled = !busy, modifier = Modifier.fillMaxWidth().height(44.dp),
                    shape = RoundedCornerShape(5.dp), colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
                ) {
                    if (busy) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Paper, strokeWidth = 2.dp)
                    else Text("PAY WITH TRANSACTION PIN", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
                Button(
                    onClick = {
                        if (!profile.biometricsEnabled) {
                            message = "Enable biometric authorization in Security first."; succeeded = false
                        } else if (!busy) {
                            val activity = context.findBidexActivity()
                            if (activity == null) {
                                message = "Native biometric prompt is unavailable."; succeeded = false
                            } else {
                                busy = true
                                scope.launch {
                                    runCatching {
                                        val details = org.json.JSONObject()
                                            .put("provider", provider).put("request_id", requestId)
                                            .put("biller_id", billerId).put("item_id", itemId)
                                            .put("account", account.trim()).put("account_name", current.optString("accountName"))
                                            .put("amount_ngn", amountNgn).put("expected_usd", current.optDouble("usd"))
                                        val authorizationId = SupabaseRepository.authorizeNativePayment(
                                            activity, "betting_purchase", details, "Authorize betting payment"
                                        )
                                        SupabaseRepository.callNativeApi(
                                            "betting.purchase",
                                            org.json.JSONObject()
                                                .put("provider", provider).put("billerId", billerId)
                                                .put("itemId", itemId).put("account", account.trim())
                                                .put("accountName", current.optString("accountName"))
                                                .put("amountNgn", amountNgn).put("expectedUsd", current.optDouble("usd"))
                                                .put("validationRef", current.opt("validationRef") ?: org.json.JSONObject.NULL)
                                                .put("requestId", requestId).put("authorizationId", authorizationId)
                                        )
                                    }.onSuccess { result ->
                                        val status = result.optString("status")
                                        message = when (status) {
                                            "completed" -> "Betting account funded successfully."
                                            "refunded" -> "Betting payment failed. Your USD payment was refunded."
                                            else -> "Payment is processing. Check transaction history for updates."
                                        }
                                        succeeded = status == "completed"
                                        quote = null; requestId = ""; amount = ""; pin = ""
                                        refreshDashboard()
                                    }.onFailure {
                                        message = it.message ?: "Biometric payment response was unclear. Check transaction history before retrying."
                                        succeeded = false
                                    }
                                    busy = false
                                }
                            }
                        }
                    },
                    enabled = !busy, modifier = Modifier.fillMaxWidth().height(44.dp),
                    shape = RoundedCornerShape(5.dp), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF333333), contentColor = Paper)
                ) { Text("AUTHORIZE WITH BIOMETRICS", fontSize = 12.sp, fontWeight = FontWeight.Bold) }
            }
        }
        if (message.isNotBlank()) Text(message, color = if (succeeded) BrandGreen else Color(0xFFB00020), fontSize = 12.sp)
        Text("MY BETTING ORDERS", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            if (bettingOrdersLoading) CircularProgressIndicator(color = Ink, modifier = Modifier.size(18.dp))
            Text("REFRESH HISTORY", color = Ink, fontSize = 11.sp, fontWeight = FontWeight.Bold,
                modifier = Modifier.clickable(enabled = !bettingOrdersLoading && !busy) { scope.launch { loadBettingOrders() } }.padding(vertical = 6.dp))
        }
        if (!bettingOrdersLoading && bettingOrders.isEmpty()) Text("No betting orders yet.", color = Muted, fontSize = 12.sp)
        bettingOrders.take(20).forEach { order ->
            Column(Modifier.fillMaxWidth().border(1.dp, Rule, RoundedCornerShape(6.dp)).padding(12.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Text(order.optString("biller_name").ifBlank { "Betting provider" }, color = Ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                Text(order.optString("account_name").ifBlank { order.optString("account") }, color = Muted, fontSize = 11.sp)
                Text("₦" + NumberFormat.getNumberInstance(Locale.US).format(order.optDouble("amount_ngn")) + " · " + order.optString("status").uppercase(),
                    color = Ink, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                Text(NumberFormat.getCurrencyInstance(Locale.US).format(order.optDouble("charged_usd")), color = Muted, fontSize = 11.sp)
                Button(onClick = {
                    if (!busy) {
                        busy = true
                        scope.launch {
                            try {
                                val result = SupabaseRepository.callNativeApi("betting.refresh", org.json.JSONObject().put("id", order.optString("id")))
                                loadBettingOrders()
                                bettingOrderMessage = "Status: " + result.optString("status").ifBlank { "refreshed" }
                            } catch (cause: Throwable) {
                                bettingOrderMessage = cause.message ?: "Order status could not be refreshed."
                            } finally { busy = false }
                        }
                    }
                }, enabled = !busy, colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)) {
                    Text("RELOAD SAVED STATUS")
                }
            }
        }
        if (bettingOrderMessage.isNotBlank()) Text(bettingOrderMessage, color = Muted, fontSize = 11.sp)
    }
}

@Composable
private fun NativeSportsScreen(profile: BidexProfile, onRefresh: (BidexDashboard) -> Unit, initialTab: String = "") {
    val context = LocalContext.current
    var tab by rememberSaveable(initialTab) { mutableStateOf(if (initialTab.substringBefore("#").equals("LIVESCORE", true)) "LIVESCORE" else "BETTING") }
    LaunchedEffect(initialTab) {
        tab = if (initialTab.substringBefore("#").equals("LIVESCORE", true)) "LIVESCORE" else "BETTING"
    }
    var selectedMatch by remember { mutableStateOf<NativeSportMatch?>(null) }
    var matchDetail by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var detailLoading by remember { mutableStateOf(false) }
    var detailError by remember { mutableStateOf("") }
    var detailRetry by remember { mutableStateOf(0) }
    BackHandler(enabled = selectedMatch != null) { selectedMatch = null }
    LaunchedEffect(selectedMatch?.slug, detailRetry) {
        val selected = selectedMatch
        matchDetail = null
        detailError = ""
        if (selected?.slug.isNullOrBlank()) return@LaunchedEffect
        detailLoading = true
        // The web app refreshes open match details every 30 seconds.
        // Keep the selected match current until the user returns to the fixture list.
        while (true) {
            try {
                val latest = withContext(kotlinx.coroutines.Dispatchers.IO) {
                    val url = java.net.URL("https://sportscore.com/api/widget/match/?sport=football&slug=" + java.net.URLEncoder.encode(selected!!.slug, "UTF-8"))
                    val connection = (url.openConnection() as java.net.HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 12000
                        readTimeout = 18000
                        setRequestProperty("Accept", "application/json")
                    }
                    try {
                        val code = connection.responseCode
                        if (code !in 200..299) throw IllegalStateException("SportScore returned HTTP $code.")
                        org.json.JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
                    } finally { connection.disconnect() }
                }
                matchDetail = latest
                detailError = ""
            } catch (cause: Throwable) {
                detailError = cause.message ?: "Unable to load match statistics."
            } finally {
                detailLoading = false
            }
            delay(30_000)
        }
    }
    var matches by remember { mutableStateOf<List<NativeSportMatch>>(emptyList()) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var scoreTab by rememberSaveable { mutableStateOf("LIVE") }
    var scoreSearch by rememberSaveable { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    suspend fun refresh() {
        loading = true
        error = ""
        try {
            val result = withContext(kotlinx.coroutines.Dispatchers.IO) {
                // Match the web app's SportScore feed: live fixtures for today,
                // plus finished fixtures for today and yesterday in Nigeria time.
                val today = java.time.ZonedDateTime.now(java.time.ZoneId.of("Africa/Lagos")).toLocalDate()
                val requests = listOf(
                    Triple("LIVE", "live", today),
                    Triple("FINISHED", "finished", today),
                    Triple("FINISHED", "finished", today.minusDays(1))
                )
                val failedDates = java.util.concurrent.atomic.AtomicInteger(0)
                val dateResults = kotlinx.coroutines.coroutineScope {
                    requests.map { (group, status, date) -> async {
                        val rows = linkedMapOf<String, NativeSportMatch>()
                        val encodedDate = java.net.URLEncoder.encode(date.toString(), "UTF-8")
                        val url = "https://sportscore.com/api/v1/fixtures/?sport=football&date=$encodedDate&status=$status&limit=200&src=app.bidexbank.com"
                        val connection = (java.net.URL(url).openConnection() as java.net.HttpURLConnection).apply {
                            requestMethod = "GET"
                            connectTimeout = 12000
                            readTimeout = 18000
                            setRequestProperty("Accept", "application/json")
                        }
                        try {
                            val responseCode = connection.responseCode
                            if (responseCode !in 200..299) {
                                failedDates.incrementAndGet()
                            } else {
                                val root = org.json.JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
                                val array = root.optJSONArray("matches")
                                    ?: root.optJSONArray("fixtures")
                                    ?: root.optJSONArray("data")
                                if (array == null) {
                                    failedDates.incrementAndGet()
                                } else for (i in 0 until array.length()) {
                                    val item = array.optJSONObject(i) ?: continue
                                    val statusText = item.optString("status_text").ifBlank { item.optString("status") }
                                    val statusLower = statusText.lowercase()
                                    val detectedGroup = when {
                                        Regex("live|in.?play|playing|\\b1h\\b|\\b2h\\b|1st half|2nd half|half.?time|extra.?time|penalt|minute|\\bht\\b").containsMatchIn(statusLower) -> "LIVE"
                                        Regex("finished|full.?time|\\bft\\b|ended|complete|result").containsMatchIn(statusLower) -> "FINISHED"
                                        else -> group
                                    }
                                    val home = item.optString("home", item.optString("home_team", "Home"))
                                    val away = item.optString("away", item.optString("away_team", "Away"))
                                    val slug = item.optString("slug").ifBlank { "$date-$i-$home-$away" }
                                    if (home.isBlank() || away.isBlank()) continue
                                    rows[slug] = NativeSportMatch(
                                        home = home,
                                        away = away,
                                        homeLogo = item.optString("home_logo"),
                                        awayLogo = item.optString("away_logo"),
                                        homeScore = if (item.isNull("home_score")) "–" else item.optString("home_score"),
                                        awayScore = if (item.isNull("away_score")) "–" else item.optString("away_score"),
                                        status = statusText.ifBlank { if (group == "LIVE") "Live" else "Finished" },
                                        time = item.optString("time"),
                                        group = detectedGroup,
                                        slug = slug,
                                        league = item.optJSONObject("league")?.optString("name")
                                            ?.takeIf { it.isNotBlank() }
                                            ?: item.optString("league_name").ifBlank { "Other competitions" }
                                    )
                                }
                            }
                        } catch (_: Exception) {
                            failedDates.incrementAndGet()
                        } finally {
                            connection.disconnect()
                        }
                        rows
                    } }.awaitAll()
                }
                val collected = linkedMapOf<String, NativeSportMatch>()
                dateResults.forEach { rows -> rows.forEach { (key, match) -> collected[key] = match } }
                if (collected.isEmpty() && failedDates.get() == requests.size) {
                    throw IllegalStateException("SportScore fixtures could not be reached. Please try again.")
                }
                Pair(collected.values.toList(), failedDates.get())
            }
            matches = result.first
            error = if (result.second > 0) "${result.second} fixture dates could not be loaded. Refresh to retry." else ""
        } catch (cause: Throwable) {
            error = cause.message ?: "Unable to load live scores."
        } finally {
            loading = false
        }
    }

    LaunchedEffect(Unit) {
        while (true) {
            refresh()
            delay(30_000)
        }
    }

    Column(Modifier.fillMaxWidth().offset(y = (-16).dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("BETTING", "LIVESCORE").forEach { item ->
                Box(
                    Modifier.weight(1f).clip(RoundedCornerShape(5.dp))
                        .background(if (tab == item) BrandGreen else Soft)
                        .clickable { tab = item }
                        .padding(vertical = 11.dp),
                    contentAlignment = Alignment.Center
                ) { Text(item, color = if (tab == item) Paper else Ink, fontSize = 13.sp, fontWeight = FontWeight.Bold) }
            }
        }
        Spacer(Modifier.height(14.dp))
        if (tab == "BETTING") {
            NativeBettingScreen(profile, onRefresh)
        } else {
            Column(Modifier.offset(y = (-6).dp)) {
            if (selectedMatch != null) {
                val selected = selectedMatch!!
                Text("← BACK TO LIVESCORE", color = Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold,
                    modifier = Modifier.clickable { selectedMatch = null }.padding(vertical = 8.dp))
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    color = Soft
                ) {
                    Column(Modifier.padding(horizontal = 14.dp, vertical = 16.dp)) {
                        Text(selected.status.uppercase(), color = BrandGreen, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.height(14.dp))
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                                if (selected.homeLogo.isNotBlank()) AsyncImage(model = selected.homeLogo, contentDescription = null, modifier = Modifier.size(42.dp))
                                Text(selected.home, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, textAlign = androidx.compose.ui.text.style.TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            }
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Text("${selected.homeScore} : ${selected.awayScore}", color = Ink, fontSize = 27.sp, fontWeight = FontWeight.Bold, fontFamily = JetBrainsMonoFont)
                                Text("FULL SCORE", color = Muted, fontSize = 9.sp, fontWeight = FontWeight.Bold)
                            }
                            Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                                if (selected.awayLogo.isNotBlank()) AsyncImage(model = selected.awayLogo, contentDescription = null, modifier = Modifier.size(42.dp))
                                Text(selected.away, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, textAlign = androidx.compose.ui.text.style.TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            }
                        }
                    }
                }
                Spacer(Modifier.height(14.dp))
                when {
                    detailLoading -> Column(Modifier.fillMaxWidth().padding(vertical = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        CircularProgressIndicator(color = BrandGreen, modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
                        Spacer(Modifier.height(10.dp))
                        Text("LOADING MATCH DETAILS", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    }
                    detailError.isNotBlank() -> Surface(Modifier.fillMaxWidth(), shape = RoundedCornerShape(12.dp), color = Soft) {
                        Column(Modifier.padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(detailError, color = Muted, fontSize = 12.sp, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
                            Text("TRY AGAIN", color = BrandGreen, fontSize = 11.sp, fontWeight = FontWeight.Bold,
                                modifier = Modifier.clickable { detailRetry += 1 }.padding(top = 12.dp))
                        }
                    }
                    else -> {
                        val root = matchDetail
                        val payload = root?.optJSONObject("match") ?: root?.optJSONObject("data") ?: root?.optJSONObject("fixture") ?: root
                        val keyStats = listOf("statistics", "stats").flatMap { key ->
                            val value = payload?.opt(key) ?: root?.opt(key)
                            val rows = mutableListOf<Pair<String, String>>()
                            if (value != null && value != org.json.JSONObject.NULL) flattenNativeSportDetail(value, "", rows)
                            rows.filter { (label, _) -> Regex("corner|yellow[ _-]?cards?|red[ _-]?cards?", RegexOption.IGNORE_CASE).containsMatchIn(label) }
                        }.distinctBy { it.first.lowercase() to it.second }
                        val sections = listOf("statistics", "stats", "events", "timeline", "lineups", "players").mapNotNull { key ->
                            val value = payload?.opt(key) ?: root?.opt(key)
                            if (value == null || value == org.json.JSONObject.NULL) null else {
                                val rows = mutableListOf<Pair<String, String>>()
                                flattenNativeSportDetail(value, "", rows)
                                if (rows.isEmpty()) null else key to rows.take(36)
                            }
                        }
                        if (keyStats.isNotEmpty()) {
                            Column(
                                Modifier.fillMaxWidth().padding(bottom = 12.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Paper)
                                    .border(1.dp, Rule, RoundedCornerShape(12.dp))
                            ) {
                                Text("CARDS & CORNER KICKS", color = Ink, fontSize = 11.sp, fontWeight = FontWeight.Bold,
                                    modifier = Modifier.fillMaxWidth().background(Soft).padding(horizontal = 14.dp, vertical = 12.dp))
                                keyStats.forEachIndexed { index, (label, value) ->
                                    Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 11.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Text(label.substringAfterLast("·").replace("_", " ").replaceFirstChar { it.uppercase() }, color = Muted, fontSize = 12.sp, modifier = Modifier.weight(1f))
                                        Text(value, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, textAlign = androidx.compose.ui.text.style.TextAlign.End, modifier = Modifier.weight(1f))
                                    }
                                    if (index != keyStats.lastIndex) Box(Modifier.fillMaxWidth().padding(horizontal = 14.dp).height(1.dp).background(Rule))
                                }
                            }
                        }
                        if (sections.isEmpty()) {
                            Surface(Modifier.fillMaxWidth(), shape = RoundedCornerShape(12.dp), color = Soft) {
                                Text("Statistics have not been published for this match yet.", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(16.dp))
                            }
                        } else sections.forEach { (section, rows) ->
                            Column(
                                Modifier.fillMaxWidth().padding(bottom = 12.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Paper)
                                    .border(1.dp, Rule, RoundedCornerShape(12.dp))
                            ) {
                                Text(section.replaceFirstChar { it.uppercase() }.replace("_", " "), color = Ink, fontSize = 11.sp, fontWeight = FontWeight.Bold,
                                    modifier = Modifier.fillMaxWidth().background(Soft).padding(horizontal = 14.dp, vertical = 12.dp))
                                rows.forEachIndexed { index, (label, value) ->
                                    Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 11.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Text(label.substringAfterLast("·").replace("_", " ").replaceFirstChar { it.uppercase() }, color = Muted, fontSize = 12.sp, modifier = Modifier.weight(1f))
                                        Text(value, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, textAlign = androidx.compose.ui.text.style.TextAlign.End, modifier = Modifier.weight(1f))
                                    }
                                    if (index != rows.lastIndex) Box(Modifier.fillMaxWidth().padding(horizontal = 14.dp).height(1.dp).background(Rule))
                                }
                            }
                        }
                    }
                }

            } else {
            Spacer(Modifier.height(12.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End, verticalAlignment = Alignment.CenterVertically) {
                Text(if (loading) "REFRESHING SCORES…" else "REFRESH SCORES", color = Ink, fontSize = 11.sp, fontWeight = FontWeight.Bold,
                    modifier = Modifier.clickable(enabled = !loading) { scope.launch { refresh() } }.padding(vertical = 8.dp, horizontal = 4.dp))
            }
            if (loading && matches.isEmpty()) {
                CircularProgressIndicator(color = Ink, modifier = Modifier.align(Alignment.CenterHorizontally))
            } else if (error.isNotBlank() && matches.isEmpty()) {
                Text(error, color = Muted, fontSize = 13.sp)
                Text("TRY AGAIN", color = Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clickable { scope.launch { refresh() } }.padding(vertical = 12.dp))
            } else {
                if (error.isNotBlank() && matches.isNotEmpty()) Text(error, color = Color(0xFFB00020), fontSize = 11.sp, modifier = Modifier.padding(vertical = 4.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("LIVE", "RESULTS").forEach { item ->
                        Box(
                            Modifier.weight(1f).clip(RoundedCornerShape(5.dp))
                                .background(if (scoreTab == item) BrandGreen else Soft)
                                .clickable { scoreTab = item }
                                .padding(vertical = 10.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(item, color = if (scoreTab == item) Paper else Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
                OutlinedTextField(
                    value = scoreSearch,
                    onValueChange = { scoreSearch = it },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    label = { Text("Search team or competition") },
                    shape = RoundedCornerShape(6.dp)
                )
                val visible = matches.filter { match ->
                    match.group == if (scoreTab == "LIVE") "LIVE" else "FINISHED"
                }.filter { match ->
                    val query = scoreSearch.trim()
                    query.isBlank() || match.home.contains(query, true) ||
                        match.away.contains(query, true) || match.league.contains(query, true)
                }
                if (visible.isEmpty()) {
                    Text(if (scoreTab == "LIVE") "No live matches available right now." else "No finished matches available for today or yesterday.",
                        color = Muted, fontSize = 13.sp, modifier = Modifier.padding(vertical = 14.dp))
                }
                visible.groupBy { it.league.ifBlank { "Other competitions" } }
                    .toSortedMap()
                    .forEach { (league, leagueMatches) ->
                        Text(league.uppercase(), color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold,
                            letterSpacing = 1.sp, modifier = Modifier.padding(top = 10.dp, bottom = 4.dp))
                        leagueMatches.forEach { match ->
                            Column(Modifier.fillMaxWidth().offset(y = (-4).dp).clickable { selectedMatch = match }.padding(vertical = 12.dp)) {
                                Text(match.status, color = Muted, fontSize = 11.sp, modifier = Modifier.align(Alignment.CenterHorizontally))
                                Spacer(Modifier.height(10.dp))
                                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                                        if (match.homeLogo.isNotBlank()) AsyncImage(model = match.homeLogo, contentDescription = null, modifier = Modifier.size(34.dp))
                                        Text(match.home, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.Medium, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
                                    }
                                    Text("${match.homeScore} : ${match.awayScore}", color = Ink, fontSize = 18.sp, fontWeight = FontWeight.Bold, fontFamily = JetBrainsMonoFont)
                                    Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                                        if (match.awayLogo.isNotBlank()) AsyncImage(model = match.awayLogo, contentDescription = null, modifier = Modifier.size(34.dp))
                                        Text(match.away, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.Medium, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
                                    }
                                }
                            }
                            Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
                        }
                    }
                if (loading) Text("Updating scores…", color = Muted, fontSize = 10.sp, modifier = Modifier.padding(top = 8.dp))
                Text("SPORTS DATA BY SPORTscore.com", color = BrandGreen, fontSize = 10.sp,
                    modifier = Modifier.clickable { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://sportscore.com"))) }.padding(top = 10.dp))
            }
            }
            }
        }
    }
}

private fun flattenNativeSportDetail(value: Any?, prefix: String, output: MutableList<Pair<String, String>>, depth: Int = 0) {
    if (depth > 5 || output.size >= 100 || value == null || value == org.json.JSONObject.NULL) return
    when (value) {
        is org.json.JSONObject -> {
            val keys = value.keys()
            while (keys.hasNext()) {
                val key = keys.next()
                val child = value.opt(key)
                val label = if (prefix.isBlank()) key else "$prefix · $key"
                if (child is org.json.JSONObject || child is org.json.JSONArray) flattenNativeSportDetail(child, label, output, depth + 1)
                else if (child != null && child != org.json.JSONObject.NULL && child.toString().isNotBlank()) output.add(label to child.toString())
            }
        }
        is org.json.JSONArray -> for (index in 0 until value.length()) flattenNativeSportDetail(value.opt(index), "$prefix ${index + 1}", output, depth + 1)
        else -> if (value.toString().isNotBlank()) output.add(prefix to value.toString())
    }
}

private data class DepositCurrency(val code: String, val name: String, val symbol: String, val rate: Double)



@Composable
private fun NativeTransferScreen(
    profile: BidexProfile,
    beneficiaries: List<BidexBeneficiary>,
    onRefresh: (BidexDashboard) -> Unit,
    initialTab: String = ""
) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var tab by rememberSaveable(initialTab) { mutableStateOf(if (initialTab.substringBefore("#").equals("BIDEX USER", true) || initialTab.substringBefore("#").equals("INTERNAL", true)) "INTERNAL" else "BANK") }
    LaunchedEffect(initialTab) {
        tab = if (initialTab.substringBefore("#").equals("BIDEX USER", true) || initialTab.substringBefore("#").equals("INTERNAL", true)) "INTERNAL" else "BANK"
    }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var succeeded by remember { mutableStateOf(false) }
    var beneficiaryToDelete by remember { mutableStateOf<BidexBeneficiary?>(null) }
    var deletingBeneficiary by remember { mutableStateOf(false) }

    // Existing BIDEX-to-BIDEX transfer fields and authorization are retained.
    var recipientEmail by rememberSaveable { mutableStateOf("") }
    var internalAmount by rememberSaveable { mutableStateOf("") }
    var note by rememberSaveable { mutableStateOf("") }
    var internalPin by rememberSaveable { mutableStateOf("") }
    var saveRecipient by rememberSaveable { mutableStateOf(false) }
    var recipientLabel by rememberSaveable { mutableStateOf("") }
    var savedRecipients by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }

    // Global bank payout state.
    var currencies by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var selectedCurrency by rememberSaveable { mutableStateOf("USD") }
    var paymentMethod by rememberSaveable { mutableStateOf("card") }
    LaunchedEffect(selectedCurrency) {
        paymentMethod = if (selectedCurrency == "USD" || selectedCurrency == "ZAR") "card" else "bank"
    }
    var currencyMenu by remember { mutableStateOf(false) }
    var bankMenu by remember { mutableStateOf(false) }
    var country by rememberSaveable { mutableStateOf("United States") }
    var countryCode by rememberSaveable { mutableStateOf("US") }
    var accountName by rememberSaveable { mutableStateOf("") }
    var accountNumber by rememberSaveable { mutableStateOf("") }
    var bankName by rememberSaveable { mutableStateOf("") }
    var bankCode by rememberSaveable { mutableStateOf("") }
    var swiftCode by rememberSaveable { mutableStateOf("") }
    var routingNumber by rememberSaveable { mutableStateOf("") }
    var payoutAmount by rememberSaveable { mutableStateOf("") }
    var payoutPin by rememberSaveable { mutableStateOf("") }
    var saveBeneficiary by rememberSaveable { mutableStateOf(false) }
    var beneficiaryLabel by rememberSaveable { mutableStateOf("") }
    var payoutRate by remember { mutableStateOf(0.0) }
    var banks by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var banksLoading by remember { mutableStateOf(false) }
    var currenciesLoading by remember { mutableStateOf(true) }
    var currencyRetry by remember { mutableStateOf(0) }
    var verifiedAccountName by remember { mutableStateOf("") }
    var verifyingAccount by remember { mutableStateOf(false) }

    val bankCountryByCurrency = mapOf(
        "NGN" to "NG", "GHS" to "GH", "KES" to "KE", "UGX" to "UG",
        "TZS" to "TZ", "RWF" to "RW", "ZAR" to "ZA", "ZMW" to "ZM",
        "MWK" to "MW", "XAF" to "CM", "XOF" to "SN", "EGP" to "EG",
        "MAD" to "MA", "SLL" to "SL", "ETB" to "ET", "CDF" to "CD",
        "GNF" to "GN", "MZN" to "MZ"
    )
    val selectedCurrencyRow = currencies.firstOrNull { it.optString("code").equals(selectedCurrency, true) }
    val isNgn = selectedCurrency == "NGN"
    val configuredBankCountry = bankCountryByCurrency[selectedCurrency].orEmpty()
    val bankCountryCode = if (configuredBankCountry.isNotBlank()) {
        countryCode.trim().uppercase().ifBlank { configuredBankCountry }
    } else ""
    val enteredAmount = payoutAmount.toDoubleOrNull() ?: 0.0
    val validPayoutAmount = enteredAmount.isFinite() && enteredAmount > 0
    val debitUsd = if (isNgn && payoutRate > 0) enteredAmount / payoutRate else enteredAmount
    val recipientAmount = if (isNgn) enteredAmount else enteredAmount * payoutRate
    val availableCurrency = selectedCurrencyRow?.optBoolean("withdraw_enabled", true) != false

    suspend fun refreshDashboard() {
        runCatching { SupabaseRepository.loadDashboard() }
            .onSuccess(onRefresh)
            .onFailure { cause ->
                message = cause.message ?: "Your account could not be refreshed."
                succeeded = false
            }
    }
    suspend fun refreshSavedRecipients() {
        runCatching { SupabaseRepository.listNativeRecipients() }.onSuccess { result ->
            val rows = result.optJSONArray("result")
            savedRecipients = if (rows == null) emptyList() else
                (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
        }
    }

    LaunchedEffect(Unit) {
        refreshSavedRecipients()
    }

    LaunchedEffect(currencyRetry) {
        currenciesLoading = true
        runCatching { SupabaseRepository.loadPayoutCurrencies() }
            .onSuccess { rows ->
                val currencyOrder = listOf("USD", "EUR", "GBP", "NGN")
                currencies = rows.sortedBy { row ->
                    val index = currencyOrder.indexOf(row.optString("code").uppercase())
                    if (index < 0) 99 else index
                }
                if (currencies.none { it.optString("code").equals(selectedCurrency, true) }) {
                    val firstCode = rows.firstOrNull()?.optString("code")?.uppercase().orEmpty()
                    selectedCurrency = firstCode
                    when (firstCode) {
                        "NGN" -> { country = "Nigeria"; countryCode = "NG" }
                        "GHS" -> { country = "Ghana"; countryCode = "GH" }
                        "KES" -> { country = "Kenya"; countryCode = "KE" }
                        "UGX" -> { country = "Uganda"; countryCode = "UG" }
                        "TZS" -> { country = "Tanzania"; countryCode = "TZ" }
                        "RWF" -> { country = "Rwanda"; countryCode = "RW" }
                        "ZAR" -> { country = "South Africa"; countryCode = "ZA" }
                        "XOF" -> { country = "Senegal"; countryCode = "SN" }
                        "XAF" -> { country = "Cameroon"; countryCode = "CM" }
                    }
                }
            }
            .onFailure {
                message = it.message ?: "Unable to load withdrawal currencies."
                succeeded = false
            }
        currenciesLoading = false
    }

    LaunchedEffect(selectedCurrency, currencies) {
        if (selectedCurrency.isBlank()) return@LaunchedEffect
        val row = currencies.firstOrNull { it.optString("code").equals(selectedCurrency, true) }
        val adminRate = row?.optDouble("withdraw_rate", 0.0) ?: 0.0
        if (selectedCurrency == "NGN") {
            payoutRate = adminRate
        } else {
            runCatching { SupabaseRepository.loadNativePayoutRate(selectedCurrency) }
                .onSuccess { response ->
                    payoutRate = response.optDouble("rate", adminRate).takeIf { it > 0 } ?: adminRate
                }
                .onFailure { payoutRate = adminRate }
        }
    }

    LaunchedEffect(bankCountryCode) {
        if (bankCountryCode.isBlank()) {
            banks = emptyList()
            return@LaunchedEffect
        }
        banksLoading = true
        runCatching { SupabaseRepository.loadNativePayoutBanks(bankCountryCode) }
            .onSuccess { response ->
                val rows = response.optJSONArray("banks")
                banks = if (rows == null) emptyList() else
                    (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
            }
            .onFailure { banks = emptyList() }
        banksLoading = false
    }

    LaunchedEffect(isNgn, accountNumber, bankCode) {
        verifiedAccountName = ""
        if (!isNgn || !accountNumber.matches(Regex("[0-9]{10}")) || bankCode.isBlank()) {
            verifyingAccount = false
            return@LaunchedEffect
        }
        // Bind verification to the exact account/bank pair that initiated it.
        val requestedAccount = accountNumber
        val requestedBank = bankCode
        verifyingAccount = true
        runCatching { SupabaseRepository.resolveNativeNgnAccount(requestedAccount, requestedBank) }
            .onSuccess { response ->
                if (accountNumber == requestedAccount && bankCode == requestedBank &&
                    response.optBoolean("ok") && response.optString("accountNumber") == requestedAccount) {
                    verifiedAccountName = response.optString("accountName")
                    accountName = verifiedAccountName
                } else {
                    verifiedAccountName = ""
                }
            }
            .onFailure { verifiedAccountName = "" }
        if (accountNumber == requestedAccount && bankCode == requestedBank) verifyingAccount = false
    }

    fun makeMeta(): org.json.JSONObject {
        val resolvedName = if (isNgn) verifiedAccountName else accountName.trim()
        val selectedBank = banks.firstOrNull { it.optString("code") == bankCode }
        return org.json.JSONObject()
            .put("account_name", resolvedName)
            .put("account_number", accountNumber.trim())
            .put("bank_name", selectedBank?.optString("name").takeUnless { it.isNullOrBlank() } ?: bankName.trim())
            .put("bank_code", bankCode.ifBlank { swiftCode.ifBlank { bankName.trim() } })
            .put("swift_code", swiftCode.trim())
            .put("routing_number", routingNumber.trim())
            .put("country", country.trim())
            .put("country_code", bankCountryCode.ifBlank { countryCode.trim().uppercase() })
            .put("payout_currency", selectedCurrency)
            .put("payout_amount", recipientAmount)
            .put("payout_rate", payoutRate)
    }

    fun makeBeneficiary(): org.json.JSONObject {
        val meta = makeMeta()
        return org.json.JSONObject()
            .put("label", beneficiaryLabel.trim().ifBlank { meta.optString("account_name") })
            .put("account_name", meta.optString("account_name"))
            .put("account_number", meta.optString("account_number"))
            .put("bank_name", meta.optString("bank_name"))
            .put("bank_code", meta.optString("bank_code"))
            .put("swift_code", meta.optString("swift_code"))
            .put("routing_number", meta.optString("routing_number"))
            .put("country", meta.optString("country"))
            .put("currency", selectedCurrency)
    }

    suspend fun finishPayout(response: org.json.JSONObject, biometric: Boolean) {
        val payout = response.optJSONObject("payout")
        val payoutOk = payout?.optBoolean("ok", false) == true
        val payoutError = payout?.optString("error").orEmpty()
        val txId = response.optString("transactionId")
        var beneficiarySaveFailed = false
        if (saveBeneficiary && (payoutOk || txId.isNotBlank())) {
            runCatching { SupabaseRepository.saveNativeBeneficiary(makeBeneficiary()) }
                .onFailure { beneficiarySaveFailed = true }
        }
        refreshDashboard()
        payoutAmount = ""
        payoutPin = ""
        succeeded = payoutOk
        message = when {
            payoutOk -> "Bank payout submitted successfully. Reference: " + payout?.optString("reference").orEmpty()
            txId.isNotBlank() -> "Your balance was debited and the payout is pending review. " + payoutError
            else -> "Payout status could not be confirmed. Contact BIDEX support before retrying."
        }
        if (beneficiarySaveFailed) message += " Beneficiary saving failed; save it again from Transfers."
    }

    Column(verticalArrangement = Arrangement.spacedBy(13.dp)) {
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(5.dp)).background(Soft).padding(3.dp)) {
            listOf("BANK" to "BANK TRANSFER", "INTERNAL" to "BIDEX USER").forEach { (value, label) ->
                Box(
                    Modifier.weight(1f).clip(RoundedCornerShape(4.dp))
                        .background(if (tab == value) BrandGreen else Color.Transparent)
                        .clickable { tab = value; message = ""; succeeded = false }
                        .padding(vertical = 10.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(label, color = if (tab == value) Paper else Ink, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
        }

        if (tab == "INTERNAL") {
            Text("BIDEX-TO-BIDEX TRANSFER", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            Text("Available balance: " + NumberFormat.getCurrencyInstance(Locale.US).format(profile.balance),
                color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
            OutlinedTextField(
                value = recipientEmail, onValueChange = { recipientEmail = it.trim() },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                label = { Text("Recipient's BIDEX email") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                shape = RoundedCornerShape(5.dp)
            )
            OutlinedTextField(
                value = internalAmount, onValueChange = { internalAmount = it.filter { ch -> ch.isDigit() || ch == '.' }.take(14) },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                label = { Text("Amount (USD)") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                shape = RoundedCornerShape(5.dp)
            )
            OutlinedTextField(
                value = note, onValueChange = { note = it.take(120) },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                label = { Text("Note (optional)") }, shape = RoundedCornerShape(5.dp)
            )
            Row(verticalAlignment = Alignment.CenterVertically) {
                Checkbox(checked = saveRecipient, onCheckedChange = { saveRecipient = it })
                Text("Save this user for next time", color = Ink, fontSize = 12.sp)
            }
            if (saveRecipient) {
                OutlinedTextField(value = recipientLabel, onValueChange = { recipientLabel = it.take(80) },
                    modifier = Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text("Nickname (optional)") }, shape = RoundedCornerShape(5.dp))
            }
            if (savedRecipients.isNotEmpty()) {
                Text("SAVED USERS", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                savedRecipients.forEach { saved ->
                    Row(Modifier.fillMaxWidth().border(1.dp, Rule, RoundedCornerShape(5.dp)).padding(9.dp),
                        verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f).clickable { recipientEmail = saved.optString("recipient_email") }) {
                            Text(saved.optString("label").ifBlank { saved.optString("recipient_email") }, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                            Text(saved.optString("recipient_email"), color = Muted, fontSize = 10.sp)
                        }
                        Text("REMOVE", color = Color(0xFFB00020), fontSize = 10.sp, fontWeight = FontWeight.Bold,
                            modifier = Modifier.clickable {
                                scope.launch {
                                    runCatching { SupabaseRepository.deleteNativeRecipient(saved.optString("id")) }
                                        .onSuccess { refreshSavedRecipients() }
                                        .onFailure { message = it.message ?: "Could not remove saved user." }
                                }
                            }.padding(6.dp))
                    }
                }
            }
            OutlinedTextField(
                value = internalPin, onValueChange = { internalPin = it.filter(Char::isDigit).take(4) },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                label = { Text("4-digit transaction PIN") },
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                shape = RoundedCornerShape(5.dp)
            )
            Button(
                onClick = {
                    val amount = internalAmount.toDoubleOrNull()
                    message = when {
                        !recipientEmail.trim().matches(Regex("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) -> "Enter a valid recipient's BIDEX email."
                        recipientEmail.trim().equals(profile.email.trim(), true) -> "You cannot transfer money to your own account."
                        amount == null || !amount.isFinite() || amount <= 0 || kotlin.math.round(amount * 100.0) / 100.0 != amount -> "Enter a valid USD amount (up to 2 decimal places)."
                        amount > profile.balance -> "Insufficient USD balance."
                        !internalPin.matches(Regex("[0-9]{4}")) -> "Enter your 4-digit transaction PIN."
                        else -> ""
                    }
                    succeeded = false
                    if (message.isBlank() && !busy) {
                        busy = true
                        scope.launch {
                            runCatching { SupabaseRepository.internalTransfer(recipientEmail, amount!!, internalPin, note, saveRecipient, recipientLabel) }
                                .onSuccess {
                                    refreshDashboard()
                                    if (saveRecipient) refreshSavedRecipients()
                                    recipientEmail = ""; internalAmount = ""; note = ""; internalPin = ""
                                    saveRecipient = false; recipientLabel = ""
                                    message = "Transfer completed successfully."; succeeded = true
                                }
                                .onFailure { message = it.message ?: "Transfer outcome could not be confirmed. Refresh history before retrying."; runCatching { refreshDashboard() }; succeeded = false }
                            busy = false
                        }
                    }
                },
                enabled = !busy, modifier = Modifier.fillMaxWidth().height(46.dp),
                shape = RoundedCornerShape(5.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
            ) {
                if (busy) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Paper, strokeWidth = 2.dp)
                else Text("SEND MONEY", fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
            Button(
                onClick = {
                    val amount = internalAmount.toDoubleOrNull()
                    message = when {
                        !recipientEmail.trim().matches(Regex("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) -> "Enter a valid recipient's BIDEX email."
                        recipientEmail.trim().equals(profile.email.trim(), true) -> "You cannot transfer money to your own account."
                        amount == null || !amount.isFinite() || amount <= 0 || kotlin.math.round(amount * 100.0) / 100.0 != amount -> "Enter a valid USD amount (up to 2 decimal places)."
                        amount > profile.balance -> "Insufficient USD balance."
                        !profile.biometricsEnabled -> "Enable biometric authorization in Security first."
                        else -> ""
                    }
                    succeeded = false
                    if (message.isBlank() && !busy) {
                        val activity = context.findBidexActivity()
                        if (activity == null) message = "Native biometric prompt is unavailable."
                        else {
                            busy = true
                            scope.launch {
                                runCatching { SupabaseRepository.internalTransferBiometric(activity, recipientEmail, amount!!, note, saveRecipient, recipientLabel) }
                                    .onSuccess {
                                        refreshDashboard()
                                        if (saveRecipient) refreshSavedRecipients()
                                        recipientEmail = ""; internalAmount = ""; note = ""
                                        saveRecipient = false; recipientLabel = ""
                                        message = "Transfer completed successfully."; succeeded = true
                                    }
                                    .onFailure { message = it.message ?: "Biometric transfer outcome could not be confirmed. Refresh history before retrying."; runCatching { refreshDashboard() }; succeeded = false }
                                busy = false
                            }
                        }
                    }
                },
                enabled = !busy, modifier = Modifier.fillMaxWidth().height(46.dp),
                shape = RoundedCornerShape(5.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF333333), contentColor = Paper)
            ) { Text("AUTHORIZE WITH BIOMETRICS", fontSize = 13.sp, fontWeight = FontWeight.Bold) }
        } else {
            Text("GLOBAL BANK PAYOUT", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            Text("Available USD balance: " + NumberFormat.getCurrencyInstance(Locale.US).format(profile.balance),
                color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            if (currencies.isEmpty() && !currenciesLoading) {
                Text("Withdrawal currencies could not be loaded.", color = Color(0xFFB00020), fontSize = 12.sp)
                Button(onClick = { message = ""; currenciesLoading = true; currencyRetry++ },
                    enabled = !busy, modifier = Modifier.fillMaxWidth().height(40.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Soft, contentColor = Ink)) {
                    Text("RETRY WITHDRAWAL CURRENCIES", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }

            Box {
                OutlinedTextField(
                    value = selectedCurrency,
                    onValueChange = {},
                    readOnly = true,
                    modifier = Modifier.fillMaxWidth().clickable { currencyMenu = true },
                    label = { Text("Recipient currency") },
                    trailingIcon = { Text("⌄", modifier = Modifier.clickable { currencyMenu = true }.padding(8.dp)) },
                    shape = RoundedCornerShape(5.dp)
                )
                DropdownMenu(expanded = currencyMenu, onDismissRequest = { currencyMenu = false }) {
                    currencies.forEach { row ->
                        DropdownMenuItem(
                            text = { Text(row.optString("code") + " — " + row.optString("name")) },
                            onClick = {
                                selectedCurrency = row.optString("code").uppercase()
                                currencyMenu = false
                                bankCode = ""; bankName = ""; verifiedAccountName = ""; payoutAmount = ""
                                val defaults = mapOf(
                                    "NGN" to ("Nigeria" to "NG"), "GHS" to ("Ghana" to "GH"),
                                    "KES" to ("Kenya" to "KE"), "UGX" to ("Uganda" to "UG"),
                                    "TZS" to ("Tanzania" to "TZ"), "RWF" to ("Rwanda" to "RW"),
                                    "ZAR" to ("South Africa" to "ZA"), "ZMW" to ("Zambia" to "ZM"),
                                    "MWK" to ("Malawi" to "MW"), "XAF" to ("Cameroon" to "CM"),
                                    "XOF" to ("Senegal" to "SN"), "EGP" to ("Egypt" to "EG"),
                                    "MAD" to ("Morocco" to "MA"), "SLL" to ("Sierra Leone" to "SL"),
                                    "ETB" to ("Ethiopia" to "ET"), "CDF" to ("Democratic Republic of the Congo" to "CD"),
                                    "GNF" to ("Guinea" to "GN"), "MZN" to ("Mozambique" to "MZ"),
                                    "USD" to ("United States" to "US"), "GBP" to ("United Kingdom" to "GB"),
                                    "EUR" to ("Germany" to "DE"), "CAD" to ("Canada" to "CA"),
                                    "BRL" to ("Brazil" to "BR"), "MXN" to ("Mexico" to "MX"), "COP" to ("Colombia" to "CO")
                                )
                                defaults[selectedCurrency]?.let { (name, code) -> country = name; countryCode = code }
                            }
                        )
                    }
                }
            }
            OutlinedTextField(
                value = accountNumber, onValueChange = {
                    accountNumber = if (isNgn) it.filter(Char::isDigit).take(10) else it.take(80)
                    if (isNgn) { accountName = ""; verifiedAccountName = "" }
                },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                label = { Text("Account number / IBAN") }, shape = RoundedCornerShape(5.dp)
            )
            if (bankCountryCode.isNotBlank() && banks.isNotEmpty()) {
                Box {
                    OutlinedTextField(
                        value = banks.firstOrNull { it.optString("code") == bankCode }?.optString("name").orEmpty(),
                        onValueChange = {}, readOnly = true, modifier = Modifier.fillMaxWidth().clickable { bankMenu = !bankMenu },
                        label = { Text(if (banksLoading) "Loading banks…" else "Bank") },
                        trailingIcon = { Text("⌄", modifier = Modifier.clickable { bankMenu = !bankMenu }.padding(8.dp)) },
                        shape = RoundedCornerShape(5.dp)
                    )
                    DropdownMenu(expanded = bankMenu, onDismissRequest = { bankMenu = false }) {
                        banks.forEach { bank ->
                            DropdownMenuItem(text = { Text(bank.optString("name")) }, onClick = {
                                bankCode = bank.optString("code"); bankName = bank.optString("name"); bankMenu = false
                            })
                        }
                    }
                }
            } else {
                OutlinedTextField(value = bankName, onValueChange = { bankName = it }, modifier = Modifier.fillMaxWidth(),
                    singleLine = true, label = { Text("Bank name") }, shape = RoundedCornerShape(5.dp))
                if (bankCountryCode.isNotBlank()) {
                    OutlinedTextField(value = bankCode, onValueChange = { bankCode = it.take(30) }, modifier = Modifier.fillMaxWidth(),
                        singleLine = true, label = { Text("Bank code") }, shape = RoundedCornerShape(5.dp))
                }
                OutlinedTextField(value = swiftCode, onValueChange = { swiftCode = it.take(24).uppercase() }, modifier = Modifier.fillMaxWidth(),
                    singleLine = true, label = { Text("SWIFT / BIC code") }, shape = RoundedCornerShape(5.dp))
                if (selectedCurrency == "USD" || selectedCurrency == "GBP") {
                    OutlinedTextField(value = routingNumber, onValueChange = { routingNumber = it.take(30) }, modifier = Modifier.fillMaxWidth(),
                        singleLine = true, label = { Text("Routing / sort code (if required)") }, shape = RoundedCornerShape(5.dp))
                }
            }
            if (isNgn) {
                Text(
                    when {
                        verifyingAccount -> "Verifying account…"
                        verifiedAccountName.isNotBlank() -> "Verified: $verifiedAccountName"
                        accountNumber.length == 10 && bankCode.isNotBlank() -> "Account verification failed. Check the details."
                        else -> "Enter a 10-digit account number and select the bank."
                    },
                    color = if (verifiedAccountName.isNotBlank()) BrandGreen else Muted,
                    fontSize = 12.sp
                )
            } else {
                OutlinedTextField(value = accountName, onValueChange = { accountName = it }, modifier = Modifier.fillMaxWidth(),
                    singleLine = true, label = { Text("Account holder name") }, shape = RoundedCornerShape(5.dp))
                OutlinedTextField(value = country, onValueChange = { country = it }, modifier = Modifier.fillMaxWidth(),
                    singleLine = true, label = { Text("Recipient country") }, shape = RoundedCornerShape(5.dp))
                OutlinedTextField(value = countryCode, onValueChange = { countryCode = it.take(2).uppercase() }, modifier = Modifier.fillMaxWidth(),
                    singleLine = true, label = { Text("Country code") }, shape = RoundedCornerShape(5.dp))
            }
            OutlinedTextField(
                value = payoutAmount, onValueChange = { payoutAmount = it.filter { ch -> ch.isDigit() || ch == '.' }.take(14) },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                label = { Text(if (isNgn) "Amount (NGN)" else "Amount (USD)") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                shape = RoundedCornerShape(5.dp)
            )
            Text(
                if (payoutRate > 0 && validPayoutAmount) {
                    "Recipient gets " + String.format(Locale.US, "%.2f %s", recipientAmount, selectedCurrency) +
                        " at " + String.format(Locale.US, "%.4f", payoutRate) + " per $1"
                } else "Withdrawal rate unavailable — try again later.",
                color = Muted, fontSize = 12.sp
            )
            OutlinedTextField(value = beneficiaryLabel, onValueChange = { beneficiaryLabel = it.take(80) },
                modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("Save account nickname (optional)") }, shape = RoundedCornerShape(5.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Checkbox(checked = saveBeneficiary, onCheckedChange = { saveBeneficiary = it })
                Text("Save this bank account for next time", color = Ink, fontSize = 12.sp)
            }
            if (beneficiaries.isNotEmpty()) {
                Text("SAVED ACCOUNTS", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                beneficiaries.forEach { saved ->
                    Row(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(5.dp))
                            .border(1.dp, Rule, RoundedCornerShape(5.dp)).padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(Modifier.weight(1f).clickable {
                            accountName = saved.accountName; accountNumber = saved.accountNumber
                            bankName = saved.bankName; bankCode = saved.bankCode.orEmpty()
                            swiftCode = saved.swiftCode.orEmpty(); routingNumber = saved.routingNumber.orEmpty()
                            country = saved.country.orEmpty(); selectedCurrency = saved.currency
                            countryCode = when (saved.currency) {
                                "NGN" -> "NG"; "GHS" -> "GH"; "KES" -> "KE"; "UGX" -> "UG"
                                "TZS" -> "TZ"; "RWF" -> "RW"; "ZAR" -> "ZA"; "ZMW" -> "ZM"
                                "MWK" -> "MW"; "XAF" -> "CM"; "XOF" -> "SN"; "EGP" -> "EG"
                                "MAD" -> "MA"; "SLL" -> "SL"; "ETB" -> "ET"; "CDF" -> "CD"
                                "GNF" -> "GN"; "MZN" -> "MZ"; "USD" -> "US"; "GBP" -> "GB"
                                "EUR" -> "DE"; "CAD" -> "CA"; "BRL" -> "BR"; "MXN" -> "MX"; "COP" -> "CO"
                                else -> countryCode
                            }
                        }) {
                            Text(saved.label.ifBlank { saved.accountName }, color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                            Text(saved.bankName + " · " + saved.accountNumber + " · " + saved.currency, color = Muted, fontSize = 11.sp)
                        }
                        TextButton(
                            onClick = { beneficiaryToDelete = saved },
                            enabled = !busy && !deletingBeneficiary
                        ) {
                            Text("REMOVE", fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
            OutlinedTextField(value = payoutPin, onValueChange = { payoutPin = it.filter(Char::isDigit).take(4) },
                modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("4-digit transaction PIN") },
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword), shape = RoundedCornerShape(5.dp))
            Button(
                onClick = {
                    val validBank = if (bankCountryCode.isNotBlank()) bankCode.isNotBlank() else bankName.isNotBlank() && (swiftCode.isNotBlank() || bankCode.isNotBlank())
                    message = when {
                        selectedCurrency.isBlank() || !availableCurrency -> "No withdrawal currency is available."
                        payoutRate <= 0 -> "The withdrawal rate is unavailable."
                        accountNumber.isBlank() || country.isBlank() -> "Complete the recipient's bank details."
                        isNgn && verifiedAccountName.isBlank() -> "Verify the Nigerian bank account before continuing."
                        !isNgn && accountName.isBlank() -> "Enter the account holder name."
                        !validBank -> "Enter the bank details."
                        !validPayoutAmount || debitUsd <= 0 -> "Enter a valid payout amount."
                        enteredAmount * 100.0 != kotlin.math.round(enteredAmount * 100.0) -> "Payout amounts must have no more than 2 decimal places."
                        bankCountryCode.isNotBlank() && !bankCountryCode.matches(Regex("[A-Z]{2}")) -> "Select a valid recipient bank country."
                        debitUsd > profile.balance -> "Insufficient USD balance."
                        !payoutPin.matches(Regex("[0-9]{4}")) -> "Enter your 4-digit transaction PIN."
                        else -> ""
                    }
                    succeeded = false
                    if (message.isBlank() && !busy) {
                        busy = true
                        scope.launch {
                            val meta = makeMeta()
                            runCatching {
                                SupabaseRepository.submitBankPayout(debitUsd, payoutPin, meta, saveBeneficiary, makeBeneficiary())
                            }.onSuccess { finishPayout(it, false) }
                                .onFailure { message = it.message ?: "Payout outcome could not be confirmed. Refresh history and contact BIDEX support before retrying."; runCatching { refreshDashboard() }; succeeded = false }
                            busy = false
                        }
                    }
                },
                enabled = !busy && !currenciesLoading, modifier = Modifier.fillMaxWidth().height(46.dp),
                shape = RoundedCornerShape(5.dp), colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
            ) {
                if (busy) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Paper, strokeWidth = 2.dp)
                else Text("SEND TO BANK", fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
            Button(
                onClick = {
                    val validBank = if (bankCountryCode.isNotBlank()) bankCode.isNotBlank() else bankName.isNotBlank() && (swiftCode.isNotBlank() || bankCode.isNotBlank())
                    message = when {
                        selectedCurrency.isBlank() || !availableCurrency -> "No withdrawal currency is available."
                        payoutRate <= 0 -> "The withdrawal rate is unavailable."
                        accountNumber.isBlank() || country.isBlank() -> "Complete the recipient's bank details."
                        isNgn && verifiedAccountName.isBlank() -> "Verify the Nigerian bank account before continuing."
                        !isNgn && accountName.isBlank() -> "Enter the account holder name."
                        !validBank -> "Enter the bank details."
                        !validPayoutAmount || debitUsd <= 0 -> "Enter a valid payout amount."
                        enteredAmount * 100.0 != kotlin.math.round(enteredAmount * 100.0) -> "Payout amounts must have no more than 2 decimal places."
                        bankCountryCode.isNotBlank() && !bankCountryCode.matches(Regex("[A-Z]{2}")) -> "Select a valid recipient bank country."
                        debitUsd > profile.balance -> "Insufficient USD balance."
                        !profile.biometricsEnabled -> "Enable biometric authorization in Security first."
                        else -> ""
                    }
                    succeeded = false
                    if (message.isBlank() && !busy) {
                        val activity = context.findBidexActivity()
                        if (activity == null) message = "Native biometric prompt is unavailable."
                        else {
                            busy = true
                            scope.launch {
                                runCatching { SupabaseRepository.submitBankPayoutBiometric(activity, debitUsd, makeMeta()) }
                                    .onSuccess { finishPayout(it, true) }
                                    .onFailure { message = it.message ?: "Biometric payout outcome could not be confirmed. Refresh history and contact BIDEX support before retrying."; runCatching { refreshDashboard() }; succeeded = false }
                                busy = false
                            }
                        }
                    }
                },
                enabled = !busy && !currenciesLoading, modifier = Modifier.fillMaxWidth().height(46.dp),
                shape = RoundedCornerShape(5.dp), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF333333), contentColor = Paper)
            ) { Text("AUTHORIZE WITH BIOMETRICS", fontSize = 13.sp, fontWeight = FontWeight.Bold) }
        }
        if (message.isNotBlank()) {
            Text(message, color = if (succeeded) Ink else Color(0xFFB00020), fontSize = 12.sp)
        }
        if (currenciesLoading || busy) {
            CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Ink, strokeWidth = 2.dp)
        }
        beneficiaryToDelete?.let { selected ->
            AlertDialog(
                onDismissRequest = { if (!deletingBeneficiary) beneficiaryToDelete = null },
                title = { Text("Remove saved account?") },
                text = { Text("This removes the saved bank details only. It does not affect completed or pending transfers.") },
                confirmButton = {
                    TextButton(
                        onClick = {
                            if (!deletingBeneficiary) {
                                deletingBeneficiary = true
                                scope.launch {
                                    runCatching { SupabaseRepository.deleteNativeBeneficiary(selected.id) }
                                        .onSuccess {
                                            beneficiaryToDelete = null
                                            message = "Saved bank account removed."
                                            succeeded = true
                                            refreshDashboard()
                                        }
                                        .onFailure {
                                            message = it.message ?: "Could not remove this saved account."
                                            succeeded = false
                                        }
                                    deletingBeneficiary = false
                                }
                            }
                        },
                        enabled = !deletingBeneficiary
                    ) { Text(if (deletingBeneficiary) "REMOVING…" else "REMOVE") }
                },
                dismissButton = {
                    TextButton(
                        onClick = { beneficiaryToDelete = null },
                        enabled = !deletingBeneficiary
                    ) { Text("CANCEL") }
                }
            )
        }
    }
}

@Composable
private fun NativeMarketplaceScreen(
    profile: BidexProfile,
    socialOrders: List<BidexSocialOrder>,
    onRefresh: (BidexDashboard) -> Unit,
    initialTab: String = ""
) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var tab by rememberSaveable(initialTab) { mutableStateOf(if (initialTab.substringBefore("#").equals("VIRTUAL NUMBER", true) || initialTab.substringBefore("#").equals("SMS", true)) "SMS" else "SOCIAL") }
    LaunchedEffect(initialTab) {
        tab = if (initialTab.substringBefore("#").equals("VIRTUAL NUMBER", true) || initialTab.substringBefore("#").equals("SMS", true)) "SMS" else "SOCIAL"
    }
    var services by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var socialLogs by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var smsOrders by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var serviceName by rememberSaveable { mutableStateOf("") }
    var selectedLogId by rememberSaveable { mutableStateOf("") }
    var smsPrice by remember { mutableStateOf(0.0) }
    var smsPriceLoading by remember { mutableStateOf(false) }
    var servicesLoading by remember { mutableStateOf(true) }
    var catalogueLoading by remember { mutableStateOf(true) }
    var serviceMenu by remember { mutableStateOf(false) }
    var logMenu by remember { mutableStateOf(false) }
    var pin by rememberSaveable { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var catalogueError by remember { mutableStateOf("") }
    var success by remember { mutableStateOf(false) }
    var deliveredCredentials by remember { mutableStateOf<List<String>>(emptyList()) }

    fun array(result: org.json.JSONObject, key: String): List<org.json.JSONObject> {
        val rows = result.optJSONArray(key) ?: return emptyList()
        return (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
    }
    val selectedLog = socialLogs.firstOrNull { it.optString("id") == selectedLogId }
    val nowMillis = System.currentTimeMillis()
    val activeSms = smsOrders.firstOrNull { order ->
        val createdAt = runCatching { java.time.Instant.parse(order.optString("created_at")).toEpochMilli() }.getOrDefault(0L)
        val endsAt = order.optString("ends_at")
        val notExpired = endsAt.isBlank() || runCatching { java.time.Instant.parse(endsAt).toEpochMilli() > nowMillis }.getOrDefault(true)
        order.optString("state") == "active" && !order.optBoolean("refunded") &&
            order.optString("code").isBlank() && nowMillis - createdAt <= 15 * 60 * 1000 && notExpired
    }

    suspend fun refreshSmsOrders() {
        smsOrders = SupabaseRepository.loadSmsOrders()
    }
    suspend fun refreshDashboard() {
        runCatching { SupabaseRepository.loadDashboard() }.onSuccess(onRefresh)
    }

    suspend fun loadMarketplaceCatalogues() {
        servicesLoading = true
        catalogueLoading = true
        message = ""
        val catalogueErrors = mutableListOf<String>()
        try {
            val smsResult = SupabaseRepository.callNativeApi("marketplace.sms.services")
            services = array(smsResult, "services")
            if (serviceName.isNotBlank() && services.none { it.optString("name").equals(serviceName, true) }) {
                serviceName = ""
            }
        } catch (cause: Throwable) {
            catalogueErrors += "SMS services: " + (cause.message ?: "unavailable")
        } finally {
            servicesLoading = false
        }
        try {
            val socialResult = SupabaseRepository.callNativeApi("marketplace.social.catalogue")
            // The Web app applies catalogue removals on the server.
            // Do not hide additional entries in the native client.
            socialLogs = array(socialResult, "logs")
            if (selectedLogId.isNotBlank() && socialLogs.none { it.optString("id") == selectedLogId }) {
                selectedLogId = ""
            }
            if (socialResult.optString("catalogueError").isNotBlank()) catalogueErrors += socialResult.optString("catalogueError")
        } catch (cause: Throwable) {
            catalogueErrors += "Social catalogue: " + (cause.message ?: "unavailable")
        } finally {
            catalogueLoading = false
        }
        try {
            refreshSmsOrders()
        } catch (cause: Throwable) {
            catalogueErrors += "SMS orders: " + (cause.message ?: "unavailable")
        }
        catalogueError = catalogueErrors.joinToString(" · ")
        message = catalogueError
    }
    LaunchedEffect(Unit) { loadMarketplaceCatalogues() }

    // The web app refreshes SMS order history every five seconds.
    LaunchedEffect(Unit) {
        while (true) {
            delay(5000)
            runCatching { refreshSmsOrders() }.onFailure {
                message = it.message ?: "SMS order history could not be refreshed."
            }
        }
    }

    LaunchedEffect(serviceName) {
        if (serviceName.isBlank()) { smsPrice = 0.0; return@LaunchedEffect }
        smsPriceLoading = true
        runCatching {
            SupabaseRepository.callNativeApi("marketplace.sms.price", org.json.JSONObject().put("serviceName", serviceName))
        }.onSuccess { result -> smsPrice = result.optDouble("price", 0.0) }
            .onFailure { smsPrice = 0.0; message = it.message ?: "SMS price is unavailable." }
        smsPriceLoading = false
    }

    LaunchedEffect(activeSms?.optString("id"), activeSms?.optString("code")) {
        val orderId = activeSms?.optString("id").orEmpty()
        if (orderId.isBlank()) return@LaunchedEffect
        while (true) {
            kotlinx.coroutines.delay(3000)
            runCatching {
                SupabaseRepository.callNativeApi("marketplace.sms.poll", org.json.JSONObject().put("orderId", orderId))
            }.onSuccess {
                if (it.optString("code").isNotBlank() || it.optString("state") == "cancelled" || it.optBoolean("refunded")) {
                    runCatching { refreshSmsOrders() }
                    refreshDashboard()
                }
            }.onFailure { cause ->
                message = cause.message ?: "SMS status polling is temporarily unavailable. Retry by refreshing the marketplace."
                success = false
                // Reconcile the visible order list when polling fails; this can recover
                // the current state even if the individual poll request was transient.
                runCatching { refreshSmsOrders() }
                // Back off after transient errors instead of hammering a failing endpoint.
                kotlinx.coroutines.delay(10_000)
            }
        }
    }

    Column(modifier = Modifier.offset(y = (-16).dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("MARKETPLACE CATALOGUE", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            Text(if (servicesLoading || catalogueLoading) "REFRESHING…" else "REFRESH",
                color = Ink, fontSize = 11.sp, fontWeight = FontWeight.Bold,
                modifier = Modifier.clickable(enabled = !servicesLoading && !catalogueLoading) { scope.launch { loadMarketplaceCatalogues() } }.padding(vertical = 6.dp))
        }
        if (!servicesLoading && !catalogueLoading) {
            Text("${socialLogs.size} social services · ${services.size} SMS services", color = Muted, fontSize = 10.sp)
        }
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(5.dp)).background(Soft).padding(3.dp)) {
            listOf("SOCIAL" to "SOCIAL MEDIA", "SMS" to "VIRTUAL NUMBER").forEach { (value, label) ->
                Box(Modifier.weight(1f).clip(RoundedCornerShape(4.dp))
                    .background(if (tab == value) BrandGreen else Color.Transparent)
                    .clickable { tab = value; message = ""; success = false }
                    .padding(vertical = 10.dp), contentAlignment = Alignment.Center) {
                    Text(label, color = if (tab == value) Paper else Ink, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        Text("Available USD balance: " + NumberFormat.getCurrencyInstance(Locale.US).format(profile.balance),
            color = Muted, fontSize = 12.sp)

        if (tab == "SMS") {
            Column(modifier = Modifier.offset(y = (-4).dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("RENT A TEMPORARY SMS NUMBER", color = Ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            Box {
                OutlinedTextField(value = services.firstOrNull { it.optString("name") == serviceName }?.optString("label").orEmpty(),
                    onValueChange = {}, readOnly = true, modifier = Modifier.fillMaxWidth().clickable { serviceMenu = true },
                    label = { Text("Verification service") },
                    trailingIcon = { Text("⌄", modifier = Modifier.clickable { serviceMenu = true }.padding(8.dp)) },
                    shape = RoundedCornerShape(5.dp))
                DropdownMenu(expanded = serviceMenu, onDismissRequest = { serviceMenu = false }) {
                    services.forEach { row ->
                        DropdownMenuItem(text = { Text(row.optString("label").ifBlank { row.optString("name") }) },
                            onClick = { serviceName = row.optString("name"); serviceMenu = false })
                    }
                }
            }
            Text(if (smsPriceLoading) "Checking current price…" else "Price: " +
                if (smsPrice > 0) NumberFormat.getCurrencyInstance(Locale.US).format(smsPrice) else "Unavailable",
                color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            if (activeSms != null) {
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(5.dp)).background(Soft).padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("ACTIVE NUMBER", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    Text(activeSms.optString("number").ifBlank { "Waiting for number…" }, color = Ink, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text("Service: " + activeSms.optString("service_name"), color = Muted, fontSize = 12.sp)
                    Text("Verification code: " + activeSms.optString("code").ifBlank { "Waiting for SMS…" }, color = Ink, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                    Button(onClick = {
                        scope.launch {
                            busy = true
                            runCatching { SupabaseRepository.callNativeApi("marketplace.sms.cancel", org.json.JSONObject().put("orderId", activeSms.optString("id"))) }
                                .onSuccess { message = if (it.optString("error").isBlank()) "Number cancelled. Refund status has been updated." else it.optString("error"); success = it.optString("error").isBlank(); refreshSmsOrders(); refreshDashboard() }
                                .onFailure { message = it.message ?: "Could not cancel this number."; success = false }
                            busy = false
                        }
                    }, enabled = !busy && activeSms.optString("code").isBlank(),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF333333), contentColor = Paper)) {
                        Text("CANCEL NUMBER")
                    }
                }
            } else {
                OutlinedTextField(value = pin, onValueChange = { pin = it.filter(Char::isDigit).take(4) },
                    modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("4-digit transaction PIN") },
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword), shape = RoundedCornerShape(5.dp))
                Button(onClick = {
                    message = when {
                        serviceName.isBlank() -> "Choose an SMS service."
                        smsPrice <= 0 -> "The SMS price is unavailable."
                        !pin.matches(Regex("[0-9]{4}")) -> "Enter your 4-digit transaction PIN."
                        smsPrice > profile.balance -> "Insufficient USD balance."
                        else -> ""
                    }
                    success = false
                    if (message.isBlank() && !busy) {
                        busy = true
                        scope.launch {
                            runCatching { SupabaseRepository.callNativeApi("marketplace.sms.create",
                                org.json.JSONObject().put("serviceName", serviceName).put("pin", pin)) }
                                .onSuccess { result ->
                                    if (result.optString("error").isNotBlank()) { message = result.optString("error"); success = false }
                                    else {
                                        val order = result.optJSONObject("order")
                                        message = "SMS number activated: " + order?.optString("number").orEmpty()
                                        success = true; pin = ""; refreshSmsOrders(); refreshDashboard()
                                    }
                                }
                                .onFailure { message = it.message ?: "SMS rental response was unclear. Check your order history before retrying."; success = false }
                            busy = false
                        }
                    }
                }, enabled = !busy && !servicesLoading && !smsPriceLoading,
                    modifier = Modifier.fillMaxWidth().height(44.dp), shape = RoundedCornerShape(5.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)) {
                    Text("RENT NUMBER WITH PIN", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
                Button(onClick = {
                    message = when {
                        serviceName.isBlank() -> "Choose an SMS service."
                        smsPrice <= 0 -> "The SMS price is unavailable."
                        !profile.biometricsEnabled -> "Enable biometric authorization in Security first."
                        smsPrice > profile.balance -> "Insufficient USD balance."
                        else -> ""
                    }
                    success = false
                    if (message.isBlank() && !busy) {
                        val activity = context.findBidexActivity()
                        if (activity == null) message = "Native biometric prompt is unavailable."
                        else {
                            busy = true
                            scope.launch {
                                runCatching {
                                    val details = org.json.JSONObject().put("kind", "sms").put("service_name", serviceName).put("amount", smsPrice)
                                    val authId = SupabaseRepository.authorizeNativePayment(activity, "marketplace_purchase", details, "Authorize SMS rental")
                                    SupabaseRepository.callNativeApi("marketplace.sms.create",
                                        org.json.JSONObject().put("serviceName", serviceName).put("amount", smsPrice).put("authorizationId", authId))
                                }.onSuccess { result ->
                                    if (result.optString("error").isNotBlank()) { message = result.optString("error"); success = false }
                                    else {
                                        message = "SMS number activated: " + result.optJSONObject("order")?.optString("number").orEmpty()
                                        success = true; pin = ""; refreshSmsOrders(); refreshDashboard()
                                    }
                                }.onFailure { message = it.message ?: "Biometric SMS response was unclear. Check your order history before retrying."; success = false }
                                busy = false
                            }
                        }
                    }
                }, enabled = !busy && !servicesLoading && !smsPriceLoading,
                    modifier = Modifier.fillMaxWidth().height(44.dp), shape = RoundedCornerShape(5.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF333333), contentColor = Paper)) {
                    Text("AUTHORIZE WITH BIOMETRICS", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
            Text("RECENT SMS ORDERS", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            smsOrders.take(10).forEach { order ->
                DataRow(order.optString("service_name"), order.optString("state") + " · " + order.optString("number").ifBlank { "Number pending" },
                    NumberFormat.getCurrencyInstance(Locale.US).format(order.optDouble("price_usd", 0.0)))
                if (order.optString("code").isNotBlank()) Text("Code: " + order.optString("code"), color = Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
            }
        } else {
            Column(modifier = Modifier.offset(y = (-4).dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("BUY SOCIAL ACCOUNTS", color = Ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            Box {
                OutlinedTextField(value = selectedLog?.optString("name").orEmpty(), onValueChange = {}, readOnly = true,
                    modifier = Modifier.fillMaxWidth().clickable { logMenu = true }, label = { Text("Account package") },
                    trailingIcon = { Text("⌄", modifier = Modifier.clickable { logMenu = true }.padding(8.dp)) }, shape = RoundedCornerShape(5.dp))
                DropdownMenu(expanded = logMenu, onDismissRequest = { logMenu = false }) {
                    socialLogs.forEach { row ->
                        DropdownMenuItem(text = { Text(row.optString("platform") + " · " + row.optString("name") + " · " +
                            NumberFormat.getCurrencyInstance(Locale.US).format(row.optDouble("priceUsd", 0.0)) ) },
                            onClick = { selectedLogId = row.optString("id"); logMenu = false })
                    }
                }
            }
            selectedLog?.let { row ->
                Text(row.optString("description"), color = Muted, fontSize = 12.sp)
                Text("Platform: " + row.optString("platform") + " · Stock: " + row.optInt("stock", row.optInt("available")),
                    color = Muted, fontSize = 11.sp)
                Text("Price: " + NumberFormat.getCurrencyInstance(Locale.US).format(row.optDouble("priceUsd", 0.0)),
                    color = Ink, fontSize = 17.sp, fontWeight = FontWeight.Bold)
            }
            OutlinedTextField(value = pin, onValueChange = { pin = it.filter(Char::isDigit).take(4) },
                modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("4-digit transaction PIN") },
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword), shape = RoundedCornerShape(5.dp))
            Button(onClick = {
                val row = selectedLog
                message = when {
                    row == null -> "Choose an account package."
                    row.optInt("stock", row.optInt("available")) <= 0 -> "This package is out of stock."
                    row.optDouble("priceUsd") <= 0 -> "Package price is unavailable."
                    row.optDouble("priceUsd") > profile.balance -> "Insufficient USD balance."
                    !pin.matches(Regex("[0-9]{4}")) -> "Enter your 4-digit transaction PIN."
                    else -> ""
                }
                success = false
                if (message.isBlank() && !busy && row != null) {
                    busy = true
                    scope.launch {
                        runCatching { SupabaseRepository.callNativeApi("marketplace.social.order",
                            org.json.JSONObject().put("kind", "log").put("serviceId", row.optString("id"))
                                .put("serviceName", row.optString("name")).put("platform", row.optString("platform").ifBlank { "Other" })
                                .put("quantity", 1).put("priceUsd", row.optDouble("priceUsd"))
                                .put("priceNgn", row.optDouble("priceNgn")).put("priceKobo", row.optDouble("priceKobo")).put("pin", pin)) }
                            .onSuccess { result ->
                                if (result.optString("error").isNotBlank()) { message = result.optString("error"); success = false }
                                else {
                                    val delivery = result.opt("delivery")
                                    deliveredCredentials = when (delivery) {
                                        is org.json.JSONArray -> (0 until delivery.length()).map { delivery.optString(it) }.filter { it.isNotBlank() }
                                        is String -> listOf(delivery).filter { it.isNotBlank() }
                                        else -> emptyList()
                                    }
                                    message = "Social account purchased successfully."
                                    success = true; pin = ""; refreshDashboard()
                                }
                            }.onFailure { message = it.message ?: "Social purchase response was unclear. Check your order history before retrying."; success = false }
                        busy = false
                    }
                }
            }, enabled = !busy && !catalogueLoading, modifier = Modifier.fillMaxWidth().height(44.dp),
                shape = RoundedCornerShape(5.dp), colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)) {
                Text("BUY WITH PIN", fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
            Button(onClick = {
                val row = selectedLog
                message = when {
                    row == null -> "Choose an account package."
                    row.optDouble("priceUsd") <= 0 -> "Package price is unavailable."
                    row.optDouble("priceUsd") > profile.balance -> "Insufficient USD balance."
                    !profile.biometricsEnabled -> "Enable biometric authorization in Security first."
                    else -> ""
                }
                success = false
                if (message.isBlank() && !busy && row != null) {
                    val activity = context.findBidexActivity()
                    if (activity == null) message = "Native biometric prompt is unavailable."
                    else {
                        busy = true
                        scope.launch {
                            runCatching {
                                val platform = row.optString("platform").ifBlank { "Other" }
                                val details = org.json.JSONObject().put("kind", "social").put("order_kind", "log")
                                    .put("service_id", row.optString("id")).put("service_name", row.optString("name"))
                                    .put("platform", platform).put("target", "").put("quantity", 1)
                                    .put("charged_usd", row.optDouble("priceUsd")).put("base_ngn", row.optDouble("priceNgn"))
                                val authId = SupabaseRepository.authorizeNativePayment(activity, "marketplace_purchase", details, "Authorize social account purchase")
                                SupabaseRepository.callNativeApi("marketplace.social.order",
                                    org.json.JSONObject().put("kind", "log").put("serviceId", row.optString("id"))
                                        .put("serviceName", row.optString("name")).put("platform", platform)
                                        .put("quantity", 1).put("priceUsd", row.optDouble("priceUsd"))
                                        .put("priceNgn", row.optDouble("priceNgn")).put("priceKobo", row.optDouble("priceKobo"))
                                        .put("authorizationId", authId))
                            }.onSuccess { result ->
                                if (result.optString("error").isNotBlank()) { message = result.optString("error"); success = false }
                                else {
                                    val delivery = result.optJSONArray("delivery")
                                    deliveredCredentials = if (delivery == null) emptyList() else
                                        (0 until delivery.length()).map { delivery.optString(it) }.filter { it.isNotBlank() }
                                    message = "Social account purchased successfully."
                                    success = true; refreshDashboard()
                                }
                            }.onFailure { message = it.message ?: "Biometric social purchase response was unclear. Check your order history before retrying."; success = false }
                            busy = false
                        }
                    }
                }
            }, enabled = !busy && !catalogueLoading, modifier = Modifier.fillMaxWidth().height(44.dp),
                shape = RoundedCornerShape(5.dp), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF333333), contentColor = Paper)) {
                Text("AUTHORIZE WITH BIOMETRICS", fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
            if (deliveredCredentials.isNotEmpty()) {
                Text("DELIVERED ACCOUNT DETAILS", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                deliveredCredentials.forEach { Text(it, color = Ink, fontSize = 12.sp) }
            }
            Text("SOCIAL ORDER HISTORY", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            socialOrders.take(10).forEach { order ->
                DataRow(order.serviceName, (order.platform ?: "") + " · " + order.status + " · " + order.quantity + " units",
                    NumberFormat.getCurrencyInstance(Locale.US).format(order.chargedUsd))
                order.delivery.orEmpty().forEach { Text(it, color = Ink, fontSize = 11.sp) }
            }
            }
        }
        if (busy) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Ink, strokeWidth = 2.dp)
        if (catalogueError.isNotBlank()) {
            Button(onClick = { scope.launch { loadMarketplaceCatalogues() } },
                enabled = !busy && !servicesLoading && !catalogueLoading,
                modifier = Modifier.fillMaxWidth().height(40.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Soft, contentColor = Ink)) {
                Text("RETRY CATALOGUE", fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        }
        if (message.isNotBlank()) Text(message, color = if (success) BrandGreen else Color(0xFFB00020), fontSize = 12.sp)
    }
}

@Composable
private fun NativeUtilityScreen(profile: BidexProfile, onRefresh: (BidexDashboard) -> Unit, initialTab: String = "") {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var tab by rememberSaveable(initialTab) { mutableStateOf(if (initialTab.substringBefore("#").equals("AIRTIME", true)) "AIRTIME" else "DATA") }
    LaunchedEffect(initialTab) {
        tab = if (initialTab.substringBefore("#").equals("AIRTIME", true)) "AIRTIME" else "DATA"
    }
    var countries by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var types by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var operators by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var plans by remember { mutableStateOf<List<org.json.JSONObject>>(emptyList()) }
    var country by rememberSaveable { mutableStateOf("NG") }
    var typeId by rememberSaveable { mutableStateOf(0) }
    var operatorId by rememberSaveable { mutableStateOf("") }
    var variationCode by rememberSaveable { mutableStateOf("") }
    var phone by rememberSaveable { mutableStateOf("") }
    var amount by rememberSaveable { mutableStateOf("") }
    var pin by rememberSaveable { mutableStateOf("") }
    var rate by remember { mutableStateOf(0.0) }
    var busy by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(true) }
    var countryMenu by remember { mutableStateOf(false) }
    var typeMenu by remember { mutableStateOf(false) }
    var operatorMenu by remember { mutableStateOf(false) }
    var planMenu by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var success by remember { mutableStateOf(false) }
    var catalogError by remember { mutableStateOf("") }
    var catalogRetry by remember { mutableStateOf(0) }

    fun rows(result: org.json.JSONObject, key: String = "result"): List<org.json.JSONObject> {
        val array = result.optJSONArray(key) ?: return emptyList()
        return (0 until array.length()).mapNotNull { array.optJSONObject(it) }
    }
    val selectedCountry = countries.firstOrNull { it.optString("code") == country }
    val selectedType = types.firstOrNull { it.optInt("id") == typeId }
    val selectedOperator = operators.firstOrNull { it.optString("id") == operatorId }
    val selectedPlan = plans.firstOrNull { it.optString("code") == variationCode }
    val flexible = selectedPlan?.optBoolean("fixed", true) == false
    val entered = amount.toDoubleOrNull() ?: 0.0
    val baseUsd = if (flexible) {
        if (country == "NG") if (rate > 0) kotlin.math.round(entered / rate * 100.0) / 100.0 else 0.0
        else entered
    } else selectedPlan?.let { it.optDouble("baseUsd", it.optDouble("usd", 0.0)) } ?: 0.0
    val markup = selectedPlan?.optDouble("markupPercent", 0.0) ?: 0.0
    val expectedUsd = if (flexible) {
        val base = kotlin.math.round(baseUsd * 100.0) / 100.0
        kotlin.math.round((base + kotlin.math.round(base * markup) / 100.0) * 100.0) / 100.0
    } else selectedPlan?.optDouble("usd", 0.0) ?: 0.0
    val validPhone = phone.count { it.isDigit() } in 6..20
    val validAmount = !flexible || (entered > 0 && baseUsd >= 0.5 && expectedUsd > 0)

    suspend fun reloadDashboard() {
        runCatching { SupabaseRepository.loadDashboard() }.onSuccess(onRefresh)
    }

    LaunchedEffect(catalogRetry) {
        loading = true
        runCatching { SupabaseRepository.callNativeApi("utility.countries") }
            .onSuccess { result ->
                countries = rows(result)
                catalogError = ""
                if (countries.none { it.optString("code") == country }) country = countries.firstOrNull()?.optString("code").orEmpty()
            }
            .onFailure {
                catalogError = it.message ?: "Utility countries could not be loaded."
                message = catalogError
            }
        loading = false
    }
    LaunchedEffect(country, tab, catalogRetry) {
        if (country.isBlank()) return@LaunchedEffect
        runCatching {
            SupabaseRepository.callNativeApi("utility.product-types", org.json.JSONObject().put("country", country))
        }.onSuccess { result ->
            types = rows(result)
            catalogError = ""
            val preferred = types.firstOrNull {
                if (tab == "DATA") it.optString("name").contains("mobile data", true)
                else Regex("airtime|top.?up|recharge", RegexOption.IGNORE_CASE).containsMatchIn(it.optString("name"))
            }
            typeId = preferred?.optInt("id") ?: 0
        }.onFailure {
            types = emptyList(); typeId = 0
            catalogError = it.message ?: "Utility services could not be loaded."
            message = catalogError
        }
    }
    LaunchedEffect(country, typeId, catalogRetry) {
        if (country.isBlank() || typeId <= 0) return@LaunchedEffect
        runCatching {
            SupabaseRepository.callNativeApi("utility.operators", org.json.JSONObject().put("country", country).put("productType", typeId))
        }.onSuccess { result ->
            operators = rows(result)
            catalogError = ""
            operatorId = operators.firstOrNull { it.optString("name").contains("mtn", true) }?.optString("id").orEmpty()
        }.onFailure {
            operators = emptyList(); operatorId = ""
            catalogError = it.message ?: "Networks could not be loaded."
            message = catalogError
        }
    }
    LaunchedEffect(country, typeId, operatorId, catalogRetry) {
        if (country.isBlank() || typeId <= 0 || operatorId.isBlank()) return@LaunchedEffect
        runCatching {
            SupabaseRepository.callNativeApi("utility.variations",
                org.json.JSONObject().put("country", country).put("productType", typeId).put("operator", operatorId))
        }.onSuccess { result ->
            rate = result.optDouble("rate", 0.0)
            plans = rows(result, "items")
            catalogError = ""
            val preferred = if (tab == "AIRTIME") plans.firstOrNull { !it.optBoolean("fixed", true) }
                else plans.firstOrNull { Regex("11gb.*weekly.*data|ngn3500.*11gb.*weekly", RegexOption.IGNORE_CASE).containsMatchIn(it.optString("name")) }
            variationCode = preferred?.optString("code").orEmpty()
        }.onFailure {
            plans = emptyList(); variationCode = ""
            catalogError = it.message ?: "Plans could not be loaded."
            message = catalogError
        }
    }

    Column(modifier = Modifier.offset(y = (-20).dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(5.dp)).background(Soft).padding(3.dp)) {
            listOf("DATA", "AIRTIME").forEach { value ->
                Box(Modifier.weight(1f).clip(RoundedCornerShape(4.dp))
                    .background(if (tab == value) BrandGreen else Color.Transparent)
                    .clickable { tab = value; typeId = 0; operatorId = ""; variationCode = ""; amount = "" }
                    .padding(vertical = 10.dp), contentAlignment = Alignment.Center) {
                    Text(value, color = if (tab == value) Paper else Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        Column(modifier = Modifier.offset(y = if (tab == "DATA") (-4).dp else (-4).dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        if (catalogError.isNotBlank()) {
            Text(catalogError, color = Color(0xFFB00020), fontSize = 12.sp)
            Button(onClick = { catalogError = ""; message = ""; loading = true; catalogRetry++ },
                enabled = !busy, modifier = Modifier.fillMaxWidth().height(40.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Soft, contentColor = Ink)) {
                Text("RETRY SERVICE LIST", fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        }
        Text("BUY MOBILE ${tab}", color = Ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
        Text("Available USD balance: " + NumberFormat.getCurrencyInstance(Locale.US).format(profile.balance), color = Muted, fontSize = 12.sp)
        Box {
            OutlinedTextField(value = selectedCountry?.optString("name").orEmpty(), onValueChange = {}, readOnly = true,
                modifier = Modifier.fillMaxWidth().clickable { countryMenu = true }, label = { Text("Country") },
                trailingIcon = { Text("⌄", modifier = Modifier.clickable { countryMenu = true }.padding(8.dp)) }, shape = RoundedCornerShape(5.dp))
            DropdownMenu(expanded = countryMenu, onDismissRequest = { countryMenu = false }) {
                countries.forEach { item -> DropdownMenuItem(text = { Text(item.optString("name")) }, onClick = {
                    country = item.optString("code"); typeId = 0; operatorId = ""; variationCode = ""; countryMenu = false
                }) }
            }
        }
        Box {
            OutlinedTextField(value = selectedType?.optString("name").orEmpty(), onValueChange = {}, readOnly = true,
                modifier = Modifier.fillMaxWidth().clickable { typeMenu = true }, label = { Text("Product type") },
                trailingIcon = { Text("⌄", modifier = Modifier.clickable { typeMenu = true }.padding(8.dp)) }, shape = RoundedCornerShape(5.dp))
            DropdownMenu(expanded = typeMenu, onDismissRequest = { typeMenu = false }) {
                types.forEach { item -> DropdownMenuItem(text = { Text(item.optString("name")) }, onClick = {
                    typeId = item.optInt("id"); operatorId = ""; variationCode = ""; typeMenu = false
                }) }
            }
        }
        Box {
            OutlinedTextField(value = selectedOperator?.optString("name").orEmpty(), onValueChange = {}, readOnly = true,
                modifier = Modifier.fillMaxWidth().clickable { operatorMenu = true }, label = { Text("Network") },
                trailingIcon = { Text("⌄", modifier = Modifier.clickable { operatorMenu = true }.padding(8.dp)) }, shape = RoundedCornerShape(5.dp))
            DropdownMenu(expanded = operatorMenu, onDismissRequest = { operatorMenu = false }) {
                operators.forEach { item -> DropdownMenuItem(text = { Text(item.optString("name")) }, onClick = {
                    operatorId = item.optString("id"); variationCode = ""; operatorMenu = false
                }) }
            }
        }
        Box {
            OutlinedTextField(value = selectedPlan?.optString("name").orEmpty(), onValueChange = {}, readOnly = true,
                modifier = Modifier.fillMaxWidth().clickable { planMenu = true }, label = { Text("Plan / amount") },
                trailingIcon = { Text("⌄", modifier = Modifier.clickable { planMenu = true }.padding(8.dp)) }, shape = RoundedCornerShape(5.dp))
            DropdownMenu(expanded = planMenu, onDismissRequest = { planMenu = false }) {
                plans.forEach { item -> DropdownMenuItem(
                    text = { Text(item.optString("name") + if (item.optBoolean("fixed", true)) " · " + NumberFormat.getCurrencyInstance(Locale.US).format(item.optDouble("usd", 0.0)) else " · Flexible amount") },
                    onClick = { variationCode = item.optString("code"); amount = ""; planMenu = false }
                ) }
            }
        }
        if (flexible) {
            OutlinedTextField(value = amount, onValueChange = { amount = it.filter { ch -> ch.isDigit() || ch == '.' }.take(12) },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                label = { Text(if (country == "NG") "Amount (NGN)" else "Amount (USD)") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), shape = RoundedCornerShape(5.dp))
        }
        OutlinedTextField(value = phone, onValueChange = { phone = it.filter { ch -> ch.isDigit() || ch == '+' }.take(20) },
            modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("Phone number") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), shape = RoundedCornerShape(5.dp))
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(5.dp)).background(Soft).padding(12.dp)) {
            Text("ESTIMATED PRICE", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            Text(if (expectedUsd > 0) NumberFormat.getCurrencyInstance(Locale.US).format(expectedUsd) else "—",
                color = Ink, fontSize = 19.sp, fontWeight = FontWeight.ExtraBold)
        }
        OutlinedTextField(value = pin, onValueChange = { pin = it.filter(Char::isDigit).take(4) },
            modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("4-digit transaction PIN") },
            visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
            shape = RoundedCornerShape(5.dp))
        Button(onClick = {
            message = when {
                typeId <= 0 || operatorId.isBlank() || variationCode.isBlank() -> "Choose a country, service, network and plan."
                !validPhone -> "Enter a valid phone number."
                !validAmount -> "Enter a valid amount."
                expectedUsd <= 0 || expectedUsd > profile.balance -> "Insufficient balance or price unavailable."
                !pin.matches(Regex("[0-9]{4}")) -> "Enter your 4-digit transaction PIN."
                else -> ""
            }
            success = false
            if (message.isBlank() && !busy) {
                busy = true
                scope.launch {
                    runCatching {
                        SupabaseRepository.callNativeApi("utility.purchase",
                            org.json.JSONObject().put("pin", pin).put("country", country).put("productType", typeId)
                                .put("productName", selectedType?.optString("name").orEmpty()).put("operator", operatorId)
                                .put("operatorName", selectedOperator?.optString("name").orEmpty()).put("variation", variationCode)
                                .put("phone", phone.trim()).put("expectedUsd", expectedUsd)
                                .put("requestId", java.util.UUID.randomUUID().toString()).apply {
                                    if (flexible) put("amountUsd", baseUsd)
                                })
                    }.onSuccess { result ->
                        if (result.optBoolean("ok")) {
                            message = if (result.optString("pins").isNotBlank()) "Purchase successful. PIN: " + result.optString("pins") else "Purchase successful."
                            success = true; amount = ""; pin = ""; variationCode = ""
                            runCatching { SupabaseRepository.loadDashboard() }.onSuccess(onRefresh)
                        } else { message = result.optString("error").ifBlank { "Utility purchase failed." }; success = false }
                    }.onFailure { message = it.message ?: "Purchase response was unclear. Check transaction history before retrying."; success = false }
                    busy = false
                }
            }
        }, enabled = !busy && !loading, modifier = Modifier.fillMaxWidth().height(44.dp),
            shape = RoundedCornerShape(5.dp), colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)) {
            if (busy) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Paper, strokeWidth = 2.dp)
            else Text("BUY WITH PIN", fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
        Button(onClick = {
            message = when {
                typeId <= 0 || operatorId.isBlank() || variationCode.isBlank() -> "Choose a country, service, network and plan."
                !validPhone -> "Enter a valid phone number."
                !validAmount || expectedUsd <= 0 || expectedUsd > profile.balance -> "Enter a valid purchase amount within your balance."
                !profile.biometricsEnabled -> "Enable biometric authorization in Security first."
                else -> ""
            }
            success = false
            if (message.isBlank() && !busy) {
                val activity = context.findBidexActivity()
                if (activity == null) message = "Native biometric prompt is unavailable."
                else {
                    busy = true
                    scope.launch {
                        val payload = org.json.JSONObject().put("country", country).put("productType", typeId)
                            .put("productName", selectedType?.optString("name").orEmpty()).put("operator", operatorId)
                            .put("operatorName", selectedOperator?.optString("name").orEmpty()).put("variation", variationCode)
                            .put("phone", phone.trim()).put("expectedUsd", expectedUsd)
                            .put("prepareAuthorization", true).apply { if (flexible) put("amountUsd", baseUsd) }
                        runCatching {
                            val prepared = SupabaseRepository.callNativeApi("utility.purchase", payload)
                            if (!prepared.optBoolean("ok") || prepared.optString("authorizationId").isBlank()) {
                                error(prepared.optString("error").ifBlank { "Could not prepare biometric authorization." })
                            }
                            val authId = prepared.getString("authorizationId")
                            val requestId = prepared.getString("requestId")
                            SupabaseRepository.signNativePaymentAuthorization(activity, authId, "Authorize utility purchase")
                            payload.remove("prepareAuthorization")
                            payload.put("authorizationId", authId).put("requestId", requestId)
                            SupabaseRepository.callNativeApi("utility.purchase", payload)
                        }.onSuccess { result ->
                            if (result.optBoolean("ok")) {
                                message = if (result.optString("pins").isNotBlank()) "Purchase successful. PIN: " + result.optString("pins") else "Purchase successful."
                                success = true; amount = ""; pin = ""; variationCode = ""
                                runCatching { SupabaseRepository.loadDashboard() }.onSuccess(onRefresh)
                            } else { message = result.optString("error").ifBlank { "Utility purchase failed." }; success = false }
                        }.onFailure { message = it.message ?: "Biometric purchase response was unclear. Check transaction history before retrying."; success = false }
                        busy = false
                    }
                }
            }
        }, enabled = !busy && !loading, modifier = Modifier.fillMaxWidth().height(44.dp),
            shape = RoundedCornerShape(5.dp), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF333333), contentColor = Paper)) {
            Text("AUTHORIZE WITH BIOMETRICS", fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
        if (message.isNotBlank()) Text(message, color = if (success) BrandGreen else Color(0xFFB00020), fontSize = 12.sp)
        }
    }
}

@Composable
private fun NativeExchangeScreen(profile: BidexProfile, onRefresh: (BidexDashboard) -> Unit) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var balances by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var bidexQuote by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var fromCurrency by rememberSaveable { mutableStateOf("USD") }
    var toCurrency by rememberSaveable { mutableStateOf("USDT") }
    var amount by rememberSaveable { mutableStateOf("") }
    var pin by rememberSaveable { mutableStateOf("") }
    var loading by remember { mutableStateOf(true) }
    var quoteLoading by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var succeeded by remember { mutableStateOf(false) }
    var activeTab by rememberSaveable { mutableStateOf("EXCHANGE") }
    var balanceVisible by rememberSaveable { mutableStateOf(true) }
    var withdrawCurrency by rememberSaveable { mutableStateOf("USDT") }
    var withdrawAmount by rememberSaveable { mutableStateOf("") }
    var walletAddress by rememberSaveable { mutableStateOf("") }

    suspend fun refreshBalances() {
        balances = SupabaseRepository.loadExchangeBalances()
    }

    suspend fun refreshBidexQuote() {
        bidexQuote = null
        quoteLoading = true
        try {
            val quote = SupabaseRepository.refreshExchangeBidexRate()
            val price = quote.optDouble("bidexPriceUsd", 0.0)
            require(price.isFinite() && price > 0.0) { "A fresh BIDEX market quote is unavailable. Please try again." }
            bidexQuote = quote
        } finally {
            quoteLoading = false
        }
    }

    LaunchedEffect(Unit) {
        runCatching { refreshBalances() }
            .onFailure {
                message = it.message ?: "Unable to load exchange balances."
                succeeded = false
            }
        loading = false
    }

    val quoteRequired = fromCurrency == "BIDEX" || toCurrency == "BIDEX"
    LaunchedEffect(fromCurrency, toCurrency) {
        if (quoteRequired) {
            runCatching { refreshBidexQuote() }
                .onFailure {
                    message = it.message ?: "Unable to refresh the BIDEX market quote."
                    succeeded = false
                }
        }
    }

    val usdBalance = profile.balance
    val usdtBalance = balances?.optDouble("usdt", 0.0) ?: 0.0
    val bidexBalance = balances?.optDouble("bidex", 0.0) ?: 0.0
    val available = when (fromCurrency) {
        "USD" -> usdBalance
        "USDT" -> usdtBalance
        else -> bidexBalance
    }
    val entered = amount.toDoubleOrNull() ?: 0.0
    val sourceScale = 2
    val targetScale = 2
    val validAmount = entered.isFinite() && entered > 0.0 && entered <= available &&
        java.math.BigDecimal.valueOf(entered).stripTrailingZeros().scale() <= sourceScale
    val bidexPriceUsd = bidexQuote?.optDouble("bidexPriceUsd", 0.0) ?: 0.0
    val bidexDepositRate = bidexQuote?.optDouble(
        "bidexDepositRate",
        if (bidexPriceUsd > 0.0) 1.0 / bidexPriceUsd else 0.0
    ) ?: 0.0
    // Keep the same quote math as the web exchange route.
    val rate = when {
        fromCurrency == "USD" && toCurrency == "USDT" -> 0.99
        fromCurrency == "USDT" && toCurrency == "USD" -> 1.0
        fromCurrency == "USD" && toCurrency == "BIDEX" -> bidexDepositRate * 0.99
        fromCurrency == "BIDEX" && toCurrency == "USD" -> if (bidexDepositRate > 0.0) 1.0 / bidexDepositRate else 0.0
        fromCurrency == "USDT" && toCurrency == "BIDEX" -> bidexDepositRate
        fromCurrency == "BIDEX" && toCurrency == "USDT" -> bidexPriceUsd
        else -> 0.0
    }
    val receive = entered * rate
    val targetOptions = listOf("USD", "USDT", "BIDEX").filter { it != fromCurrency }
    val canExchange = validAmount && (!quoteRequired || (bidexPriceUsd > 0.0 && !quoteLoading))

    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Column(
            modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(7.dp))
                .background(BrandPanel).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text("USD BALANCE", color = Paper, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    if (balanceVisible) NumberFormat.getCurrencyInstance(Locale.US).format(usdBalance).replace(",", ".") else "••••••",
                    color = Paper, fontSize = 23.sp, fontWeight = FontWeight.ExtraBold,
                    modifier = Modifier.weight(1f)
                )
                Text(
                    if (balanceVisible) "HIDE" else "SHOW",
                    color = Color(0xFFD1D5DB), fontSize = 10.sp, fontWeight = FontWeight.Bold,
                    modifier = Modifier.clickable { balanceVisible = !balanceVisible }.padding(6.dp)
                )
            }
            Box(Modifier.fillMaxWidth().height(1.dp).background(Color(0x44FFFFFF)))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Column(Modifier.weight(1f)) {
                    Text("USDT BALANCE", color = Color(0xFFD1D5DB), fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
                    Text(if (balanceVisible) String.format(Locale.US, "%.2f USDT", usdtBalance) else "••••••",
                        color = Color(0xFFD1D5DB), fontSize = 16.sp, fontWeight = FontWeight.ExtraBold)
                }
                Column(Modifier.weight(1f), horizontalAlignment = Alignment.End) {
                    Text("BIDEX BALANCE", color = Color(0xFFD1D5DB), fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
                    Text(if (balanceVisible) String.format(Locale.US, "%.2f BIDEX", bidexBalance) else "••••••",
                        color = Color(0xFFD1D5DB), fontSize = 16.sp, fontWeight = FontWeight.ExtraBold)
                }
            }
        }

        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("EXCHANGE", "WITHDRAWAL").forEach { tab ->
                Box(
                    Modifier.weight(1f).height(36.dp).clip(RoundedCornerShape(5.dp))
                        .background(if (activeTab == tab) BrandGreen else Soft)
                        .clickable(enabled = !busy) { activeTab = tab; message = ""; succeeded = false },
                    contentAlignment = Alignment.Center
                ) {
                    Text(tab, color = if (activeTab == tab) Paper else Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }

        if (activeTab == "EXCHANGE") {
        Text("CONVERT", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
        Text("FROM", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
        Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            listOf("USD", "USDT", "BIDEX").forEach { currency ->
                Box(
                    modifier = Modifier.weight(1f).clip(RoundedCornerShape(5.dp))
                        .background(if (fromCurrency == currency) Ink else Soft)
                        .clickable(enabled = !busy) {
                            fromCurrency = currency
                            toCurrency = if (currency == "USD") "USDT" else "USD"
                            bidexQuote = null
                            amount = ""
                            message = ""
                        }.padding(vertical = 12.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(currency, color = if (fromCurrency == currency) Paper else Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        Text("TO", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
        Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            targetOptions.forEach { currency ->
                Box(
                    modifier = Modifier.weight(1f).clip(RoundedCornerShape(5.dp))
                        .background(if (toCurrency == currency) Ink else Soft)
                        .clickable(enabled = !busy) {
                            toCurrency = currency
                            bidexQuote = null
                            amount = ""
                            message = ""
                        }.padding(vertical = 12.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(currency, color = if (toCurrency == currency) Paper else Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        OutlinedTextField(
            value = amount,
            enabled = !busy,
            onValueChange = { value ->
                if (value.matches(Regex("^\\d{0,12}(\\.\\d{0,$sourceScale})?$"))) amount = value
            },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            label = { Text("Amount ($fromCurrency)") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            shape = RoundedCornerShape(5.dp)
        )
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(
                "Available: " + when (fromCurrency) {
                    "USD" -> NumberFormat.getCurrencyInstance(Locale.US).format(available)
                    "USDT" -> String.format(Locale.US, "%.6f USDT", available)
                    else -> String.format(Locale.US, "%.9f BIDEX", available)
                },
                color = Muted, fontSize = 12.sp
            )
            Text("MAX", color = BrandGreen, fontSize = 12.sp, fontWeight = FontWeight.Bold,
                modifier = Modifier.clickable(enabled = !busy) {
                    amount = java.math.BigDecimal.valueOf(available).setScale(sourceScale, java.math.RoundingMode.DOWN).toPlainString()
                }.padding(horizontal = 6.dp, vertical = 4.dp))
        }
        Column(Modifier.fillMaxWidth().background(Soft, RoundedCornerShape(5.dp)).padding(12.dp)) {
            Text("ESTIMATED RECEIVE", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            Text(
                if (canExchange) String.format(Locale.US, "%.${targetScale}f %s", receive, toCurrency) else "—",
                color = Ink, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold
            )
            Text(
                when {
                    quoteRequired && quoteLoading -> "Refreshing live BIDEX quote…"
                    quoteRequired && bidexPriceUsd <= 0.0 -> "Live BIDEX quote unavailable. Exchange is disabled."
                    rate > 0.0 -> String.format(Locale.US, "Rate: 1 %s = %.9f %s", fromCurrency, rate, toCurrency)
                    else -> "Rate unavailable"
                },
                color = Muted, fontSize = 11.sp
            )
            if (quoteRequired && bidexPriceUsd > 0.0) {
                Text("Live BIDEX price: " + String.format(Locale.US, "\$%.10f USD", bidexPriceUsd), color = Muted, fontSize = 10.sp)
            }
        }
        OutlinedTextField(
            value = pin,
            enabled = !busy,
            onValueChange = { pin = it.filter(Char::isDigit).take(4) },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            label = { Text("4-digit transaction PIN") },
            visualTransformation = PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
            shape = RoundedCornerShape(5.dp)
        )
        Button(
            onClick = {
                message = when {
                    !validAmount -> "Enter a valid amount within your available balance."
                    !pin.matches(Regex("[0-9]{4}")) -> "Enter your 4-digit transaction PIN."
                    else -> ""
                }
                succeeded = false
                if (message.isBlank() && !busy) {
                    busy = true
                    scope.launch {
                        runCatching {
                            if (quoteRequired) refreshBidexQuote()
                            SupabaseRepository.exchangeCurrencies(fromCurrency, toCurrency, entered, pin)
                        }.onSuccess { result ->
                            val received = result.optDouble("received_amount", 0.0)
                            pin = ""
                            amount = ""
                            runCatching { SupabaseRepository.loadDashboard() }.onSuccess(onRefresh)
                            runCatching { refreshBalances() }
                            message = "Exchange completed. Received " +
                                String.format(Locale.US, "%.${targetScale}f %s", received, toCurrency) + "."
                            succeeded = true
                        }.onFailure {
                            message = it.message ?: "Exchange could not be completed."
                            succeeded = false
                        }
                        busy = false
                    }
                }
            },
            enabled = !busy && !loading && canExchange,
            modifier = Modifier.fillMaxWidth().height(46.dp),
            shape = RoundedCornerShape(5.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
        ) {
            if (busy) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Paper, strokeWidth = 2.dp)
            else Text("EXCHANGE WITH PIN", fontSize = 13.sp, fontWeight = FontWeight.Bold)
        }
        Button(
            onClick = {
                message = when {
                    !validAmount -> "Enter a valid amount within your available balance."
                    !profile.biometricsEnabled -> "Enable biometric authorization in Security first."
                    else -> ""
                }
                succeeded = false
                if (message.isBlank() && !busy) {
                    val activity = context.findBidexActivity()
                    if (activity == null) {
                        message = "Native biometric prompt is unavailable."
                    } else {
                        busy = true
                        scope.launch {
                            runCatching {
                                if (quoteRequired) refreshBidexQuote()
                                SupabaseRepository.exchangeCurrenciesBiometric(activity, fromCurrency, toCurrency, entered)
                            }.onSuccess { result ->
                                val received = result.optDouble("received_amount", 0.0)
                                amount = ""
                                runCatching { SupabaseRepository.loadDashboard() }.onSuccess(onRefresh)
                                runCatching { refreshBalances() }
                                message = "Exchange completed. Received " +
                                    String.format(Locale.US, "%.${targetScale}f %s", received, toCurrency) + "."
                                succeeded = true
                            }.onFailure {
                                message = it.message ?: "Biometric exchange could not be completed."
                                succeeded = false
                            }
                            busy = false
                        }
                    }
                }
            },
            enabled = !busy && !loading && canExchange,
            modifier = Modifier.fillMaxWidth().height(46.dp),
            shape = RoundedCornerShape(5.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF333333), contentColor = Paper)
        ) {
            Text("AUTHORIZE WITH BIOMETRICS", fontSize = 13.sp, fontWeight = FontWeight.Bold)
        }
        if (loading || quoteLoading) {
            CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Ink, strokeWidth = 2.dp)
        }
        } else {
            Text("WITHDRAWAL", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("USDT", "BIDEX").forEach { currency ->
                    Box(
                        Modifier.weight(1f).clip(RoundedCornerShape(5.dp))
                            .background(if (withdrawCurrency == currency) BrandGreen else Soft)
                            .clickable { withdrawCurrency = currency; withdrawAmount = "" }
                            .padding(vertical = 11.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(currency, color = if (withdrawCurrency == currency) Paper else Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
            val withdrawBalance = if (withdrawCurrency == "USDT") usdtBalance else bidexBalance
            OutlinedTextField(
                value = withdrawAmount,
                onValueChange = { withdrawAmount = it.filter { ch -> ch.isDigit() || ch == '.' }.take(18) },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                label = { Text("Amount to receive ($withdrawCurrency)") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                shape = RoundedCornerShape(5.dp)
            )
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("Available: " + String.format(Locale.US, "%.2f %s", withdrawBalance, withdrawCurrency), color = Muted, fontSize = 12.sp)
                Text("MAX", color = BrandGreen, fontSize = 12.sp, fontWeight = FontWeight.Bold,
                    modifier = Modifier.clickable {
                        withdrawAmount = java.math.BigDecimal.valueOf((withdrawBalance - 1.0).coerceAtLeast(0.0))
                            .setScale(2, java.math.RoundingMode.DOWN).toPlainString()
                    }.padding(6.dp))
            }
            OutlinedTextField(
                value = walletAddress,
                onValueChange = { walletAddress = it.trim() },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                label = { Text("Solana wallet address only") },
                placeholder = { Text("Enter destination wallet address") },
                shape = RoundedCornerShape(5.dp)
            )
            Column(Modifier.fillMaxWidth().background(Soft, RoundedCornerShape(5.dp)).padding(12.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("Total deducted", color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    val amountValue = withdrawAmount.toDoubleOrNull()
                    Text(
                        if (amountValue != null && amountValue.isFinite() && amountValue > 0.0)
                            String.format(Locale.US, "%.2f %s", amountValue + 1.0, withdrawCurrency) else "—",
                        color = Ink, fontSize = 13.sp, fontWeight = FontWeight.Bold
                    )
                }
            }
            Button(
                onClick = {
                    val value = withdrawAmount.toDoubleOrNull()
                    message = when {
                        value == null || !value.isFinite() || value <= 0.0 -> "Enter a valid withdrawal amount."
                        walletAddress.isBlank() -> "Enter a destination wallet address."
                        value + 1.0 > withdrawBalance -> "Insufficient balance for this withdrawal."
                        else -> "Withdrawals are not connected to a live payout service yet. No funds have been deducted."
                    }
                    succeeded = false
                },
                modifier = Modifier.fillMaxWidth().height(46.dp),
                shape = RoundedCornerShape(5.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
            ) { Text("CONTINUE TO WITHDRAWAL", fontSize = 13.sp, fontWeight = FontWeight.Bold) }
        }
        if (message.isNotBlank()) {
            Text(message, color = if (succeeded) Ink else Color(0xFFB00020), fontSize = 12.sp)
        }
    }
}
@Composable
private fun NativeDepositScreen(profile: BidexProfile, onRefresh: (BidexDashboard) -> Unit, initialTab: String = "") {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var currencies by remember { mutableStateOf<List<DepositCurrency>>(emptyList()) }
    var settings by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var selectedCurrency by rememberSaveable { mutableStateOf("USD") }
    var activeTab by rememberSaveable(initialTab) { mutableStateOf(if (initialTab.substringBefore("#").equals("CRYPTO", true)) "crypto" else "fiat") }
    LaunchedEffect(initialTab) {
        activeTab = if (initialTab.substringBefore("#").equals("CRYPTO", true)) "crypto" else "fiat"
    }
    var amount by rememberSaveable { mutableStateOf("") }
    var menuExpanded by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(true) }
    var configRetry by remember { mutableStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var success by remember { mutableStateOf(false) }
    var pendingTxRef by rememberSaveable { mutableStateOf("") }
    var transfer by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var transferTimeLeft by remember { mutableStateOf(0) }
    var liveRate by remember { mutableStateOf<Double?>(null) }
    var ngnAccount by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var idNumber by rememberSaveable { mutableStateOf("") }
    var walletAddress by remember { mutableStateOf("") }
    var bridgeAccount by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var bridgeVerification by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var bridgeError by remember { mutableStateOf("") }
    var bridgeLoading by remember { mutableStateOf(false) }
    var cryptoNotice by remember { mutableStateOf("") }

    fun copy(value: String, label: String) {
        if (value.isBlank()) return
        val clipboard = context.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText(label, value))
        message = label + " copied"
        success = true
    }
    fun openUrl(url: String) {
        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
            .onFailure { message = "Could not open the requested page."; success = false }
    }
    suspend fun refreshDashboard() {
        runCatching { SupabaseRepository.loadDashboard() }.onSuccess(onRefresh)
    }
    suspend fun checkPayment(txRef: String) {
        val result = SupabaseRepository.depositAction("check_payment", org.json.JSONObject().put("txRef", txRef))
        if (result.optBoolean("ok")) {
            pendingTxRef = ""
            transfer = null
            amount = ""
            message = "Payment received — your USD balance has been topped up."
            success = true
            refreshDashboard()
        } else {
            message = result.optString("error").ifBlank { "Payment is not confirmed yet. Please check again shortly." }
            success = false
        }
    }

    LaunchedEffect(configRetry) {
        loading = true
        runCatching { SupabaseRepository.loadDepositConfig() }.onSuccess { data ->
            settings = data.optJSONObject("settings")
            ngnAccount = data.optJSONObject("virtualAccount")
            val rows = data.optJSONArray("rates")
            val parsed = mutableListOf<DepositCurrency>()
            if (rows != null) for (i in 0 until rows.length()) {
                val row = rows.optJSONObject(i) ?: continue
                if (!row.optBoolean("deposit_enabled", true)) continue
                val code = row.optString("code").uppercase()
                val rate = row.optDouble("deposit_rate", 0.0)
                if (code.isNotBlank()) parsed.add(DepositCurrency(code, row.optString("name", code), row.optString("symbol", code), rate))
            }
            val order = listOf("USD", "EUR", "GBP", "NGN", "BRL", "MXN", "COP")
            currencies = parsed.sortedBy { val index = order.indexOf(it.code); if (index < 0) 99 else index }
            if (parsed.none { it.code == selectedCurrency }) selectedCurrency = currencies.firstOrNull()?.code ?: "USD"
        }.onFailure {
            message = it.message ?: "Unable to load deposit options."
            success = false
        }
        loading = false
    }

    LaunchedEffect(activeTab) {
        if (activeTab == "crypto" && walletAddress.isBlank()) {
            runCatching { SupabaseRepository.depositAction("wallet") }
                .onSuccess { walletAddress = it.optString("address") }
                .onFailure { cryptoNotice = it.message ?: "Wallet address unavailable." }
        }
    }
    LaunchedEffect(activeTab, walletAddress) {
        if (activeTab != "crypto" || walletAddress.isBlank()) return@LaunchedEffect
        while (true) {
            delay(5000)
            runCatching { SupabaseRepository.depositAction("sync_crypto") }.onSuccess { result ->
                if (result.optInt("credited") > 0) {
                    cryptoNotice = "Crypto received — $" + String.format(Locale.US, "%.2f", result.optDouble("usd")) + " added to your balance."
                    refreshDashboard()
                }
            }
        }
    }
    LaunchedEffect(pendingTxRef, transfer?.optString("txRef")) {
        if (pendingTxRef.isBlank()) return@LaunchedEffect
        while (true) {
            delay(5000)
            if (!busy) {
                runCatching {
                    SupabaseRepository.depositAction("check_payment", org.json.JSONObject().put("txRef", pendingTxRef))
                }.onSuccess { result ->
                    if (result.optBoolean("ok")) {
                        pendingTxRef = ""
                        transfer = null
                        amount = ""
                        message = "Payment received — your USD balance has been topped up."
                        success = true
                        refreshDashboard()
                    }
                }
            }
        }
    }
    LaunchedEffect(transfer?.optString("expiresAt")) {
        val expiryText = transfer?.optString("expiresAt").orEmpty()
        if (expiryText.isBlank()) {
            transferTimeLeft = 0
            return@LaunchedEffect
        }
        val expiry = runCatching { java.time.Instant.parse(expiryText).toEpochMilli() }.getOrDefault(0L)
        if (expiry <= 0L) return@LaunchedEffect
        while (true) {
            transferTimeLeft = ((expiry - System.currentTimeMillis()) / 1000L).coerceAtLeast(0L).toInt()
            if (transferTimeLeft <= 0) break
            delay(1000)
        }
    }
    LaunchedEffect(ngnAccount?.optString("account_number")) {
        if (ngnAccount == null) return@LaunchedEffect
        while (true) {
            delay(20_000)
            runCatching { SupabaseRepository.depositAction("sync_virtual_account") }.onSuccess { result ->
                if (result.optInt("credited") > 0) {
                    message = "Naira deposit received — your balance has been topped up."
                    success = true
                    refreshDashboard()
                }
            }
        }
    }

    val selected = currencies.firstOrNull { it.code == selectedCurrency }
    val isNgn = selectedCurrency == "NGN"
    val entered = amount.toDoubleOrNull() ?: 0.0
    val validAmount = entered.isFinite() && entered > 0
    val rate = selected?.rate?.takeIf { it > 0 } ?: liveRate ?: if (selectedCurrency == "USD") 1.0 else 0.0
    val feePercent = settings?.optDouble("deposit_fee_percent", 0.0) ?: 0.0
    val feeFlat = settings?.optDouble("deposit_fee_flat", 0.0) ?: 0.0
    val fee = if (validAmount && !isNgn) entered * feePercent / 100.0 + feeFlat else 0.0
    val paymentUsd = if (isNgn) if (rate > 0) entered / rate else 0.0 else entered + fee
    val payAmount = if (isNgn) entered else paymentUsd * rate
    val foreignProvider = settings?.optString("foreign_deposit_provider", "bridge") ?: "bridge"
    val ngnProvider = settings?.optString("ngn_deposit_provider", "flutterwave") ?: "flutterwave"
    val useBridge = !isNgn && foreignProvider != "flutterwave" && selectedCurrency in listOf("USD", "EUR", "GBP", "BRL", "MXN", "COP")

    LaunchedEffect(selectedCurrency, activeTab, selected) {
        if (activeTab != "fiat" || selectedCurrency == "USD" || (selected?.rate ?: 0.0) > 0) {
            liveRate = null
            return@LaunchedEffect
        }
        runCatching {
            SupabaseRepository.depositAction("rate", org.json.JSONObject().put("currency", selectedCurrency))
        }.onSuccess { result ->
            liveRate = result.optDouble("rate", 0.0).takeIf { it > 0 }
        }
    }

    LaunchedEffect(selectedCurrency, activeTab, useBridge) {
        if (activeTab != "fiat" || !useBridge) {
            bridgeAccount = null
            bridgeVerification = null
            bridgeError = ""
            return@LaunchedEffect
        }
        bridgeLoading = true
        runCatching { SupabaseRepository.depositAction("bridge_account", org.json.JSONObject().put("currency", selectedCurrency)) }
            .onSuccess { result ->
                bridgeAccount = result.optJSONObject("account")
                bridgeVerification = result.optJSONObject("verification")
                bridgeError = result.optString("error")
            }
            .onFailure { bridgeError = it.message ?: "Could not load your bank account." }
        bridgeLoading = false
    }

    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(15.dp)) {
        Text("Fund your USD balance, with fiat and crypto.", color = Muted, fontSize = 13.sp)
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(6.dp)).background(Soft).padding(3.dp)) {
            listOf("fiat" to "BANK DEPOSIT", "crypto" to "CRYPTO").forEach { item ->
                Box(
                    Modifier.weight(1f).clip(RoundedCornerShape(5.dp))
                        .background(if (activeTab == item.first) Paper else Color.Transparent)
                        .border(if (activeTab == item.first) 1.dp else 0.dp, if (activeTab == item.first) Rule else Color.Transparent, RoundedCornerShape(5.dp))
                        .clickable { activeTab = item.first }.padding(vertical = 10.dp),
                    contentAlignment = Alignment.Center
                ) { Text(item.second, color = Ink, fontSize = 13.sp, fontWeight = FontWeight.Bold) }
            }
        }

        if (loading) {
            Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Ink) }
        } else if (activeTab == "fiat") {
            Text("Select Currency", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
            Box {
                Row(Modifier.fillMaxWidth().border(1.dp, Rule, RoundedCornerShape(5.dp)).clip(RoundedCornerShape(5.dp)).clickable { menuExpanded = true }.padding(13.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(selected?.let { it.code + " — " + it.name } ?: "Select currency", color = Ink, modifier = Modifier.weight(1f), fontSize = 14.sp)
                    Text("⌄", color = Muted, fontSize = 18.sp)
                }
                DropdownMenu(expanded = menuExpanded, onDismissRequest = { menuExpanded = false }) {
                    currencies.forEach { currency ->
                        DropdownMenuItem(text = { Text(currency.code + " — " + currency.name) }, onClick = {
                            selectedCurrency = currency.code
                            amount = ""
                            menuExpanded = false
                        })
                    }
                }
            }
            if (selected != null) {
                Text(
                    if (validAmount) "You pay " + selected.symbol + String.format(Locale.US, "%,.2f", payAmount) + " at " + selected.symbol + String.format(Locale.US, "%,.2f", rate) + " / " + selected.symbol + "1"
                    else "Rate " + selected.symbol + String.format(Locale.US, "%,.2f", rate) + " / $1",
                    color = Muted, fontSize = 13.sp, fontFamily = JetBrainsMonoFont
                )
            }

            if (useBridge) {
                Text("Your " + selectedCurrency + " bank account", color = Ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                when {
                    bridgeLoading -> Box(Modifier.fillMaxWidth().padding(20.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Ink) }
                    bridgeAccount != null -> {
                        Column(Modifier.fillMaxWidth().border(1.dp, Rule, RoundedCornerShape(8.dp)).padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text("YOUR " + selectedCurrency + " BANK ACCOUNT", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                            val keys = bridgeAccount!!.keys()
                            while (keys.hasNext()) {
                                val label = keys.next()
                                val value = bridgeAccount!!.optString(label)
                                if (value.isNotBlank()) DepositInfoRow(label, value) { copy(value, label) }
                            }
                            Text("Transfer " + selectedCurrency + " to this bank account. Your deposit arrives in your USD balance automatically.", color = Muted, fontSize = 12.sp)
                        }
                    }
                    bridgeVerification != null -> {
                        Text("Verify your identity once to receive your permanent " + selectedCurrency + " account.", color = Muted, fontSize = 12.sp)
                        val tos = bridgeVerification!!.optString("tosLink")
                        val kyc = bridgeVerification!!.optString("kycLink")
                        if (tos.isNotBlank()) NativeActionButton("1. ACCEPT TERMS", false) { openUrl(tos) }
                        if (kyc.isNotBlank()) NativeActionButton(if (tos.isNotBlank()) "2. VERIFY IDENTITY" else "VERIFY IDENTITY", true) { openUrl(kyc) }
                        if (tos.isBlank() && kyc.isBlank()) Text("Your verification is being reviewed.", color = Muted, fontSize = 12.sp)
                        NativeActionButton("I'VE COMPLETED VERIFICATION", false, bridgeLoading) {
                            scope.launch {
                                bridgeLoading = true
                                runCatching { SupabaseRepository.depositAction("bridge_account", org.json.JSONObject().put("currency", selectedCurrency)) }
                                    .onSuccess { bridgeAccount = it.optJSONObject("account"); bridgeVerification = it.optJSONObject("verification"); bridgeError = it.optString("error") }
                                    .onFailure { bridgeError = it.message ?: "Could not refresh verification." }
                                bridgeLoading = false
                            }
                        }
                    }
                    else -> Text(bridgeError.ifBlank { "Bank account unavailable." }, color = Muted, fontSize = 12.sp)
                }
            } else {
                if (isNgn && ngnProvider == "flutterwave" && paymentMethod == "bank") {
                    Column(Modifier.fillMaxWidth().border(1.dp, Rule, RoundedCornerShape(8.dp)).padding(14.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                        Text("YOUR NGN BANK ACCOUNT", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                        if (ngnAccount != null) {
                            DepositInfoRow("Account name", ngnAccount!!.optString("account_name")) { copy(ngnAccount!!.optString("account_name"), "Account name") }
                            DepositInfoRow("Bank name", ngnAccount!!.optString("bank_name")) { copy(ngnAccount!!.optString("bank_name"), "Bank name") }
                            DepositInfoRow("Account number", ngnAccount!!.optString("account_number")) { copy(ngnAccount!!.optString("account_number"), "Account number") }
                            Text("Transfer naira to this bank account. Your deposit will be converted to your USD balance automatically.", color = Muted, fontSize = 12.sp)
                        } else {
                            Text("Enter your BVN or NIN to create your permanent naira account.", color = Muted, fontSize = 12.sp)
                            OutlinedTextField(value = idNumber, onValueChange = { idNumber = it.filter(Char::isDigit).take(11) }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("11-digit BVN or NIN") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword), shape = RoundedCornerShape(5.dp))
                            NativeActionButton(if (busy) "CREATING ACCOUNT…" else "CREATE MY NAIRA ACCOUNT", true, busy || idNumber.length != 11) {
                                scope.launch {
                                    busy = true
                                    runCatching { SupabaseRepository.depositAction("virtual_account", org.json.JSONObject().put("id", idNumber)) }
                                        .onSuccess { result ->
                                            ngnAccount = result.optJSONObject("account")
                                            if (ngnAccount != null) { idNumber = ""; message = "Your naira account is ready."; success = true }
                                            else { message = result.optString("error").ifBlank { "Could not create your naira account." }; success = false }
                                        }
                                        .onFailure { message = it.message ?: "Could not create your naira account."; success = false }
                                    busy = false
                                }
                            }
                        }
                    }
                }

                if (isNgn || foreignProvider == "flutterwave") {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Payment Method", color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        val paymentMethods = if (selectedCurrency == "USD") listOf("card" to "CARD") else listOf("bank" to "BANK", "card" to "CARD")
                        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(5.dp)).background(Soft).padding(3.dp),
                            horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            paymentMethods.forEach { (value, label) ->
                                Box(Modifier.weight(1f).clip(RoundedCornerShape(4.dp))
                                    .background(if (paymentMethod == value) Paper else Color.Transparent)
                                    .border(if (paymentMethod == value) 1.dp else 0.dp, if (paymentMethod == value) Rule else Color.Transparent, RoundedCornerShape(4.dp))
                                    .clickable(enabled = !busy) { paymentMethod = value }
                                    .padding(vertical = 10.dp), contentAlignment = Alignment.Center) {
                                    Text(label, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(if (isNgn) "Amount (NGN)" else "Amount (USD)", color = Ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        OutlinedTextField(value = amount, onValueChange = { amount = it.filter { ch -> ch.isDigit() || ch == '.' }.take(16) }, modifier = Modifier.fillMaxWidth(), singleLine = true, placeholder = { Text(if (isNgn) "0" else "0.00", color = Muted) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), shape = RoundedCornerShape(5.dp))
                        if (!isNgn && validAmount && fee > 0) Text("Deposit fee: $" + String.format(Locale.US, "%.2f", fee), color = Muted, fontSize = 12.sp)
                        NativeActionButton(if (busy) "OPENING PAYMENT…" else if (isNgn && paymentMethod == "bank") "CONTINUE TO BANK TRANSFER" else "CONTINUE TO PAYMENT", true, busy || !validAmount || rate <= 0) {
                            scope.launch {
                                busy = true
                                message = ""
                                success = false
                                runCatching {
                                    val created = SupabaseRepository.depositAction("create_request", org.json.JSONObject().put("amount", paymentUsd).put("currency", selectedCurrency).put("pay_amount", payAmount))
                                    val txRef = created.optString("txRef")
                                    if (txRef.isBlank()) error("Could not create a deposit reference.")
                                    pendingTxRef = txRef
                                    if (isNgn && paymentMethod == "bank") {
                                        transfer = SupabaseRepository.depositAction("start_ngn_transfer", org.json.JSONObject().put("txRef", txRef).put("amount", payAmount))
                                        message = "Bank transfer details are ready."
                                    } else if ((selectedCurrency == "EUR" || selectedCurrency == "GBP") && paymentMethod == "bank") {
                                        val checkout = SupabaseRepository.depositAction("start_uk_eu_bank",
                                            org.json.JSONObject().put("txRef", txRef).put("amount", payAmount).put("currency", selectedCurrency))
                                        val link = checkout.optString("redirectUrl")
                                        if (link.isBlank()) error("Flutterwave bank authorization link was not returned.")
                                        openUrl(link)
                                        message = "Complete the bank authorization in Flutterwave, then return here to check payment status."
                                    } else {
                                        val checkout = SupabaseRepository.depositAction("start_checkout",
                                            org.json.JSONObject().put("txRef", txRef).put("amount", payAmount)
                                                .put("currency", selectedCurrency).put("paymentMethod", paymentMethod))
                                        val link = checkout.optString("link")
                                        if (link.isBlank()) error("Flutterwave checkout link was not returned.")
                                        openUrl(link)
                                        message = "Complete payment in Flutterwave, return here and check payment status."
                                    }
                                    success = true
                                }.onFailure {
                                    // Clear the pending reference if checkout/transfer setup fails.
                                    // Prevent the background payment checker from polling a request
                                    // that never successfully entered a payment flow.
                                    pendingTxRef = ""
                                    transfer = null
                                    message = it.message ?: "Payment could not be started."
                                    success = false
                                }
                                busy = false
                            }
                        }
                    }
                }
            }

            if (transfer != null) {
                Column(Modifier.fillMaxWidth().border(1.dp, Rule, RoundedCornerShape(8.dp)).padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("BANK TRANSFER DETAILS", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                    if (transferTimeLeft > 0) {
                        val mins = transferTimeLeft / 60
                        val secs = transferTimeLeft % 60
                        Text("TRANSFER SESSION  " + String.format(Locale.US, "%02d:%02d", mins, secs), color = Color(0xFF9A4B00), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    } else {
                        Text("The session timer has expired. Payment checks will continue while this screen remains open.", color = Muted, fontSize = 11.sp)
                    }
                    Text("₦" + String.format(Locale.US, "%,.2f", transfer!!.optDouble("amount")), color = Ink, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    DepositInfoRow("Account number", transfer!!.optString("accountNumber")) { copy(transfer!!.optString("accountNumber"), "Account number") }
                    DepositInfoRow("Bank name", transfer!!.optString("bankName")) { copy(transfer!!.optString("bankName"), "Bank name") }
                    DepositInfoRow("Beneficiary", transfer!!.optString("beneficiary")) { copy(transfer!!.optString("beneficiary"), "Beneficiary") }
                    if (transfer!!.optString("transferReference").isNotBlank()) DepositInfoRow("Reference", transfer!!.optString("transferReference")) { copy(transfer!!.optString("transferReference"), "Reference") }
                    Text("Complete your transfer using the exact amount above. BIDEX credits your balance only after Flutterwave confirms it.", color = Muted, fontSize = 12.sp)
                    NativeActionButton(if (busy) "VERIFYING…" else "CHECK PAYMENT STATUS", true, busy) {
                        scope.launch {
                            busy = true
                            runCatching { checkPayment(transfer!!.optString("txRef")) }.onFailure { message = it.message ?: "Could not verify payment."; success = false }
                            busy = false
                        }
                    }
                }
            }
            if (pendingTxRef.isNotBlank() && transfer == null) {
                Column(Modifier.fillMaxWidth().border(1.dp, Rule, RoundedCornerShape(8.dp)).padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("PAYMENT PENDING", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                    Text("After checkout, return to BIDEX and check your payment status.", color = Muted, fontSize = 12.sp)
                    NativeActionButton(if (busy) "VERIFYING…" else "CHECK PAYMENT STATUS", true, busy) {
                        scope.launch {
                            busy = true
                            runCatching { checkPayment(pendingTxRef) }.onFailure { message = it.message ?: "Payment check failed."; success = false }
                            busy = false
                        }
                    }
                }
            }
        } else {
            Column(Modifier.fillMaxWidth().background(Ink, RoundedCornerShape(9.dp)).padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("SOLANA NETWORK", color = Color(0xFFBBBBBB), fontSize = 10.sp, fontFamily = JetBrainsMonoFont, letterSpacing = 2.sp)
                Text(if (walletAddress.isBlank()) "Creating your wallet address…" else walletAddress, color = Paper, fontSize = 12.sp, fontFamily = JetBrainsMonoFont)
                NativeActionButton("COPY ADDRESS", false, walletAddress.isBlank()) { copy(walletAddress, "Wallet address") }
            }
            Column(Modifier.fillMaxWidth().border(1.dp, Rule, RoundedCornerShape(8.dp)).padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("HOW TO DEPOSIT", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                Text("1. Copy the Solana wallet address above.", color = Muted, fontSize = 12.sp)
                Text("2. Send \$BIDEX, \$SOL, \$USDT or \$USDC on the Solana network only.", color = Muted, fontSize = 12.sp)
                Text("3. Deposit is converted and added to your USD balance after confirmations.", color = Muted, fontSize = 12.sp)
            }
            Column(Modifier.fillMaxWidth().border(1.dp, Rule, RoundedCornerShape(8.dp)).padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("\$BIDEX APP CONTRACT ADDRESS", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                val mint = "3DZkJb2jCSLkqXBZJvVGohzXg6CNeRq7mMfq2pADzQsZ"
                Text(mint, color = Ink, fontSize = 11.sp, fontFamily = JetBrainsMonoFont)
                NativeActionButton("COPY CONTRACT", false) { copy(mint, "BIDEX contract") }
                Text("Buy \$BIDEX on bidexbank.com and other Solana DEXs. Do not send crypto to the contract address.", color = Muted, fontSize = 12.sp)
            }
            if (cryptoNotice.isNotBlank()) Text(cryptoNotice, color = Ink, fontSize = 12.sp)
        }

        if (message.isNotBlank()) Text(message, color = if (success) Ink else Color(0xFFB00020), fontSize = 12.sp)
        if (currencies.isEmpty() && !loading) {
            Text("No deposit currencies are currently available.", color = Muted, fontSize = 12.sp)
            Button(onClick = { message = ""; loading = true; configRetry++ },
                enabled = !busy, modifier = Modifier.fillMaxWidth().height(40.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Soft, contentColor = Ink)) {
                Text("RETRY DEPOSIT OPTIONS", fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun DepositInfoRow(label: String, value: String, onCopy: () -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(label, color = Muted, fontSize = 11.sp)
            Text(value, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, fontFamily = JetBrainsMonoFont)
        }
        Text("COPY", color = Ink, fontSize = 9.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clickable { onCopy() }.padding(8.dp))
    }
    Box(Modifier.fillMaxWidth().height(1.dp).background(Rule))
}

@Composable
private fun NativeActionButton(label: String, primary: Boolean, disabled: Boolean = false, onClick: () -> Unit) {
    Button(
        onClick = onClick, enabled = !disabled, modifier = Modifier.fillMaxWidth().height(44.dp),
        shape = RoundedCornerShape(5.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = if (primary) Ink else Paper,
            contentColor = if (primary) Paper else Ink,
            disabledContainerColor = Soft,
            disabledContentColor = Muted
        )
    ) { Text(label, fontSize = 12.sp, fontWeight = FontWeight.Bold) }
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
                .padding(horizontal = 12.dp).padding(top = 4.dp, bottom = 24.dp),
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
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Icon(
                        imageVector = tab.icon,
                        contentDescription = tab.label,
                        tint = BrandGreen,
                        modifier = Modifier.size(20.dp)
                    )
                    Text(tab.label, color = BrandGreen, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}