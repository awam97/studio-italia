import 'package:material_ui/material_ui.dart';

/// Colours and type from the portal redesign (student-portal/app/design.css).
class AppColors {
  static const navy = Color(0xFF102B45);
  static const navy2 = Color(0xFF1F4062);
  static const ink = Color(0xFF17324D);
  static const muted = Color(0xFF5D6B7E);
  static const muted2 = Color(0xFF4A5A6E);
  static const orange = Color(0xFFED8B45);
  static const orangeInk = Color(0xFFB85A17);
  static const orangeSoft = Color(0xFFFDEEE3);
  static const orangeText = Color(0xFF9A4A12);
  static const line = Color(0xFFE3E9EF);
  static const line2 = Color(0xFFD5DDE6);
  static const soft = Color(0xFFEEF2F6);
  static const segment = Color(0xFFE7ECF1);
  static const background = Color(0xFFF7F9FB);
  static const link = Color(0xFF1F4F86);
  static const blueSoft = Color(0xFFE6EEF7);
  static const green = Color(0xFF226548);
  static const greenSoft = Color(0xFFE3F1EA);
  static const greenLine = Color(0xFF9FCDB5);
  static const red = Color(0xFFA23A3A);
  static const redSoft = Color(0xFFF8E6E6);
  static const peach = Color(0xFFF2B58C);
  static const navyMuted = Color(0xFFC3D0DC);
}

const textFont = 'Inter';
const displayFont = 'Fraunces';
const arabicFont = 'IBMPlexSansArabic';

bool isArabic(BuildContext context) => Directionality.of(context) == TextDirection.rtl;

/// Headings use Fraunces in English; Arabic has no Fraunces glyphs, so it uses IBM Plex Sans Arabic.
TextStyle display(BuildContext context, double size, {Color color = AppColors.ink}) => TextStyle(
      fontFamily: isArabic(context) ? arabicFont : displayFont,
      fontWeight: FontWeight.w600,
      fontSize: size,
      height: 1.2,
      letterSpacing: isArabic(context) ? 0 : -0.02 * size,
      color: color,
    );

/// Prices and counts keep Fraunces in both languages: the digits are Western in Arabic too.
TextStyle displayNumber(double size, {Color color = AppColors.ink}) =>
    TextStyle(fontFamily: displayFont, fontWeight: FontWeight.w600, fontSize: size, height: 1.1, color: color, fontFeatures: const [FontFeature.tabularFigures()]);

ThemeData buildTheme(String locale) {
  final family = locale == 'ar' ? arabicFont : textFont;
  final base = ThemeData(
    useMaterial3: true,
    fontFamily: family,
    scaffoldBackgroundColor: AppColors.background,
    colorScheme: ColorScheme.fromSeed(seedColor: AppColors.navy, primary: AppColors.navy, secondary: AppColors.orange, surface: Colors.white),
    splashFactory: InkSparkle.splashFactory,
  );
  return base.copyWith(
    textTheme: base.textTheme.apply(bodyColor: AppColors.ink, displayColor: AppColors.ink, fontFamily: family),
    appBarTheme: AppBarTheme(
      backgroundColor: AppColors.background,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0.5,
      foregroundColor: AppColors.ink,
      centerTitle: false,
      titleTextStyle: TextStyle(fontFamily: family, fontSize: 17, fontWeight: FontWeight.w600, color: AppColors.ink),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      indicatorColor: AppColors.orangeSoft,
      height: 66,
      labelTextStyle: WidgetStateProperty.resolveWith((states) => TextStyle(
            fontFamily: family,
            fontSize: 11,
            fontWeight: states.contains(WidgetState.selected) ? FontWeight.w600 : FontWeight.w500,
            color: states.contains(WidgetState.selected) ? AppColors.navy : const Color(0xFF7B8899),
          )),
      iconTheme: WidgetStateProperty.resolveWith((states) =>
          IconThemeData(size: 24, color: states.contains(WidgetState.selected) ? AppColors.orangeInk : const Color(0xFF7B8899))),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 15),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(13), borderSide: const BorderSide(color: AppColors.line2)),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(13), borderSide: const BorderSide(color: AppColors.line2)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(13), borderSide: const BorderSide(color: AppColors.orange, width: 1.6)),
      labelStyle: const TextStyle(color: AppColors.muted2),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size.fromHeight(50),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: TextStyle(fontFamily: family, fontWeight: FontWeight.w700, fontSize: 16),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size.fromHeight(46),
        foregroundColor: AppColors.ink,
        side: const BorderSide(color: AppColors.line2),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(13)),
        textStyle: TextStyle(fontFamily: family, fontWeight: FontWeight.w600, fontSize: 15),
      ),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      showDragHandle: true,
      dragHandleColor: AppColors.line2,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(26))),
    ),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating, backgroundColor: AppColors.navy),
    dividerTheme: const DividerThemeData(color: AppColors.soft, thickness: 1, space: 1),
  );
}
