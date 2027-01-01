# Keep the same narrow Capacitor plugin rules used by the working Component Task Android app.
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Capacitor discovers plugin classes and methods at runtime.
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
}

# Preserve JavaScript bridge entry points exposed through WebView.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Preserve JNI entry points without disabling shrinking for whole SDK packages.
-keepclasseswithmembers,includedescriptorclasses class * {
    native <methods>;
}

# Repackage eligible application classes to reduce package metadata and DEX overhead.
# Runtime-discovered Capacitor plugins and bridge entry points remain protected by the keep rules above.
-repackageclasses
