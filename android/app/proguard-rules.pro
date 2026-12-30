# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# react-native-reanimated
-keep class com.swmansion.reanimated.** { *; }
-keep class com.facebook.react.turbomodule.** { *; }

# Add any project specific keep options here:

# Expo and React Native
-keep class com.facebook.react.** { *; }
-keep class expo.modules.** { *; }
-keep class host.exp.exponent.** { *; }

# Supabase / OkHttp / Kotlin serialization
-keep class io.github.jan.supabase.** { *; }
-keep class kotlinx.serialization.** { *; }
-keep class okhttp3.** { *; }
-keep class okio.** { *; }

# Sentry
-keep class io.sentry.** { *; }

# Google Mobile Ads
-keep class com.google.android.gms.ads.** { *; }

# ReWakey native modules (Device Admin, Play Integrity, app icon). R8 may
# rename the classes, but the @ReactMethod names must stay so
# NativeModules.<name> works in release. Manifest components are kept by the
# rules Android Gradle generates from AndroidManifest.xml.
-keepclassmembers class * {
  @com.facebook.react.bridge.ReactMethod <methods>;
}
-keep class com.redevelops.rewakey.DeviceAdminReceiver { *; }
-keep class com.google.android.play.core.integrity.** { *; }
-keep class com.google.android.play.core.integrity.IntegrityTokenRequest { *; }
-dontwarn com.google.android.play.core.**

# WorkManager + Room (used by expo-notifications). R8 renamed the generated
# Room database, which crashed the app on launch.
-keep class androidx.work.** { *; }
-keep class androidx.room.** { *; }
-keep class * extends androidx.room.RoomDatabase { *; }
-keep class * extends androidx.work.ListenableWorker { *; }
-keep class androidx.sqlite.** { *; }
-keep class androidx.startup.** { *; }
-dontwarn androidx.work.**

# Room and reflection need generic signatures and annotations.
-keepattributes Signature,InnerClasses,EnclosingMethod,*Annotation*
