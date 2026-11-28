// Renders the main screens with sample data, in English and Arabic.
// `flutter test --update-goldens test/screens_test.dart` writes the images to test/goldens/ for design review.
@Tags(['golden'])
library;

import 'dart:convert';
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';
import 'package:studio_italia/main.dart';
import 'package:studio_italia/src/api.dart';
import 'package:studio_italia/src/app_state.dart';

Future<void> _loadFont(String family, List<String> files) async {
  final loader = FontLoader(family);
  for (final file in files) {
    loader.addFont(Future.value(ByteData.sublistView(File(file).readAsBytesSync())));
  }
  await loader.load();
}

Map<String, dynamic> _sample() {
  final call = DateTime.now().add(const Duration(days: 2));
  final start = DateTime(call.year, call.month, call.day, 10, 30);
  return {
    '/api/auth/me': {'session': {'userId': 's1', 'role': 'student'}},
    '/api/student/overview': {
      'student': {'id': 's1', 'name': 'Amina Haddad', 'email': 'amina@example.com'},
      'advisor': {'id': 'a1', 'name': 'Giulia Rossi', 'email': 'giulia@studioinitalia.net'},
      'application': {'id': 'app1', 'university': 'University of Bologna', 'studyType': 'MASTER', 'applicationDate': '2026-11-17', 'title': 'Italy study application'},
      'applications': [
        {'id': 'app1', 'university': 'University of Bologna', 'studyType': 'MASTER', 'title': 'Italy study application'},
      ],
      'documents': [
        {'id': 'd1', 'name': 'Passport', 'status': 'REJECTED', 'advisorNote': 'The photo page is cut off. Please upload the full page.', 'mimeType': 'image/jpeg', 'sizeBytes': 840000},
        {'id': 'd2', 'name': 'Bank statement', 'status': 'REQUIRED'},
        {'id': 'd3', 'name': 'IELTS certificate.pdf', 'status': 'PENDING_REVIEW', 'mimeType': 'application/pdf', 'sizeBytes': 1400000},
        {'id': 'd4', 'name': 'Diploma.pdf', 'status': 'APPROVED', 'mimeType': 'application/pdf', 'sizeBytes': 2100000},
      ],
      'phases': [
        {'id': 'p1', 'name': 'Profile and eligibility', 'order': 1, 'status': 'COMPLETED', 'priceCents': 15000},
        {'id': 'p2', 'name': 'University selection', 'order': 2, 'status': 'COMPLETED', 'priceCents': 35000},
        {'id': 'p3', 'name': 'Document preparation', 'order': 3, 'status': 'COMPLETED', 'priceCents': 29000},
        {'id': 'p4', 'name': 'Visa application', 'order': 4, 'status': 'CURRENT', 'priceCents': 49000},
      ],
      'notifications': [
        {'id': 'n1', 'title': 'University shortlist approved', 'message': 'Your selected programs are now locked in.', 'read': false},
      ],
    },
    '/api/student/payments': {
      'payments': [
        {'id': 'pay1', 'phaseId': 'p1', 'amountCents': 15000, 'status': 'PAID', 'paidAt': '2026-10-02T10:00:00Z'},
        {'id': 'pay2', 'phaseId': 'p2', 'amountCents': 35000, 'status': 'PAID', 'paidAt': '2026-10-29T10:00:00Z'},
        {'id': 'pay3', 'phaseId': 'p3', 'amountCents': 29000, 'status': 'PAID', 'paidAt': '2026-11-21T10:00:00Z'},
      ],
    },
    '/api/student/appointments': {
      'appointments': [
        {'id': 'c1', 'startsAt': start.toIso8601String(), 'endsAt': start.add(const Duration(minutes: 30)).toIso8601String(), 'status': 'BOOKED', 'meetingUrl': 'https://meet.google.com/abc-defg-hij'},
      ],
    },
    '/api/messages': {
      'messages': [
        {'id': 'm1', 'senderId': 'a1', 'body': 'Hi Amina, your visa appointment is confirmed for 12 December.', 'createdAt': DateTime.now().subtract(const Duration(minutes: 40)).toUtc().toIso8601String()},
        {'id': 'm2', 'senderId': 's1', 'body': 'Great, thank you! Do I need to bring the original bank statement?', 'createdAt': DateTime.now().subtract(const Duration(minutes: 32)).toUtc().toIso8601String()},
        {'id': 'm3', 'senderId': 'a1', 'body': 'Yes, the original and one copy. I added it to your documents.', 'createdAt': DateTime.now().subtract(const Duration(minutes: 28)).toUtc().toIso8601String()},
        {'id': 'm4', 'senderId': 's1', 'body': "Perfect, I'll upload it tonight.", 'createdAt': DateTime.now().subtract(const Duration(minutes: 21)).toUtc().toIso8601String()},
      ],
    },
  };
}

Future<void> _start(WidgetTester tester, String locale, {bool signedIn = true}) async {
  final data = _sample();
  final client = MockClient((request) async {
    final body = data[request.url.path];
    return body == null ? http.Response('{"error":"Not found"}', 404) : http.Response(jsonEncode(body), 200, headers: {'content-type': 'application/json; charset=utf-8'});
  });
  FlutterSecureStorage.setMockInitialValues({if (signedIn) 'session-cookie': 'test', 'locale': locale});
  final api = Api(client: client);
  await api.restore();
  appState = AppState(api);
  tester.view.physicalSize = const Size(390 * 2, 844 * 2);
  tester.view.devicePixelRatio = 2;
  await tester.pumpWidget(const StudioItaliaApp());
  await appState.start();
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 600));
}

Future<void> _shot(WidgetTester tester, String name) async {
  await tester.pumpAndSettle(const Duration(milliseconds: 100), EnginePhase.sendSemanticsUpdate, const Duration(seconds: 5));
  await expectLater(find.byType(MaterialApp), matchesGoldenFile('goldens/$name.png'));
}

void main() {
  setUpAll(() async {
    await initializeDateFormatting();
    const fonts = 'assets/fonts';
    await _loadFont('Inter', ['$fonts/Inter-Regular.ttf', '$fonts/Inter-Medium.ttf', '$fonts/Inter-SemiBold.ttf', '$fonts/Inter-Bold.ttf']);
    await _loadFont('Fraunces', ['$fonts/Fraunces-SemiBold.ttf']);
    await _loadFont('IBMPlexSansArabic', ['$fonts/IBMPlexSansArabic-Regular.ttf', '$fonts/IBMPlexSansArabic-Medium.ttf', '$fonts/IBMPlexSansArabic-SemiBold.ttf', '$fonts/IBMPlexSansArabic-Bold.ttf']);
    final flutterRoot = Platform.environment['FLUTTER_ROOT'] ?? '';
    final icons = File('$flutterRoot/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf');
    if (icons.existsSync()) await _loadFont('MaterialIcons', [icons.path]);
  });

  for (final locale in ['en', 'ar']) {
    testWidgets('sign in ($locale)', (tester) async {
      await _start(tester, locale, signedIn: false);
      expect(find.byType(TextField), findsNWidgets(2));
      await _shot(tester, 'signin-$locale');
    });

    testWidgets('student tabs ($locale)', (tester) async {
      await _start(tester, locale);
      await _shot(tester, 'student-home-$locale');
      final tabs = find.byType(NavigationDestination);
      await tester.tap(tabs.at(1));
      await _shot(tester, 'student-journey-$locale');
      await tester.tap(find.byType(FilledButton).last);
      await tester.pumpAndSettle();
      await _shot(tester, 'student-pay-$locale');
      await tester.tapAt(const Offset(20, 100));
      await tester.pumpAndSettle();
      await tester.tap(tabs.at(2));
      await _shot(tester, 'student-explore-$locale');
      await tester.tap(tabs.at(3));
      await _shot(tester, 'student-documents-$locale');
      await tester.tap(find.byType(FloatingActionButton));
      await tester.pumpAndSettle();
      await _shot(tester, 'student-upload-$locale');
      await tester.tapAt(const Offset(20, 100));
      await tester.pumpAndSettle();
      await tester.tap(tabs.at(4));
      await tester.pump(const Duration(milliseconds: 300));
      await _shot(tester, 'student-messages-$locale');
    });
  }
}
