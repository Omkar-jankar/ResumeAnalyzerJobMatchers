package com.example

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class WebAppConfigUnitTest {

  @Test
  fun `local_assets mode resolves bundled appassets HTTPS origin`() {
    val target = WebAppConfig.resolveLaunchTarget("local_assets", "")
    assertEquals(WebAppMode.LOCAL_ASSETS, target.mode)
    assertEquals(WebAppConfig.LOCAL_ASSETS_START_URL, target.startUrl)
    assertEquals(WebAppConfig.LOCAL_ASSETS_HOST, target.allowedHost)
    assertNull(target.configurationError)
  }

  @Test
  fun `production mode validates HTTPS URL and rejects localhost or HTTP`() {
    val valid = WebAppConfig.resolveLaunchTarget("production", "https://resume.example.com/")
    assertEquals(WebAppMode.PRODUCTION, valid.mode)
    assertEquals("https://resume.example.com/", valid.startUrl)
    assertEquals("resume.example.com", valid.allowedHost)
    assertNull(valid.configurationError)

    val httpRejected = WebAppConfig.resolveLaunchTarget("production", "http://resume.example.com")
    assertNotNull(httpRejected.configurationError)

    val localhostRejected = WebAppConfig.resolveLaunchTarget("production", "https://localhost:5173")
    assertNotNull(localhostRejected.configurationError)

    val loopbackRejected = WebAppConfig.resolveLaunchTarget("production", "https://127.0.0.1:5000")
    assertNotNull(loopbackRejected.configurationError)

    val blankRejected = WebAppConfig.resolveLaunchTarget("production", "")
    assertNotNull(blankRejected.configurationError)
  }

  @Test
  fun `navigation classification keeps trusted host inside WebView and opens external HTTPS externally`() {
    assertEquals(
      NavigationDecision.ALLOW_IN_WEBVIEW,
      WebAppConfig.classifyNavigationUri(
        "https://appassets.androidplatform.net/recommended-jobs",
        WebAppMode.LOCAL_ASSETS,
        WebAppConfig.LOCAL_ASSETS_HOST,
      ),
    )

    assertEquals(
      NavigationDecision.ALLOW_IN_WEBVIEW,
      WebAppConfig.classifyNavigationUri(
        "https://resume.example.com/jobs/12",
        WebAppMode.PRODUCTION,
        "resume.example.com",
      ),
    )

    assertEquals(
      NavigationDecision.OPEN_EXTERNAL_BROWSER,
      WebAppConfig.classifyNavigationUri(
        "https://github.com/candidate",
        WebAppMode.PRODUCTION,
        "resume.example.com",
      ),
    )

    assertEquals(
      NavigationDecision.OPEN_EXTERNAL_BROWSER,
      WebAppConfig.classifyNavigationUri(
        "mailto:hr@example.com",
        WebAppMode.PRODUCTION,
        "resume.example.com",
      ),
    )

    assertEquals(
      NavigationDecision.BLOCK_UNTRUSTED,
      WebAppConfig.classifyNavigationUri(
        "http://untrusted.example.com/phish",
        WebAppMode.PRODUCTION,
        "resume.example.com",
      ),
    )

    assertEquals(
      NavigationDecision.BLOCK_UNTRUSTED,
      WebAppConfig.classifyNavigationUri(
        "javascript:alert(1)",
        WebAppMode.PRODUCTION,
        "resume.example.com",
      ),
    )
  }

  @Test
  fun `document mime resolver targets PDF and DOCX cleanly`() {
    assertArrayEquals(
      arrayOf(WebAppConfig.MIME_PDF, WebAppConfig.MIME_DOCX),
      WebAppConfig.resolveDocumentMimeTypes(arrayOf(".pdf", ".docx")),
    )
    assertArrayEquals(
      arrayOf(WebAppConfig.MIME_PDF),
      WebAppConfig.resolveDocumentMimeTypes(arrayOf(".pdf")),
    )
    assertArrayEquals(
      arrayOf(WebAppConfig.MIME_PDF, WebAppConfig.MIME_DOCX),
      WebAppConfig.resolveDocumentMimeTypes(null),
    )
  }

  @Test
  fun `asset mime mapping and static path detection work for React bundle`() {
    assertEquals("text/html", WebAppConfig.mimeTypeForAssetPath("index.html"))
    assertEquals("application/javascript", WebAppConfig.mimeTypeForAssetPath("assets/index-123.js"))
    assertEquals("text/css", WebAppConfig.mimeTypeForAssetPath("assets/index-123.css"))
    assertEquals("font/woff2", WebAppConfig.mimeTypeForAssetPath("assets/bootstrap-icons.woff2"))
    assertEquals(true, WebAppConfig.isStaticAssetPath("assets/index.js"))
    assertEquals(false, WebAppConfig.isStaticAssetPath("recommended-jobs"))
  }
}
