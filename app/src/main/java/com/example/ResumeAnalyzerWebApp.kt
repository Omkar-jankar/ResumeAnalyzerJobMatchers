package com.example

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color as AndroidColor
import android.net.Uri
import android.net.http.SslError
import android.view.ViewGroup
import android.webkit.SslErrorHandler
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import java.io.ByteArrayInputStream
import java.io.IOException

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun ResumeAnalyzerWebApp(
  launchTarget: LaunchTarget,
  modifier: Modifier = Modifier,
) {
  val context = LocalContext.current
  var webViewRef by remember { mutableStateOf<WebView?>(null) }
  var canGoBack by remember { mutableStateOf(false) }
  var loadProgress by remember { mutableIntStateOf(0) }
  var isPageLoading by remember { mutableStateOf(true) }
  var networkErrorMessage by remember { mutableStateOf<String?>(null) }
  var showExitDialog by remember { mutableStateOf(false) }

  var pendingFileCallback by remember {
    mutableStateOf<ValueCallback<Array<Uri>>?>(null)
  }

  val fileChooserLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.StartActivityForResult()
  ) { result ->
    val callback = pendingFileCallback
    pendingFileCallback = null
    if (callback != null) {
      val parsed = WebAppConfig.parsePickerResult(result.resultCode, result.data)
      callback.onReceiveValue(parsed)
    }
  }

  DisposableEffect(Unit) {
    onDispose {
      pendingFileCallback?.onReceiveValue(null)
      pendingFileCallback = null
      webViewRef?.apply {
        stopLoading()
        webChromeClient = null
        (parent as? ViewGroup)?.removeView(this)
        destroy()
      }
      webViewRef = null
    }
  }

  if (launchTarget.configurationError != null) {
    ConfigurationErrorScreen(
      message = launchTarget.configurationError,
      modifier = modifier,
    )
    return
  }

  BackHandler(enabled = !showExitDialog) {
    val currentWebView = webViewRef
    if (currentWebView != null && currentWebView.canGoBack()) {
      networkErrorMessage = null
      currentWebView.goBack()
    } else {
      showExitDialog = true
    }
  }

  Box(modifier = modifier.fillMaxSize()) {
    AndroidView(
      modifier = Modifier
        .fillMaxSize()
        .testTag("resume_analyzer_webview"),
      factory = { ctx ->
        WebView(ctx).apply {
          layoutParams = ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT,
          )
          setBackgroundColor(AndroidColor.WHITE)

          settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            useWideViewPort = true
            loadWithOverviewMode = true
            allowFileAccess = false
            allowContentAccess = true
            @Suppress("DEPRECATION")
            allowFileAccessFromFileURLs = false
            @Suppress("DEPRECATION")
            allowUniversalAccessFromFileURLs = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
          }

          webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
              view: WebView?,
              request: WebResourceRequest?,
            ): WebResourceResponse? {
              if (launchTarget.mode != WebAppMode.LOCAL_ASSETS) {
                return null
              }
              val uri = request?.url ?: return null
              if (!uri.host.equals(WebAppConfig.LOCAL_ASSETS_HOST, ignoreCase = true)) {
                return null
              }

              val rawPath = (uri.path ?: "/").trimStart('/')
              val targetPath = if (rawPath.isEmpty()) "index.html" else rawPath
              val corsHeaders = mapOf("Access-Control-Allow-Origin" to "*")

              return try {
                val assetStream = ctx.assets.open("${WebAppConfig.WEBAPP_ASSETS_DIR}/$targetPath")
                WebResourceResponse(
                  WebAppConfig.mimeTypeForAssetPath(targetPath),
                  "UTF-8",
                  200,
                  "OK",
                  corsHeaders,
                  assetStream,
                )
              } catch (_: IOException) {
                if (WebAppConfig.isStaticAssetPath(targetPath)) {
                  WebResourceResponse(
                    "text/plain",
                    "UTF-8",
                    404,
                    "Not Found",
                    corsHeaders,
                    ByteArrayInputStream(ByteArray(0)),
                  )
                } else {
                  try {
                    val indexStream =
                      ctx.assets.open("${WebAppConfig.WEBAPP_ASSETS_DIR}/index.html")
                    WebResourceResponse(
                      "text/html",
                      "UTF-8",
                      200,
                      "OK",
                      corsHeaders,
                      indexStream,
                    )
                  } catch (_: IOException) {
                    null
                  }
                }
              }
            }

            override fun shouldOverrideUrlLoading(
              view: WebView?,
              request: WebResourceRequest?,
            ): Boolean {
              val uri = request?.url ?: return true
              return when (
                WebAppConfig.classifyAndroidUri(
                  uri = uri,
                  mode = launchTarget.mode,
                  allowedHost = launchTarget.allowedHost,
                )
              ) {
                NavigationDecision.ALLOW_IN_WEBVIEW -> false
                NavigationDecision.OPEN_EXTERNAL_BROWSER -> {
                  try {
                    context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                  } catch (_: Exception) {
                    // Ignore when no browser/app handles external scheme
                  }
                  true
                }
                NavigationDecision.BLOCK_UNTRUSTED -> true
              }
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
              super.onPageStarted(view, url, favicon)
              isPageLoading = true
              networkErrorMessage = null
            }

            override fun onPageFinished(view: WebView?, url: String?) {
              super.onPageFinished(view, url)
              isPageLoading = false
              canGoBack = view?.canGoBack() == true
            }

            override fun doUpdateVisitedHistory(
              view: WebView?,
              url: String?,
              isReload: Boolean,
            ) {
              super.doUpdateVisitedHistory(view, url, isReload)
              canGoBack = view?.canGoBack() == true
            }

            override fun onReceivedError(
              view: WebView?,
              request: WebResourceRequest?,
              error: WebResourceError?,
            ) {
              super.onReceivedError(view, request, error)
              if (request?.isForMainFrame == true) {
                isPageLoading = false
                val detail = error?.description?.toString()?.takeIf { it.isNotBlank() }
                  ?: context.getString(R.string.network_error_default_message)
                networkErrorMessage = detail
              }
            }

            override fun onReceivedHttpError(
              view: WebView?,
              request: WebResourceRequest?,
              errorResponse: WebResourceResponse?,
            ) {
              super.onReceivedHttpError(view, request, errorResponse)
              if (request?.isForMainFrame == true && (errorResponse?.statusCode ?: 0) >= 500) {
                isPageLoading = false
                networkErrorMessage =
                  "Server returned HTTP ${errorResponse?.statusCode}. Please try again shortly."
              }
            }

            override fun onReceivedSslError(
              view: WebView?,
              handler: SslErrorHandler?,
              error: SslError?,
            ) {
              handler?.cancel()
              isPageLoading = false
              networkErrorMessage =
                "Secure HTTPS connection could not be verified. Check the server SSL certificate."
            }
          }

          webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
              super.onProgressChanged(view, newProgress)
              loadProgress = newProgress.coerceIn(0, 100)
              if (newProgress >= 100) {
                isPageLoading = false
              }
            }

            override fun onShowFileChooser(
              webView: WebView?,
              filePathCallback: ValueCallback<Array<Uri>>?,
              fileChooserParams: FileChooserParams?,
            ): Boolean {
              if (filePathCallback == null) return false

              pendingFileCallback?.onReceiveValue(null)
              pendingFileCallback = filePathCallback

              val allowMultiple =
                fileChooserParams?.mode == FileChooserParams.MODE_OPEN_MULTIPLE
              val primaryIntent = WebAppConfig.buildDocumentPickerIntent(
                acceptTypes = fileChooserParams?.acceptTypes,
                allowMultiple = allowMultiple,
              )

              return try {
                fileChooserLauncher.launch(primaryIntent)
                true
              } catch (_: Exception) {
                try {
                  val fallbackIntent = Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                    putExtra(
                      Intent.EXTRA_MIME_TYPES,
                      WebAppConfig.resolveDocumentMimeTypes(fileChooserParams?.acceptTypes),
                    )
                  }
                  fileChooserLauncher.launch(fallbackIntent)
                  true
                } catch (_: Exception) {
                  pendingFileCallback?.onReceiveValue(null)
                  pendingFileCallback = null
                  false
                }
              }
            }
          }

          webViewRef = this
          loadUrl(launchTarget.startUrl)
        }
      },
      update = { view ->
        webViewRef = view
      },
    )

    if (isPageLoading && networkErrorMessage == null) {
      LinearProgressIndicator(
        progress = { (loadProgress.coerceAtLeast(10)) / 100f },
        modifier = Modifier
          .fillMaxWidth()
          .height(3.dp)
          .align(Alignment.TopCenter)
          .testTag("webview_loading_bar"),
      )
    }

    if (networkErrorMessage != null) {
      NetworkErrorOverlay(
        title = stringResource(R.string.network_error_title),
        message = networkErrorMessage ?: stringResource(R.string.network_error_default_message),
        hostLabel = launchTarget.allowedHost,
        onRetry = {
          networkErrorMessage = null
          isPageLoading = true
          val view = webViewRef
          if (view != null && !view.url.isNullOrBlank()) {
            view.reload()
          } else {
            view?.loadUrl(launchTarget.startUrl)
          }
        },
        modifier = Modifier.fillMaxSize(),
      )
    }
  }

  if (showExitDialog) {
    AlertDialog(
      onDismissRequest = { showExitDialog = false },
      title = { Text(text = stringResource(R.string.exit_dialog_title)) },
      text = { Text(text = stringResource(R.string.exit_dialog_message)) },
      confirmButton = {
        Button(
          onClick = {
            showExitDialog = false
            (context as? Activity)?.finish()
          },
          modifier = Modifier.testTag("confirm_exit_button"),
        ) {
          Text(stringResource(R.string.exit_dialog_confirm))
        }
      },
      dismissButton = {
        TextButton(
          onClick = { showExitDialog = false },
          modifier = Modifier.testTag("cancel_exit_button"),
        ) {
          Text(stringResource(R.string.exit_dialog_stay))
        }
      },
    )
  }
}

@Composable
fun NetworkErrorOverlay(
  title: String,
  message: String,
  hostLabel: String,
  onRetry: () -> Unit,
  modifier: Modifier = Modifier,
) {
  Surface(
    modifier = modifier.testTag("network_error_screen"),
    color = MaterialTheme.colorScheme.background,
  ) {
    Column(
      modifier = Modifier
        .fillMaxSize()
        .padding(24.dp),
      verticalArrangement = Arrangement.Center,
      horizontalAlignment = Alignment.CenterHorizontally,
    ) {
      Icon(
        imageVector = Icons.Rounded.CloudOff,
        contentDescription = title,
        tint = MaterialTheme.colorScheme.primary,
        modifier = Modifier.size(64.dp),
      )
      Spacer(modifier = Modifier.height(16.dp))
      Text(
        text = title,
        style = MaterialTheme.typography.headlineSmall,
        fontWeight = FontWeight.Bold,
        textAlign = TextAlign.Center,
      )
      Spacer(modifier = Modifier.height(8.dp))
      Text(
        text = message,
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        textAlign = TextAlign.Center,
      )
      if (hostLabel.isNotBlank()) {
        Spacer(modifier = Modifier.height(6.dp))
        Text(
          text = "Host: $hostLabel",
          style = MaterialTheme.typography.labelMedium,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
      }
      Spacer(modifier = Modifier.height(24.dp))
      Button(
        onClick = onRetry,
        modifier = Modifier.testTag("retry_button"),
      ) {
        Icon(
          imageVector = Icons.Rounded.Refresh,
          contentDescription = null,
          modifier = Modifier.size(18.dp),
        )
        Spacer(modifier = Modifier.size(8.dp))
        Text(text = stringResource(R.string.action_retry))
      }
    }
  }
}

@Composable
fun ConfigurationErrorScreen(
  message: String,
  modifier: Modifier = Modifier,
) {
  Surface(
    modifier = modifier
      .fillMaxSize()
      .testTag("config_error_screen"),
    color = MaterialTheme.colorScheme.background,
  ) {
    Column(
      modifier = Modifier
        .fillMaxSize()
        .padding(24.dp),
      verticalArrangement = Arrangement.Center,
      horizontalAlignment = Alignment.CenterHorizontally,
    ) {
      Icon(
        imageVector = Icons.Rounded.WarningAmber,
        contentDescription = "Configuration Error",
        tint = MaterialTheme.colorScheme.error,
        modifier = Modifier.size(64.dp),
      )
      Spacer(modifier = Modifier.height(16.dp))
      Text(
        text = "Web Application URL Not Configured",
        style = MaterialTheme.typography.headlineSmall,
        fontWeight = FontWeight.Bold,
        textAlign = TextAlign.Center,
      )
      Spacer(modifier = Modifier.height(8.dp))
      Text(
        text = message,
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        textAlign = TextAlign.Center,
      )
    }
  }
}
