import 'package:material_ui/material_ui.dart';

import '../app_state.dart';
import '../i18n.dart';
import '../theme.dart';
import '../widgets.dart';
import 'common/profile_screen.dart';

/// Language, profile, sign out and (for students) Delete account, opened from the avatar in the top bar.
Future<void> showAccountSheet(BuildContext context) {
  final outer = context;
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
                  trailing: LanguageSwitch(arabic: arabic, onChanged: () => Navigator.pop(context)),
                ),
                const Divider(),
                ListTile(
                  leading: const IconTile(Icons.person_outline_rounded, size: 34),
                  title: Text(t('Profile')),
                  trailing: const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
                  onTap: () {
                    final navigator = Navigator.of(context);
                    navigator.pop();
                    navigator.push(MaterialPageRoute(builder: (_) => const ProfileScreen()));
                  },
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
            // Google Play requires apps where people can sign up to let them delete their account in the app.
            if (appState.role == 'student')
              TextButton(
                style: TextButton.styleFrom(foregroundColor: AppColors.muted),
                onPressed: () {
                  Navigator.pop(context);
                  _deleteAccount(outer);
                },
                child: Text(t('Delete account')),
              ),
          ]),
        ),
      );
    },
  );
}

Future<void> _deleteAccount(BuildContext context) async {
  final t = tr(context);
  final confirmed = await confirmAction(
    context,
    title: t('Delete your account?'),
    message: t('Your applications, documents, messages and calls will be deleted. This cannot be undone.'),
    confirm: t('Delete my account'),
    destructive: true,
  );
  if (!confirmed) return;
  try {
    await appState.api.delete('/api/profile');
  } catch (error) {
    if (context.mounted) showMessage(context, errorText(context, error));
    return;
  }
  await appState.signOut();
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
