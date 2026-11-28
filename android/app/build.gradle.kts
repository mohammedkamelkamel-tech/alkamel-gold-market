import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.ksp)
}

val localProps = Properties().apply {
    val propsFile = rootProject.file("local.properties")
    if (propsFile.exists()) {
        propsFile.inputStream().use { load(it) }
    }
}

fun secretProp(name: String): String {
    val raw = System.getenv(name) ?: localProps.getProperty(name) ?: ""
    return raw.replace("\"", "")
}

android {
    namespace = "com.alkamel.goldmarket"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.alkamel.goldmarket"
        minSdk = 26
        targetSdk = 35
        versionCode = 7
        versionName = "1.0.0"

        buildConfigField("String", "GOLDAPI_IO_KEY", "\"${secretProp("GOLDAPI_IO_KEY")}\"")
        buildConfigField("String", "METALPRICE_API_KEY", "\"${secretProp("METALPRICE_API_KEY")}\"")
        buildConfigField("String", "TWELVEDATA_API_KEY", "\"${secretProp("TWELVEDATA_API_KEY")}\"")

        resourceConfigurations += "ar"

        vectorDrawables {
            useSupportLibrary = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.ui)
    implementation(libs.androidx.ui.graphics)
    implementation(libs.androidx.ui.tooling.preview)
    implementation(libs.androidx.material3)
    implementation(libs.androidx.material.icons.extended)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.androidx.core.splashscreen)
    implementation(libs.androidx.datastore.preferences)
    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    ksp(libs.androidx.room.compiler)
    implementation(libs.jsoup)

    debugImplementation(libs.androidx.ui.tooling)
}
