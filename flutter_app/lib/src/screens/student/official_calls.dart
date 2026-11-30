import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../i18n.dart';
import '../../theme.dart';
import '../../widgets.dart';

/// Official calls for applications and scholarship calls collected from university, DSU and MAECI pages
/// (the portal's app/components/official-calls.tsx). The list shows one short card per call: its status and the
/// one date that matters next. Tapping a card opens every date, condition and document in a sheet.
class OfficialCallsList extends StatelessWidget {
  const OfficialCallsList({super.key, required this.views, required this.emptyText, this.now});
  final List<Map<String, dynamic>> views;
  final String emptyText;
  final DateTime? now;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    if (views.isEmpty) return EmptyState(icon: Icons.event_note_outlined, title: emptyText);
    final today = now ?? DateTime.now();
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      for (final view in views) ...[
        Padding(
          padding: const EdgeInsets.fromLTRB(2, 6, 2, 8),
          child: Text(t('${(view['source'] as Map?)?['label'] ?? ''}'), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
        ),
        for (final call in (view['calls'] as List? ?? const []).whereType<Map<String, dynamic>>()) ...[
          _CallCard(call: call, view: view, now: today),
          const SizedBox(height: 10),
        ],
        const SizedBox(height: 6),
      ],
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: 2),
        child: Text(t('Collected automatically from the official pages. Always confirm dates and documents in the official call before applying.'),
            style: const TextStyle(color: AppColors.muted, fontSize: 12, height: 1.4)),
      ),
    ]);
  }
}

/// The admission calls that apply to a programme of [level] (BACHELOR, MASTER, SINGLE_CYCLE): calls for that
/// level plus calls open to every level. Sources left with no calls are dropped.
List<Map<String, dynamic>> callsForLevel(List<Map<String, dynamic>> views, String level) {
  final result = <Map<String, dynamic>>[];
  for (final view in views) {
    final calls = (view['calls'] as List? ?? const [])
        .whereType<Map<String, dynamic>>()
        .where((call) => call['level'] == level || call['level'] == 'ANY' || call['level'] == null)
        .toList();
    if (calls.isNotEmpty) result.add({...view, 'calls': calls});
  }
  return result;
}

String _pick(Tr t, dynamic text) {
  if (text is! Map) return '';
  final ar = '${text['ar'] ?? ''}';
  return t.locale == 'ar' && ar.isNotEmpty ? ar : '${text['en'] ?? ''}';
}

DateTime? _day(dynamic value) {
  if (value is! String || !RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(value)) return null;
  return DateTime.tryParse('${value}T23:59:59Z');
}

DateTime? _instant(dynamic value) => value is String ? DateTime.tryParse(value) : null;

typedef _Window = ({String label, DateTime? opens, DateTime? closes});

List<_Window> _windows(Tr t, Map<String, dynamic> call) => (call['deadlines'] as List? ?? const [])
    .whereType<Map<String, dynamic>>()
    .map((window) => (label: _pick(t, window['label']), opens: _day(window['opens']), closes: _day(window['closes'])))
    .where((window) => window.opens != null || window.closes != null)
    .toList();

bool _isOpen(_Window w, DateTime now) => (w.opens == null || w.opens!.subtract(const Duration(days: 1)).isBefore(now)) && (w.closes == null || !w.closes!.isBefore(now));

/// Open, opening soon or closed, from the call's date windows (same rules as the portal).
String? _state(List<_Window> windows, DateTime now) {
  if (windows.isEmpty) return null;
  if (windows.any((w) => _isOpen(w, now))) return 'open';
  if (windows.any((w) => w.opens != null && w.opens!.isAfter(now))) return 'soon';
  return 'closed';
}

/// The one date a student needs first: the deadline of an open window, else the next opening, else the last deadline.
(String, String)? _nextDate(Tr t, List<_Window> windows, DateTime now) {
  final open = windows.where((w) => _isOpen(w, now) && w.closes != null).toList()..sort((a, b) => a.closes!.compareTo(b.closes!));
  if (open.isNotEmpty) return (open.first.label, t('Closes {date}', {'date': t.date(open.first.closes!)}));
  final upcoming = windows.where((w) => w.opens != null && w.opens!.isAfter(now)).toList()..sort((a, b) => a.opens!.compareTo(b.opens!));
  if (upcoming.isNotEmpty) return (upcoming.first.label, t('Opens {date}', {'date': t.date(upcoming.first.opens!)}));
  final past = windows.where((w) => w.closes != null).toList()..sort((a, b) => b.closes!.compareTo(a.closes!));
  if (past.isNotEmpty) return (past.first.label, t('Closed {date}', {'date': t.date(past.first.closes!)}));
  return null;
}

Widget _stateChip(Tr t, String? state) => switch (state) {
      'open' => StatusChip(t('Open now'), tone: Tone.green),
      'soon' => StatusChip(t('Opens soon'), tone: Tone.blue),
      'closed' => StatusChip(t('Closed')),
      _ => const SizedBox.shrink(),
    };

class _CallCard extends StatelessWidget {
  const _CallCard({required this.call, required this.view, required this.now});
  final Map<String, dynamic> call;
  final Map<String, dynamic> view;
  final DateTime now;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final windows = _windows(t, call);
    final state = _state(windows, now);
    final next = _nextDate(t, windows, now);
    final year = '${call['academicYear'] ?? view['academicYear'] ?? ''}';
    final applicants = _pick(t, call['applicants']);
    final highlight = state == 'open' ? AppColors.greenSoft : AppColors.soft;
    return AppCard(
      padding: EdgeInsets.zero,
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () => _showCall(context, call, view, now),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(child: Text(_pick(t, call['title']), maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5, height: 1.35))),
              const SizedBox(width: 10),
              _stateChip(t, state),
            ]),
            if (applicants.isNotEmpty) ...[
              const SizedBox(height: 3),
              Text(applicants, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: AppColors.muted, fontSize: 12.5)),
            ],
            if (next != null) ...[
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                decoration: BoxDecoration(color: highlight, borderRadius: BorderRadius.circular(12)),
                child: Row(children: [
                  Icon(Icons.event_rounded, size: 20, color: state == 'open' ? AppColors.green : AppColors.muted2),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(next.$2, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                      if (next.$1.isNotEmpty) Text(next.$1, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: AppColors.muted2, fontSize: 12)),
                    ]),
                  ),
                ]),
              ),
            ],
            const SizedBox(height: 10),
            Row(children: [
              if (year.isNotEmpty) Text(year, style: const TextStyle(color: AppColors.muted, fontSize: 12, fontWeight: FontWeight.w500)),
              if (year.isNotEmpty && windows.length > 1) const Text('  ·  ', style: TextStyle(color: AppColors.muted, fontSize: 12)),
              if (windows.length > 1) Text(t('{count} dates', {'count': windows.length}), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
              const Spacer(),
              Text(t('Details'), style: const TextStyle(color: AppColors.link, fontWeight: FontWeight.w600, fontSize: 13)),
              const Icon(Icons.chevron_right_rounded, size: 18, color: AppColors.link),
            ]),
          ]),
        ),
      ),
    );
  }
}

void _showCall(BuildContext context, Map<String, dynamic> call, Map<String, dynamic> view, DateTime now) {
  final t = tr(context);
  final windows = _windows(t, call);
  final state = _state(windows, now);
  final source = view['source'] as Map<String, dynamic>? ?? const {};
  final url = '${call['sourceUrl'] ?? source['url'] ?? ''}';
  final year = '${call['academicYear'] ?? view['academicYear'] ?? ''}';
  final changed = _instant(view['changedAt']);
  final forWhom = [if ('${call['programme'] ?? ''}'.isNotEmpty) '${call['programme']}', if (_pick(t, call['applicants']).isNotEmpty) _pick(t, call['applicants'])].join(' · ');
  List<String> texts(String key) => (call[key] as List? ?? const []).map((item) => _pick(t, item)).where((item) => item.isNotEmpty).toList();
  final conditions = texts('conditions');
  final documents = texts('documents');
  final fee = _pick(t, call['fee']);

  showFormSheet<void>(
    context,
    title: _pick(t, call['title']),
    builder: (sheet) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Wrap(spacing: 6, runSpacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [
        _stateChip(t, state),
        if (year.isNotEmpty) StatusChip(t('Academic year {year}', {'year': year})),
      ]),
      if (forWhom.isNotEmpty) ...[
        const SizedBox(height: 10),
        Text(forWhom, style: const TextStyle(color: AppColors.muted2, fontSize: 13.5, height: 1.45)),
      ],
      if (windows.isNotEmpty) ...[
        _SheetHeading(t('Key dates')),
        for (var i = 0; i < windows.length; i++) _TimelineRow(window: windows[i], now: now, last: i == windows.length - 1),
      ],
      if (conditions.isNotEmpty) ...[_SheetHeading(t('Conditions to apply')), _Bullets(conditions)],
      if (documents.isNotEmpty) ...[_SheetHeading(t('Required documents')), _Bullets(documents, icon: Icons.description_outlined)],
      if (fee.isNotEmpty) ...[
        _SheetHeading('${source['kind']}' == 'SCHOLARSHIP' ? t('Amount and benefits') : t('Application fee')),
        Text(fee, style: const TextStyle(fontSize: 13.5, height: 1.5)),
      ],
      const SizedBox(height: 18),
      if (url.isNotEmpty)
        OutlinedButton.icon(
          onPressed: () => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication),
          icon: const Icon(Icons.open_in_new_rounded, size: 18),
          label: Text(t('Open the official call')),
        ),
      const SizedBox(height: 10),
      Text(
        [if (changed != null) t('Last update {date}', {'date': t.date(changed)}), t('${source['label'] ?? ''}')].where((item) => item.isNotEmpty).join(' · '),
        textAlign: TextAlign.center,
        style: const TextStyle(color: AppColors.muted, fontSize: 12),
      ),
    ]),
  );
}

class _SheetHeading extends StatelessWidget {
  const _SheetHeading(this.text);
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 10),
        child: Text(text, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
      );
}

class _TimelineRow extends StatelessWidget {
  const _TimelineRow({required this.window, required this.now, required this.last});
  final _Window window;
  final DateTime now;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final open = _isOpen(window, now);
    final past = window.closes != null && window.closes!.isBefore(now);
    final dot = open ? AppColors.green : past ? AppColors.line2 : AppColors.link;
    final opens = window.opens;
    final closes = window.closes;
    final when = opens != null && closes != null
        ? '${t.date(opens)} – ${t.date(closes)}'
        : closes != null
            ? t('by {date}', {'date': t.date(closes)})
            : t('from {date}', {'date': t.date(opens!)});
    return IntrinsicHeight(
      child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        SizedBox(
          width: 18,
          child: Column(children: [
            const SizedBox(height: 4),
            Container(width: 10, height: 10, decoration: BoxDecoration(color: dot, shape: BoxShape.circle)),
            if (!last) Expanded(child: Container(width: 2, color: AppColors.line)),
          ]),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Padding(
            padding: EdgeInsets.only(bottom: last ? 0 : 14),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(when, style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5, color: past ? AppColors.muted : AppColors.ink)),
              const SizedBox(height: 2),
              Text(window.label, style: const TextStyle(color: AppColors.muted2, fontSize: 13, height: 1.4)),
            ]),
          ),
        ),
      ]),
    );
  }
}

class _Bullets extends StatelessWidget {
  const _Bullets(this.items, {this.icon = Icons.check_circle_outline_rounded});
  final List<String> items;
  final IconData icon;

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        for (final item in items)
          Padding(
            padding: const EdgeInsets.only(bottom: 9),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Padding(padding: const EdgeInsets.only(top: 1), child: Icon(icon, size: 17, color: AppColors.muted)),
              const SizedBox(width: 10),
              Expanded(child: Text(item, style: const TextStyle(fontSize: 13.5, height: 1.45))),
            ]),
          ),
      ]);
}
