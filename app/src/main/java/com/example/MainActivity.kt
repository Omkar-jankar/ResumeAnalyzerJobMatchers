package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.material3.Scaffold
import androidx.compose.ui.Modifier
import com.example.ui.theme.ResumeAnalyzerTheme

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.light(
        scrim = android.graphics.Color.WHITE,
        darkScrim = android.graphics.Color.parseColor("#0F172A"),
      ),
      navigationBarStyle = SystemBarStyle.light(
        scrim = android.graphics.Color.WHITE,
        darkScrim = android.graphics.Color.parseColor("#0F172A"),
      ),
    )

    val launchTarget = WebAppConfig.resolveLaunchTarget(
      modeRaw = BuildConfig.WEBAPP_MODE,
      productionUrlRaw = BuildConfig.WEBAPP_PRODUCTION_URL,
    )

    setContent {
      ResumeAnalyzerTheme {
        Scaffold(
          modifier = Modifier.fillMaxSize(),
          contentWindowInsets = WindowInsets.safeDrawing,
        ) { innerPadding ->
          ResumeAnalyzerWebApp(
            launchTarget = launchTarget,
            modifier = Modifier
              .fillMaxSize()
              .padding(innerPadding),
          )
        }
      }
    }
  }
}
