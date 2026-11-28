import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../app_state.dart';
import '../i18n.dart';
import '../theme.dart';
import '../widgets.dart';

/// Language, profile and sign out, opened from the avatar in the top bar.
Future<void> showAccountSheet(BuildContext context) {
  return showModalBottomSheet(
    context: context,
    builder: (context) {
      final t = tr(context);
      final arabic = appState.locale.isArabic;
      return SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(t('Account'), style: display(context, 20)),
            const SizedBox(height: 12),
            AppCard(
              padding: EdgeInsets.zero,
              child: Column(children: [
                ListTile(
                  leading: const IconTile(Icons.language_rounded, background: AppColors.blueSoft, color: AppColors.link, size: 34),
                  title: Text(t('Language')),
                  trailing: SegmentedButton<String>(
                    showSelectedIcon: false,
                    style: SegmentedButton.styleFrom(visualDensity: VisualDensity.compact, selectedBackgroundColor: AppColors.navy, selectedForegroundColor: Colors.white),
                    segments: const [
                      ButtonSegment(value: 'en', label: Text('EN', style: TextStyle(fontFamily: textFont))),
                      ButtonSegment(value: 'ar', label: Text('ع', style: TextStyle(fontFamily: arabicFont))),
                    ],
                    selected: {arabic ? 'ar' : 'en'},
                    onSelectionChanged: (value) {
                      Navigator.pop(context);
                      appState.setLocale(value.first);
                    },
                  ),
                ),
                const Divider(),
                ListTile(
                  leading: const IconTile(Icons.person_outline_rounded, size: 34),
                  title: Text(t('Profile')),
                  trailing: Icon(Icons.open_in_new_rounded, size: 18, color: AppColors.muted),
                  onTap: () => launchUrl(appState.api.portalUrl('/profile'), mode: LaunchMode.externalApplication),
                ),
              ]),
            ),
            const SizedBox(height: 12),
            OutlinedButton(
              style: OutlinedButton.styleFrom(foregroundColor: AppColors.red),
              onPressed: () {
                Navigator.pop(context);
                appState.signOut();
              },
              child: Text(t('Sign out')),
            ),
          ]),
        ),
      );
    },
  );
}

Future<void> showNotificationsSheet(BuildContext context) {
  return showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    builder: (context) {
      final t = tr(context);
      return DraggableScrollableSheet(
        expand: false,
        initialChildSize: .6,
        maxChildSize: .92,
        builder: (context, controller) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 8), child: Text(t('Notifications'), style: display(context, 20))),
          Expanded(
            child: Loader<List<Map<String, dynamic>>>(
              load: () async {
                final data = await appState.api.get('/api/notifications') as Map<String, dynamic>;
                return (data['notifications'] as List? ?? const []).whereType<Map<String, dynamic>>().toList();
              },
              builder: (context, items, _) => items.isEmpty
                  ? ListView(controller: controller, children: [
                      Padding(padding: const EdgeInsets.all(32), child: Text(t('No notifications yet.'), textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted))),
                    ])
                  : ListView.separated(
                      controller: controller,
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                      itemCount: items.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 8),
                      itemBuilder: (context, index) {
                        final item = items[index];
                        final unread = item['read'] != true;
                        return AppCard(
                          padding: const EdgeInsets.all(14),
                          borderColor: unread ? const Color(0xFFF2C4A2) : AppColors.line,
                          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Padding(
                              padding: const EdgeInsets.only(top: 5),
                              child: Container(width: 8, height: 8, decoration: BoxDecoration(shape: BoxShape.circle, color: unread ? AppColors.orange : Colors.transparent)),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                Text(t.server(item['title'] as String?), style: const TextStyle(fontWeight: FontWeight.w600)),
                                const SizedBox(height: 2),
                                Text(t.server(item['message'] as String?), style: const TextStyle(color: AppColors.muted, fontSize: 13, height: 1.4)),
                              ]),
                            ),
                          ]),
                        );
                      },
                    ),
            ),
          ),
        ]),
      );
    },
  );
}
