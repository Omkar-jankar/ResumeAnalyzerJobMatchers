package com.example

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import android.webkit.WebView
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class MainActivityRobolectricTest {

  @get:Rule
  val composeTestRule = createAndroidComposeRule<MainActivity>()

  @Test
  fun mainActivity_initializesWebView_withSecureSettings() {
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("resume_analyzer_webview").assertIsDisplayed()

    composeTestRule.activityRule.scenario.onActivity { activity ->
      val webView = findFirstWebView(activity.window.decorView)
      assertNotNull(webView)
      assertTrue(webView!!.settings.javaScriptEnabled)
      assertTrue(webView.settings.domStorageEnabled)
      assertEquals(false, webView.settings.allowFileAccess)
    }
  }

  @Test
  fun documentPickerIntent_includesPdfAndDocxMimeTypes() {
    val intent = WebAppConfig.buildDocumentPickerIntent(
      acceptTypes = arrayOf(".pdf", ".docx"),
      allowMultiple = false,
    )
    assertEquals(Intent.ACTION_OPEN_DOCUMENT, intent.action)
    assertTrue(intent.categories.contains(Intent.CATEGORY_OPENABLE))
    val mimes = intent.getStringArrayExtra(Intent.EXTRA_MIME_TYPES)
    assertArrayEquals(
      arrayOf(WebAppConfig.MIME_PDF, WebAppConfig.MIME_DOCX),
      mimes,
    )
  }

  @Test
  fun parsePickerResult_handlesCancellationSingleAndMultipleFiles() {
    assertNull(WebAppConfig.parsePickerResult(Activity.RESULT_CANCELED, null))

    val uri1 = Uri.parse("content://com.android.providers.downloads.documents/document/1")
    val singleIntent = Intent().apply { data = uri1 }
    val single = WebAppConfig.parsePickerResult(Activity.RESULT_OK, singleIntent)
    assertArrayEquals(arrayOf(uri1), single)

    val uri2 = Uri.parse("content://com.android.providers.downloads.documents/document/2")
    val multiIntent = Intent().apply {
      clipData = ClipData.newRawUri("docs", uri1).apply {
        addItem(ClipData.Item(uri2))
      }
    }
    val multi = WebAppConfig.parsePickerResult(Activity.RESULT_OK, multiIntent)
    assertArrayEquals(arrayOf(uri1, uri2), multi)
  }

  @Test
  fun backPressAtRoot_opensExitConfirmationDialog() {
    composeTestRule.waitForIdle()
    composeTestRule.activityRule.scenario.onActivity { activity ->
      activity.onBackPressedDispatcher.onBackPressed()
    }
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithText("Exit Resume Analyzer?").assertIsDisplayed()
    composeTestRule.onNodeWithTag("cancel_exit_button").performClick()
  }

  private fun findFirstWebView(root: android.view.View): WebView? {
    if (root is WebView) return root
    if (root is android.view.ViewGroup) {
      for (i in 0 until root.childCount) {
        val found = findFirstWebView(root.getChildAt(i))
        if (found != null) return found
      }
    }
    return null
  }
}
