package com.bidexbank.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import java.math.BigInteger
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.Signature
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.util.UUID
import javax.crypto.Cipher
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/**
 * Android Keystore-backed P-256 signer for BIDEX native payment authorization.
 * The private key is non-exportable and each signature requires a strong biometric.
 */
object NativeBiometricSigner {
    private const val KEY_ALIAS = "bidex_native_payment_p256"
    private const val PREFS = "bidex_native_biometric"
    private const val DEVICE_ID_KEY = "device_id"

    fun deviceId(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val existing = prefs.getString(DEVICE_ID_KEY, null)
        if (!existing.isNullOrBlank()) return existing
        val created = UUID.randomUUID().toString()
        prefs.edit().putString(DEVICE_ID_KEY, created).apply()
        return created
    }

    fun hasSigningKey(): Boolean = runCatching {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        store.containsAlias(KEY_ALIAS)
    }.getOrDefault(false)

    fun publicJwk(context: Context): org.json.JSONObject {
        ensureKeyPair()
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val certificate = store.getCertificate(KEY_ALIAS)
            ?: error("BIDEX biometric signing key is unavailable. Enrol biometrics again.")
        val publicKey = certificate.publicKey as? ECPublicKey
            ?: error("BIDEX biometric signing key has an unsupported type.")
        return org.json.JSONObject()
            .put("kty", "EC")
            .put("crv", "P-256")
            .put("x", base64Url(fixed32(publicKey.w.affineX)))
            .put("y", base64Url(fixed32(publicKey.w.affineY)))
            .put("ext", true)
            .put("key_ops", org.json.JSONArray().put("verify"))
    }

    suspend fun signWithBiometric(
        activity: FragmentActivity,
        payload: String,
        title: String
    ): String {
        val manager = BiometricManager.from(activity)
        val available = manager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)
        if (available != BiometricManager.BIOMETRIC_SUCCESS) {
            error("Set up a strong fingerprint or face biometric on this Android device first.")
        }
        ensureKeyPair()
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val privateKey = store.getKey(KEY_ALIAS, null) as? java.security.PrivateKey
            ?: error("BIDEX biometric signing key is missing. Enrol biometrics again.")
        val signature = Signature.getInstance("SHA256withECDSA").apply {
            initSign(privateKey)
        }

        return suspendCancellableCoroutine { continuation ->
            val prompt = BiometricPrompt(
                activity,
                ContextCompat.getMainExecutor(activity),
                object : BiometricPrompt.AuthenticationCallback() {
                    override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                        try {
                            val authenticatedSignature = result.cryptoObject?.signature
                                ?: error("Android did not return the authenticated signing key.")
                            authenticatedSignature.update(payload.toByteArray(Charsets.UTF_8))
                            val signed = base64Url(authenticatedSignature.sign())
                            if (continuation.isActive) continuation.resume(signed)
                        } catch (error: Throwable) {
                            if (continuation.isActive) continuation.resumeWithException(error)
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
                .setSubtitle("Confirm this BIDEX action with your device biometric.")
                .setNegativeButtonText("Cancel")
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                .build()
            prompt.authenticate(info, BiometricPrompt.CryptoObject(signature))
            continuation.invokeOnCancellation { prompt.cancelAuthentication() }
        }
    }

    fun deleteSigningKey() {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        if (store.containsAlias(KEY_ALIAS)) store.deleteEntry(KEY_ALIAS)
    }

    private fun ensureKeyPair() {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        if (store.containsAlias(KEY_ALIAS)) return
        val generator = KeyPairGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_EC,
            "AndroidKeyStore"
        )
        val builder = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_SIGN or KeyProperties.PURPOSE_VERIFY
        )
            .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
            .setDigests(KeyProperties.DIGEST_SHA256)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true)
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
            builder.setUserAuthenticationParameters(
                0,
                KeyProperties.AUTH_BIOMETRIC_STRONG
            )
        } else {
            @Suppress("DEPRECATION")
            builder.setUserAuthenticationValidityDurationSeconds(-1)
        }
        generator.initialize(builder.build())
        generator.generateKeyPair()
    }

    private fun fixed32(value: BigInteger): ByteArray {
        val raw = value.toByteArray()
        val unsigned = if (raw.size == 33 && raw[0] == 0.toByte()) raw.copyOfRange(1, 33) else raw
        require(unsigned.size <= 32) { "Invalid P-256 public key coordinate." }
        return ByteArray(32).also { unsigned.copyInto(it, 32 - unsigned.size) }
    }

    private fun base64Url(value: ByteArray): String =
        Base64.encodeToString(value, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
}
