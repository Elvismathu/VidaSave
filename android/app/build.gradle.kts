plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "app.vidasave"
    compileSdk = 34

    defaultConfig {
        applicationId = "app.vidasave"
        minSdk = 29            // Android 10+: saving to Downloads needs no storage permission
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a") }   // keeps the APK smaller
    }

    buildTypes {
        release { isMinifyEnabled = false }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    // yt-dlp's bundled python/ffmpeg are native libs that must be extracted to disk
    packaging { jniLibs { useLegacyPackaging = true } }
}

dependencies {
    implementation("io.github.junkfood02.youtubedl-android:library:0.17.2")
    implementation("io.github.junkfood02.youtubedl-android:ffmpeg:0.17.2")
    implementation("org.nanohttpd:nanohttpd:2.3.1")
    implementation("androidx.activity:activity-ktx:1.9.2")
}
