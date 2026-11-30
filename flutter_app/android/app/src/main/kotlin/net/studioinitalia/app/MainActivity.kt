package net.studioinitalia.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import android.os.Bundle
import io.flutter.embedding.android.FlutterActivity

class MainActivity : FlutterActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // The channel push notifications arrive on (see default_notification_channel_id in AndroidManifest.xml).
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val name = if (java.util.Locale.getDefault().language == "ar") "تحديثات Studio Italia" else "Studio Italia updates"
            val channel = NotificationChannel("studio_italia_updates", name, NotificationManager.IMPORTANCE_HIGH)
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }
}
