import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../theme.dart';
import '../../widgets.dart';
import 'official_calls.dart';

const levelShort = {'BACHELOR': "Bachelor's", 'MASTER': "Master's", 'SINGLE_CYCLE': 'Single-cycle'};

String _languageLabel(String language) => switch (language) {
      'EN' => 'Taught in English',
      'IT' => 'Taught in Italian',
      _ => 'Italian and English',
    };

(String, Tone) _accessLabel(String access) => switch (access) {
      'TEST' => ('Admission test', Tone.blue),
      'LIMITED' => ('Limited places', Tone.orange),
      _ => ('Open access', Tone.green),
    };

/// Every Italian university, with a search box and region filter (the portal's /student/destinations).
class UniversitiesScreen extends StatefulWidget {
  const UniversitiesScreen({super.key});

  static Future<void> open(BuildContext context) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const UniversitiesScreen()));

  @override
  State<UniversitiesScreen> createState() => _UniversitiesScreenState();
}

class _UniversitiesScreenState extends State<UniversitiesScreen> {
  String _query = '';
  String? _region;

  static String _plain(String value) {
    const from = 'àáâäèéêëìíîïòóôöùúûü';
    const to = 'aaaaeeeeiiiioooouuuu';
    final lower = value.toLowerCase();
    final buffer = StringBuffer();
    for (final char in lower.split('')) {
      final index = from.indexOf(char);
      buffer.write(index >= 0 ? to[index] : char);
    }
    return buffer.toString();
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Scaffold(
      appBar: AppBar(title: Text(t('Universities'))),
      body: Loader<List<Map<String, dynamic>>>(
        load: () async => (((await appState.api.get('/api/universities')) as Map<String, dynamic>)['universities'] as List).whereType<Map<String, dynamic>>().toList(),
        builder: (context, universities, _) {
          final regions = universities.map((item) => '${item['region']}').where((item) => item.isNotEmpty).toSet().toList()..sort();
          final query = _plain(_query.trim());
          final shown = universities.where((item) {
            if (_region != null && item['region'] != _region) return false;
            if (query.isEmpty) return true;
            return _plain('${item['name']} ${item['city']}').contains(query);
          }).toList()
            ..sort((a, b) => ((b['programmes'] as num?) ?? 0).compareTo((a['programmes'] as num?) ?? 0));
          return ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 32), children: [
            Text(t('{count} universities', {'count': universities.length}), style: const TextStyle(color: AppColors.muted, fontSize: 13)),
            const SizedBox(height: 10),
            TextField(
              onChanged: (value) => setState(() => _query = value),
              textInputAction: TextInputAction.search,
              decoration: InputDecoration(hintText: t('Search universities'), prefixIcon: const Icon(Icons.search_rounded, color: AppColors.muted)),
            ),
            const SizedBox(height: 10),
            SizedBox(
              height: 38,
              child: ListView(scrollDirection: Axis.horizontal, children: [
                FilterPill(label: t('All regions'), selected: _region == null, onTap: () => setState(() => _region = null)),
                for (final region in regions) FilterPill(label: region, selected: _region == region, onTap: () => setState(() => _region = region)),
              ]),
            ),
            const SizedBox(height: 12),
            if (shown.isEmpty) EmptyState(icon: Icons.search_off_rounded, title: t('No universities match your search'))
            else
              AppCard(
                padding: EdgeInsets.zero,
                child: Column(children: [
                  for (var i = 0; i < shown.length; i++) ...[
                    if (i > 0) const Divider(),
                    _UniversityRow(university: shown[i]),
                  ],
                ]),
              ),
          ]);
        },
      ),
    );
  }
}

/// A rounded chip used for filters (regions, levels, phases).
class FilterPill extends StatelessWidget {
  const FilterPill({super.key, required this.label, required this.selected, required this.onTap, this.count});
  final String label;
  final bool selected;
  final VoidCallback onTap;
  final int? count;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsetsDirectional.only(end: 8),
        child: Material(
          color: selected ? AppColors.navy : Colors.white,
          shape: StadiumBorder(side: BorderSide(color: selected ? AppColors.navy : AppColors.line2)),
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                Text(label, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: selected ? Colors.white : AppColors.ink)),
                if (count != null && count! > 0) ...[
                  const SizedBox(width: 6),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                    decoration: BoxDecoration(color: selected ? const Color(0x33FFFFFF) : AppColors.orangeSoft, borderRadius: BorderRadius.circular(99)),
                    child: Text('$count', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: selected ? Colors.white : AppColors.orangeText)),
                  ),
                ],
              ]),
            ),
          ),
        ),
      );
}

class _UniversityRow extends StatelessWidget {
  const _UniversityRow({required this.university});
  final Map<String, dynamic> university;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final programmes = (university['programmes'] as num?)?.toInt() ?? 0;
    final english = (university['english'] as num?)?.toInt() ?? 0;
    return InkWell(
      onTap: () => UniversityScreen.open(context, '${university['slug']}', name: '${university['name']}'),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(children: [
          const IconTile(Icons.account_balance_outlined, background: AppColors.orangeSoft, color: AppColors.orangeInk, size: 38),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('${university['name']}', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14, height: 1.3)),
              Text('${university['city']} · ${university['region']}', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
              const SizedBox(height: 5),
              Wrap(spacing: 6, runSpacing: 4, children: [
                StatusChip(t(university['type'] == 'PRIVATE' ? 'Private' : 'Public')),
                if (programmes > 0) StatusChip(t('{count} programmes', {'count': programmes})),
                if (english > 0) StatusChip(t('{count} in English', {'count': english}), tone: Tone.green),
              ]),
            ]),
          ),
          const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
        ]),
      ),
    );
  }
}

/// One university: key numbers, programmes, scholarships and student housing.
class UniversityScreen extends StatefulWidget {
  const UniversityScreen({super.key, required this.slug, this.name = '', this.programmeId});
  final String slug;
  final String name;
  final String? programmeId;

  static Future<void> open(BuildContext context, String slug, {String name = '', String? programmeId}) =>
      Navigator.of(context).push(MaterialPageRoute(builder: (_) => UniversityScreen(slug: slug, name: name, programmeId: programmeId)));

  /// Opens a search result link, such as `/student/destinations/<slug>?programme=<id>`.
  static Future<void> openHref(BuildContext context, String href, {String name = ''}) {
    final uri = Uri.parse(href);
    final slug = uri.pathSegments.isEmpty ? '' : uri.pathSegments.last;
    return open(context, slug, name: name, programmeId: uri.queryParameters['programme']);
  }

  @override
  State<UniversityScreen> createState() => _UniversityScreenState();
}

class _UniversityScreenState extends State<UniversityScreen> {
  int _tab = 0;
  String? _level;
  bool _englishOnly = false;
  bool _openedProgramme = false;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Scaffold(
      body: Loader<Map<String, dynamic>>(
        load: () async => await appState.api.get('/api/universities/${Uri.encodeComponent(widget.slug)}') as Map<String, dynamic>,
        builder: (context, data, _) {
          final university = data['university'] as Map<String, dynamic>? ?? const {};
          final facts = data['facts'] as Map<String, dynamic>? ?? const {};
          final programmes = (data['programmes'] as List? ?? const []).whereType<Map<String, dynamic>>().toList();
          final labels = (data['programmeLabels'] as Map<String, dynamic>? ?? const {});
          final housing = (data['housing'] as List? ?? const []).whereType<Map<String, dynamic>>().toList();
          final dsu = facts['dsu'] as Map<String, dynamic>?;
          final fees = facts['fees'] as Map<String, dynamic>?;
          final official = data['officialCalls'] as Map<String, dynamic>? ?? const {};
          List<Map<String, dynamic>> calls(String key) => (official[key] as List? ?? const []).whereType<Map<String, dynamic>>().toList();
          final programmeCalls = data['programmeCalls'] as Map<String, dynamic>? ?? const {};
          // A programme's own call (from its school or department) first; otherwise the university's generic call for its level.
          List<Map<String, dynamic>> callsFor(Map<String, dynamic> programme) => switch (programmeCalls['${programme['id']}']) {
                final Map<String, dynamic> own => [own],
                _ => callsForLevel(calls('admissions'), '${programme['level']}'),
              };
          if (!_openedProgramme && widget.programmeId != null) {
            _openedProgramme = true;
            final match = programmes.where((item) => item['id'] == widget.programmeId).firstOrNull;
            if (match != null) {
              WidgetsBinding.instance.addPostFrameCallback((_) {
                if (mounted) _showProgramme(context, university, match, '${labels[match['id']] ?? match['name']}', callsFor(match));
              });
            }
          }
          final shown = programmes.where((item) => (_level == null || item['level'] == _level) && (!_englishOnly || '${item['language']}'.contains('EN'))).toList();
          final beds = housing.fold<int>(0, (sum, item) => sum + ((item['dsuBeds'] as num?)?.toInt() ?? 0) + ((item['collegeBeds'] as num?)?.toInt() ?? 0));
          return CustomScrollView(slivers: [
            SliverAppBar(
              pinned: true,
              backgroundColor: AppColors.navy,
              foregroundColor: Colors.white,
              title: Text(t('Universities'), style: const TextStyle(color: Colors.white)),
            ),
            SliverToBoxAdapter(
              child: Container(
                color: AppColors.navy,
                padding: const EdgeInsets.fromLTRB(20, 0, 20, 22),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  StatusChip(t(university['type'] == 'PRIVATE' ? 'Private' : 'Public'), tone: Tone.blue),
                  const SizedBox(height: 8),
                  Text('${university['name'] ?? widget.name}', style: display(context, 26, color: Colors.white)),
                  const SizedBox(height: 6),
                  Row(children: [
                    const Icon(Icons.place_outlined, size: 16, color: AppColors.navyMuted),
                    const SizedBox(width: 4),
                    Text('${university['city']} · ${university['region']}', style: const TextStyle(color: AppColors.navyMuted, fontSize: 13)),
                  ]),
                ]),
              ),
            ),
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
              sliver: SliverList.list(children: [
                Row(children: [
                  Expanded(child: StatTile(value: _compact(facts['enrolled']), label: t('Enrolled'))),
                  const SizedBox(width: 8),
                  Expanded(child: StatTile(value: fees?['averagePaid'] == null ? '–' : t.money(((fees!['averagePaid'] as num) * 100).round()).replaceAll('.00', ''), label: t('Average fees'))),
                  const SizedBox(width: 8),
                  Expanded(child: StatTile(value: _compact(dsu?['awarded']), label: t('Scholarships'))),
                ]),
                const SizedBox(height: 14),
                Segments(
                  labels: [t('Programmes'), t('Scholarships'), t('Housing')],
                  selected: _tab,
                  onChanged: (value) => setState(() => _tab = value),
                ),
                const SizedBox(height: 12),
                if (_tab == 0) ...[
                  SizedBox(
                    height: 38,
                    child: ListView(scrollDirection: Axis.horizontal, children: [
                      FilterPill(label: t('All'), selected: _level == null, onTap: () => setState(() => _level = null)),
                      for (final level in ['BACHELOR', 'MASTER', 'SINGLE_CYCLE'])
                        if (programmes.any((item) => item['level'] == level)) FilterPill(label: t(levelShort[level]!), selected: _level == level, onTap: () => setState(() => _level = level)),
                      FilterPill(label: t('Taught in English'), selected: _englishOnly, onTap: () => setState(() => _englishOnly = !_englishOnly)),
                    ]),
                  ),
                  const SizedBox(height: 10),
                  if (shown.isEmpty)
                    EmptyState(icon: Icons.menu_book_outlined, title: t('No programmes match these filters'))
                  else
                    AppCard(
                      padding: EdgeInsets.zero,
                      child: Column(children: [
                        for (var i = 0; i < shown.length; i++) ...[
                          if (i > 0) const Divider(),
                          _ProgrammeRow(
                            programme: shown[i],
                            onTap: () => _showProgramme(context, university, shown[i], '${labels[shown[i]['id']] ?? shown[i]['name']}', callsFor(shown[i])),
                          ),
                        ],
                      ]),
                    ),
                ],
                if (_tab == 1) ...[
                  _Scholarships(dsu: dsu, fees: fees, aid: facts['universityAid'] as Map<String, dynamic>?),
                  const SizedBox(height: 16),
                  SectionTitle(t('Scholarship calls and deadlines')),
                  OfficialCallsList(views: calls('scholarships'), emptyText: t('No scholarship calls have been collected for this university yet.')),
                ],
                if (_tab == 2)
                  housing.isEmpty
                      ? EmptyState(icon: Icons.bed_outlined, title: t('No housing data for this university'))
                      : AppCard(
                          padding: EdgeInsets.zero,
                          child: Column(children: [
                            Padding(
                              padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
                              child: Row(children: [
                                Expanded(child: Text(t('Student beds'), style: const TextStyle(fontWeight: FontWeight.w600))),
                                Text('$beds', style: displayNumber(18)),
                              ]),
                            ),
                            for (final place in housing) ...[
                              const Divider(),
                              ListTile(
                                leading: const IconTile(Icons.bed_outlined, size: 34),
                                title: Text('${place['city']}'),
                                trailing: Text('${((place['dsuBeds'] as num?)?.toInt() ?? 0) + ((place['collegeBeds'] as num?)?.toInt() ?? 0)}', style: const TextStyle(fontWeight: FontWeight.w600)),
                              ),
                            ],
                          ]),
                        ),
              ]),
            ),
          ]);
        },
      ),
    );
  }

  static String _compact(dynamic value) {
    if (value is! num) return '–';
    if (value >= 1000) return '${(value / 1000).toStringAsFixed(value >= 10000 ? 0 : 1)}k';
    return '${value.toInt()}';
  }

  void _showProgramme(BuildContext context, Map<String, dynamic> university, Map<String, dynamic> programme, String label, List<Map<String, dynamic>> calls) {
    final t = tr(context);
    final name = '${programme['nameEn'] ?? programme['name']}';
    final (access, accessTone) = _accessLabel('${programme['access']}');
    final url = '${programme['url'] ?? ''}';
    showFormSheet<void>(
      context,
      title: name,
      builder: (sheet) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('${university['name']}', style: const TextStyle(color: AppColors.muted)),
        const SizedBox(height: 10),
        Wrap(spacing: 6, runSpacing: 6, children: [
          StatusChip(t(levelShort['${programme['level']}'] ?? '')),
          StatusChip(t(_languageLabel('${programme['language']}')), tone: Tone.green),
          StatusChip(t(access), tone: accessTone),
        ]),
        const SizedBox(height: 10),
        _InfoRow(icon: Icons.schedule_rounded, label: t('Length'), value: t('{count} years', {'count': programme['years'] ?? '–'})),
        _InfoRow(icon: Icons.place_outlined, label: t('City'), value: ((programme['cities'] as List?) ?? const []).join(', ')),
        if ('${programme['field'] ?? ''}'.isNotEmpty) _InfoRow(icon: Icons.category_outlined, label: t('Field'), value: '${programme['field']}'),
        if (url.isNotEmpty)
          _InfoRow(
            icon: Icons.language_rounded,
            label: t('Official page'),
            value: Uri.tryParse(url)?.host.replaceFirst('www.', '') ?? url,
            onTap: () => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication),
          ),
        if (calls.isNotEmpty) ...[
          const SizedBox(height: 18),
          SectionTitle(t('Admission calls and deadlines')),
          OfficialCallsList(views: calls, emptyText: ''),
        ],
        const SizedBox(height: 16),
      ]),
    );
  }
}

class _ProgrammeRow extends StatelessWidget {
  const _ProgrammeRow({required this.programme, required this.onTap});
  final Map<String, dynamic> programme;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final (access, tone) = _accessLabel('${programme['access']}');
    final details = [t(levelShort['${programme['level']}'] ?? ''), if (programme['years'] != null) t('{count} years', {'count': programme['years']}), t(_languageLabel('${programme['language']}'))];
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const IconTile(Icons.school_outlined, background: AppColors.blueSoft, color: AppColors.link, size: 34),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('${programme['nameEn'] ?? programme['name']}', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14, height: 1.3)),
              const SizedBox(height: 2),
              Text(details.join(' · '), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
            ]),
          ),
          const SizedBox(width: 8),
          StatusChip(t(access), tone: tone),
        ]),
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.icon, required this.label, required this.value, this.onTap});
  final IconData icon;
  final String label;
  final String value;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Row(children: [
            IconTile(icon, size: 34),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(label, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                Text(value, style: TextStyle(fontWeight: FontWeight.w600, color: onTap == null ? AppColors.ink : AppColors.link)),
              ]),
            ),
            if (onTap != null) const Icon(Icons.open_in_new_rounded, size: 16, color: AppColors.muted),
          ]),
        ),
      );
}

class _Scholarships extends StatelessWidget {
  const _Scholarships({this.dsu, this.fees, this.aid});
  final Map<String, dynamic>? dsu;
  final Map<String, dynamic>? fees;
  final Map<String, dynamic>? aid;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    if (dsu == null && aid == null) return EmptyState(icon: Icons.savings_outlined, title: t('No scholarship data for this university'));
    String n(dynamic value) => value is num ? '${value.toInt()}' : '–';
    final rows = <(String, String)>[
      if (dsu != null) ...[
        (t('Regional scholarships awarded'), n(dsu!['awarded'])),
        (t('Awarded to non-EU students'), n(dsu!['awardedNonEu'])),
        (t('Average scholarship'), dsu!['averageScholarship'] is num ? t.money(((dsu!['averageScholarship'] as num) * 100).round()).replaceAll('.00', '') : '–'),
        (t('Applications'), n(dsu!['applications'])),
      ],
      if (aid?['scholarships'] != null) (t('University scholarships'), n(aid!['scholarships'])),
      if (fees?['noTaxAreaStudents'] != null) (t('Students paying no fees'), n(fees!['noTaxAreaStudents'])),
    ];
    return AppCard(
      padding: EdgeInsets.zero,
      child: Column(children: [
        for (var i = 0; i < rows.length; i++) ...[
          if (i > 0) const Divider(),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
            child: Row(children: [
              Expanded(child: Text(rows[i].$1, style: const TextStyle(color: AppColors.muted2))),
              Text(rows[i].$2, style: const TextStyle(fontWeight: FontWeight.w700)),
            ]),
          ),
        ],
        if (dsu?['agency'] != null) ...[
          const Divider(),
          Padding(padding: const EdgeInsets.all(14), child: Text('${dsu!['agency']}', style: const TextStyle(color: AppColors.muted, fontSize: 12))),
        ],
      ]),
    );
  }
}

