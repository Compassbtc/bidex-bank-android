package com.bidexbank.app

import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.providers.builtin.Email
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import java.net.HttpURLConnection
import java.net.URL

@Serializable
data class BidexProfile(
    val id: String,
    @SerialName("full_name") val fullName: String,
    val email: String,
    val balance: Double,
    val frozen: Boolean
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
data class BidexDashboard(
    val profile: BidexProfile,
    val transactions: List<BidexTransaction>
)

object SupabaseRepository {
    private val client = createSupabaseClient(
        supabaseUrl = BuildConfig.SUPABASE_URL,
        supabaseKey = BuildConfig.SUPABASE_PUBLISHABLE_KEY
    ) {
        install(Auth)
    }

    private val json = Json { ignoreUnknownKeys = true }

    fun currentUserId(): String? = client.auth.getCurrentSessionOrNull()?.user?.id

    suspend fun signIn(email: String, password: String): BidexDashboard {
        require(email.isNotBlank() && password.isNotBlank()) { "Enter your email and password." }
        client.auth.signInWith(Email) {
            this.email = email
            this.password = password
        }
        return loadDashboard()
    }

    suspend fun loadDashboard(): BidexDashboard = withContext(Dispatchers.IO) {
        val accessToken = client.auth.getCurrentSessionOrNull()?.accessToken
            ?: error("Your session has expired. Please sign in again.")

        val connection = (URL("${BuildConfig.API_BASE_URL}/api/native/v1/dashboard")
            .openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 15_000
            readTimeout = 20_000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Authorization", "Bearer $accessToken")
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
            json.decodeFromString<BidexDashboard>(responseText)
        } finally {
            connection.disconnect()
        }
    }

    suspend fun signOut() {
        client.auth.signOut()
    }
}
