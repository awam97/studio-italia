import 'dart:async';
import 'dart:io' show Platform;

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:material_ui/material_ui.dart';

import 'app_state.dart';

// The Firebase project "Studio Italia" (studio-italia-b34cf). These are the app's public client identifiers, the same
// values google-services.json would hold, so they live here; a build can override them with --dart-define (see
// .github/workflows/flutter.yml). The server side needs FIREBASE_SERVICE_ACCOUNT on Vercel.
const _apiKey = String.fromEnvironment('FIREBASE_API_KEY', defaultValue: 'AIzaSyCmwTtYJC_kPwbFqsK26bmRZtLgYhO3iwg');
const _projectId = String.fromEnvironment('FIREBASE_PROJECT_ID', defaultValue: 'studio-italia-b34cf');
const _senderId = String.fromEnvironment('FIREBASE_SENDER_ID', defaultValue: '426419578801');
const _androidAppId = String.fromEnvironment('FIREBASE_ANDROID_APP_ID', defaultValue: '1:426419578801:android:98b4a18b18d5aae440bf90');
const _iosAppId = String.fromEnvironment('FIREBASE_IOS_APP_ID');

/// Push notifications through Firebase Cloud Messaging. Every notification the portal creates (new message, call
/// booked, document requested...) is also pushed to the person's phones; see student-portal/lib/push.ts.
class Push {
  Push._();

  /// Shows a notification that arrives while the app is open (set by the app's ScaffoldMessenger).
  static final messengerKey = GlobalKey<ScaffoldMessengerState>();

  /// The kind of item ("Message", "Appointment", "Document"...) of a notification the person tapped. The shells
  /// listen to it to open the matching tab, then set it back to null.
  static final opened = ValueNotifier<String?>(null);

  /// Counts notifications that arrive while the app is open, so the shells can refresh what they show.
  static final received = ValueNotifier<int>(0);

  static String? _token;
  static bool _started = false;
  static final _subscriptions = <StreamSubscription<dynamic>>[];

  static String get _appId => Platform.isIOS ? _iosAppId : _androidAppId;
  static bool get configured => (Platform.isAndroid || Platform.isIOS) && _apiKey.isNotEmpty && _projectId.isNotEmpty && _senderId.isNotEmpty && _appId.isNotEmpty;

  /// Called once someone is signed in: asks for permission (Android 13+ and iOS) and registers this phone.
  static Future<void> register() async {
    if (!configured) return;
    try {
      if (!_started) {
        await Firebase.initializeApp(options: FirebaseOptions(apiKey: _apiKey, appId: _appId, messagingSenderId: _senderId, projectId: _projectId));
        _started = true;
        final messaging = FirebaseMessaging.instance;
        await messaging.setForegroundNotificationPresentationOptions(alert: false, badge: true, sound: false);
        _subscriptions
          // FCM registration tokens are what the portal sends to with the HTTP v1 API, so keep using them for now.
          // ignore: deprecated_member_use
          ..add(messaging.onTokenRefresh.listen(_send))
          ..add(FirebaseMessaging.onMessage.listen(_foreground))
          ..add(FirebaseMessaging.onMessageOpenedApp.listen(_open));
        final initial = await messaging.getInitialMessage();
        if (initial != null) _open(initial);
      }
      final settings = await FirebaseMessaging.instance.requestPermission();
      if (settings.authorizationStatus == AuthorizationStatus.denied) return;
      // ignore: deprecated_member_use
      final token = await FirebaseMessaging.instance.getToken();
      if (token != null) await _send(token);
    } catch (error) {
      debugPrint('[push] Could not register: $error');
    }
  }

  /// Called before signing out, so the next person to use this phone doesn't get the previous one's notifications.
  static Future<void> unregister() async {
    final token = _token;
    if (token == null) return;
    _token = null;
    try {
      await appState.api.post('/api/devices', {'token': token, 'remove': true});
    } catch (_) {
      // The portal also drops tokens that Firebase reports as no longer valid.
    }
  }

  static Future<void> _send(String token) async {
    _token = token;
    try {
      await appState.api.post('/api/devices', {'token': token, 'platform': Platform.isIOS ? 'ios' : 'android'});
    } catch (error) {
      debugPrint('[push] Could not save the device: $error');
    }
  }

  static void _foreground(RemoteMessage message) {
    received.value++;
    final notification = message.notification;
    if (notification == null) return;
    final text = [notification.title, notification.body].whereType<String>().where((part) => part.isNotEmpty).join('\n');
    if (text.isEmpty) return;
    final relatedType = message.data['relatedType'] as String?;
    messengerKey.currentState?.showSnackBar(SnackBar(
      content: Text(text),
      behavior: SnackBarBehavior.floating,
      action: relatedType == null ? null : SnackBarAction(label: appState.locale.isArabic ? 'فتح' : 'Open', onPressed: () => opened.value = relatedType),
    ));
  }

  static void _open(RemoteMessage message) {
    received.value++;
    opened.value = (message.data['relatedType'] as String?) ?? '';
  }
}
