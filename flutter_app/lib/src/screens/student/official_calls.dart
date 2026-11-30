import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../i18n.dart';
import '../../theme.dart';
import '../../widgets.dart';

/// Official calls for applications and scholarship calls collected from university, DSU and MAECI pages
/// (the portal's app/components/official-calls.tsx). Each call shows its academic year and last update.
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
        _SourceHeader(view: view),
        if (_pick(t, view['summary']).isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(2, 0, 2, 10),
            child: Text(_pick(t, view['summary']), style: const TextStyle(color: AppColors.muted2, fontSize: 13, height: 1.45)),
          ),
        for (final call in (view['calls'] as List? ?? const []).whereType<Map<String, dynamic>>()) ...[
          _CallCard(call: call, view: view, now: today),
          const SizedBox(height: 10),
        ],
        const SizedBox(height: 8),
      ],
      Text(t('Collected automatically from the official pages. Always confirm dates and documents in the official call before applying.'),
          style: const TextStyle(color: AppColors.muted, fontSize: 12, height: 1.4)),
    ]);
  }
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

/// Open, opening soon or closed, from the call's date windows (same rules as the portal).
String? _state(Map<String, dynamic> call, DateTime now) {
  final windows = (call['deadlines'] as List? ?? const [])
      .whereType<Map<String, dynamic>>()
      .map((window) => (opens: _day(window['opens']), closes: _day(window['closes'])))
      .where((window) => window.opens != null || window.closes != null)
      .toList();
  if (windows.isEmpty) return null;
  if (windows.any((w) => (w.opens == null || w.opens!.subtract(const Duration(days: 1)).isBefore(now)) && (w.closes == null || !w.closes!.isBefore(now)))) return 'open';
  if (windows.any((w) => w.opens != null && w.opens!.isAfter(now))) return 'soon';
  return 'closed';
}

class _SourceHeader extends StatelessWidget {
  const _SourceHeader({required this.view});
  final Map<String, dynamic> view;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final source = view['source'] as Map<String, dynamic>? ?? const {};
    final checked = _instant(view['checkedAt']);
    return Padding(
      padding: const EdgeInsets.fromLTRB(2, 4, 2, 6),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(child: Text(t('${source['label'] ?? ''}'), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600))),
        if (checked != null) ...[
          const SizedBox(width: 8),
          Text(t('Checked {date}', {'date': t.date(checked)}), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
        ],
      ]),
    );
  }
}

class _CallCard extends StatelessWidget {
  const _CallCard({required this.call, required this.view, required this.now});
  final Map<String, dynamic> call;
  final Map<String, dynamic> view;
  final DateTime now;

  static const _levels = {'BACHELOR': "Bachelor's", 'MASTER': "Master's", 'SINGLE_CYCLE': 'Single-cycle'};

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final state = _state(call, now);
    final level = _levels['${call['level']}'];
    final year = '${call['academicYear'] ?? view['academicYear'] ?? ''}';
    final changed = _instant(view['changedAt']);
    final source = view['source'] as Map<String, dynamic>? ?? const {};
    final url = '${call['sourceUrl'] ?? source['url'] ?? ''}';
    final forWhom = [if ('${call['programme'] ?? ''}'.isNotEmpty) '${call['programme']}', if (_pick(t, call['applicants']).isNotEmpty) _pick(t, call['applicants'])].join(' · ');
    final deadlines = (call['deadlines'] as List? ?? const []).whereType<Map<String, dynamic>>().toList();
    List<String> texts(String key) => (call[key] as List? ?? const []).map((item) => _pick(t, item)).where((item) => item.isNotEmpty).toList();
    final conditions = texts('conditions');
    final documents = texts('documents');
    final fee = _pick(t, call['fee']);

    return AppCard(
      padding: const EdgeInsets.fromLTRB(14, 14, 14, 10),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text(_pick(t, call['title']), style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14, height: 1.35)),
        if (forWhom.isNotEmpty) ...[
          const SizedBox(height: 3),
          Text(forWhom, style: const TextStyle(color: AppColors.muted, fontSize: 12.5, height: 1.4)),
        ],
        if (level != null || state != null) ...[
          const SizedBox(height: 8),
          Wrap(spacing: 6, runSpacing: 6, children: [
            if (state == 'open') StatusChip(t('Open now'), tone: Tone.green),
            if (state == 'soon') StatusChip(t('Opens soon'), tone: Tone.blue),
            if (state == 'closed') StatusChip(t('Closed')),
            if (level != null) StatusChip(t(level)),
          ]),
        ],
        if (deadlines.isNotEmpty) ...[
          const SizedBox(height: 10),
          for (final window in deadlines)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Expanded(child: Text(_pick(t, window['label']), style: const TextStyle(color: AppColors.muted2, fontSize: 13, height: 1.35))),
                const SizedBox(width: 10),
                Text(_range(t, _day(window['opens']), _day(window['closes'])), style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
              ]),
            ),
        ],
        if (conditions.isNotEmpty) _Details(title: t('Conditions to apply'), items: conditions),
        if (documents.isNotEmpty) _Details(title: t('Required documents'), items: documents),
        if (fee.isNotEmpty) _Details(title: '${source['kind']}' == 'SCHOLARSHIP' ? t('Amount and benefits') : t('Application fee'), items: [fee]),
        const Divider(height: 18),
        Row(children: [
          Expanded(
            child: Wrap(spacing: 12, runSpacing: 2, children: [
              if (year.isNotEmpty) Text(t('Academic year {year}', {'year': year}), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
              if (changed != null) Text(t('Last update {date}', {'date': t.date(changed)}), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
            ]),
          ),
          if (url.isNotEmpty)
            InkWell(
              onTap: () => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  Text(t('Official call'), style: const TextStyle(color: AppColors.link, fontWeight: FontWeight.w600, fontSize: 12.5)),
                  const SizedBox(width: 4),
                  const Icon(Icons.open_in_new_rounded, size: 14, color: AppColors.link),
                ]),
              ),
            ),
        ]),
      ]),
    );
  }

  static String _range(Tr t, DateTime? opens, DateTime? closes) {
    if (opens != null && closes != null) return '${t.date(opens)} – ${t.date(closes)}';
    if (closes != null) return t('by {date}', {'date': t.date(closes)});
    if (opens != null) return t('from {date}', {'date': t.date(opens)});
    return '–';
  }
}

class _Details extends StatelessWidget {
  const _Details({required this.title, required this.items});
  final String title;
  final List<String> items;

  @override
  Widget build(BuildContext context) => Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          tilePadding: EdgeInsets.zero,
          childrenPadding: const EdgeInsets.only(bottom: 8),
          dense: true,
          title: Text(items.length > 1 ? '$title  ${items.length}' : title, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
          children: [
            for (final item in items)
              Padding(
                padding: const EdgeInsetsDirectional.only(start: 2, bottom: 6),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Text('•  ', style: TextStyle(color: AppColors.muted)),
                  Expanded(child: Text(item, style: const TextStyle(fontSize: 13, height: 1.45))),
                ]),
              ),
          ],
        ),
      );
}
