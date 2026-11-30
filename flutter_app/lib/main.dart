import 'package:flutter/services.dart';
import 'package:cupertino_ui/cupertino_ui.dart' show GlobalCupertinoLocalizations;
import 'package:flutter_localizations/flutter_localizations.dart' show GlobalWidgetsLocalizations;
import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';

import 'src/api.dart';
import 'src/app_state.dart';
import 'src/i18n.dart';
import 'src/push.dart';
import 'src/screens/login_screen.dart';
import 'src/screens/admin/admin_shell.dart';
import 'src/screens/advisor/advisor_shell.dart';
import 'src/screens/auth_screens.dart';
import 'src/screens/student/student_shell.dart';
import 'src/theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(statusBarColor: Colors.transparent, statusBarIconBrightness: Brightness.dark, statusBarBrightness: Brightness.light));
  final api = Api();
  await api.restore();
  appState = AppState(api);
  runApp(const StudioItaliaApp());
  appState.start();
}

class StudioItaliaApp extends StatelessWidget {
  const StudioItaliaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return LocaleScope(
      controller: appState.locale,
      child: ListenableBuilder(
        listenable: Listenable.merge([appState, appState.locale]),
        builder: (context, _) {
          final locale = appState.locale.value;
          return MaterialApp(
            scaffoldMessengerKey: Push.messengerKey,
            title: 'Studio Italia',
            debugShowCheckedModeBanner: false,
            theme: buildTheme(locale),
            locale: Locale(locale),
            supportedLocales: const [Locale('en'), Locale('ar')],
            localizationsDelegates: const [GlobalMaterialLocalizations.delegate, GlobalWidgetsLocalizations.delegate, GlobalCupertinoLocalizations.delegate],
            home: switch (appState.stage) {
              AuthStage.starting => const _Splash(),
              AuthStage.offline => const _Offline(),
              AuthStage.signedOut => const LoginScreen(),
              AuthStage.signedIn when appState.mustChangePassword => const FirstPasswordScreen(),
              AuthStage.signedIn => switch (appState.role) {
                  'it_admin' => const AdminShell(),
                  'advisor_admin' => const AdvisorShell(),
                  _ => const StudentShell(),
                },
            },
          );
        },
      ),
    );
  }
}

class _Splash extends StatelessWidget {
  const _Splash();

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: AppColors.navy,
        body: Center(child: Image.asset('assets/images/logo-white.png', width: 190)),
      );
}

class _Offline extends StatelessWidget {
  const _Offline();

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Scaffold(
      backgroundColor: AppColors.navy,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
            Image.asset('assets/images/logo-white.png', width: 170),
            const SizedBox(height: 36),
            Text(t("You're offline"), style: display(context, 22, color: Colors.white)),
            const SizedBox(height: 8),
            Text(t('Studio Italia needs an internet connection. Check your connection and try again.'),
                textAlign: TextAlign.center, style: const TextStyle(color: AppColors.navyMuted, height: 1.5)),
            const SizedBox(height: 24),
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: AppColors.orange, foregroundColor: AppColors.navy),
              onPressed: appState.start,
              child: Text(t('Try again')),
            ),
          ]),
        ),
      ),
    );
  }
}
