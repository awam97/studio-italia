import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:studio_italia/src/i18n.dart';
import 'package:studio_italia/src/models.dart';

void main() {
  setUpAll(() => initializeDateFormatting());

  test('Arabic uses the portal translations and fills placeholders', () {
    final t = Tr('ar');
    expect(t('Visa application'), 'طلب التأشيرة');
    expect(t('Pay for {phase}', {'phase': t('Visa application')}), 'ادفع رسوم طلب التأشيرة');
    expect(t('An English sentence the app has no Arabic for'), 'An English sentence the app has no Arabic for');
  });

  test('money and dates keep Western digits in Arabic', () {
    expect(Tr('en').money(49000), '€490.00');
    expect(Tr('ar').money(123456), '1,234.56 €');
    expect(Tr('ar').dayMonth(DateTime(2026, 11, 20)), contains('20'));
    expect(RegExp('[٠-٩]').hasMatch(Tr('ar').date(DateTime(2026, 11, 20))), isFalse);
  });

  test('overview parsing finds phases in order and documents to upload', () {
    final overview = StudentOverview({
      'student': {'id': 's1', 'name': 'Amina Haddad'},
      'phases': [
        {'id': 'p2', 'name': 'Visa application', 'order': 2, 'status': 'CURRENT', 'priceCents': 49000},
        {'id': 'p1', 'name': 'Profile and eligibility', 'order': 1, 'status': 'COMPLETED', 'priceCents': 15000},
      ],
      'documents': [
        {'id': 'd1', 'name': 'Passport', 'status': 'REQUIRED'},
        {'id': 'd2', 'name': 'Diploma', 'status': 'APPROVED'},
      ],
    });
    expect(overview.student.initials, 'AH');
    expect(overview.phases.map((phase) => phase.order), [1, 2]);
    expect(overview.documents.where((document) => document.needsUpload).length, 1);
  });
}
