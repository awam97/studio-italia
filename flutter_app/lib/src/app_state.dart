import 'package:material_ui/material_ui.dart';

import 'api.dart';
import 'i18n.dart';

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

  Future<void> start() async {
    stage = AuthStage.starting;
    notifyListeners();
    try {
      role = await api.currentRole();
      stage = role == null ? AuthStage.signedOut : AuthStage.signedIn;
    } on ApiException {
      stage = api.hasSession ? AuthStage.offline : AuthStage.signedOut;
    }
    notifyListeners();
  }

  Future<void> signIn(String email, String password) async {
    final user = await api.signIn(email, password);
    role = user['role'] as String?;
    stage = AuthStage.signedIn;
    await api.saveLocale(locale.value);
    notifyListeners();
  }

  Future<void> signOut() async {
    await api.signOut();
    role = null;
    stage = AuthStage.signedOut;
    notifyListeners();
  }

  Future<void> setLocale(String value) async {
    locale.value = value;
    await api.saveLocale(value);
  }
}

late AppState appState;
