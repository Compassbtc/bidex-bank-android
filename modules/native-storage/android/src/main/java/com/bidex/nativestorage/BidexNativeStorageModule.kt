package com.bidex.nativestorage

import android.content.ContentValues
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BidexNativeStorageModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BidexNativeStorage")

    AsyncFunction("saveToDownloads") { sourceUri: String, fileName: String, mimeType: String ->
      val context = appContext.reactContext ?: throw Exception("Android context unavailable")
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
        throw Exception("Automatic Downloads saving requires Android 10 or later.")
      }

      val safeName = fileName.substringAfterLast('/').substringAfterLast('\\')
        .replace(Regex("[^A-Za-z0-9._-]"), "_")
        .take(120)
      if (safeName.isBlank()) throw Exception("Invalid receipt file name")

      val source = Uri.parse(sourceUri)
      val resolver = context.contentResolver
      val values = ContentValues().apply {
        put(MediaStore.MediaColumns.DISPLAY_NAME, safeName)
        put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
        put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
        put(MediaStore.MediaColumns.IS_PENDING, 1)
      }

      val collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI
      val destination = resolver.insert(collection, values)
        ?: throw Exception("Android could not create the receipt in Downloads")

      try {
        val input = resolver.openInputStream(source)
          ?: throw Exception("Could not open the generated receipt")
        val output = resolver.openOutputStream(destination, "w")
          ?: throw Exception("Could not write the receipt to Downloads")
        input.use { sourceStream ->
          output.use { targetStream -> sourceStream.copyTo(targetStream) }
        }

        val completed = ContentValues().apply {
          put(MediaStore.MediaColumns.IS_PENDING, 0)
        }
        resolver.update(destination, completed, null, null)
        mapOf("fileName" to safeName, "location" to "Downloads", "uri" to destination.toString())
      } catch (error: Exception) {
        resolver.delete(destination, null, null)
        throw error
      }
    }
  }
}
