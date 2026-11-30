import 'package:material_ui/material_ui.dart';

import 'api.dart';
import 'app_state.dart';
import 'i18n.dart';
import 'theme.dart';

class AppCard extends StatelessWidget {
  const AppCard({super.key, required this.child, this.padding = const EdgeInsets.all(16), this.color = Colors.white, this.borderColor = AppColors.line, this.onTap});
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color color;
  final Color borderColor;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final shape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: BorderSide(color: borderColor));
    return Material(
      color: color,
      shape: shape,
      clipBehavior: Clip.antiAlias,
      child: InkWell(onTap: onTap, child: Padding(padding: padding, child: child)),
    );
  }
}

enum Tone { orange, grey, green, red, blue }

class StatusChip extends StatelessWidget {
  const StatusChip(this.label, {super.key, this.tone = Tone.grey, this.icon});
  final String label;
  final Tone tone;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (tone) {
      Tone.orange => (AppColors.orangeSoft, AppColors.orangeText),
      Tone.green => (AppColors.greenSoft, AppColors.green),
      Tone.red => (AppColors.redSoft, AppColors.red),
      Tone.blue => (AppColors.blueSoft, AppColors.link),
      Tone.grey => (AppColors.soft, AppColors.muted2),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        if (icon != null) ...[Icon(icon, size: 13, color: fg), const SizedBox(width: 3)],
        Text(label, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: fg)),
      ]),
    );
  }
}

class IconTile extends StatelessWidget {
  const IconTile(this.icon, {super.key, this.background = AppColors.soft, this.color = AppColors.navy, this.size = 40});
  final IconData icon;
  final Color background;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(color: background, borderRadius: BorderRadius.circular(size * 0.3)),
        child: Icon(icon, size: size * 0.5, color: color),
      );
}

class Avatar extends StatelessWidget {
  const Avatar(this.initials, {super.key, this.size = 40, this.background = const Color(0xFFF6C3A0), this.color = const Color(0xFF7A3A10)});
  final String initials;
  final double size;
  final Color background;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(color: background, shape: BoxShape.circle),
        child: Text(initials, style: TextStyle(fontFamily: textFont, fontWeight: FontWeight.w700, fontSize: size * 0.36, color: color)),
      );
}

/// The grey segmented control from the mockups (To upload / In review / Approved).
class Segments extends StatelessWidget {
  const Segments({super.key, required this.labels, required this.selected, required this.onChanged});
  final List<String> labels;
  final int selected;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(color: AppColors.segment, borderRadius: BorderRadius.circular(12)),
      child: Row(children: [
        for (var i = 0; i < labels.length; i++)
          Expanded(
            child: GestureDetector(
              onTap: () => onChanged(i),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                padding: EdgeInsets.symmetric(vertical: 9, horizontal: labels.length > 3 ? 2 : 4),
                decoration: BoxDecoration(
                  color: i == selected ? Colors.white : Colors.transparent,
                  borderRadius: BorderRadius.circular(10),
                  boxShadow: i == selected ? const [BoxShadow(color: Color(0x24102B45), blurRadius: 3, offset: Offset(0, 1))] : null,
                ),
                child: Text(labels[i],
                    textAlign: TextAlign.center,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: labels.length > 3 ? 12 : 13, fontWeight: i == selected ? FontWeight.w600 : FontWeight.w500, color: i == selected ? AppColors.ink : AppColors.muted2)),
              ),
            ),
          ),
      ]),
    );
  }
}

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.title, {super.key, this.trailing});
  final String title;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(2, 6, 2, 8),
        child: Row(children: [
          Expanded(child: Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600))),
          ?trailing,
        ]),
      );
}

/// Loads data, shows a spinner, an error with "Try again", or the content; pull down to refresh.
class Loader<T> extends StatefulWidget {
  const Loader({super.key, required this.load, required this.builder});
  final Future<T> Function() load;
  final Widget Function(BuildContext context, T data, Future<void> Function() reload) builder;

  @override
  State<Loader<T>> createState() => _LoaderState<T>();
}

class _LoaderState<T> extends State<Loader<T>> {
  T? _data;
  Object? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _reload();
  }

  Future<void> _reload() async {
    try {
      final data = await widget.load();
      if (!mounted) return;
      setState(() {
        _data = data;
        _error = null;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    if (_loading) return const Center(child: CircularProgressIndicator(color: AppColors.orange));
    if (_data == null) {
      final message = _error is ApiException ? t.server((_error as ApiException).message) : t('Something went wrong. Please try again.');
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.cloud_off_rounded, size: 40, color: AppColors.muted),
            const SizedBox(height: 12),
            Text(message, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted)),
            const SizedBox(height: 16),
            OutlinedButton(
                style: OutlinedButton.styleFrom(minimumSize: const Size(160, 46)),
                onPressed: () {
                  setState(() => _loading = true);
                  _reload();
                },
                child: Text(t('Try again'))),
          ]),
        ),
      );
    }
    return RefreshIndicator(color: AppColors.orange, onRefresh: _reload, child: widget.builder(context, _data as T, _reload));
  }
}

void showMessage(BuildContext context, String message) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(message)));
}

String errorText(BuildContext context, Object error) =>
    error is ApiException ? tr(context).server(error.message) : tr(context)('Something went wrong. Please try again.');

/// A small icon button with an optional orange dot, used in top bars.
class BarButton extends StatelessWidget {
  const BarButton({super.key, required this.icon, required this.onPressed, this.dot = false, this.tooltip});
  final IconData icon;
  final VoidCallback onPressed;
  final bool dot;
  final String? tooltip;

  @override
  Widget build(BuildContext context) => IconButton(
        tooltip: tooltip,
        onPressed: onPressed,
        icon: Badge(isLabelVisible: dot, smallSize: 9, backgroundColor: AppColors.orange, child: Icon(icon, color: AppColors.ink)),
      );
}

/// Direction for text people wrote (messages, notes, file names): Arabic text reads right to left even in the
/// English app, and English text keeps its punctuation in place in the Arabic app.
TextDirection textDirectionOf(String text) {
  for (final rune in text.runes) {
    if ((rune >= 0x0590 && rune <= 0x08FF) || (rune >= 0xFB1D && rune <= 0xFEFC)) return TextDirection.rtl;
    if ((rune >= 0x41 && rune <= 0x5A) || (rune >= 0x61 && rune <= 0x7A) || (rune >= 0xC0 && rune <= 0x24F)) return TextDirection.ltr;
  }
  return TextDirection.ltr;
}

String initialsOf(String name) {
  final parts = name.trim().split(RegExp(r'\s+')).where((part) => part.isNotEmpty).toList();
  if (parts.isEmpty) return '?';
  return (parts.first[0] + (parts.length > 1 ? parts.last[0] : '')).toUpperCase();
}

/// Avatar colours picked from the name, so each person keeps theirs (like the mockups).
const _avatarTones = [
  (Color(0xFFF6C3A0), Color(0xFF7A3A10)),
  (Color(0xFFD6E4F5), Color(0xFF1F4C7A)),
  (Color(0xFFD8EEDF), Color(0xFF1E6B45)),
  (Color(0xFFF4D9E6), Color(0xFF7D2D55)),
  (Color(0xFFF3E7C2), Color(0xFF6B5410)),
  (Color(0xFFE3DDF5), Color(0xFF4A3A85)),
];

/// The person's profile photo (from /api/profile/avatar) when they set one, otherwise their initials.
/// Pass [userId] to show the photo; [hasPhoto] false skips the request when the API already says there is none.
class PersonAvatar extends StatelessWidget {
  const PersonAvatar(this.name, {super.key, this.size = 40, this.userId, this.hasPhoto});
  final String name;
  final double size;
  final String? userId;
  final bool? hasPhoto;

  /// People known to have no photo, so lists don't ask again on every rebuild.
  static final _missing = <String>{};

  /// Bumped after the signed-in person uploads a new photo, so cached images reload.
  static final version = ValueNotifier<int>(0);

  static void photoChanged(String userId) {
    _missing.remove(userId);
    version.value++;
  }

  @override
  Widget build(BuildContext context) {
    final tone = _avatarTones[name.codeUnits.fold<int>(0, (sum, unit) => sum + unit) % _avatarTones.length];
    final initials = Avatar(initialsOf(name), size: size, background: tone.$1, color: tone.$2);
    final id = userId ?? '';
    if (id.isEmpty || hasPhoto == false || _missing.contains(id) || !appState.api.hasSession) return initials;
    return ValueListenableBuilder<int>(
      valueListenable: version,
      builder: (context, v, _) => ClipOval(
        child: Image.network(
          appState.api.portalUrl('/api/profile/avatar?userId=${Uri.encodeQueryComponent(id)}&v=$v').toString(),
          headers: appState.api.imageHeaders,
          width: size,
          height: size,
          fit: BoxFit.cover,
          gaplessPlayback: true,
          frameBuilder: (context, child, frame, synchronous) => frame == null && !synchronous ? initials : child,
          errorBuilder: (context, error, stack) {
            _missing.add(id);
            return initials;
          },
        ),
      ),
    );
  }
}

/// A centred icon and line of text for empty lists.
class EmptyState extends StatelessWidget {
  const EmptyState({super.key, required this.icon, required this.title, this.body});
  final IconData icon;
  final String title;
  final String? body;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 40),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          IconTile(icon, size: 52),
          const SizedBox(height: 12),
          Text(title, textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15)),
          if (body != null) ...[const SizedBox(height: 4), Text(body!, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted, height: 1.45))],
        ]),
      );
}

/// A big number with a label under it, for dashboard tiles.
class StatTile extends StatelessWidget {
  const StatTile({super.key, required this.value, required this.label, this.icon, this.onTap});
  final String value;
  final String label;
  final IconData? icon;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => AppCard(
        onTap: onTap,
        padding: const EdgeInsets.fromLTRB(12, 12, 12, 12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (icon != null) ...[Icon(icon, size: 18, color: AppColors.muted2), const SizedBox(height: 8)],
          FittedBox(fit: BoxFit.scaleDown, alignment: AlignmentDirectional.centerStart, child: Text(value, style: displayNumber(24, color: AppColors.ink))),
          const SizedBox(height: 2),
          Text(label, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
        ]),
      );
}

/// Bars per month; the last (current) month is orange. [values] are (label, value).
class MonthBars extends StatelessWidget {
  const MonthBars({super.key, required this.values, required this.format});
  final List<(String, int)> values;
  final String Function(int) format;

  @override
  Widget build(BuildContext context) {
    final top = values.fold<int>(0, (max, item) => item.$2 > max ? item.$2 : max);
    return SizedBox(
      height: 150,
      child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
        for (var i = 0; i < values.length; i++)
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4),
              child: Column(mainAxisAlignment: MainAxisAlignment.end, children: [
                FittedBox(child: Text(values[i].$2 == 0 ? '' : format(values[i].$2), style: TextStyle(fontSize: 11, fontWeight: i == values.length - 1 ? FontWeight.w700 : FontWeight.w500, color: AppColors.muted2))),
                const SizedBox(height: 4),
                Container(
                  height: top == 0 ? 4 : 4 + 96 * values[i].$2 / top,
                  decoration: BoxDecoration(color: i == values.length - 1 ? AppColors.orange : const Color(0xFFC8D6E5), borderRadius: const BorderRadius.vertical(top: Radius.circular(6))),
                ),
                const SizedBox(height: 6),
                Text(values[i].$1, style: const TextStyle(fontSize: 11, color: AppColors.muted)),
              ]),
            ),
          ),
      ]),
    );
  }
}

/// Asks before a significant action, like the portal's confirm pop-up.
Future<bool> confirmAction(BuildContext context, {required String title, String? message, required String confirm, bool destructive = false}) async {
  final t = tr(context);
  final result = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text(title, style: display(context, 19)),
      content: message == null ? null : Text(message, style: const TextStyle(color: AppColors.muted, height: 1.45)),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context, false), child: Text(t('Cancel'))),
        FilledButton(
          style: FilledButton.styleFrom(backgroundColor: destructive ? AppColors.red : AppColors.navy, minimumSize: const Size(0, 42)),
          onPressed: () => Navigator.pop(context, true),
          child: Text(confirm),
        ),
      ],
    ),
  );
  return result == true;
}

/// A bottom sheet with a title, a close button and content that moves above the keyboard.
Future<T?> showFormSheet<T>(BuildContext context, {required String title, required Widget Function(BuildContext context) builder}) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    builder: (context) => Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Row(children: [
              Expanded(child: Text(title, style: display(context, 21))),
              IconButton(onPressed: () => Navigator.pop(context), icon: const Icon(Icons.close_rounded), tooltip: tr(context)('Close')),
            ]),
            const SizedBox(height: 8),
            builder(context),
          ]),
        ),
      ),
    ),
  );
}

/// A label above a text field, the way the portal's forms look.
class LabeledField extends StatelessWidget {
  const LabeledField({super.key, required this.label, required this.child});
  final String label;
  final Widget child;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.ink)),
          const SizedBox(height: 6),
          child,
        ]),
      );
}

/// "1 student", "12 students".
String studentCount(Tr t, num? count) => count == 1 ? t('1 student') : t('{count} students', {'count': count ?? 0});

/// "5 min ago", "3 h ago", "2 d ago".
String timeAgo(Tr t, DateTime when) {
  final minutes = DateTime.now().difference(when).inMinutes.clamp(1, 1 << 30);
  if (minutes < 60) return t('{count} min ago', {'count': minutes});
  final hours = (minutes / 60).round();
  if (hours < 24) return t('{count} h ago', {'count': hours});
  return t('{count} d ago', {'count': (hours / 24).round()});
}

/// What each audit-log action reads as after the person's name (student-portal/lib/activity-verbs.ts).
const activityVerbs = {
  'APPLICATION_CREATED': 'created an application',
  'APPLICATION_DETAILS_UPDATED': 'updated application details',
  'APPLICATION_SUBMITTED': 'submitted an application',
  'APPLICATION_ARCHIVED': 'archived an application',
  'APPLICATION_RESTORED': 'restored an archived application',
  'APPOINTMENT_BOOKED': 'booked a call',
  'APPOINTMENT_SCHEDULED': 'scheduled a call',
  'APPOINTMENT_COMPLETED': 'marked a call as held',
  'APPOINTMENT_CANCELLED': 'cancelled a call',
  'DOCUMENT_DELETED': 'deleted a document',
  'DOCUMENT_REQUESTED': 'requested a document',
  'DOCUMENT_UPLOADED': 'uploaded a document',
  'DOCUMENT_APPROVED': 'approved a document',
  'DOCUMENT_REJECTED': 'asked for changes to a document',
  'MESSAGE_SENT': 'sent a message',
  'PAYMENT_COMPLETED': 'completed a payment',
  'PAYMENT_DELETED': 'deleted an unpaid payment record',
  'PAYMENT_FAILED': 'had a payment fail',
  'PAYMENT_STARTED': 'started a payment',
  'PAYMENT_UPDATED': 'updated a payment record',
  'PHASE_MOVED': 'moved an application to a new phase',
  'PHASE_PRICES_UPDATED': 'updated phase prices',
  'STANDARD_PHASE_PRICE_UPDATED': 'updated a phase price',
  'PROFILE_PHOTO_UPDATED': 'updated a profile photo',
  'PROFILE_UPDATED': 'updated a profile',
  'PROFILE_UPDATED_PASSWORD_CHANGED': 'changed a password',
  'STUDENT_ACCOUNT_CREATED': 'created a student account',
  'STUDENT_REGISTERED': 'registered as a student',
};

IconData activityIcon(String entity) => switch (entity) {
      'Document' => Icons.description_outlined,
      'Payment' => Icons.euro_rounded,
      'Appointment' => Icons.videocam_outlined,
      'Message' => Icons.chat_bubble_outline_rounded,
      'User' => Icons.person_outline_rounded,
      _ => Icons.route_outlined,
    };

/// A list of audit-log entries grouped by day (advisor and IT admin Activity).
class ActivityList extends StatelessWidget {
  const ActivityList({super.key, required this.entries, required this.myId, this.controller});
  final List<Map<String, dynamic>> entries;
  final String myId;
  final ScrollController? controller;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    if (entries.isEmpty) return ListView(controller: controller, children: [EmptyState(icon: Icons.timeline_rounded, title: t('No activity recorded'))]);
    final rows = <Widget>[];
    String? day;
    for (final entry in entries) {
      final when = DateTime.tryParse('${entry['createdAt']}')?.toLocal();
      final key = when == null ? '' : DateUtils.dateOnly(when).toIso8601String();
      if (key != day) {
        day = key;
        final today = when != null && DateUtils.isSameDay(when, DateTime.now());
        final yesterday = when != null && DateUtils.isSameDay(when, DateTime.now().subtract(const Duration(days: 1)));
        rows.add(Padding(
          padding: const EdgeInsets.fromLTRB(4, 14, 4, 6),
          child: Text(today ? t('Today') : yesterday ? t('Yesterday') : when == null ? '' : t.date(when), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.muted2)),
        ));
      }
      final actor = entry['actorId'] == myId ? t('You') : '${entry['actorName']}';
      final verb = activityVerbs['${entry['action']}'] ?? '${entry['action']}'.toLowerCase().replaceAll('_', ' ');
      rows.add(AppCard(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(children: [
          IconTile(activityIcon('${entry['entity']}'), size: 34),
          const SizedBox(width: 12),
          Expanded(child: Text(t('{actor} {action}', {'actor': actor, 'action': t(verb)}), style: const TextStyle(fontSize: 14, height: 1.35))),
          if (when != null) Text(t.time(when), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
        ]),
      ));
      rows.add(const SizedBox(height: 8));
    }
    return ListView(controller: controller, padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: rows);
  }
}
