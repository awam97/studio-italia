import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../theme.dart';
import '../../widgets.dart';
import 'universities.dart';

/// Search Italian universities (the portal's /api/search) and every programme (/api/programmes/search, which matches
/// each word of the query, English or Italian, best match first, 20 at a time). Students have it as a tab; advisors
/// open it from Today or More, so it shows a back button there.
class ExploreTab extends StatefulWidget {
  const ExploreTab({super.key});

  static Future<void> open(BuildContext context) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const ExploreTab()));

  @override
  State<ExploreTab> createState() => _ExploreTabState();
}

class _ExploreTabState extends State<ExploreTab> {
  final _query = TextEditingController();
  Timer? _debounce;
  List<Map<String, dynamic>> _universities = const [];
  List<Map<String, dynamic>> _programmes = const [];
  int _total = 0;
  int _page = 1;
  int _pages = 1;
  String? _level;
  bool _englishOnly = false;
  bool _searching = false;
  bool _loadingMore = false;
  String _last = '';
  int _request = 0;

  @override
  void dispose() {
    _debounce?.cancel();
    _query.dispose();
    super.dispose();
  }

  void _changed(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 350), () => _search(value.trim()));
  }

  String _programmePath(String query, int page) => '/api/programmes/search?q=${Uri.encodeQueryComponent(query)}&page=$page'
      '${_level == null ? '' : '&level=$_level'}${_englishOnly ? '&language=EN' : ''}';

  Future<void> _search(String value, {bool force = false}) async {
    if (value == _last && !force) return;
    _last = value;
    final request = ++_request;
    if (value.length < 2) {
      setState(() {
        _universities = const [];
        _programmes = const [];
        _total = 0;
        _searching = false;
      });
      return;
    }
    setState(() => _searching = true);
    try {
      final results = await Future.wait([
        appState.api.get('/api/search?q=${Uri.encodeQueryComponent(value)}'),
        appState.api.get(_programmePath(value, 1)),
      ]);
      if (!mounted || request != _request) return;
      final programmes = results[1] as Map<String, dynamic>;
      setState(() {
        _universities = ((results[0] as Map<String, dynamic>)['results'] as List? ?? const []).whereType<Map<String, dynamic>>().where((item) => item['kind'] == 'university').toList();
        _programmes = (programmes['items'] as List? ?? const []).whereType<Map<String, dynamic>>().toList();
        _total = (programmes['total'] as num? ?? 0).toInt();
        _page = 1;
        _pages = (programmes['pages'] as num? ?? 1).toInt();
      });
    } catch (error) {
      if (mounted && request == _request) showMessage(context, errorText(context, error));
    }
    if (mounted && request == _request) setState(() => _searching = false);
  }

  Future<void> _more() async {
    if (_loadingMore || _page >= _pages) return;
    final request = _request;
    setState(() => _loadingMore = true);
    try {
      final data = await appState.api.get(_programmePath(_last, _page + 1)) as Map<String, dynamic>;
      if (!mounted || request != _request) return;
      setState(() {
        _programmes = [..._programmes, ...(data['items'] as List? ?? const []).whereType<Map<String, dynamic>>()];
        _page = (data['page'] as num? ?? _page + 1).toInt();
      });
    } catch (error) {
      if (mounted) showMessage(context, errorText(context, error));
    }
    if (mounted) setState(() => _loadingMore = false);
  }

  void _setFilter({String? level, bool? englishOnly}) {
    setState(() {
      _level = level;
      if (englishOnly != null) _englishOnly = englishOnly;
    });
    _search(_last, force: true);
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final pushed = ModalRoute.of(context)?.canPop ?? false;
    final hasQuery = _last.length >= 2;
    final field = TextField(
      controller: _query,
      onChanged: _changed,
      autofocus: pushed,
      textInputAction: TextInputAction.search,
      onSubmitted: (value) => _search(value.trim()),
      decoration: InputDecoration(
        hintText: t('Search universities and programmes'),
        prefixIcon: const Icon(Icons.search_rounded, color: AppColors.muted),
        suffixIcon: _searching
            ? const Padding(padding: EdgeInsets.all(14), child: SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.orange)))
            : _query.text.isEmpty
                ? null
                : IconButton(
                    tooltip: t('Clear'),
                    icon: const Icon(Icons.close_rounded, color: AppColors.muted),
                    onPressed: () {
                      _query.clear();
                      _search('');
                    },
                  ),
      ),
    );
    final children = <Widget>[];
    if (!hasQuery) {
      children.add(AppCard(
        onTap: () => UniversitiesScreen.open(context),
        child: Row(children: [
          const IconTile(Icons.map_outlined, background: AppColors.orangeSoft, color: AppColors.orangeInk),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(t('All Italian universities'), style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15)),
              Text(t('Regions, programmes and scholarships'), style: const TextStyle(color: AppColors.muted, fontSize: 13)),
            ]),
          ),
          const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
        ]),
      ));
    } else {
      children.add(SizedBox(
        height: 38,
        child: ListView(scrollDirection: Axis.horizontal, children: [
          FilterPill(label: t('All'), selected: _level == null, onTap: () => _setFilter(level: null)),
          for (final level in levelShort.keys) FilterPill(label: t(levelShort[level]!), selected: _level == level, onTap: () => _setFilter(level: _level == level ? null : level)),
          FilterPill(label: t('Taught in English'), selected: _englishOnly, onTap: () => _setFilter(level: _level, englishOnly: !_englishOnly)),
        ]),
      ));
      children.add(const SizedBox(height: 12));
      if (_universities.isNotEmpty) {
        children.add(SectionTitle(t('Universities')));
        for (final item in _universities) {
          children.add(Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: _ResultCard(
              icon: Icons.account_balance_outlined,
              tone: Tone.orange,
              title: '${item['title']}',
              detail: '${item['detail']}',
              onTap: () => UniversityScreen.openHref(context, '${item['href']}', name: '${item['title']}'),
            ),
          ));
        }
        children.add(const SizedBox(height: 8));
      }
      if (_programmes.isNotEmpty) {
        children.add(SectionTitle(t('Programmes'), trailing: Text('$_total', style: const TextStyle(color: AppColors.muted))));
        for (final item in _programmes) {
          final english = '${item['nameEn'] ?? ''}';
          final name = '${item['name']}';
          final title = !appState.locale.isArabic && english.isNotEmpty ? english : name;
          children.add(Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: _ResultCard(
              icon: Icons.menu_book_rounded,
              tone: Tone.blue,
              title: title,
              subtitle: title == name || english.isEmpty ? null : name,
              detail: [item['university'], ((item['cities'] as List?) ?? const []).join(', ')].where((part) => '$part'.isNotEmpty).join(' · '),
              chip: t(levelShort['${item['level']}'] ?? ''),
              english: item['language'] != 'IT',
              onTap: () => UniversityScreen.open(context, '${item['slug']}', name: '${item['university']}', programmeId: '${item['id']}'),
            ),
          ));
        }
        if (_page < _pages) {
          children.add(Padding(
            padding: const EdgeInsets.only(top: 4),
            child: OutlinedButton(
              onPressed: _loadingMore ? null : _more,
              child: _loadingMore
                  ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.orange))
                  : Text(t('Show more ({count} left)', {'count': _total - _programmes.length})),
            ),
          ));
        }
      }
      if (_universities.isEmpty && _programmes.isEmpty && !_searching) {
        children.add(Padding(
          padding: const EdgeInsets.all(24),
          child: Text(t('No results for "{query}"', {'query': _last}), textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted)),
        ));
      }
    }
    final body = Column(children: [
      Padding(padding: EdgeInsets.fromLTRB(16, pushed ? 4 : 10, 16, 8), child: field),
      Expanded(child: ListView(keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag, padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: children)),
    ]);
    return Scaffold(
      appBar: pushed ? AppBar(title: Text(t('Explore universities'))) : null,
      body: pushed ? body : SafeArea(child: body),
    );
  }
}

class _ResultCard extends StatelessWidget {
  const _ResultCard({required this.icon, required this.tone, required this.title, required this.detail, required this.onTap, this.subtitle, this.chip, this.english = false});
  final IconData icon;
  final Tone tone;
  final String title;
  final String? subtitle;
  final String detail;
  final String? chip;
  final bool english;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final blue = tone == Tone.blue;
    return AppCard(
      padding: const EdgeInsets.all(14),
      onTap: onTap,
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        IconTile(icon, background: blue ? AppColors.blueSoft : AppColors.orangeSoft, color: blue ? AppColors.link : AppColors.orangeInk),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15, height: 1.3)),
            if (subtitle != null) Text(subtitle!, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(color: AppColors.muted2, fontSize: 12.5)),
            const SizedBox(height: 3),
            Text(detail, style: const TextStyle(color: AppColors.muted, fontSize: 13)),
            if (chip != null && chip!.isNotEmpty) ...[
              const SizedBox(height: 6),
              Wrap(spacing: 6, runSpacing: 4, children: [
                StatusChip(chip!),
                if (english) StatusChip(t('English'), tone: Tone.green),
              ]),
            ],
          ]),
        ),
      ]),
    );
  }
}
