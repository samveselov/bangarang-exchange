import java.util.Properties

plugins {
    id("com.android.application")
}

// Ключ подписи лежит рядом с репозиторием, а не в нём; без него релиз собирается неподписанным
val keystoreFile = rootProject.file("../signing/keystore.properties")
val keystore = Properties()
if (keystoreFile.exists()) keystoreFile.inputStream().use { keystore.load(it) }

// Откуда можно ставить обновления. Для проверки: -PupdatePrefix=http://10.0.2.2:8000/
val updatePrefix = providers.gradleProperty("updatePrefix")
    .getOrElse("https://github.com/samveselov/bangarang-exchange/releases/download/")

android {
    namespace = "com.fx.converter"
    compileSdk = 37

    defaultConfig {
        applicationId = "io.github.samveselov.bangarang"
        minSdk = 26
        // 34: на 35+ система принудительно включает edge-to-edge и игнорирует цвет статус-бара
        targetSdk = 34
        versionCode = 31
        versionName = "2.8.14"
        buildConfigField("String", "UPDATE_PREFIX", "\"$updatePrefix\"")
    }

    buildFeatures {
        buildConfig = true
    }

    signingConfigs {
        if (keystoreFile.exists()) {
            create("release") {
                storeFile = keystoreFile.parentFile.resolve(keystore.getProperty("storeFile"))
                storePassword = keystore.getProperty("storePassword")
                keyAlias = keystore.getProperty("keyAlias")
                keyPassword = keystore.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.18.0")
    implementation("net.objecthunter:exp4j:0.4.8")
    implementation("androidx.work:work-runtime:2.12.0")
}
