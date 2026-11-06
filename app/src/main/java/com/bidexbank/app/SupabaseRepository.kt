package com.bidexbank.app

import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.providers.builtin.Email
import io.github.jan.supabase.postgrest.Postgrest
import io.github.jan.supabase.postgrest.from
import io.github.jan.supabase.postgrest.query.Columns
import io.github.jan.supabase.postgrest.query.filter.eq
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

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
        install(Postgrest)
    }

    fun currentUserId(): String? = client.auth.getCurrentSessionOrNull()?.user?.id

    suspend fun signIn(email: String, password: String): BidexDashboard {
        require(email.isNotBlank() && password.isNotBlank()) { "Enter your email and password." }
        client.auth.signInWith(Email) {
            this.email = email
            this.password = password
        }
        val userId = currentUserId() ?: error("Login succeeded but no user session was returned.")
        return loadDashboard(userId)
    }

    suspend fun loadDashboard(userId: String): BidexDashboard {
        val profile = client.from("profiles")
            .select(columns = Columns.list("id,full_name,email,balance,frozen")) {
                filter { eq("id", userId) }
            }
            .decodeSingle<BidexProfile>()

        val transactions = client.from("transactions")
            .select(columns = Columns.list("id,type,direction,amount,status,description,created_at")) {
                filter { eq("user_id", userId) }
            }
            .decodeList<BidexTransaction>()

        return BidexDashboard(profile, transactions)
    }

    suspend fun signOut() {
        client.auth.signOut()
    }
}
