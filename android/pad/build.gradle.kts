import org.jetbrains.kotlin.gradle.dsl.JvmTarget

// Harris Party Pad: the phone app, the controller for Harris Party Pack (../app is the pack itself).
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.harrispartypack.pad"
    compileSdk = 35

    // CI builds number themselves, so each new APK installs over the last
    val buildNumber = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1

    defaultConfig {
        applicationId = "com.harrispartypack.pad"
        minSdk = 26
        targetSdk = 35
        versionCode = buildNumber
        versionName = "1.0.$buildNumber"
    }

    buildFeatures { buildConfig = true }

    // the app's own page uses the pack's styles and fonts
    sourceSets {
        getByName("main") {
            assets.srcDirs("src/main/assets", "../../web/shared")
        }
    }

    // the same hobby key as the pack's app (see ../app/build.gradle.kts)
    signingConfigs {
        create("dev") {
            storeFile = file("../app/alcatraz-dev.keystore")
            storePassword = "alcatraz"
            keyAlias = "alcatraz"
            keyPassword = "alcatraz"
        }
    }

    buildTypes {
        debug { signingConfig = signingConfigs.getByName("dev") }
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("dev")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}
