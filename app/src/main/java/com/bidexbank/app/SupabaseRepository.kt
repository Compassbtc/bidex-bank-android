package com.bidexbank.app

import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.handleDeeplinks
import io.github.jan.supabase.auth.providers.builtin.Email
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.JsonElement
import java.net.HttpURLConnection
import java.net.URL

@Serializable
data class BidexProfile(
    val id: String,
    @SerialName("full_name") val fullName: String,
    val email: String,
    val balance: Double,
    val frozen: Boolean,
    @SerialName("created_at") val createdAt: String? = null,
    val country: String? = null,
    val phone: String? = null,
    @SerialName("biometrics_enabled") val biometricsEnabled: Boolean = false,
    @SerialName("referral_code") val referralCode: String? = null
)

@Serializable
data class BidexTransaction(
    val id: String,
    val type: String,
    val direction: String,
    val amount: Double,
    val status: String,
    val description: String,
    @SerialName("created_at") val createdAt: String
)

@Serializable
data class BidexInvestment(
    val id: String,
    val amount: Double,
    @SerialName("term_days") val termDays: Int,
    val apy: Double,
    @SerialName("total_return") val totalReturn: Double,
    @SerialName("start_at") val startAt: String? = null,
    @SerialName("maturity_at") val maturityAt: String? = null,
    val status: String
)

@Serializable
data class BidexBeneficiary(
    val id: String,
    val label: String,
    @SerialName("account_name") val accountName: String,
    @SerialName("account_number") val accountNumber: String,
    @SerialName("bank_name") val bankName: String,
    val currency: String,
    val country: String? = null,
    @SerialName("bank_code") val bankCode: String? = null,
    @SerialName("swift_code") val swiftCode: String? = null,
    @SerialName("routing_number") val routingNumber: String? = null
)

@Serializable
data class BidexWallet(
    val address: String,
    @SerialName("token_accounts") val tokenAccounts: JsonElement? = null
)

@Serializable
data class BidexSocialOrder(
    val id: String,
    @SerialName("service_name") val serviceName: String,
    val platform: String? = null,
    val target: String? = null,
    val quantity: Int,
    val status: String,
    @SerialName("charged_usd") val chargedUsd: Double,
    @SerialName("created_at") val createdAt: String,
    val delivery: List<String>? = null
)

@Serializable
data class BidexDashboard(
    val profile: BidexProfile,
    val transactions: List<BidexTransaction>,
    val investments: List<BidexInvestment> = emptyList(),
    val beneficiaries: List<BidexBeneficiary> = emptyList(),
    val wallet: BidexWallet? = null,
    @SerialName("social_orders") val socialOrders: List<BidexSocialOrder> = emptyList()
)

object SupabaseRepository {
    // Initialize Supabase only when an auth operation is requested. This keeps
    // a missing or malformed build-time configuration from crashing MainActivity
    // during its first session-recovery check.
    private val client by lazy(LazyThreadSafetyMode.SYNCHRONIZED) {
        require(BuildConfig.SUPABASE_URL.isNotBlank() && BuildConfig.SUPABASE_PUBLISHABLE_KEY.isNotBlank()) {
            "Supabase is not configured in this Android build. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to the build environment."
        }
        createSupabaseClient(
            supabaseUrl = BuildConfig.SUPABASE_URL,
            supabaseKey = BuildConfig.SUPABASE_PUBLISHABLE_KEY
        ) {
            install(Auth) {
                host = "reset-password"
                scheme = "bidex"
            }
        }
    }

    private val json = Json { ignoreUnknownKeys = true }

    fun currentUserId(): String? {
        if (BuildConfig.SUPABASE_URL.isBlank() || BuildConfig.SUPABASE_PUBLISHABLE_KEY.isBlank()) return null
        return runCatching { client.auth.currentSessionOrNull()?.user?.id }.getOrNull()
    }

    fun webAuthSessionJson(): String {
        val session = client.auth.currentSessionOrNull()
            ?: error("Your session has expired. Please sign in again.")
        val user = session.user
            ?: error("Your signed-in user could not be loaded.")
        val expiresIn = session.expiresIn.toLong()
        val expiresAt = System.currentTimeMillis() / 1000L + expiresIn
        val providers = org.json.JSONArray().put("email")
        val userJson = org.json.JSONObject()
            .put("id", user.id)
            .put("email", user.email)
            .put("aud", "authenticated")
            .put("role", "authenticated")
            .put("app_metadata", org.json.JSONObject()
                .put("provider", "email")
                .put("providers", providers))
            .put("user_metadata", org.json.JSONObject())
        return org.json.JSONObject()
            .put("access_token", session.accessToken)
            .put("refresh_token", session.refreshToken)
            .put("token_type", session.tokenType)
            .put("expires_in", expiresIn)
            .put("expires_at", expiresAt)
            .put("user", userJson)
            .toString()
    }

    suspend fun signIn(email: String, password: String): BidexDashboard {
        require(email.isNotBlank() && password.isNotBlank()) { "Enter your email and password." }
        client.auth.signInWith(Email) {
            this.email = email
            this.password = password
        }
        return loadDashboard()
    }

    suspend fun loadAdminData(): String = withContext(Dispatchers.IO) {
        val accessToken = client.auth.currentSessionOrNull()?.accessToken
            ?: error("Your session has expired. Please sign in again.")
        val connection = (URL("${BuildConfig.API_BASE_URL}/api/native/v1/admin")
            .openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 15_000
            readTimeout = 25_000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Authorization", "Bearer $accessToken")
            setRequestProperty("Cache-Control", "no-store")
        }
        try {
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val responseText = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (status !in 200..299) {
                val message = runCatching {
                    json.parseToJsonElement(responseText).jsonObject["message"]?.toString()?.trim('"')
                }.getOrNull()
                error(message ?: if (status == 403) "Admin access is not enabled for this account." else "Admin service returned HTTP $status.")
            }
            responseText
        } finally {
            connection.disconnect()
        }
    }

    suspend fun performAdminAction(payload: org.json.JSONObject): String = withContext(Dispatchers.IO) {
        val accessToken = client.auth.currentSessionOrNull()?.accessToken
            ?: error("Your session has expired. Please sign in again.")
        val connection = (URL("${BuildConfig.API_BASE_URL}/api/native/v1/admin")
            .openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 15_000
            readTimeout = 120_000
            doOutput = true
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("Authorization", "Bearer $accessToken")
            setRequestProperty("Cache-Control", "no-store")
        }
        try {
            connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val responseText = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (status !in 200..299) {
                val message = runCatching {
                    json.parseToJsonElement(responseText).jsonObject["message"]?.toString()?.trim('"')
                }.getOrNull()
                error(message ?: "Admin operation failed (HTTP $status).")
            }
            responseText
        } finally {
            connection.disconnect()
        }
    }

    suspend fun loadDashboard(): BidexDashboard = withContext(Dispatchers.IO) {
        val accessToken = client.auth.currentSessionOrNull()?.accessToken
            ?: error("Your session has expired. Please sign in again.")

        val connection = (URL("${BuildConfig.API_BASE_URL}/api/native/v1/dashboard")
            .openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 15_000
            readTimeout = 20_000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Authorization", "Bearer $accessToken")
            setRequestProperty("Cache-Control", "no-store")
        }

        try {
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val responseText = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (status !in 200..299) {
                val message = runCatching {
                    json.parseToJsonElement(responseText)
                        .jsonObject["message"]?.toString()?.trim('"')
                }.getOrNull()
                error(message ?: "Account service returned HTTP $status.")
            }
            val dashboard = json.decodeFromString<BidexDashboard>(responseText)
            // Optional enrichment requests are kept sequential to avoid coroutine-scope
            // dependencies and preserve dashboard availability when either call fails.
            val investmentsResponse = runCatching { listNativeInvestments() }.getOrNull()
            val beneficiariesResponse = runCatching { listNativeBeneficiaries() }.getOrNull()
            val nativeInvestments = investmentsResponse?.optJSONArray("result")?.let { rows ->
                runCatching { json.decodeFromString<List<BidexInvestment>>(rows.toString()) }.getOrNull()
            }
            val nativeBeneficiaries = beneficiariesResponse?.optJSONArray("result")?.let { rows ->
                runCatching { json.decodeFromString<List<BidexBeneficiary>>(rows.toString()) }.getOrNull()
            }
            dashboard.copy(
                investments = nativeInvestments ?: dashboard.investments,
                beneficiaries = nativeBeneficiaries ?: dashboard.beneficiaries
            )
        } finally {
            connection.disconnect()
        }
    }

    private suspend fun postNativeSignup(payload: String): String = withContext(Dispatchers.IO) {
        val connection = (URL("${BuildConfig.API_BASE_URL}/api/native/v1/signup")
            .openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 15_000
            readTimeout = 20_000
            doOutput = true
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("apikey", BuildConfig.SUPABASE_PUBLISHABLE_KEY)
            setRequestProperty("Cache-Control", "no-store")
        }
        try {
            connection.outputStream.use { it.write(payload.toByteArray(Charsets.UTF_8)) }
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val responseText = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (status !in 200..299) {
                val message = runCatching {
                    json.parseToJsonElement(responseText).jsonObject["message"]?.toString()?.trim('"')
                }.getOrNull()
                error(message ?: "Registration service returned HTTP $status.")
            }
            responseText
        } finally {
            connection.disconnect()
        }
    }

    suspend fun sendSignupOtp(email: String) {
        require(email.isNotBlank() && email.contains("@")) { "Enter a valid email address." }
        val payload = org.json.JSONObject()
            .put("action", "send")
            .put("email", email.trim().lowercase())
            .toString()
        postNativeSignup(payload)
    }

    suspend fun completeSignup(
        email: String,
        code: String,
        password: String,
        fullName: String,
        pin: String,
        referralCode: String = ""
    ): BidexDashboard {
        require(code.matches(Regex("[0-9]{6}"))) { "Enter the 6-digit verification code." }
        require(pin.matches(Regex("[0-9]{4}"))) { "PIN must be exactly 4 digits." }

        val signedInEmail = client.auth.currentSessionOrNull()?.user?.email
        if (!signedInEmail.equals(email.trim(), ignoreCase = true)) {
            val payload = org.json.JSONObject()
                .put("action", "verify")
                .put("email", email.trim().lowercase())
                .put("code", code)
                .put("password", password)
                .put("fullName", fullName.trim())
                .toString()
            postNativeSignup(payload)

            client.auth.signInWith(Email) {
                this.email = email.trim()
                this.password = password
            }
        }

        // If PIN setup was interrupted after account creation, retry only the
        // authenticated PIN RPC instead of consuming the email code a second time.
        setSignupPin(pin)
        if (referralCode.isNotBlank()) {
            runCatching { applyReferralCode(referralCode.trim()) }
        }
        return loadDashboard()
    }

    private suspend fun applyReferralCode(code: String) = withContext(Dispatchers.IO) {
        val accessToken = client.auth.currentSessionOrNull()?.accessToken
            ?: error("Your session has expired. Sign in again to apply the referral code.")
        val connection = (URL("${BuildConfig.SUPABASE_URL}/rest/v1/rpc/apply_referral")
            .openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 15_000
            readTimeout = 15_000
            doOutput = true
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("apikey", BuildConfig.SUPABASE_PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer $accessToken")
            setRequestProperty("Cache-Control", "no-store")
        }
        try {
            connection.outputStream.use {
                it.write(org.json.JSONObject().put("_code", code).toString().toByteArray(Charsets.UTF_8))
            }
            val status = connection.responseCode
            if (status !in 200..299) {
                val responseText = connection.errorStream?.bufferedReader()?.use { it.readText() }.orEmpty()
                error("Referral code could not be applied: ${responseText.take(300)}")
            }
        } finally {
            connection.disconnect()
        }
    }

    private suspend fun setSignupPin(pin: String) = withContext(Dispatchers.IO) {
        val accessToken = client.auth.currentSessionOrNull()?.accessToken
            ?: error("Sign-in completed, but your session is missing. Please sign in again.")
        val connection = (URL("${BuildConfig.SUPABASE_URL}/rest/v1/rpc/set_signup_pin")
            .openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 15_000
            readTimeout = 15_000
            doOutput = true
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("apikey", BuildConfig.SUPABASE_PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer $accessToken")
            setRequestProperty("Cache-Control", "no-store")
        }
        try {
            connection.outputStream.use {
                it.write(org.json.JSONObject().put("_pin", pin).toString().toByteArray(Charsets.UTF_8))
            }
            val status = connection.responseCode
            if (status !in 200..299) {
                val responseText = connection.errorStream?.bufferedReader()?.use { it.readText() }.orEmpty()
                val message = runCatching {
                    json.parseToJsonElement(responseText).jsonObject["message"]?.toString()?.trim('"')
                }.getOrNull()
                error(message ?: "Your account was created, but PIN setup failed. Sign in and contact support before making transactions.")
            }
        } finally {
            connection.disconnect()
        }
    }

    /**
     * Calls the authenticated server-only BIDEX native API.
     * Provider secrets remain on the server; only the user's Supabase access token
     * is sent from the Android client.
     *
     * Array results are returned under the "result" key so callers can consume
     * both object and list responses through a single JSONObject contract.
     */
    suspend fun callNativeApi(
        action: String,
        data: org.json.JSONObject = org.json.JSONObject()
    ): org.json.JSONObject = withContext(Dispatchers.IO) {
        require(action.isNotBlank() && action.length <= 80) { "Invalid BIDEX operation." }
        val accessToken = client.auth.currentSessionOrNull()?.accessToken
            ?: error("Your session has expired. Please sign in again.")
        val nativeApiBaseUrl = BuildConfig.API_BASE_URL.trim().trimEnd('/')
        require(nativeApiBaseUrl.startsWith("https://")) { "The BIDEX API endpoint must use HTTPS." }
        val connection = (URL("$nativeApiBaseUrl/api/native")
            .openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 20_000
            readTimeout = 60_000
            doOutput = true
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("Authorization", "Bearer $accessToken")
            setRequestProperty("Cache-Control", "no-store")
        }
        try {
            val body = org.json.JSONObject()
                .put("action", action)
                .put("data", org.json.JSONObject(data.toString()))
            connection.outputStream.use {
                it.write(body.toString().toByteArray(Charsets.UTF_8))
            }
            val status = connection.responseCode
            val responseText = (if (status in 200..299) connection.inputStream else connection.errorStream)
                ?.bufferedReader()?.use { it.readText() }.orEmpty()
            val envelope = runCatching { org.json.JSONObject(responseText) }
                .getOrElse { error("BIDEX API returned an unreadable response (HTTP $status).") }
            if (status !in 200..299 || !envelope.optBoolean("success", false)) {
                val message = envelope.optString("error").ifBlank {
                    "BIDEX operation failed (HTTP $status)."
                }
                error("$message (HTTP $status)")
            }
            when (val result = envelope.opt("data")) {
                is org.json.JSONObject -> result
                is org.json.JSONArray -> org.json.JSONObject().put("result", result)
                null, org.json.JSONObject.NULL -> org.json.JSONObject()
                else -> org.json.JSONObject().put("result", result)
            }
        } finally {
            connection.disconnect()
        }
    }

    data class NativeApiTestResult(
        val operation: String,
        val passed: Boolean,
        val detail: String
    )

    /** Authenticated read-only smoke checks for the currently signed-in user. */
    suspend fun testNativeApiReadOperations(): List<NativeApiTestResult> {
        val reads = listOf(
            "payout.rate" to org.json.JSONObject().put("to", "NGN"),
            "payout.banks" to org.json.JSONObject().put("country", "NG"),
            "beneficiaries.list" to org.json.JSONObject(),
            "recipients.list" to org.json.JSONObject(),
            "investment.list" to org.json.JSONObject(),
            "marketplace.sms.services" to org.json.JSONObject(),
            "marketplace.social.catalogue" to org.json.JSONObject(),
            "utility.countries" to org.json.JSONObject(),
            "betting.billers" to org.json.JSONObject(),
        )
        return reads.map { (action, data) ->
            runCatching { callNativeApi(action, data) }.fold(
                onSuccess = { NativeApiTestResult(action, true, "Authenticated read succeeded.") },
                onFailure = { NativeApiTestResult(action, false, it.message ?: "Read request failed.") }
            )
        }
    }

    /**
     * Sends intentionally incomplete payment/purchase requests. The server's
     * required-field validators must reject these before any RPC debit or
     * provider dispatch. This is a validation preflight, not a provider sandbox.
     */
    /**
     * Sends deliberately incomplete payment/purchase requests as a cautious preflight.
     * The unified route maps both validation and downstream failures to HTTP 400,
     * so an HTTP status alone cannot certify that processing stopped before a debit
     * or provider dispatch. These results are therefore never marked as passed.
     */
    suspend fun testSafePaymentValidation(): List<NativeApiTestResult> {
        val cases = listOf(
            "transfer.internal" to org.json.JSONObject(),
            "transfer.internal-biometric" to org.json.JSONObject(),
            "transfer.bank" to org.json.JSONObject(),
            "transfer.bank-biometric" to org.json.JSONObject(),
            "investment.create" to org.json.JSONObject(),
            "investment.create-biometric" to org.json.JSONObject(),
            "payout.submit" to org.json.JSONObject(),
            "marketplace.sms.create" to org.json.JSONObject(),
            "marketplace.social.order" to org.json.JSONObject(),
            "utility.purchase" to org.json.JSONObject(),
            "betting.purchase" to org.json.JSONObject(),
        )
        return cases.map { (action, data) ->
            try {
                callNativeApi(action, data)
                NativeApiTestResult(
                    action,
                    false,
                    "Unexpectedly accepted incomplete request. Do not enable live payments until investigated."
                )
            } catch (error: Throwable) {
                val detail = error.message ?: "Unknown failure."
                val statusRejected = detail.contains("(HTTP 400)") || detail.contains("(HTTP 422)")
                NativeApiTestResult(
                    action,
                    false,
                    if (statusRejected) {
                        "Incomplete request returned HTTP 400/422, but the server does not distinguish validation rejection from downstream errors. This is not proof that debit/provider processing was prevented: $detail"
                    } else {
                        "Could not confirm a safe validation rejection: $detail"
                    }
                )
            }
        }
    }

    // Typed entry points keep screen code on the same authenticated API contract.
    suspend fun loadSmsOrders(): List<org.json.JSONObject> {
        val rows = authenticatedTableRows(
            "sms_orders?select=id,service_name,number,code,state,price_usd,created_at,ends_at,refunded&order=created_at.desc&limit=20"
        )
        return (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
    }

    suspend fun loadReferralCount(): Int {
        val response = authenticatedRpc("referral_count", "{}")
        val raw = response.trim()
        if (raw.isBlank() || raw == "null") return 0
        return raw.toIntOrNull() ?: error("Referral count response was invalid.")
    }

    suspend fun loadInvestmentRoi(): Double {
        val rows = authenticatedTableRows("app_settings?select=investment_roi_percent&limit=1")
        val configured = rows.optJSONObject(0)?.optDouble("investment_roi_percent", 20.0) ?: 20.0
        return configured.takeIf { it.isFinite() && it > 0.0 } ?: 20.0
    }

    suspend fun loadPayoutCurrencies(): List<org.json.JSONObject> {
        val rows = authenticatedTableRows("fx_rates?select=code,name,symbol,withdraw_rate,withdraw_enabled&order=code")
        return (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
            .filter { it.optBoolean("withdraw_enabled", true) }
    }

    suspend fun submitBankPayout(
        amountUsd: Double,
        pin: String,
        meta: org.json.JSONObject,
        saveBeneficiary: Boolean,
        beneficiary: org.json.JSONObject
    ): org.json.JSONObject {
        require(amountUsd.isFinite() && amountUsd > 0) { "Enter a valid payout amount." }
        require(pin.matches(Regex("[0-9]{4}"))) { "PIN must be exactly 4 digits." }
        return callNativeApi(
            "transfer.bank",
            org.json.JSONObject()
                .put("amount", amountUsd)
                .put("pin", pin)
                .put("meta", meta)
                .put("saveBeneficiary", saveBeneficiary)
                .put("beneficiary", beneficiary)
        )
    }

    suspend fun submitBankPayoutBiometric(
        activity: androidx.fragment.app.FragmentActivity,
        amountUsd: Double,
        meta: org.json.JSONObject
    ): org.json.JSONObject {
        require(amountUsd.isFinite() && amountUsd > 0) { "Enter a valid payout amount." }
        val authorizationId = authorizeNativePayment(
            activity,
            "bank_transfer",
            org.json.JSONObject().put("amount", amountUsd).put("meta", meta),
            "Authorize bank transfer"
        )
        return callNativeApi(
            "transfer.bank-biometric",
            org.json.JSONObject()
                .put("amount", amountUsd)
                .put("authorizationId", authorizationId)
                .put("meta", meta)
        )
    }

    suspend fun saveNativeBeneficiary(details: org.json.JSONObject) =
        callNativeApi("beneficiaries.save", details)

    suspend fun deleteNativeBeneficiary(id: String) {
        require(id.matches(Regex("[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}"))) {
            "Saved bank account reference is invalid."
        }
        callNativeApi("beneficiaries.delete", org.json.JSONObject().put("id", id))
    }

    suspend fun resolveNativeNgnAccount(accountNumber: String, bankCode: String) =
        callNativeApi(
            "payout.resolve-ngn-account",
            org.json.JSONObject().put("accountNumber", accountNumber).put("bankCode", bankCode)
        )

    suspend fun loadNativePayoutBanks(country: String) =
        callNativeApi("payout.banks", org.json.JSONObject().put("country", country))

    suspend fun loadNativePayoutRate(currency: String) =
        callNativeApi("payout.rate", org.json.JSONObject().put("to", currency).put("kind", "withdraw"))

    suspend fun listNativeBeneficiaries() = callNativeApi("beneficiaries.list")
    suspend fun listNativeRecipients() = callNativeApi("recipients.list")
    suspend fun listNativeInvestments() = callNativeApi("investment.list")
    suspend fun listNativeSmsServices() = callNativeApi("marketplace.sms.services")
    suspend fun listNativeSocialCatalogue() = callNativeApi("marketplace.social.catalogue")
    suspend fun listNativeUtilityCountries() = callNativeApi("utility.countries")
    suspend fun listNativeBettingBillers() = callNativeApi("betting.billers")

    private suspend fun biometricEdgeFunction(body: org.json.JSONObject): org.json.JSONObject = withContext(Dispatchers.IO) {
        val token = client.auth.currentSessionOrNull()?.accessToken
            ?: error("Your session has expired. Please sign in again.")
        val connection = (URL("${BuildConfig.SUPABASE_URL}/functions/v1/native-biometric-payments")
            .openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 15_000
            readTimeout = 30_000
            doOutput = true
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("apikey", BuildConfig.SUPABASE_PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer $token")
            setRequestProperty("Cache-Control", "no-store")
        }
        try {
            connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val text = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            val result = runCatching { org.json.JSONObject(text) }.getOrElse {
                error("Biometric authorization returned an unreadable response (HTTP $status).")
            }
            if (status !in 200..299 || result.has("error")) {
                error(result.optString("error").ifBlank { "Biometric authorization failed (HTTP $status)." })
            }
            result
        } finally {
            connection.disconnect()
        }
    }

    suspend fun registerNativeBiometricDevice(activity: androidx.fragment.app.FragmentActivity) {
        val deviceId = NativeBiometricSigner.deviceId(activity)
        try {
            val begin = biometricEdgeFunction(
                org.json.JSONObject().put("action", "begin-registration").put("deviceId", deviceId)
            )
            val payload = begin.getString("payload")
            val signature = NativeBiometricSigner.signWithBiometric(
                activity, payload, "Register BIDEX biometrics"
            )
            biometricEdgeFunction(
                org.json.JSONObject()
                    .put("action", "complete-registration")
                    .put("deviceId", deviceId)
                    .put("challengeId", begin.getString("challengeId"))
                    .put("publicKeyJwk", NativeBiometricSigner.publicJwk(activity))
                    .put("signature", signature)
                    .put("label", android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL)
            )
        } catch (error: Throwable) {
            NativeBiometricSigner.deleteSigningKey()
            throw error
        }
    }

    suspend fun revokeNativeBiometricDevice(context: android.content.Context) {
        val deviceId = NativeBiometricSigner.deviceId(context)
        biometricEdgeFunction(
            org.json.JSONObject().put("action", "revoke-device").put("deviceId", deviceId)
        )
        NativeBiometricSigner.deleteSigningKey()
    }

    suspend fun authorizeNativePayment(
        activity: androidx.fragment.app.FragmentActivity,
        purpose: String,
        details: org.json.JSONObject,
        title: String
    ): String {
        val authorizationRaw = authenticatedRpc(
            "create_payment_authorization",
            org.json.JSONObject()
                .put("_purpose", purpose)
                .put("_details", details)
                .toString()
        )
        val authorizationId = authorizationRaw.trim().trim('"')
        require(authorizationId.matches(Regex("[0-9a-fA-F-]{36}"))) {
            "BIDEX did not return a valid payment authorization."
        }
        return signNativePaymentAuthorization(activity, authorizationId, title)
    }

    suspend fun signNativePaymentAuthorization(
        activity: androidx.fragment.app.FragmentActivity,
        authorizationId: String,
        title: String
    ): String {
        require(authorizationId.matches(Regex("[0-9a-fA-F-]{36}"))) {
            "BIDEX did not return a valid payment authorization."
        }
        val deviceId = NativeBiometricSigner.deviceId(activity)
        val challenge = biometricEdgeFunction(
            org.json.JSONObject().put("action", "create-payment-challenge")
                .put("deviceId", deviceId).put("authorizationId", authorizationId)
        )
        val signature = NativeBiometricSigner.signWithBiometric(activity, challenge.getString("payload"), title)
        biometricEdgeFunction(
            org.json.JSONObject().put("action", "verify-payment").put("deviceId", deviceId)
                .put("challengeId", challenge.getString("challengeId")).put("signature", signature)
        )
        return authorizationId
    }

    suspend fun internalTransferBiometric(
        activity: androidx.fragment.app.FragmentActivity,
        email: String,
        amount: Double,
        note: String,
        saveRecipient: Boolean = false,
        label: String = ""
    ) {
        require(email.isNotBlank() && email.contains("@")) { "Enter the recipient's BIDEX email." }
        require(amount.isFinite() && amount > 0) { "Enter a valid transfer amount." }
        val normalizedEmail = email.trim().lowercase()
        val normalizedNote = note.trim()
        val details = org.json.JSONObject()
            .put("email", normalizedEmail)
            .put("amount", amount)
            .put("currency", "USD")
            .put("note", normalizedNote)
        val authorizationId = authorizeNativePayment(
            activity, "internal_transfer", details, "Authorize BIDEX transfer"
        )
        callNativeApi(
            "transfer.internal-biometric",
            org.json.JSONObject()
                .put("email", normalizedEmail)
                .put("amount", amount)
                .put("authorizationId", authorizationId)
                .put("note", normalizedNote)
                .put("saveRecipient", saveRecipient)
                .put("label", label.trim().ifBlank { normalizedEmail })
        )
    }

    suspend fun subscribeInvestmentBiometric(
        activity: androidx.fragment.app.FragmentActivity,
        amount: Double,
        termDays: Int
    ) {
        require(amount.isFinite() && amount >= 100) { "The minimum investment is $100." }
        require(termDays in listOf(90, 180, 365)) { "Select a valid investment term." }
        val details = org.json.JSONObject()
            .put("amount", amount)
            .put("term_days", termDays)
        val authorizationId = authorizeNativePayment(
            activity, "investment", details, "Authorize BIDEX investment"
        )
        callNativeApi(
            "investment.create-biometric",
            org.json.JSONObject()
                .put("amount", amount)
                .put("term_days", termDays)
                .put("authorizationId", authorizationId)
        )
    }

    suspend fun internalTransfer(
        email: String,
        amount: Double,
        pin: String,
        note: String,
        saveRecipient: Boolean = false,
        label: String = ""
    ) {
        require(email.isNotBlank() && email.contains("@")) { "Enter the recipient's BIDEX email." }
        require(amount.isFinite() && amount > 0) { "Enter a valid transfer amount." }
        require(pin.matches(Regex("[0-9]{4}"))) { "PIN must be exactly 4 digits." }
        callNativeApi(
            "transfer.internal",
            org.json.JSONObject()
                .put("email", email.trim().lowercase())
                .put("amount", amount)
                .put("pin", pin)
                .put("note", note.trim())
                .put("saveRecipient", saveRecipient)
                .put("label", label.trim().ifBlank { email.trim().lowercase() })
        )
    }

    suspend fun deleteNativeRecipient(id: String) =
        callNativeApi("recipients.delete", org.json.JSONObject().put("id", id))

    suspend fun subscribeInvestment(amount: Double, termDays: Int, pin: String) {
        require(amount.isFinite() && amount >= 100) { "The minimum investment is $100." }
        require(termDays in listOf(90, 180, 365)) { "Select a valid investment term." }
        require(pin.matches(Regex("[0-9]{4}"))) { "PIN must be exactly 4 digits." }
        callNativeApi(
            "investment.create",
            org.json.JSONObject()
                .put("amount", amount)
                .put("term_days", termDays)
                .put("pin", pin)
        )
    }

    suspend fun withdrawInvestment(investmentId: String, pin: String) {
        require(investmentId.isNotBlank()) { "Investment reference is missing." }
        require(pin.matches(Regex("[0-9]{4}"))) { "Enter your 4-digit transaction PIN." }
        val payload = org.json.JSONObject()
            .put("_investment_id", investmentId)
            .put("_pin", pin)
            .toString()
        authenticatedRpc("withdraw_investment", payload)
    }

    suspend fun withdrawInvestmentBiometric(
        activity: androidx.fragment.app.FragmentActivity,
        investmentId: String
    ) {
        require(investmentId.isNotBlank()) { "Investment reference is missing." }
        val details = org.json.JSONObject().put("investment_id", investmentId)
        val authorizationId = authorizeNativePayment(
            activity, "investment", details, "Authorize investment withdrawal"
        )
        authenticatedRpc(
            "withdraw_investment_passkey",
            org.json.JSONObject()
                .put("_investment_id", investmentId)
                .put("_authorization_id", authorizationId)
                .toString()
        )
    }

    private suspend fun authenticatedTableRows(path: String): org.json.JSONArray = withContext(Dispatchers.IO) {
        val accessToken = client.auth.currentSessionOrNull()?.accessToken
            ?: error("Your session has expired. Please sign in again.")
        val connection = (URL("${BuildConfig.SUPABASE_URL}/rest/v1/$path")
            .openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 15_000
            readTimeout = 20_000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("apikey", BuildConfig.SUPABASE_PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer $accessToken")
            setRequestProperty("Cache-Control", "no-store")
        }
        try {
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val response = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (status !in 200..299) error("Exchange balance lookup failed (HTTP $status).")
            org.json.JSONArray(response)
        } finally {
            connection.disconnect()
        }
    }

    /** Reads only the signed-in user's USDT and BIDEX ledgers; USD is in the dashboard profile. */
    suspend fun loadExchangeBalances(): org.json.JSONObject {
        val userId = currentUserId() ?: error("Your session has expired. Please sign in again.")
        val usdtRows = authenticatedTableRows(
            "stablecoin_balances?select=balance&user_id=eq.$userId&token=eq.USDT"
        )
        val bidexRows = authenticatedTableRows(
            "bidex_balances?select=balance&user_id=eq.$userId"
        )
        return org.json.JSONObject()
            .put("usdt", usdtRows.optJSONObject(0)?.optDouble("balance", 0.0) ?: 0.0)
            .put("bidex", bidexRows.optJSONObject(0)?.optDouble("balance", 0.0) ?: 0.0)
    }

    suspend fun refreshExchangeBidexRate(): org.json.JSONObject =
        callNativeApi("exchange.bidex-rate")

    private fun exchangeCurrencyScale(currency: String): Int =
        if (currency in listOf("USD", "USDT", "BIDEX")) 2 else 0

    private fun validateExchangePair(fromCurrency: String, toCurrency: String, amount: Double) {
        require(fromCurrency in listOf("USD", "USDT", "BIDEX") &&
            toCurrency in listOf("USD", "USDT", "BIDEX") && fromCurrency != toCurrency) {
            "Select two different supported currencies."
        }
        require(amount.isFinite() && amount > 0 &&
            java.math.BigDecimal.valueOf(amount).stripTrailingZeros().scale() <= exchangeCurrencyScale(fromCurrency)) {
            "Enter a valid amount using the supported currency precision."
        }
    }

    suspend fun exchangeCurrencies(
        fromCurrency: String,
        toCurrency: String,
        amount: Double,
        pin: String
    ): org.json.JSONObject {
        validateExchangePair(fromCurrency, toCurrency, amount)
        require(pin.matches(Regex("[0-9]{4}"))) { "PIN must be exactly 4 digits." }
        val response = authenticatedRpc(
            "exchange_currencies",
            org.json.JSONObject()
                .put("_from_currency", fromCurrency)
                .put("_to_currency", toCurrency)
                .put("_amount", amount)
                .put("_pin", pin)
                .toString()
        )
        return org.json.JSONObject(response)
    }

    suspend fun exchangeCurrenciesBiometric(
        activity: androidx.fragment.app.FragmentActivity,
        fromCurrency: String,
        toCurrency: String,
        amount: Double
    ): org.json.JSONObject {
        validateExchangePair(fromCurrency, toCurrency, amount)
        val details = org.json.JSONObject()
            .put("from_currency", fromCurrency)
            .put("to_currency", toCurrency)
            .put("amount", amount)
        val authorizationId = authorizeNativePayment(
            activity, "stablecoin_exchange", details, "Authorize BIDEX exchange"
        )
        val response = authenticatedRpc(
            "exchange_currencies_passkey",
            org.json.JSONObject()
                .put("_from_currency", fromCurrency)
                .put("_to_currency", toCurrency)
                .put("_amount", amount)
                .put("_authorization_id", authorizationId)
                .toString()
        )
        return org.json.JSONObject(response)
    }

    private suspend fun authenticatedRpc(function: String, payload: String): String = withContext(Dispatchers.IO) {
        val accessToken = client.auth.currentSessionOrNull()?.accessToken
            ?: error("Your session has expired. Please sign in again.")
        val connection = (URL("${BuildConfig.SUPABASE_URL}/rest/v1/rpc/$function")
            .openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 15_000
            readTimeout = 20_000
            doOutput = true
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("apikey", BuildConfig.SUPABASE_PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer $accessToken")
            setRequestProperty("Cache-Control", "no-store")
        }
        try {
            connection.outputStream.use { it.write(payload.toByteArray(Charsets.UTF_8)) }
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val responseText = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (status !in 200..299) {
                val message = runCatching {
                    val parsed = json.parseToJsonElement(responseText).jsonObject
                    (parsed["message"] ?: parsed["msg"])?.toString()?.trim('"')
                }.getOrNull()
                error(message ?: "BIDEX transaction failed (HTTP $status).")
            }
            responseText
        } finally {
            connection.disconnect()
        }
    }

    private suspend fun depositHttp(method: String, payload: org.json.JSONObject? = null): org.json.JSONObject = withContext(Dispatchers.IO) {
        val accessToken = client.auth.currentSessionOrNull()?.accessToken
            ?: error("Your session has expired. Please sign in again.")
        val connection = (URL("${BuildConfig.API_BASE_URL}/api/native/v1/deposit")
            .openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 20_000
            readTimeout = 45_000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("Authorization", "Bearer $accessToken")
            setRequestProperty("Cache-Control", "no-store")
            if (method == "POST") doOutput = true
        }
        try {
            if (method == "POST" && payload != null) {
                connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            }
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val responseText = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            val result = runCatching { org.json.JSONObject(responseText) }.getOrElse { org.json.JSONObject() }
            if (status !in 200..299) {
                error(result.optString("message").ifBlank { "Deposit service returned HTTP $status." })
            }
            result
        } finally {
            connection.disconnect()
        }
    }

    suspend fun loadDepositConfig(): org.json.JSONObject = depositHttp("GET")

    suspend fun depositAction(action: String, values: org.json.JSONObject = org.json.JSONObject()): org.json.JSONObject {
        val payload = org.json.JSONObject(values.toString()).put("action", action)
        return depositHttp("POST", payload)
    }


    suspend fun setBiometricsEnabled(enabled: Boolean) = withContext(Dispatchers.IO) {
        val userId = currentUserId() ?: error("Your session has expired. Please sign in again.")
        val accessToken = client.auth.currentSessionOrNull()?.accessToken ?: error("Your session has expired. Please sign in again.")
        val connection = (URL("${BuildConfig.SUPABASE_URL}/rest/v1/profiles?id=eq.$userId").openConnection() as HttpURLConnection).apply {
            requestMethod = "PATCH"
            connectTimeout = 15000
            readTimeout = 15000
            doOutput = true
            setRequestProperty("apikey", BuildConfig.SUPABASE_PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer $accessToken")
            setRequestProperty("Cache-Control", "no-store")
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("Prefer", "return=minimal")
        }
        try {
            connection.outputStream.use { it.write(org.json.JSONObject().put("biometrics_enabled", enabled).toString().toByteArray(Charsets.UTF_8)) }
            if (connection.responseCode !in 200..299) error("Could not update biometric preference (HTTP ${connection.responseCode}).")
        } finally { connection.disconnect() }
    }

    suspend fun changePassword(pin: String, newPassword: String) {
        require(newPassword.length >= 6) { "Password must be at least 6 characters." }
        verifyTransactionPin(pin)
        updateAuthUser(org.json.JSONObject().put("password", newPassword))
    }

    suspend fun changeEmail(pin: String, newEmail: String) {
        require(newEmail.matches(Regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$"))) { "Enter a valid email address." }
        verifyTransactionPin(pin)
        val taken = authenticatedRpc("email_taken", org.json.JSONObject().put("_email", newEmail.trim().lowercase()).toString())
        if (taken.trim().trim('"').equals("true", true)) error("That email is already in use.")
        updateAuthUser(org.json.JSONObject().put("email", newEmail.trim().lowercase()))
        val userId = currentUserId() ?: error("Your session has expired. Please sign in again.")
        patchProfile(userId, org.json.JSONObject().put("email", newEmail.trim().lowercase()))
    }

    private suspend fun verifyTransactionPin(pin: String) {
        require(pin.matches(Regex("[0-9]{4}"))) { "Enter your 4-digit transaction PIN." }
        val result = authenticatedRpc("verify_pin", org.json.JSONObject().put("_pin", pin).toString())
        if (!result.trim().trim('"').equals("true", true)) error("That PIN is incorrect.")
    }

    private suspend fun updateAuthUser(payload: org.json.JSONObject) = withContext(Dispatchers.IO) {
        val accessToken = client.auth.currentSessionOrNull()?.accessToken ?: error("Your session has expired. Please sign in again.")
        val connection = (URL("${BuildConfig.SUPABASE_URL}/auth/v1/user").openConnection() as HttpURLConnection).apply {
            requestMethod = "PUT"
            connectTimeout = 15000
            readTimeout = 20000
            doOutput = true
            setRequestProperty("apikey", BuildConfig.SUPABASE_PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer $accessToken")
            setRequestProperty("Cache-Control", "no-store")
            setRequestProperty("Content-Type", "application/json")
        }
        try {
            connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            val status = connection.responseCode
            if (status !in 200..299) {
                val body = connection.errorStream?.bufferedReader()?.use { it.readText() }.orEmpty()
                val message = runCatching { org.json.JSONObject(body).optString("message") }.getOrNull()
                error(message?.takeIf { it.isNotBlank() } ?: "Account security update failed (HTTP $status).")
            }
        } finally { connection.disconnect() }
    }

    private suspend fun patchProfile(userId: String, payload: org.json.JSONObject) = withContext(Dispatchers.IO) {
        val accessToken = client.auth.currentSessionOrNull()?.accessToken ?: error("Your session has expired. Please sign in again.")
        val connection = (URL("${BuildConfig.SUPABASE_URL}/rest/v1/profiles?id=eq.$userId").openConnection() as HttpURLConnection).apply {
            requestMethod = "PATCH"
            connectTimeout = 15000
            readTimeout = 15000
            doOutput = true
            setRequestProperty("apikey", BuildConfig.SUPABASE_PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer $accessToken")
            setRequestProperty("Cache-Control", "no-store")
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("Prefer", "return=minimal")
        }
        try {
            connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            if (connection.responseCode !in 200..299) error("Profile update failed (HTTP ${connection.responseCode}).")
        } finally { connection.disconnect() }
    }

    suspend fun sendPasswordRecovery(email: String) {
        require(email.matches(Regex("^[^@\\\\s]+@[^@\\\\s]+\\\\.[^@\\\\s]+$"))) { "Enter a valid email address." }
        client.auth.resetPasswordForEmail(email.trim().lowercase(), redirectUrl = "bidex://reset-password")
    }

    suspend fun completePasswordRecovery(newPassword: String, newPin: String) {
        require(currentUserId() != null) { "This recovery link is invalid or has expired. Request a new one." }
        require(newPassword.isNotBlank() || newPin.isNotBlank()) { "Set a new password, a new PIN, or both." }
        if (newPassword.isNotBlank()) {
            require(newPassword.length >= 6) { "Password must be at least 6 characters." }
            updateAuthUser(org.json.JSONObject().put("password", newPassword))
        }
        if (newPin.isNotBlank()) {
            require(newPin.matches(Regex("[0-9]{4}"))) { "PIN must be exactly 4 digits." }
            authenticatedRpc("reset_pin", org.json.JSONObject().put("_new_pin", newPin).toString())
        }
        client.auth.signOut()
    }

    suspend fun handleDeeplinks(intent: android.content.Intent) {
        client.handleDeeplinks(intent)
    }

    suspend fun signOut() {
        client.auth.signOut()
    }
}
