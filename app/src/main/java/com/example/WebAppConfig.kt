package com.example

import android.app.Activity
import android.content.Intent
import android.net.Uri
import java.net.URI

enum class WebAppMode {
  LOCAL_ASSETS,
  PRODUCTION,
}

enum class NavigationDecision {
  ALLOW_IN_WEBVIEW,
  OPEN_EXTERNAL_BROWSER,
  BLOCK_UNTRUSTED,
}

data class LaunchTarget(
  val mode: WebAppMode,
  val startUrl: String,
  val allowedHost: String,
  val configurationError: String? = null,
)

object WebAppConfig {
  const val LOCAL_ASSETS_HOST = "appassets.androidplatform.net"
  const val LOCAL_ASSETS_START_URL = "https://$LOCAL_ASSETS_HOST/"
  const val WEBAPP_ASSETS_DIR = "webapp"

  const val MIME_PDF = "application/pdf"
  const val MIME_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  const val MIME_DOC = "application/msword"

  private val DISALLOWED_PROD_HOSTS = setOf("localhost", "127.0.0.1", "0.0.0.0", "::1")

  fun resolveLaunchTarget(modeRaw: String?, productionUrlRaw: String?): LaunchTarget {
    val modeNormalized = (modeRaw ?: "local_assets").trim().lowercase()
    if (modeNormalized != "production") {
      return LaunchTarget(
        mode = WebAppMode.LOCAL_ASSETS,
        startUrl = LOCAL_ASSETS_START_URL,
        allowedHost = LOCAL_ASSETS_HOST,
        configurationError = null,
      )
    }

    val candidate = (productionUrlRaw ?: "").trim()
    if (candidate.isEmpty()) {
      return LaunchTarget(
        mode = WebAppMode.PRODUCTION,
        startUrl = "",
        allowedHost = "",
        configurationError =
          "Production Web App URL is not configured. Pass -PWEBAPP_PRODUCTION_URL=https://your-domain.com when building production releases.",
      )
    }

    return try {
      val parsed = URI(candidate)
      val scheme = (parsed.scheme ?: "").lowercase()
      val host = (parsed.host ?: "").lowercase()
      if (scheme != "https" || host.isEmpty()) {
        LaunchTarget(
          mode = WebAppMode.PRODUCTION,
          startUrl = "",
          allowedHost = "",
          configurationError =
            "Production Web App URL must use HTTPS with a valid public hostname.",
        )
      } else if (host in DISALLOWED_PROD_HOSTS) {
        LaunchTarget(
          mode = WebAppMode.PRODUCTION,
          startUrl = "",
          allowedHost = "",
          configurationError =
            "Production Web App URL cannot point to localhost or loopback addresses ($host).",
        )
      } else {
        LaunchTarget(
          mode = WebAppMode.PRODUCTION,
          startUrl = candidate,
          allowedHost = host,
          configurationError = null,
        )
      }
    } catch (_: Exception) {
      LaunchTarget(
        mode = WebAppMode.PRODUCTION,
        startUrl = "",
        allowedHost = "",
        configurationError = "Production Web App URL is malformed.",
      )
    }
  }

  fun classifyNavigationUri(
    uriString: String?,
    mode: WebAppMode,
    allowedHost: String,
  ): NavigationDecision {
    if (uriString.isNullOrBlank()) return NavigationDecision.BLOCK_UNTRUSTED
    val parsed = try {
      URI(uriString.trim())
    } catch (_: Exception) {
      return NavigationDecision.BLOCK_UNTRUSTED
    }

    val scheme = (parsed.scheme ?: "").lowercase()
    val host = (parsed.host ?: "").lowercase()

    if (scheme == "mailto" || scheme == "tel") {
      return NavigationDecision.OPEN_EXTERNAL_BROWSER
    }

    if (scheme != "https" || host.isEmpty()) {
      return NavigationDecision.BLOCK_UNTRUSTED
    }

    val trustedHost =
      when (mode) {
        WebAppMode.LOCAL_ASSETS -> LOCAL_ASSETS_HOST
        WebAppMode.PRODUCTION -> allowedHost.lowercase()
      }

    return if (trustedHost.isNotEmpty() && host.equals(trustedHost, ignoreCase = true)) {
      NavigationDecision.ALLOW_IN_WEBVIEW
    } else {
      NavigationDecision.OPEN_EXTERNAL_BROWSER
    }
  }

  fun classifyAndroidUri(
    uri: Uri?,
    mode: WebAppMode,
    allowedHost: String,
  ): NavigationDecision = classifyNavigationUri(uri?.toString(), mode, allowedHost)

  fun resolveDocumentMimeTypes(acceptTypes: Array<String>?): Array<String> {
    val result = linkedSetOf<String>()
    val joined = (acceptTypes ?: emptyArray()).joinToString(",").lowercase()

    if (joined.contains(".pdf") || joined.contains(MIME_PDF)) {
      result.add(MIME_PDF)
    }
    if (joined.contains(".docx") || joined.contains(MIME_DOCX)) {
      result.add(MIME_DOCX)
    }
    if (joined.contains(".doc,") || joined.endsWith(".doc") || joined.contains(MIME_DOC)) {
      result.add(MIME_DOC)
    }

    if (result.isEmpty()) {
      result.add(MIME_PDF)
      result.add(MIME_DOCX)
    }
    return result.toTypedArray()
  }

  fun buildDocumentPickerIntent(
    acceptTypes: Array<String>?,
    allowMultiple: Boolean = false,
  ): Intent {
    val mimeTypes = resolveDocumentMimeTypes(acceptTypes)
    return Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
      addCategory(Intent.CATEGORY_OPENABLE)
      type = "*/*"
      putExtra(Intent.EXTRA_MIME_TYPES, mimeTypes)
      putExtra(Intent.EXTRA_ALLOW_MULTIPLE, allowMultiple)
    }
  }

  fun parsePickerResult(resultCode: Int, data: Intent?): Array<Uri>? {
    if (resultCode != Activity.RESULT_OK || data == null) {
      return null
    }
    val clipData = data.clipData
    if (clipData != null && clipData.itemCount > 0) {
      val uris = ArrayList<Uri>(clipData.itemCount)
      for (i in 0 until clipData.itemCount) {
        clipData.getItemAt(i)?.uri?.let { uris.add(it) }
      }
      if (uris.isNotEmpty()) {
        return uris.toTypedArray()
      }
    }
    val singleUri = data.data
    return if (singleUri != null) arrayOf(singleUri) else null
  }

  fun mimeTypeForAssetPath(path: String): String {
    val lower = path.lowercase()
    return when {
      lower.endsWith(".html") || lower.endsWith(".htm") -> "text/html"
      lower.endsWith(".js") || lower.endsWith(".mjs") -> "application/javascript"
      lower.endsWith(".css") -> "text/css"
      lower.endsWith(".svg") -> "image/svg+xml"
      lower.endsWith(".png") -> "image/png"
      lower.endsWith(".jpg") || lower.endsWith(".jpeg") -> "image/jpeg"
      lower.endsWith(".webp") -> "image/webp"
      lower.endsWith(".woff2") -> "font/woff2"
      lower.endsWith(".woff") -> "font/woff"
      lower.endsWith(".ttf") -> "font/ttf"
      lower.endsWith(".json") -> "application/json"
      else -> "application/octet-stream"
    }
  }

  fun isStaticAssetPath(path: String): Boolean {
    val lastSegment = path.substringAfterLast('/')
    return lastSegment.contains('.')
  }
}
