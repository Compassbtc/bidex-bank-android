package com.bidexbank.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import kotlinx.coroutines.suspendCancellableCoroutine
import org.json.JSONObject
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.spec.GCMParameterSpec
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/**
 * Explicit opt-in vault for the user's BIDEX login.
 *
 * The password is never stored in plaintext or in ordinary preferences.
 * AES/GCM is backed by a non-exportable Android Keystore key and every
 * encrypt/decrypt operation requires a strong biometric prompt.
 */
object BiometricCredentialVault {
    private const val KEY_ALIAS = "bidex_login_vault_aes"
    private const val PREFS = "bidex_biometric_login"
    private const val CIPHERTEXT = "credential_ciphertext"
    private const val IV = "credential_iv"

    data class Credentials(val email: String, val password: String)

    fun hasCredentials(context: Context): Boolean =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .contains(CIPHERTEXT)

    suspend fun save(
        activity: FragmentActivity,
        email: String,
        password: String
    ) {
        require(email.isNotBlank() && password.isNotBlank()) {
            "Sign in with your email and password before enabling fingerprint login."
        }
        requireStrongBiometric(activity)
        ensureKey()
        val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply {
            init(Cipher.ENCRYPT_MODE, getKey())
        }
        val authenticatedCipher = authenticate(activity, cipher, "Enable BIDEX fingerprint login")
        val payload = JSONObject()
            .put("email", email.trim())
            .put("password", password)
            .toString()
            .toByteArray(Charsets.UTF_8)
        val encrypted = authenticatedCipher.doFinal(payload)
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(CIPHERTEXT, Base64.encodeToString(encrypted, Base64.NO_WRAP))
            .putString(IV, Base64.encodeToString(authenticatedCipher.iv, Base64.NO_WRAP))
            .apply()
    }

    suspend fun unlock(activity: FragmentActivity): Credentials {
        require(hasCredentials(activity)) { "Fingerprint login has not been enabled on this device." }
        requireStrongBiometric(activity)
        val prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val storedCiphertext = prefs.getString(CIPHERTEXT, null)
            ?: error("Your saved BIDEX login is incomplete. Sign in with your password and enable biometrics again.")
        val storedIv = prefs.getString(IV, null)
            ?: error("Your saved BIDEX login is incomplete. Sign in with your password and enable biometrics again.")
        val ciphertext = Base64.decode(storedCiphertext, Base64.NO_WRAP)
        val iv = Base64.decode(storedIv, Base64.NO_WRAP)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply {
            init(Cipher.DECRYPT_MODE, getKey(), GCMParameterSpec(128, iv))
        }
        val authenticatedCipher = authenticate(activity, cipher, "Sign in to BIDEX")
        val payload = JSONObject(String(authenticatedCipher.doFinal(ciphertext), Charsets.UTF_8))
        return Credentials(
            email = payload.getString("email"),
            password = payload.getString("password")
        )
    }

    fun disable(context: Context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
        runCatching {
            val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            if (store.containsAlias(KEY_ALIAS)) store.deleteEntry(KEY_ALIAS)
        }
    }

    private fun requireStrongBiometric(activity: FragmentActivity) {
        val result = BiometricManager.from(activity)
            .canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)
        check(result == BiometricManager.BIOMETRIC_SUCCESS) {
            "Set up a strong fingerprint or face biometric on this Android device first."
        }
    }

    private fun ensureKey() {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        if (store.containsAlias(KEY_ALIAS)) return
        val generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            "AndroidKeyStore"
        )
        val builder = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true)
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
            builder.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
        } else {
            @Suppress("DEPRECATION")
            builder.setUserAuthenticationValidityDurationSeconds(-1)
        }
        generator.init(builder.build())
        generator.generateKey()
    }

    private fun getKey(): java.security.Key {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        return store.getKey(KEY_ALIAS, null)
            ?: error("The BIDEX login vault key is missing. Enable fingerprint login again.")
    }

    private suspend fun authenticate(
        activity: FragmentActivity,
        cipher: Cipher,
        title: String
    ): Cipher = suspendCancellableCoroutine { continuation ->
        val prompt = BiometricPrompt(
            activity,
            ContextCompat.getMainExecutor(activity),
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    val authenticated = result.cryptoObject?.cipher
                    if (authenticated == null) {
                        if (continuation.isActive) continuation.resumeWithException(
                            IllegalStateException("Android did not return the authenticated vault key.")
                        )
                    } else if (continuation.isActive) {
                        continuation.resume(authenticated)
                    }
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    if (continuation.isActive) continuation.resumeWithException(
                        IllegalStateException(errString.toString())
                    )
                }

                override fun onAuthenticationFailed() {
                    // Keep the system prompt open for another biometric attempt.
                }
            }
        )
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle(title)
            .setSubtitle("Your login credentials stay encrypted on this device.")
            .setNegativeButtonText("Cancel")
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
            .build()
        prompt.authenticate(info, BiometricPrompt.CryptoObject(cipher))
        continuation.invokeOnCancellation { prompt.cancelAuthentication() }
    }
}
