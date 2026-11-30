import 'package:material_ui/material_ui.dart';

import 'dart:async';

import 'api.dart';
import 'i18n.dart';
import 'push.dart';

enum AuthStage { starting, offline, signedOut, signedIn }

/// Who is signed in and in which language. One instance for the whole app ([appState]).
class AppState extends ChangeNotifier {
  AppState(this.api) : locale = LocaleController(api.locale) {
    api.onSignedOut = () {
      role = null;
      stage = AuthStage.signedOut;
      notifyListeners();
    };
  }

  final Api api;
  final LocaleController locale;
  AuthStage stage = AuthStage.starting;
  String? role; // student, advisor_admin, it_admin
  String? userId;
  /// Accounts made by an advisor or the IT admin start with a temporary password that must be replaced first.
  bool mustChangePassword = false;

  Future<void> start() async {
    stage = AuthStage.starting;
    notifyListeners();
    try {
      final session = await api.currentSession();
      role = session?['role'] as String?;
      userId = session?['userId'] as String?;
      mustChangePassword = session?['mustChangePassword'] == true;
      stage = role == null ? AuthStage.signedOut : AuthStage.signedIn;
      if (stage == AuthStage.signedIn) unawaited(Push.register());
    } on ApiException {
      stage = api.hasSession ? AuthStage.offline : AuthStage.signedOut;
    }
    notifyListeners();
  }

  Future<void> signIn(String email, String password) async {
    await api.signIn(email, password);
    await api.saveLocale(locale.value);
    await start();
  }

  Future<void> register({required String name, required String email, required String password}) async {
    await api.register(name: name, email: email, password: password);
    await api.saveLocale(locale.value);
    await start();
  }

  void passwordChanged() {
    mustChangePassword = false;
    notifyListeners();
  }

  Future<void> signOut() async {
    await Push.unregister();
    await api.signOut();
    role = null;
    mustChangePassword = false;
    stage = AuthStage.signedOut;
    notifyListeners();
  }

  Future<void> setLocale(String value) async {
    locale.value = value;
    await api.saveLocale(value);
  }
}

late AppState appState;
