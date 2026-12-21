package com.bidex.nativepayment

import android.os.Build
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyInfo
import android.security.keystore.KeyProperties
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.Promise
import java.nio.charset.StandardCharsets
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.Signature
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.security.spec.X509EncodedKeySpec
import android.util.Base64

class BidexNativePaymentModule : Module() {
  private val alias = "bidex.native.payment.signing.v1"

  override fun definition() = ModuleDefinition {
    Name("BidexNativePayment")

    AsyncFunction("getDeviceId") {
      val context = appContext.reactContext ?: throw Exception("Android context unavailable")
      Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID)
        ?: throw Exception("Could not identify this Android device")
    }

    AsyncFunction("getPublicKey") {
      val keyPair = loadOrCreateKeyPair()
      val publicKey = keyPair.public as ECPublicKey
      mapOf(
        "kty" to "EC",
        "crv" to "P-256",
        "x" to base64Url(fixed32(publicKey.w.affineX.toByteArray())),
        "y" to base64Url(fixed32(publicKey.w.affineY.toByteArray())),
        "ext" to true,
        "key_ops" to listOf("verify")
      )
    }

    AsyncFunction("isAvailable") {
      val context = appContext.reactContext ?: throw Exception("Android context unavailable")
      val status = BiometricManager.from(context).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)
      mapOf("available" to (status == BiometricManager.BIOMETRIC_SUCCESS), "status" to status)
    }

    AsyncFunction("signPayload") { payload: String, reason: String, promise: Promise ->
      signWithBiometric(payload, reason, promise)
    }

    AsyncFunction("deleteKey") {
      val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
      val existed = store.containsAlias(alias)
      if (existed) store.deleteEntry(alias)
      mapOf("deleted" to existed)
    }
  }

  private fun loadOrCreateKeyPair(): java.security.KeyPair {
    val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    if (store.containsAlias(alias)) {
      val privateKey = store.getKey(alias, null) as java.security.PrivateKey
      val certificate = store.getCertificate(alias)
      if (certificate != null) return java.security.KeyPair(certificate.publicKey, privateKey)
      store.deleteEntry(alias)
    }

    val generator = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore")
    val builder = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN)
      .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
      .setDigests(KeyProperties.DIGEST_SHA256)
      .setUserAuthenticationRequired(true)
      .setInvalidatedByBiometricEnrollment(true)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      builder.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
    } else {
      @Suppress("DEPRECATION")
      builder.setUserAuthenticationValidityDurationSeconds(-1)
    }

    generator.initialize(builder.build())
    val pair = generator.generateKeyPair()
    val factory = KeyFactory.getInstance(pair.private.algorithm, "AndroidKeyStore")
    val info = factory.getKeySpec(pair.private, KeyInfo::class.java)
    if (!info.isInsideSecureHardware) {
      store.deleteEntry(alias)
      throw Exception("This device cannot protect payment keys in secure hardware. Use your Transaction PIN.")
    }
    return pair
  }

  private fun signWithBiometric(payload: String, reason: String, promise: Promise) {
    val activity = appContext.activityProvider?.currentActivity as? FragmentActivity
    if (activity == null) {
      promise.reject("E_ACTIVITY", "BIDEX could not open Android fingerprint verification.", null)
      return
    }

    // Expo AsyncFunction work may run off the UI thread. BiometricPrompt must
    // be created and launched on the FragmentActivity's main thread.
    try {
      val pair = loadOrCreateKeyPair()
      val signature = Signature.getInstance("SHA256withECDSA")
      signature.initSign(pair.private)

      activity.runOnUiThread {
        try {
          if (activity.isFinishing || activity.isDestroyed) {
            promise.reject("E_ACTIVITY", "BIDEX could not open Android fingerprint verification.", null)
            return@runOnUiThread
          }

          val executor = ContextCompat.getMainExecutor(activity)
          val prompt = BiometricPrompt(activity, executor, object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
              try {
                val signed = result.cryptoObject?.signature ?: throw Exception("Secure signature was not available")
                signed.update(payload.toByteArray(StandardCharsets.UTF_8))
                promise.resolve(base64Url(signed.sign()))
              } catch (error: Exception) {
                promise.reject("E_SIGN", error.message ?: "Could not sign payment authorization.", error)
              }
            }

            override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
              val code = if (errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON) "E_USE_PIN" else "E_BIOMETRIC"
              promise.reject(code, if (code == "E_USE_PIN") "Use PIN instead" else errString.toString(), null)
            }

            override fun onAuthenticationFailed() {
              // Android keeps the prompt open for another biometric attempt.
            }
          })

          val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle("Authorize BIDEX payment")
            .setSubtitle(reason.ifBlank { "Confirm this payment with your fingerprint" })
            .setNegativeButtonText("Use PIN instead")
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
            .build()

          prompt.authenticate(info, BiometricPrompt.CryptoObject(signature))
        } catch (error: Exception) {
          promise.reject("E_BIOMETRIC", error.message ?: "Could not open fingerprint verification.", error)
        }
      }
    } catch (error: Exception) {
      promise.reject("E_KEYSTORE", error.message ?: "Secure payment key is unavailable.", error)
    }
  }

  private fun fixed32(input: ByteArray): ByteArray {
    var value = input
    while (value.size > 32 && value[0] == 0.toByte()) value = value.copyOfRange(1, value.size)
    if (value.size > 32) throw Exception("Invalid P-256 public key coordinate")
    val output = ByteArray(32)
    System.arraycopy(value, 0, output, 32 - value.size, value.size)
    return output
  }

  private fun base64Url(bytes: ByteArray): String =
    Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
}
