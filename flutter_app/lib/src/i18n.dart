import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import 'ar.dart';

/// Same approach as the portal (student-portal/lib/i18n): English text in the code, Arabic looked up by that text.
class LocaleController extends ValueNotifier<String> {
  LocaleController(super.value);
  bool get isArabic => value == 'ar';
}

class LocaleScope extends InheritedNotifier<LocaleController> {
  const LocaleScope({super.key, required LocaleController controller, required super.child}) : super(notifier: controller);

  static LocaleController of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<LocaleScope>()!.notifier!;
}

class Tr {
  Tr(this.locale);
  final String locale;

  String call(String english, [Map<String, Object?> vars = const {}]) {
    var text = locale == 'ar' ? (arabic[english] ?? english) : english;
    vars.forEach((key, value) => text = text.replaceAll('{$key}', '$value'));
    return text;
  }

  /// Text that comes from the server (phase names, notification titles): translated when known, shown as-is otherwise.
  String server(String? english) => english == null ? '' : call(english);

  String get _intl => locale == 'ar' ? 'ar' : 'en_GB';

  /// Western digits in Arabic too, like the portal (ar-u-nu-latn).
  String money(int cents, [String currency = 'EUR']) {
    final amount = NumberFormat('#,##0.00', 'en').format(cents / 100);
    final symbol = currency == 'EUR' ? '€' : currency;
    return locale == 'ar' ? '$amount $symbol' : '$symbol$amount';
  }

  String date(DateTime date) => _latin(DateFormat('d MMM yyyy', _intl).format(date.toLocal()));
  String dayMonth(DateTime date) => _latin(DateFormat('d MMM', _intl).format(date.toLocal()));
  String monthShort(DateTime date) => _latin(DateFormat(locale == 'ar' ? 'MMMM' : 'MMM', _intl).format(date.toLocal()));
  String weekdayShort(DateTime date) => _latin(DateFormat('EEE', _intl).format(date.toLocal()));
  String weekdayTime(DateTime date) => _latin(DateFormat('EEE HH:mm', _intl).format(date.toLocal()));
  String time(DateTime date) => DateFormat('HH:mm').format(date.toLocal());

  static String _latin(String value) {
    const eastern = '٠١٢٣٤٥٦٧٨٩';
    final buffer = StringBuffer();
    for (final rune in value.runes) {
      final char = String.fromCharCode(rune);
      final index = eastern.indexOf(char);
      buffer.write(index >= 0 ? '$index' : char);
    }
    return buffer.toString();
  }
}

Tr tr(BuildContext context) => Tr(LocaleScope.of(context).value);
