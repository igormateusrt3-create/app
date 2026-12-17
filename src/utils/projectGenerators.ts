import JSZip from 'jszip';
import { AppConfig } from '../types/app';

function escapeXml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return 'example.com';
  }
}

/**
 * Renders a real PNG icon in-browser via HTML5 Canvas.
 * Returns base64 string (without data URL prefix) so it can be embedded directly
 * into .mobileconfig, Android mipmaps, and iOS AppIcon.appiconset.
 */
export async function generateAppIconBase64(config: AppConfig, size = 512): Promise<string> {
  if (typeof document === 'undefined') {
    // 1x1 transparent PNG fallback
    return 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  }

  // Background fill
  ctx.fillStyle = config.iconBgColor || config.themeColor || '#4f46e5';
  ctx.fillRect(0, 0, size, size);

  // Subtle gradient overlay
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  let drewImage = false;
  if (config.iconUrl) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = config.iconUrl;
      });
      ctx.drawImage(img, 0, 0, size, size);
      drewImage = true;
    } catch {
      drewImage = false;
    }
  }

  if (!drewImage) {
    const initial = (config.name || 'A').trim().charAt(0).toUpperCase() || 'A';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(size * 0.52)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initial, size / 2, size / 2 + size * 0.03);
  }

  const dataUrl = canvas.toDataURL('image/png');
  return dataUrl.split(',')[1];
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Generates an Apple .mobileconfig profile (WebClip) with a real Base64 PNG icon.
 * Allows instant installation directly on real iPhones/iPads via Safari without Mac or App Store!
 */
export async function generateAppleMobileConfig(config: AppConfig): Promise<string> {
  const uuid1 = '9B3B8B8E-' + Math.random().toString(36).substring(2, 6).toUpperCase() + '-4E88-8888-A8168B5C0612';
  const uuid2 = '7A2C6C7D-' + Math.random().toString(36).substring(2, 6).toUpperCase() + '-4C77-7777-B9157A4D0511';
  const iconBase64 = await generateAppIconBase64(config, 180);

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
      <key>Icon</key>
      <data>
        ${iconBase64}
      </data>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>${escapeXml(config.shortName || config.name)}</string>
      <key>PayloadDescription</key>
      <string>Adiciona o aplicativo ${escapeXml(config.name)} à tela de início em modo nativo em tela cheia.</string>
      <key>PayloadDisplayName</key>
      <string>${escapeXml(config.name)} WebClip</string>
      <key>PayloadIdentifier</key>
      <string>${config.bundleId}.webclip</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>${uuid1}</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${escapeXml(config.url)}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Instalador nativo para ${escapeXml(config.name)}</string>
  <key>PayloadDisplayName</key>
  <string>${escapeXml(config.name)}</string>
  <key>PayloadIdentifier</key>
  <string>${config.bundleId}</string>
  <key>PayloadOrganization</key>
  <string>${escapeXml(config.name)}</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>${uuid2}</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>`;
}

/**
 * Generates complete, compilable Android Studio Kotlin Project (.APK & .AAB ready)
 */
export async function generateAndroidProjectZip(config: AppConfig): Promise<Blob> {
  const zip = new JSZip();
  const pkgParts = config.packageId.split('.');
  const pkgDir = pkgParts.join('/');
  const appNameSafe = config.name.replace(/[^a-zA-Z0-9]/g, '') || 'Web2App';
  const host = safeHostname(config.url);

  // Generate real PNG launcher icons in all standard densities
  const icon192 = base64ToUint8Array(await generateAppIconBase64(config, 192));
  const icon144 = base64ToUint8Array(await generateAppIconBase64(config, 144));
  const icon96 = base64ToUint8Array(await generateAppIconBase64(config, 96));
  const icon72 = base64ToUint8Array(await generateAppIconBase64(config, 72));
  const icon48 = base64ToUint8Array(await generateAppIconBase64(config, 48));

  zip.file('app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', icon192);
  zip.file('app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png', icon192);
  zip.file('app/src/main/res/mipmap-xxhdpi/ic_launcher.png', icon144);
  zip.file('app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png', icon144);
  zip.file('app/src/main/res/mipmap-xhdpi/ic_launcher.png', icon96);
  zip.file('app/src/main/res/mipmap-xhdpi/ic_launcher_round.png', icon96);
  zip.file('app/src/main/res/mipmap-hdpi/ic_launcher.png', icon72);
  zip.file('app/src/main/res/mipmap-hdpi/ic_launcher_round.png', icon72);
  zip.file('app/src/main/res/mipmap-mdpi/ic_launcher.png', icon48);
  zip.file('app/src/main/res/mipmap-mdpi/ic_launcher_round.png', icon48);

  // 1. Root build.gradle
  zip.file(
    'build.gradle',
    `// Top-level build file
plugins {
    id 'com.android.application' version '8.3.1' apply false
    id 'org.jetbrains.kotlin.android' version '1.9.22' apply false
}

task clean(type: Delete) {
    delete rootProject.buildDir
}
`
  );

  // 2. settings.gradle
  zip.file(
    'settings.gradle',
    `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${appNameSafe}"
include ':app'
`
  );

  // 3. gradle.properties & gradle-wrapper.properties
  zip.file(
    'gradle.properties',
    `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.enableJetifier=true
kotlin.code.style=official
`
  );

  zip.file(
    'gradle/wrapper/gradle-wrapper.properties',
    `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.4-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`
  );

  // 4. app/build.gradle & proguard-rules.pro
  zip.file(
    'app/proguard-rules.pro',
    `# Keep WebView JavaScript interfaces
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
`
  );

  zip.file(
    'app/build.gradle',
    `plugins {
    id 'com.android.application'
    id 'org.jetbrains.kotlin.android'
}

android {
    namespace '${config.packageId}'
    compileSdk 34

    defaultConfig {
        applicationId "${config.packageId}"
        minSdk 24
        targetSdk 34
        versionCode ${config.buildNumber}
        versionName "${config.version}"

        testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
    compileOptions {
        sourceCompatibility JavaVersion.VERSION_1_8
        targetCompatibility JavaVersion.VERSION_1_8
    }
    kotlinOptions {
        jvmTarget = '1.8'
    }
    buildFeatures {
        viewBinding true
    }
}

dependencies {
    implementation 'androidx.core:core-ktx:1.12.0'
    implementation 'androidx.appcompat:appcompat:1.6.1'
    implementation 'com.google.android.material:material:1.11.0'
    implementation 'androidx.constraintlayout:constraintlayout:2.1.4'
    implementation 'androidx.swiperefreshlayout:swiperefreshlayout:1.1.0'
    implementation 'androidx.webkit:webkit:1.10.0'
}
`
  );

  // 5. AndroidManifest.xml
  const permissionsXml = [
    '<uses-permission android:name="android.permission.INTERNET" />',
    '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
    config.permissions.camera ? '<uses-permission android:name="android.permission.CAMERA" />' : '',
    config.permissions.location ? '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />\n    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />' : '',
    config.permissions.microphone ? '<uses-permission android:name="android.permission.RECORD_AUDIO" />' : '',
    config.permissions.notifications ? '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />' : '',
    config.permissions.storage ? '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />\n    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />' : '',
    config.keepScreenOn ? '<uses-permission android:name="android.permission.WAKE_LOCK" />' : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  zip.file(
    'app/src/main/AndroidManifest.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    ${permissionsXml}

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.Web2App"
        android:hardwareAccelerated="true"
        android:usesCleartextTraffic="true"
        tools:targetApi="34">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|keyboardHidden"
            android:theme="@style/Theme.Web2App">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <!-- Deep linking intent filter -->
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="${host}" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`
  );

  // 6. MainActivity.kt (supports Splash Screen, Bottom Navigation, Offline Screen, Pull-to-refresh, File Upload)
  const bottomNavMenuXml = config.bottomNavEnabled
    ? config.bottomNavTabs
        .map(
          (tab, idx) => `    <item
        android:id="@+id/nav_tab_${idx}"
        android:icon="@android:drawable/ic_menu_compass"
        android:title="${escapeXml(tab.label)}" />`
        )
        .join('\n')
    : '';

  if (config.bottomNavEnabled) {
    zip.file(
      'app/src/main/res/menu/bottom_nav_menu.xml',
      `<?xml version="1.0" encoding="utf-8"?>
<menu xmlns:android="http://schemas.android.com/apk/res/android">
${bottomNavMenuXml}
</menu>
`
    );
  }

  const bottomNavKotlinSetup = config.bottomNavEnabled
    ? `
        val bottomNav = findViewById<com.google.android.material.bottomnavigation.BottomNavigationView>(R.id.bottomNav)
        bottomNav.visibility = View.VISIBLE
        bottomNav.setOnItemSelectedListener { item ->
            val path = when (item.itemId) {
${config.bottomNavTabs
  .map((tab, idx) => `                R.id.nav_tab_${idx} -> "${tab.url}"`)
  .join('\n')}
                else -> "/"
            }
            val dest = if (path.startsWith("http")) path else targetUrl.trimEnd('/') + "/" + path.trimStart('/')
            webView.loadUrl(dest)
            true
        }
`
    : '';

  const splashKotlinSetup = config.splashEnabled
    ? `
        val splashLayout = findViewById<View>(R.id.splashLayout)
        splashLayout.visibility = View.VISIBLE
        android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({
            splashLayout.animate().alpha(0f).setDuration(300).withEndAction {
                splashLayout.visibility = View.GONE
            }.start()
        }, ${(config.splashDuration || 2) * 1000}L)
`
    : '';

  zip.file(
    `app/src/main/java/${pkgDir}/MainActivity.kt`,
    `package ${config.packageId}

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.*
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var progressBar: ProgressBar
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var offlineLayout: View
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private val targetUrl = "${config.url}"

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        filePathCallback?.onReceiveValue(uris)
        filePathCallback = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        ${config.keepScreenOn ? 'window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)' : ''}

        webView = findViewById(R.id.webView)
        progressBar = findViewById(R.id.progressBar)
        swipeRefresh = findViewById(R.id.swipeRefresh)
        offlineLayout = findViewById(R.id.offlineLayout)

        setupWebView()
        setupSwipeRefresh()
        setupBackPress()
${bottomNavKotlinSetup}
${splashKotlinSetup}

        findViewById<View>(R.id.btnRetryOffline)?.setOnClickListener {
            loadWebsite()
        }

        val launchUrl = intent?.dataString ?: targetUrl
        loadWebsite(launchUrl)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = true
        settings.allowContentAccess = true
        settings.loadsImagesAutomatically = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.setSupportZoom(${config.enableZoom})
        settings.builtInZoomControls = ${config.enableZoom}
        settings.displayZoomControls = false

        ${
          config.customUserAgent
            ? `settings.userAgentString = settings.userAgentString + " ${config.userAgentSuffix}"`
            : ''
        }

        webView.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                super.onPageStarted(view, url, favicon)
                ${config.showProgressBar ? 'progressBar.visibility = View.VISIBLE' : ''}
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                progressBar.visibility = View.GONE
                swipeRefresh.isRefreshing = false
                offlineLayout.visibility = View.GONE
                webView.visibility = View.VISIBLE
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true && !isNetworkAvailable()) {
                    showOfflineScreen()
                }
            }

            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val url = request?.url?.toString() ?: return false
                if (url.startsWith("tel:") || url.startsWith("mailto:") || url.startsWith("whatsapp:") || url.startsWith("intent:")) {
                    try {
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
                        startActivity(intent)
                        return true
                    } catch (e: Exception) {
                        Toast.makeText(this@MainActivity, "Aplicativo correspondente não instalado.", Toast.LENGTH_SHORT).show()
                        return true
                    }
                }
                return false
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progressBar.progress = newProgress
                if (newProgress == 100) {
                    progressBar.visibility = View.GONE
                }
            }

            override fun onGeolocationPermissionsShowPrompt(
                origin: String?,
                callback: GeolocationPermissions.Callback?
            ) {
                callback?.invoke(origin, true, false)
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback
                return try {
                    val intent = fileChooserParams?.createIntent()
                    if (intent != null) {
                        fileChooserLauncher.launch(intent)
                        true
                    } else {
                        false
                    }
                } catch (e: Exception) {
                    this@MainActivity.filePathCallback = null
                    false
                }
            }
        }
    }

    private fun setupSwipeRefresh() {
        swipeRefresh.isEnabled = ${config.pullToRefresh}
        swipeRefresh.setColorSchemeColors(android.graphics.Color.parseColor("${config.themeColor}"))
        swipeRefresh.setOnRefreshListener {
            webView.reload()
        }
    }

    private fun setupBackPress() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    private fun loadWebsite(urlToLoad: String = targetUrl) {
        if (!isNetworkAvailable()) {
            showOfflineScreen()
        } else {
            offlineLayout.visibility = View.GONE
            webView.visibility = View.VISIBLE
            webView.loadUrl(urlToLoad)
        }
    }

    private fun showOfflineScreen() {
        offlineLayout.visibility = View.VISIBLE
        webView.visibility = View.GONE
        swipeRefresh.isRefreshing = false
        progressBar.visibility = View.GONE
    }

    private fun isNetworkAvailable(): Boolean {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val network = cm.activeNetwork ?: return false
        val capabilities = cm.getNetworkCapabilities(network) ?: return false
        return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }
}
`
  );

  // 7. activity_main.xml layout
  zip.file(
    'app/src/main/res/layout/activity_main.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<androidx.constraintlayout.widget.ConstraintLayout
    xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="${config.backgroundColor}">

    <ProgressBar
        android:id="@+id/progressBar"
        style="?android:attr/progressBarStyleHorizontal"
        android:layout_width="match_parent"
        android:layout_height="3dp"
        android:max="100"
        android:progressTint="${config.themeColor}"
        android:visibility="gone"
        app:layout_constraintTop_toTopOf="parent" />

    <androidx.swiperefreshlayout.widget.SwipeRefreshLayout
        android:id="@+id/swipeRefresh"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        app:layout_constraintTop_toBottomOf="@id/progressBar"
        app:layout_constraintBottom_toTopOf="@id/bottomNav">

        <WebView
            android:id="@+id/webView"
            android:layout_width="match_parent"
            android:layout_height="match_parent" />
    </androidx.swiperefreshlayout.widget.SwipeRefreshLayout>

    <com.google.android.material.bottomnavigation.BottomNavigationView
        android:id="@+id/bottomNav"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:background="${config.backgroundColor}"
        app:itemIconTint="${config.themeColor}"
        app:itemTextColor="#FFFFFF"
        android:visibility="gone"
        ${config.bottomNavEnabled ? 'app:menu="@menu/bottom_nav_menu"' : ''}
        app:layout_constraintBottom_toBottomOf="parent" />

    <!-- Offline View Fallback -->
    <LinearLayout
        android:id="@+id/offlineLayout"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:orientation="vertical"
        android:gravity="center"
        android:padding="32dp"
        android:visibility="gone"
        android:background="${config.backgroundColor}">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="📶"
            android:textSize="56sp"
            android:layout_marginBottom="16dp" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="${escapeXml(config.offlineTitle)}"
            android:textColor="#FFFFFF"
            android:textSize="20sp"
            android:textStyle="bold"
            android:textAlignment="center"
            android:layout_marginBottom="8dp" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="${escapeXml(config.offlineMessage)}"
            android:textColor="#94A3B8"
            android:textSize="14sp"
            android:textAlignment="center"
            android:layout_marginBottom="24dp" />

        <Button
            android:id="@+id/btnRetryOffline"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="${escapeXml(config.offlineButtonText)}"
            android:backgroundTint="${config.themeColor}"
            android:textColor="#FFFFFF" />
    </LinearLayout>

    <!-- Native Splash Screen Overlay -->
    <LinearLayout
        android:id="@+id/splashLayout"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:orientation="vertical"
        android:gravity="center"
        android:padding="32dp"
        android:visibility="gone"
        android:background="${config.splashBgColor || config.backgroundColor}">

        <ImageView
            android:layout_width="96dp"
            android:layout_height="96dp"
            android:src="@mipmap/ic_launcher"
            android:layout_marginBottom="16dp" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="${escapeXml(config.name)}"
            android:textColor="#FFFFFF"
            android:textSize="22sp"
            android:textStyle="bold"
            android:layout_marginBottom="6dp" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="${escapeXml(config.splashText || 'Carregando...')}"
            android:textColor="#CBD5E1"
            android:textSize="13sp" />
    </LinearLayout>

</androidx.constraintlayout.widget.ConstraintLayout>
`
  );

  // 8. strings.xml, colors.xml, themes.xml
  zip.file(
    'app/src/main/res/values/strings.xml',
    `<resources>
    <string name="app_name">${escapeXml(config.name)}</string>
</resources>`
  );

  zip.file(
    'app/src/main/res/values/colors.xml',
    `<resources>
    <color name="primary">${config.themeColor}</color>
    <color name="background">${config.backgroundColor}</color>
</resources>`
  );

  zip.file(
    'app/src/main/res/values/themes.xml',
    `<resources>
    <style name="Theme.Web2App" parent="Theme.Material3.DayNight.NoActionBar">
        <item name="android:statusBarColor">${config.themeColor}</item>
        <item name="android:navigationBarColor">${config.backgroundColor}</item>
        <item name="android:windowLightStatusBar">${config.statusBarStyle === 'dark-content'}</item>
    </style>
</resources>`
  );

  // 9. GitHub Actions CI workflow to compile .APK and .AAB automatically in the cloud!
  zip.file(
    '.github/workflows/build-apk-aab.yml',
    `name: Compilar APK e AAB (Android)

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout do código
        uses: actions/checkout@v4

      - name: Configurar Java 17
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'

      - name: Configurar Gradle
        uses: gradle/actions/setup-gradle@v3
        with:
          gradle-version: '8.4'

      - name: Gerar APK (Debug & Release)
        run: gradle assembleDebug assembleRelease

      - name: Gerar App Bundle (.AAB para Google Play)
        run: gradle bundleRelease

      - name: Publicar APK como Artefato
        uses: actions/upload-artifact@v4
        with:
          name: ${appNameSafe}-APK
          path: app/build/outputs/apk/**/*.apk

      - name: Publicar AAB como Artefato
        uses: actions/upload-artifact@v4
        with:
          name: ${appNameSafe}-AAB
          path: app/build/outputs/bundle/release/*.aab
`
  );

  // 10. README instructions
  zip.file(
    'README_GERAR_APK.md',
    `# 📱 Projeto Nativo Android - ${config.name}

Este é o projeto completo em Kotlin pronto para compilar em **APK** (instalação direta no celular) e **AAB** (publicação na Google Play Store), já incluindo todos os ícones (\`mipmap-*\`), \`AndroidManifest.xml\`, \`proguard-rules.pro\` e automação GitHub Actions.

## 🚀 Opção 1: Gerar APK e AAB na nuvem sem instalar nada (GitHub Actions)
1. Crie um repositório gratuito no [GitHub](https://github.com) e envie os arquivos desta pasta.
2. Vá na aba **Actions** do seu repositório.
3. O workflow **"Compilar APK e AAB (Android)"** vai rodar automaticamente na nuvem e disponibilizar o \`.apk\` e o \`.aab\` prontos para download!

## 💻 Opção 2: Pelo Android Studio (Local)
1. Baixe e instale o [Android Studio](https://developer.android.com/studio).
2. Abra o Android Studio e selecione **Open** apontando para esta pasta descompactada.
3. Aguarde o Gradle sincronizar as dependências automaticamente.
4. Para gerar o arquivo **APK**:
   - Menu superior: **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
   - Saída: \`app/build/outputs/apk/debug/app-debug.apk\`.
5. Para gerar o **AAB para a Google Play Store**:
   - Menu superior: **Build > Generate Signed Bundle / APK**.
   - Escolha **Android App Bundle (.aab)**, crie sua Keystore e clique em **Finish**.
`
  );

  return await zip.generateAsync({ type: 'blob' });
}

/**
 * Generates complete Apple iOS Xcode Swift Project + AppIcon + XcodeGen + GitHub Actions macOS workflow
 */
export async function generateIosProjectZip(config: AppConfig): Promise<Blob> {
  const zip = new JSZip();
  const safeName = config.name.replace(/[^a-zA-Z0-9]/g, '') || 'Web2App';

  // Generate real PNG icons for iOS AppIcon.appiconset
  const icon1024 = base64ToUint8Array(await generateAppIconBase64(config, 1024));
  const icon180 = base64ToUint8Array(await generateAppIconBase64(config, 180));
  const icon120 = base64ToUint8Array(await generateAppIconBase64(config, 120));

  zip.file(`${safeName}/Assets.xcassets/AppIcon.appiconset/icon-1024.png`, icon1024);
  zip.file(`${safeName}/Assets.xcassets/AppIcon.appiconset/icon-180.png`, icon180);
  zip.file(`${safeName}/Assets.xcassets/AppIcon.appiconset/icon-120.png`, icon120);
  zip.file(
    `${safeName}/Assets.xcassets/AppIcon.appiconset/Contents.json`,
    JSON.stringify(
      {
        images: [
          { filename: 'icon-120.png', idiom: 'iphone', scale: '2x', size: '60x60' },
          { filename: 'icon-180.png', idiom: 'iphone', scale: '3x', size: '60x60' },
          { filename: 'icon-1024.png', idiom: 'ios-marketing', scale: '1x', size: '1024x1024' },
        ],
        info: { author: 'xcode', version: 1 },
      },
      null,
      2
    )
  );
  zip.file(
    `${safeName}/Assets.xcassets/Contents.json`,
    JSON.stringify({ info: { author: 'xcode', version: 1 } }, null, 2)
  );

  // XcodeGen project.yml so `xcodegen generate` creates a complete .xcodeproj automatically
  zip.file(
    'project.yml',
    `name: ${safeName}
options:
  bundleIdPrefix: ${config.bundleId.split('.').slice(0, 2).join('.') || 'com.web2app'}
targets:
  ${safeName}:
    type: application
    platform: iOS
    deploymentTarget: "15.0"
    sources:
      - path: ${safeName}
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: ${config.bundleId}
        MARKETING_VERSION: "${config.version}"
        CURRENT_PROJECT_VERSION: "${config.buildNumber}"
        INFOPLIST_FILE: ${safeName}/Info.plist
        ASSETCATALOG_COMPILER_APPICON_NAME: AppIcon
`
  );

  // GitHub Actions workflow for macOS cloud build
  zip.file(
    '.github/workflows/build-ios.yml',
    `name: Compilar App Apple iOS (Xcode)

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-ios:
    runs-on: macos-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Instalar XcodeGen
        run: brew install xcodegen

      - name: Gerar .xcodeproj
        run: xcodegen generate

      - name: Compilar arquivo .app (Simulador / Unsigned Archive)
        run: |
          xcodebuild -project ${safeName}.xcodeproj \\
            -scheme ${safeName} \\
            -configuration Release \\
            -sdk iphoneos \\
            CODE_SIGNING_ALLOWED=NO \\
            build
`
  );

  // 1. Podfile
  zip.file(
    'Podfile',
    `platform :ios, '15.0'
use_frameworks!

target '${safeName}' do
  # Dependências adicionais se necessário
end
`
  );

  // 2. Info.plist
  zip.file(
    `${safeName}/Info.plist`,
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleDevelopmentRegion</key>
    <string>$(DEVELOPMENT_LANGUAGE)</string>
    <key>CFBundleDisplayName</key>
    <string>${escapeXml(config.name)}</string>
    <key>CFBundleExecutable</key>
    <string>$(EXECUTABLE_NAME)</string>
    <key>CFBundleIdentifier</key>
    <string>${config.bundleId}</string>
    <key>CFBundleInfoDictionaryVersion</key>
    <string>6.0</string>
    <key>CFBundleName</key>
    <string>$(PRODUCT_NAME)</string>
    <key>CFBundlePackageType</key>
    <string>APPL</string>
    <key>CFBundleShortVersionString</key>
    <string>${config.version}</string>
    <key>CFBundleVersion</key>
    <string>${config.buildNumber}</string>
    <key>LSRequiresIPhoneOS</key>
    <true/>
    <key>NSAppTransportSecurity</key>
    <dict>
        <key>NSAllowsArbitraryLoads</key>
        <true/>
    </dict>
    ${
      config.permissions.camera
        ? `<key>NSCameraUsageDescription</key>
    <string>Permite que ${escapeXml(config.name)} acesse a câmera para tirar fotos e enviar imagens.</string>`
        : ''
    }
    ${
      config.permissions.location
        ? `<key>NSLocationWhenInUseUsageDescription</key>
    <string>Permite que ${escapeXml(config.name)} acesse sua localização para serviços de entrega e mapa.</string>`
        : ''
    }
    ${
      config.permissions.microphone
        ? `<key>NSMicrophoneUsageDescription</key>
    <string>Permite gravar mensagens de áudio e pesquisa por voz.</string>`
        : ''
    }
    <key>ITSAppUsesNonExemptEncryption</key>
    <false/>
    <key>UIViewControllerBasedStatusBarAppearance</key>
    <true/>
    <key>UIStatusBarStyle</key>
    <string>${config.statusBarStyle === 'dark-content' ? 'UIStatusBarStyleDarkContent' : 'UIStatusBarStyleLightContent'}</string>
    <key>UIApplicationSceneManifest</key>
    <dict>
        <key>UIApplicationSupportsMultipleScenes</key>
        <false/>
        <key>UISceneConfigurations</key>
        <dict>
            <key>UIWindowSceneSessionRoleApplication</key>
            <array>
                <dict>
                    <key>UISceneConfigurationName</key>
                    <string>Default Configuration</string>
                    <key>UISceneDelegateClassName</key>
                    <string>$(MODULE_NAME).SceneDelegate</string>
                </dict>
            </array>
        </dict>
    </dict>
</dict>
</plist>`
  );

  // 3. ViewController.swift
  zip.file(
    `${safeName}/ViewController.swift`,
    `import UIKit
import WebKit

class ViewController: UIViewController, WKNavigationDelegate, WKUIDelegate {

    var webView: WKWebView!
    var progressView: UIProgressView!
    var refreshControl = UIRefreshControl()
    let targetUrlString = "${config.url}"

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(hex: "${config.backgroundColor}")

        setupWebView()
        setupProgressView()
        setupRefreshControl()
        loadWebsite()
    }

    func setupWebView() {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []

        ${
          config.customUserAgent
            ? `configuration.applicationNameForUserAgent = "${config.userAgentSuffix}"`
            : ''
        }

        webView = WKWebView(frame: view.bounds, configuration: configuration)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = ${config.enableSwipeNavigation}
        webView.scrollView.bounces = ${config.pullToRefresh}

        view.addSubview(webView)
    }

    func setupProgressView() {
        progressView = UIProgressView(progressViewStyle: .default)
        progressView.progressTintColor = UIColor(hex: "${config.themeColor}")
        progressView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(progressView)

        NSLayoutConstraint.activate([
            progressView.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            progressView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            progressView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            progressView.heightAnchor.constraint(equalToConstant: 2.5)
        ])

        webView.addObserver(self, forKeyPath: #keyPath(WKWebView.estimatedProgress), options: .new, context: nil)
    }

    func setupRefreshControl() {
        if ${config.pullToRefresh} {
            refreshControl.tintColor = UIColor(hex: "${config.themeColor}")
            refreshControl.addTarget(self, action: #selector(refreshAction), for: .valueChanged)
            webView.scrollView.addSubview(refreshControl)
        }
    }

    @objc func refreshAction() {
        webView.reload()
    }

    func loadWebsite() {
        if let url = URL(string: targetUrlString) {
            let request = URLRequest(url: url)
            webView.load(request)
        }
    }

    override func observeValue(forKeyPath keyPath: String?, of object: Any?, change: [NSKeyValueChangeKey : Any]?, context: UnsafeMutableRawPointer?) {
        if keyPath == "estimatedProgress" {
            progressView.progress = Float(webView.estimatedProgress)
            progressView.isHidden = webView.estimatedProgress >= 1.0
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        refreshControl.endRefreshing()
        progressView.isHidden = true
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        refreshControl.endRefreshing()
        progressView.isHidden = true
    }

    deinit {
        webView.removeObserver(self, forKeyPath: #keyPath(WKWebView.estimatedProgress))
    }
}

extension UIColor {
    convenience init(hex: String) {
        var cString: String = hex.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if cString.hasPrefix("#") { cString.remove(at: cString.startIndex) }
        var rgbValue: UInt64 = 0
        Scanner(string: cString).scanHexInt64(&rgbValue)
        self.init(
            red: CGFloat((rgbValue & 0xFF0000) >> 16) / 255.0,
            green: CGFloat((rgbValue & 0x00FF00) >> 8) / 255.0,
            blue: CGFloat(rgbValue & 0x0000FF) / 255.0,
            alpha: CGFloat(1.0)
        )
    }
}
`
  );

  // 4. AppDelegate.swift
  zip.file(
    `${safeName}/AppDelegate.swift`,
    `import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        return true
    }
}
`
  );

  // 5. SceneDelegate.swift
  zip.file(
    `${safeName}/SceneDelegate.swift`,
    `import UIKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = (scene as? UIWindowScene) else { return }
        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = ViewController()
        window?.makeKeyAndVisible()
    }
}
`
  );

  // 6. Direct Apple MobileConfig file inside iOS package (with valid base64 PNG icon)
  zip.file(`${safeName}.mobileconfig`, await generateAppleMobileConfig(config));

  // 7. README_IOS.md
  zip.file(
    'README_GERAR_IPA_IOS.md',
    `# 🍎 Projeto Nativo Apple iOS - ${config.name}

Este é o projeto Swift nativo completo com \`WKWebView\`, \`Info.plist\`, \`Assets.xcassets/AppIcon\`, \`project.yml\` (XcodeGen) e perfil \`.mobileconfig\`.

## 🚀 Método 1: Testar no iPhone IMEDIATAMENTE (Sem Mac nem Conta Apple!)
1. Pegue o arquivo incluso: **\`${safeName}.mobileconfig\`**
2. Envie para o seu iPhone via AirDrop, WhatsApp ou abra no **Safari**.
3. O iPhone exibirá **"Perfil Baixado"**.
4. Abra **Ajustes do iPhone > Perfil Baixado > Instalar**.
5. Pronto! O app aparecerá na tela inicial com o ícone gerado e abrirá em tela cheia!

---

## 💻 Método 2: Compilar com Xcode / Gerar .IPA (Para TestFlight / App Store)
1. Em um Mac com Xcode e [XcodeGen](https://github.com/yonaskolb/XcodeGen) (\`brew install xcodegen\`), rode:
   \`\`\`bash
   xcodegen generate
   open ${safeName}.xcodeproj
   \`\`\`
2. Em **Signing & Capabilities**, selecione seu **Apple Team ID** (requer conta Apple Developer para publicar na App Store).
3. Para enviar à App Store ou gerar \`.ipa\`:
   - Selecione **Any iOS Device (arm64)** > **Product > Archive** > **Distribute App**.
`
  );

  return await zip.generateAsync({ type: 'blob' });
}

/**
 * Generates PWA & WebAPK Manifest Package
 */
export async function generatePwaZip(config: AppConfig): Promise<Blob> {
  const zip = new JSZip();
  const icon192 = base64ToUint8Array(await generateAppIconBase64(config, 192));
  const icon512 = base64ToUint8Array(await generateAppIconBase64(config, 512));

  zip.file('icon-192.png', icon192);
  zip.file('icon-512.png', icon512);

  const manifest = {
    name: config.name,
    short_name: config.shortName || config.name,
    start_url: config.url,
    display: 'standalone',
    background_color: config.backgroundColor,
    theme_color: config.themeColor,
    description: config.description,
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable',
      },
    ],
  };

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));

  zip.file(
    'service-worker.js',
    `const CACHE_NAME = '${config.packageId}-cache-v1';
const urlsToCache = ['/'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache))
  );
  self.skipWaiting();
});

self.addEventListener('fetch', event => {
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
`
  );

  return await zip.generateAsync({ type: 'blob' });
}
