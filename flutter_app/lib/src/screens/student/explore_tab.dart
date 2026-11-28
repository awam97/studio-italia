import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../theme.dart';
import '../../widgets.dart';
import '../portal_page.dart';

/// Search Italian universities and programmes (the portal's /api/search); a result opens its full profile.
class ExploreTab extends StatefulWidget {
  const ExploreTab({super.key});

  @override
  State<ExploreTab> createState() => _ExploreTabState();
}

class _ExploreTabState extends State<ExploreTab> {
  final _query = TextEditingController();
  Timer? _debounce;
  List<Map<String, dynamic>> _results = const [];
  bool _searching = false;
  String _last = '';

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

  Future<void> _search(String value) async {
    if (value == _last) return;
    _last = value;
    if (value.length < 2) {
      setState(() => _results = const []);
      return;
    }
    setState(() => _searching = true);
    try {
      final data = await appState.api.get('/api/search?q=${Uri.encodeQueryComponent(value)}') as Map<String, dynamic>;
      if (!mounted || value != _last) return;
      setState(() => _results = (data['results'] as List? ?? const []).whereType<Map<String, dynamic>>().where((item) => item['kind'] == 'university' || item['kind'] == 'programme').toList());
    } catch (error) {
      if (mounted) showMessage(context, errorText(context, error));
    }
    if (mounted) setState(() => _searching = false);
  }

  void _open(String href, [String title = '']) => PortalPage.open(context, href, title: title);

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Scaffold(
      body: SafeArea(
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 8),
            child: TextField(
              controller: _query,
              onChanged: _changed,
              textInputAction: TextInputAction.search,
              decoration: InputDecoration(
                hintText: t('Search universities and programmes'),
                prefixIcon: const Icon(Icons.search_rounded, color: AppColors.muted),
                suffixIcon: _searching ? const Padding(padding: EdgeInsets.all(14), child: SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.orange))) : null,
              ),
            ),
          ),
          Expanded(
            child: _results.isEmpty
                ? ListView(padding: const EdgeInsets.all(16), children: [
                    AppCard(
                      onTap: () => _open('/student/destinations', t('Universities')),
                      child: Row(children: [
                        const IconTile(Icons.map_outlined, background: AppColors.orangeSoft, color: AppColors.orangeInk),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(t('All Italian universities'), style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15)),
                            Text(t('Map, regions and every programme'), style: const TextStyle(color: AppColors.muted, fontSize: 13)),
                          ]),
                        ),
                        const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
                      ]),
                    ),
                    if (_last.length >= 2 && !_searching)
                      Padding(padding: const EdgeInsets.all(24), child: Text(t('No results for "{query}"', {'query': _last}), textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted))),
                  ])
                : ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                    itemCount: _results.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (context, index) {
                      final item = _results[index];
                      final programme = item['kind'] == 'programme';
                      return AppCard(
                        padding: const EdgeInsets.all(14),
                        onTap: () => _open('${item['href']}', '${item['title']}'),
                        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          IconTile(programme ? Icons.menu_book_rounded : Icons.account_balance_outlined,
                              background: programme ? AppColors.blueSoft : AppColors.orangeSoft, color: programme ? AppColors.link : AppColors.orangeInk),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text('${item['title']}', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15, height: 1.3)),
                              const SizedBox(height: 3),
                              Text('${item['detail']}', style: const TextStyle(color: AppColors.muted, fontSize: 13)),
                            ]),
                          ),
                        ]),
                      );
                    },
                  ),
          ),
        ]),
      ),
    );
  }
}
