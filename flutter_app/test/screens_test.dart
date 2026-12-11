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
import 'package:studio_italia/src/widgets.dart';
import 'package:studio_italia/src/screens/student/explore_tab.dart';
import 'package:studio_italia/src/screens/student/new_application.dart';
import 'package:studio_italia/src/screens/student/official_calls.dart';
import 'package:studio_italia/src/screens/student/student_shell.dart';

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

String _ago(Duration duration) => DateTime.now().subtract(duration).toUtc().toIso8601String();

Map<String, dynamic> _advisorSample() {
  final today = DateTime.now();
  DateTime at(int days, int hour, int minute) => DateTime(today.year, today.month, today.day + days, hour, minute);
  Map<String, dynamic> call(String id, String name, DateTime start, [String url = '']) =>
      {'id': id, 'applicationId': 'app-$id', 'studentId': 's-$id', 'studentName': name, 'startsAt': start.toUtc().toIso8601String(), 'endsAt': start.add(const Duration(minutes: 30)).toUtc().toIso8601String(), 'meetingUrl': url};
  List<Map<String, dynamic>> phases(int current) => [
        for (final (order, name, price) in [(1, 'Profile and eligibility', 0), (2, 'University selection', 35000), (3, 'Document preparation', 49000), (4, 'Visa application', 49000)])
          {'id': 'ph$order-$current', 'name': name, 'order': order, 'status': order < current ? 'COMPLETED' : order == current ? 'CURRENT' : 'LOCKED', 'priceCents': price},
      ];
  Map<String, dynamic> student(String id, String name, String university, int phase, {List<Map<String, dynamic>> documents = const [], List<Map<String, dynamic>> payments = const []}) => {
        'student': {'id': 's-$id', 'name': name, 'email': '${name.split(' ').first.toLowerCase()}@mail.com', if (id == '1') ...{'phone': '+212 612 345 678', 'city': 'Casablanca', 'dateOfBirth': '2003-03-14'}},
        'application': {'id': 'app-$id', 'title': 'Italy study application', 'status': 'IN_PROGRESS', 'university': university, 'programme': '', 'studyType': 'MASTER', 'applicationDate': '2026-10-02', 'progress': phase * 25, if (id == '1') ...{'previousStudies': '{"educationLevel":"Bachelor","country":"Morocco","university":"Hassan II University","fieldOfStudy":"Computer science","graduationYear":"2025"}', 'languageCertifications': '{"type":"IELTS","level":"6.5","date":"2025-06-12"}'}},
        'phases': phases(phase),
        'documents': documents,
        'payments': payments,
      };
  return {
    '/api/auth/me': {'session': {'userId': 'a1', 'role': 'advisor_admin'}},
    '/api/profile': {'user': {'id': 'a1', 'name': 'Giulia Rossi', 'email': 'giulia@studioinitalia.net', 'role': 'advisor_admin', 'dateOfBirth': '', 'city': 'Milano', 'phone': ''}},
    '/api/advisor/workspace': {
      'students': [
        student('1', 'Amina Haddad', 'University of Bologna', 4, documents: [
          {'id': 'd1', 'name': 'Passport', 'status': 'PENDING_REVIEW', 'mimeType': 'image/png', 'hasFile': true, 'advisorNote': ''},
          {'id': 'd2', 'name': 'Bank statement', 'status': 'REQUIRED', 'mimeType': '', 'hasFile': false, 'advisorNote': 'Last 3 months, stamped by the bank.'},
          {'id': 'd3', 'name': 'Diploma.pdf', 'status': 'APPROVED', 'mimeType': 'application/pdf', 'hasFile': true, 'advisorNote': ''},
        ], payments: [
          {'id': 'p1', 'phaseId': 'ph3-4', 'amountCents': 49000, 'currency': 'EUR', 'status': 'PAID', 'advisorNote': '', 'createdAt': '2026-11-17T10:00:00Z', 'paidAt': '2026-11-17T10:05:00Z', 'canManage': false},
          {'id': 'p2', 'phaseId': 'ph4-4', 'amountCents': 49000, 'currency': 'EUR', 'status': 'REQUIRES_PAYMENT', 'advisorNote': '', 'createdAt': '2026-11-25T10:00:00Z', 'paidAt': null, 'canManage': true},
        ]),
        student('2', 'Omar Khalil', 'Politecnico di Milano', 2, documents: [
          {'id': 'd4', 'name': 'IELTS certificate.pdf', 'status': 'PENDING_REVIEW', 'mimeType': 'application/pdf', 'hasFile': true, 'advisorNote': ''},
        ], payments: [
          {'id': 'p3', 'phaseId': 'ph2-2', 'amountCents': 35000, 'currency': 'EUR', 'status': 'PROCESSING', 'advisorNote': '', 'createdAt': '2026-11-27T10:00:00Z', 'paidAt': null, 'canManage': true},
        ]),
        student('3', 'Layla Mansour', 'Sapienza Università di Roma', 3, payments: [
          {'id': 'p4', 'phaseId': 'ph2-3', 'amountCents': 35000, 'currency': 'EUR', 'status': 'PAID', 'advisorNote': '', 'createdAt': '2026-10-10T10:00:00Z', 'paidAt': '2026-10-10T10:00:00Z', 'canManage': false},
        ]),
        student('4', 'Sara Nasser', 'Università di Padova', 1),
      ],
      'notStarted': [
        {'id': 's-9', 'name': 'Karim Fares', 'email': 'karim.fares@mail.com'},
      ],
      'appointments': [call('1', 'Amina Haddad', at(0, 17, 30), 'https://meet.google.com/abc-defg-hij'), call('2', 'Omar Khalil', at(0, 19, 0)), call('3', 'Sara Nasser', at(2, 10, 30))],
      'pastAppointments': [
        {...call('2', 'Omar Khalil', at(-1, 11, 0)), 'status': 'BOOKED'},
        {...call('3', 'Layla Mansour', at(-3, 15, 30)), 'status': 'COMPLETED'},
      ],
      'prices': [
        {'order': 1, 'name': 'Profile and eligibility', 'priceCents': 0},
        {'order': 2, 'name': 'University selection', 'priceCents': 35000},
        {'order': 3, 'name': 'Document preparation', 'priceCents': 49000},
        {'order': 4, 'name': 'Visa application', 'priceCents': 49000},
      ],
      'stats': {
        'collectedThisMonth': 424000,
        'monthName': 'November',
        'unread': 2,
        'toCollect': 147000,
        'toCollectCount': 3,
        'revenueMonths': [
          for (final (key, value) in [('2026-06', 180000), ('2026-07', 230000), ('2026-08', 160000), ('2026-09', 290000), ('2026-10', 310000), ('2026-11', 424000)]) {'key': key, 'value': value},
        ],
        'phases': [for (final order in [1, 2, 3, 4]) {'order': order, 'count': order == 4 ? 1 : 1}],
        'completed': 0,
        'paused': 0,
      },
      'google': {'configured': true, 'connected': true, 'email': 'giulia@studioinitalia.net', 'needsReconnect': false},
    },
    '/api/messages': {
      'conversations': [
        {
          'applicationId': 'app-1',
          'student': {'id': 's-1', 'name': 'Amina Haddad'},
          'messages': [
            {'id': 'm1', 'senderId': 'a1', 'recipientId': 's-1', 'body': 'Hi Amina, your visa appointment is confirmed for 12 December.', 'read': true, 'createdAt': _ago(const Duration(minutes: 50))},
            {'id': 'm2', 'senderId': 's-1', 'senderName': 'Amina Haddad', 'recipientId': 'a1', 'body': "Perfect, I'll upload the bank statement tonight.", 'read': false, 'createdAt': _ago(const Duration(minutes: 12))},
          ],
        },
        {
          'applicationId': 'app-2',
          'student': {'id': 's-2', 'name': 'Omar Khalil'},
          'messages': [
            {'id': 'm3', 'senderId': 's-2', 'senderName': 'Omar Khalil', 'recipientId': 'a1', 'body': 'Is the IELTS score enough for Padova?', 'read': false, 'createdAt': _ago(const Duration(hours: 2))},
          ],
        },
        {
          'applicationId': 'app-3',
          'student': {'id': 's-3', 'name': 'Layla Mansour'},
          'messages': [
            {'id': 'm4', 'senderId': 's-3', 'senderName': 'Layla Mansour', 'recipientId': 'a1', 'body': 'I sent the bank transfer.', 'read': true, 'createdAt': _ago(const Duration(days: 1, hours: 3))},
          ],
        },
      ],
    },
    '/api/advisor/activity': {'activity': _activity()},
    '/api/advisor/phase-templates': {
      'phases': [
        for (final (order, name, price, active) in [(1, 'Profile and eligibility', 0, true), (2, 'University selection', 35000, true), (3, 'Document preparation', 49000, true), (4, 'Visa application', 49000, true), (5, 'Housing search', 15000, false)])
          {'id': 'tpl$order', 'advisorId': 'a1', 'order': order, 'name': name, 'priceCents': price, 'isActive': active},
      ],
    },
    '/api/search': {
      'results': [
        {'kind': 'university', 'title': 'Politecnico di Milano', 'detail': 'Milano · Lombardia · Public', 'href': '/advisor/destinations/politecnico-di-milano'},
      ],
    },
    '/api/programmes/search': {
      'total': 120,
      'page': 1,
      'pages': 6,
      'items': [
        for (final (name, english, university, city) in [
          ('Ingegneria informatica', 'Computer Engineering', 'Politecnico di Milano', 'Milano'),
          ('Computer Science and Engineering', 'Computer Science and Engineering', 'Politecnico di Milano', 'Milano'),
          ('Informatica', 'Computer Science', 'Università degli Studi di Padova', 'Padova'),
        ])
          {'id': name.hashCode.toString(), 'name': name, 'nameEn': english, 'level': 'MASTER', 'years': 2, 'language': 'EN', 'access': 'OPEN', 'cities': [city], 'field': "Ingegneria dell'informazione", 'university': university, 'slug': 'politecnico-di-milano'},
      ],
    },
  };
}

List<Map<String, dynamic>> _activity() => [
      {'id': 'l1', 'actorId': 's-1', 'actorName': 'Amina Haddad', 'action': 'DOCUMENT_UPLOADED', 'entity': 'Document', 'createdAt': _ago(const Duration(minutes: 30))},
      {'id': 'l2', 'actorId': 'a1', 'actorName': 'Giulia Rossi', 'action': 'DOCUMENT_APPROVED', 'entity': 'Document', 'createdAt': _ago(const Duration(hours: 1))},
      {'id': 'l3', 'actorId': 's-2', 'actorName': 'Omar Khalil', 'action': 'PAYMENT_COMPLETED', 'entity': 'Payment', 'createdAt': _ago(const Duration(hours: 2))},
      {'id': 'l4', 'actorId': 's-3', 'actorName': 'Layla Mansour', 'action': 'APPOINTMENT_BOOKED', 'entity': 'Appointment', 'createdAt': _ago(const Duration(days: 1))},
    ];

Map<String, dynamic> _adminSample() => {
      '/api/auth/me': {'session': {'userId': 'it1', 'role': 'it_admin'}},
      '/api/profile': {'user': {'id': 'it1', 'name': 'Nadia Bakri', 'email': 'nadia@studioinitalia.net', 'role': 'it_admin'}},
      '/api/it-admin/overview': {
        'stats': {
          'students': 248,
          'advisors': 3,
          'activeApplications': 61,
          'completedApplications': 12,
          'collectedThisMonth': 1842000,
          'revenueMonths': [
            for (final (key, value) in [('2026-06', 920000), ('2026-07', 1140000), ('2026-08', 780000), ('2026-09', 1310000), ('2026-10', 1560000), ('2026-11', 1842000)]) {'key': key, 'value': value},
          ],
          'documentsToReview': 9,
          'phases': [
            {'order': 1, 'name': 'Profile and eligibility', 'count': 18},
            {'order': 2, 'name': 'University selection', 'count': 21},
            {'order': 3, 'name': 'Document preparation', 'count': 14},
            {'order': 4, 'name': 'Visa application', 'count': 8},
          ],
          'workload': [
            {'id': 'a1', 'name': 'Giulia Rossi', 'students': 18, 'toReview': 4, 'unread': 2},
            {'id': 'a2', 'name': 'Marco Conti', 'students': 24, 'toReview': 3, 'unread': 0},
          ],
        },
        'advisors': [
          {'id': 'a1', 'name': 'Giulia Rossi', 'email': 'giulia@studioinitalia.net', 'city': 'Milano', 'phone': '', 'studentCount': 18},
          {'id': 'a2', 'name': 'Marco Conti', 'email': 'marco@studioinitalia.net', 'city': 'Milano', 'phone': '+39 02 1234', 'studentCount': 24},
          {'id': 'a3', 'name': 'Elena Testa', 'email': 'elena@studioinitalia.net', 'city': '', 'phone': '', 'studentCount': 15},
        ],
        'emailConfigured': true,
      },
      '/api/messages': {
        'conversations': [
          {
            'applicationId': 'app-1',
            'student': {'id': 's-1', 'name': 'Amina Haddad'},
            'advisor': {'id': 'a1', 'name': 'Giulia Rossi'},
            'messages': [
              {'id': 'm1', 'senderId': 'a1', 'senderName': 'Giulia Rossi', 'body': 'Hi Amina, your visa appointment is confirmed for 12 December.', 'createdAt': _ago(const Duration(minutes: 50))},
              {'id': 'm2', 'senderId': 's-1', 'senderName': 'Amina Haddad', 'body': 'Great, thank you! Do I need to bring the original bank statement?', 'createdAt': _ago(const Duration(minutes: 40))},
            ],
          },
          {
            'applicationId': 'app-2',
            'student': {'id': 's-2', 'name': 'Omar Khalil'},
            'advisor': {'id': 'a2', 'name': 'Marco Conti'},
            'messages': [
              {'id': 'm3', 'senderId': 's-2', 'senderName': 'Omar Khalil', 'body': 'Thank you for the call today!', 'createdAt': _ago(const Duration(hours: 3))},
            ],
          },
        ],
      },
      '/api/it-admin/activity': {'activity': _activity()},
      '/api/it-admin/settings/smtp': {
        'smtp': {'host': 'smtps.aruba.it', 'port': 465, 'security': 'tls', 'username': 'noreply@studioinitalia.net', 'fromName': 'Studio Italia', 'fromEmail': 'noreply@studioinitalia.net', 'notificationEmails': true, 'hasPassword': true, 'configured': true},
      },
    };

Future<void> _start(WidgetTester tester, String locale, {bool signedIn = true, String role = 'student', bool mustChangePassword = false, bool noApplication = false}) async {
  final data = switch (role) { 'advisor' => _advisorSample(), 'admin' => _adminSample(), _ => _sample() };
  if (noApplication) {
    // Like the portal: the overview is a 404 and the other lists are empty for a student with no application.
    data.remove('/api/student/overview');
    data['/api/student/payments'] = {'payments': [], 'phases': []};
    data['/api/student/appointments'] = {'appointments': []};
    data['/api/messages'] = {'messages': []};
    data['/api/notifications'] = {'notifications': []};
  }
  if (mustChangePassword) data['/api/auth/me'] = {'session': {'userId': 's1', 'role': 'student', 'mustChangePassword': true}};
  data['/api/universities'] = jsonDecode(File('test/fixtures/universities.json').readAsStringSync());
  data['/api/universities/politecnico-di-milano'] = jsonDecode(File('test/fixtures/politecnico-di-milano.json').readAsStringSync());
  data['/api/student/study-history'] = {
    'countries': ['Algeria', 'Egypt', 'Morocco', 'Tunisia', 'Turkey', 'Other'],
    'educationLevels': ['High school', 'Bachelor', 'Master', 'PhD', 'Other'],
    'languageCertificates': ['IELTS', 'TOEFL', 'Cambridge English', 'Duolingo English Test', 'Italian language certificate', 'Other', 'None'],
    'universities': ['Hassan II University', 'Ibn Tofail University', 'Mohammed V University', 'Other institution'],
  };
  data['/api/profile'] ??= {'user': {'id': 's1', 'name': 'Amina Haddad', 'email': 'amina@example.com', 'role': 'student', 'dateOfBirth': '2003-03-14', 'city': 'Casablanca', 'phone': '+212 612 345 678'}};
  final image = File('assets/images/app-icon.png').readAsBytesSync();
  final client = MockClient((request) async {
    if (request.url.path.endsWith('/download')) return http.Response.bytes(image, 200, headers: {'content-type': 'image/png'});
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

  Future<void> back(WidgetTester tester) async {
    tester.state<NavigatorState>(find.byType(Navigator).first).pop();
    await tester.pumpAndSettle();
  }

  Future<void> closeSheet(WidgetTester tester) async {
    await tester.tapAt(const Offset(20, 100));
    await tester.pumpAndSettle();
  }

  for (final locale in ['en', 'ar']) {
    testWidgets('sign in ($locale)', (tester) async {
      await _start(tester, locale, signedIn: false);
      expect(find.byType(TextField), findsNWidgets(2));
      await _shot(tester, 'signin-$locale');
      await tester.tap(find.byType(TextButton).last);
      await tester.pumpAndSettle();
      await _shot(tester, 'register-$locale');
      await back(tester);
      await tester.tap(find.byType(TextButton).at(0));
      await tester.pumpAndSettle();
      await _shot(tester, 'forgot-password-$locale');
    });

    testWidgets('first password ($locale)', (tester) async {
      await _start(tester, locale, mustChangePassword: true);
      await _shot(tester, 'first-password-$locale');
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
      await closeSheet(tester);
      expect(tabs, findsNWidgets(4));
      await tester.tap(tabs.at(2));
      await _shot(tester, 'student-documents-$locale');
      await tester.tap(find.byType(FloatingActionButton));
      await tester.pumpAndSettle();
      await _shot(tester, 'student-upload-$locale');
      await closeSheet(tester);
      await tester.tap(tabs.at(3));
      await tester.pump(const Duration(milliseconds: 300));
      await _shot(tester, 'student-messages-$locale');
    });

    testWidgets('student without an application ($locale)', (tester) async {
      await _start(tester, locale, noApplication: true);
      expect(find.byType(NoApplicationCard), findsOneWidget);
      await _shot(tester, 'student-none-home-$locale');
      final tabs = find.byType(NavigationDestination);
      for (final (index, name) in [(1, 'journey'), (2, 'documents'), (3, 'messages')]) {
        await tester.tap(tabs.at(index));
        await tester.pump(const Duration(milliseconds: 300));
        expect(find.byType(NoApplicationCard), findsWidgets);
        await _shot(tester, 'student-none-$name-$locale');
      }
      expect(find.byType(FloatingActionButton), findsNothing);
      await tester.tap(tabs.at(0));
      await tester.pumpAndSettle();
      await tester.tap(find.descendant(of: find.byType(NoApplicationCard), matching: find.byType(FilledButton)));
      await tester.pumpAndSettle();
      expect(find.byType(NewApplicationScreen), findsOneWidget);
      await _shot(tester, 'new-application-$locale');
      await tester.tap(find.text(locale == 'ar' ? 'بكالوريوس' : 'Bachelor').first);
      await tester.tap(find.text(locale == 'ar' ? 'اختر الدولة' : 'Select country'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Morocco').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text(locale == 'ar' ? 'اختر المؤسسة' : 'Select institution'));
      await tester.pumpAndSettle();
      await _shot(tester, 'new-application-institution-$locale');
      await tester.tap(find.text('Hassan II University').last);
      await tester.pumpAndSettle();
      await tester.drag(find.byType(ListView).first, const Offset(0, -500));
      await _shot(tester, 'new-application-studies-$locale');
    });

    testWidgets('universities ($locale)', (tester) async {
      await _start(tester, locale, role: 'advisor');
      ExploreTab.open(tester.element(find.byType(NavigationBar)));
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.map_outlined).first);
      await tester.pumpAndSettle();
      await _shot(tester, 'universities-$locale');
      await tester.enterText(find.byType(TextField).first, 'Politecnico di Milano');
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.account_balance_outlined).hitTestable().first);
      await tester.pumpAndSettle();
      await _shot(tester, 'university-$locale');
      await tester.drag(find.byType(CustomScrollView), const Offset(0, -320));
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.school_outlined).hitTestable().first);
      await tester.pumpAndSettle();
      expect(find.byType(OfficialCallsList), findsOneWidget);
      await _shot(tester, 'programme-$locale');
      await tester.tap(find.text(locale == 'ar' ? 'التفاصيل' : 'Details').first);
      await tester.pumpAndSettle();
      await _shot(tester, 'programme-call-$locale');
    });

    testWidgets('profile ($locale)', (tester) async {
      await _start(tester, locale);
      await tester.tap(find.byType(Avatar).first);
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.person_outline_rounded));
      await tester.pumpAndSettle();
      await _shot(tester, 'profile-$locale');
    });

    testWidgets('advisor ($locale)', (tester) async {
      await _start(tester, locale, role: 'advisor');
      await _shot(tester, 'advisor-today-$locale');
      final tabs = find.byType(NavigationDestination);
      await tester.tap(tabs.at(1));
      await _shot(tester, 'advisor-students-$locale');
      await tester.tap(find.text('Amina Haddad').first);
      await tester.pumpAndSettle();
      await _shot(tester, 'advisor-student-$locale');
      await tester.tap(find.descendant(of: find.byType(Segments).last, matching: find.text(locale == 'ar' ? 'المستندات' : 'Documents')));
      await tester.pumpAndSettle();
      await _shot(tester, 'advisor-student-documents-$locale');
      await tester.tap(find.byType(FilledButton).first);
      await tester.pumpAndSettle();
      await _shot(tester, 'advisor-review-$locale');
      await back(tester);
      await tester.tap(find.byIcon(Icons.upload_file_outlined));
      await tester.pumpAndSettle();
      await _shot(tester, 'advisor-request-$locale');
      await closeSheet(tester);
      await back(tester);
      await tester.tap(tabs.at(2));
      await _shot(tester, 'advisor-calls-$locale');
      await tester.drag(find.byType(ListView).hitTestable().first, const Offset(0, -400));
      await _shot(tester, 'advisor-missed-calls-$locale');
      await tester.tap(find.descendant(of: find.byType(AppBar), matching: find.byIcon(Icons.add_rounded)).hitTestable().first);
      await tester.pumpAndSettle();
      await _shot(tester, 'advisor-schedule-call-$locale');
      await closeSheet(tester);
      await tester.tap(tabs.at(3));
      await _shot(tester, 'advisor-messages-$locale');
      await tester.tap(tabs.at(4));
      await _shot(tester, 'advisor-payments-$locale');
      await tester.tap(find.descendant(of: find.byType(AppBar), matching: find.byType(PersonAvatar)).hitTestable().first);
      await tester.pumpAndSettle();
      await _shot(tester, 'advisor-more-$locale');
      await tester.tap(find.byIcon(Icons.videocam_outlined));
      await tester.pumpAndSettle();
      await _shot(tester, 'advisor-google-$locale');
      await closeSheet(tester);
      await tester.tap(find.byIcon(Icons.sell_outlined));
      await tester.pumpAndSettle();
      await _shot(tester, 'advisor-phases-$locale');
      await tester.enterText(find.byType(TextField).at(2), '400');
      await tester.pumpAndSettle();
      await _shot(tester, 'advisor-phases-unsaved-$locale');
    });

    testWidgets('advisor explore and archive ($locale)', (tester) async {
      await _start(tester, locale, role: 'advisor');
      await tester.tap(find.byIcon(Icons.map_outlined));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).first, 'computer engineering');
      await tester.pump(const Duration(milliseconds: 400));
      await _shot(tester, 'advisor-explore-$locale');
      await back(tester);
      await tester.tap(find.byType(NavigationDestination).at(1));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Amina Haddad').first);
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.more_vert_rounded));
      await tester.pumpAndSettle();
      await _shot(tester, 'advisor-student-menu-$locale');
    });

    testWidgets('IT admin ($locale)', (tester) async {
      await _start(tester, locale, role: 'admin');
      await _shot(tester, 'admin-overview-$locale');
      final tabs = find.byType(NavigationDestination);
      await tester.tap(tabs.at(1));
      await _shot(tester, 'admin-advisors-$locale');
      await tester.tap(find.text('Marco Conti').first);
      await tester.pumpAndSettle();
      await _shot(tester, 'admin-edit-advisor-$locale');
      await closeSheet(tester);
      final segments = tester.getRect(find.byType(Segments));
      await tester.tapAt(Offset(locale == 'ar' ? segments.left + segments.width / 4 : segments.right - segments.width / 4, segments.center.dy));
      await tester.pumpAndSettle();
      await _shot(tester, 'admin-students-$locale');
      await tester.tap(find.text('Amina Haddad').first);
      await tester.pumpAndSettle();
      await _shot(tester, 'admin-conversation-$locale');
      await back(tester);
      await tester.tap(tabs.at(2));
      await _shot(tester, 'admin-activity-$locale');
      await tester.tap(tabs.at(3));
      await _shot(tester, 'admin-settings-$locale');
      await tester.tap(find.byIcon(Icons.mail_outline_rounded));
      await tester.pumpAndSettle();
      await _shot(tester, 'admin-email-$locale');
    });
  }
}
