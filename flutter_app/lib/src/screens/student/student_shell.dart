import 'package:material_ui/material_ui.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../push.dart';
import '../../theme.dart';
import '../../widgets.dart';
import '../account_sheet.dart';
import 'documents_tab.dart';
import 'explore_tab.dart';
import 'home_tab.dart';
import 'journey_tab.dart';
import 'messages_tab.dart';
import 'student_store.dart';
import 'universities.dart';

class StudentShell extends StatefulWidget {
  const StudentShell({super.key});

  @override
  State<StudentShell> createState() => _StudentShellState();
}

class _StudentShellState extends State<StudentShell> with WidgetsBindingObserver {
  final store = StudentStore();
  int _tab = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    store.load();
    Push.received.addListener(_pushReceived);
    Push.opened.addListener(_pushOpened);
    _pushOpened();
    newApplicationCreated = (id) {
      store.switchApplication(id);
      goTo(0);
    };
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    Push.received.removeListener(_pushReceived);
    Push.opened.removeListener(_pushOpened);
    newApplicationCreated = null;
    store.dispose();
    super.dispose();
  }

  // Coming back from Stripe checkout or a Meet call: show the latest state.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) store.load();
  }

  void goTo(int tab) => setState(() => _tab = tab);

  void _pushReceived() => store.load();

  /// A tapped push notification opens the tab its item lives on.
  void _pushOpened() {
    final kind = Push.opened.value;
    if (kind == null) return;
    Push.opened.value = null;
    final tab = switch (kind) {
      'Message' => 4,
      'Document' => 3,
      'Appointment' => 0,
      'Application' => 1,
      'Payment' => 1,
      _ => null,
    };
    if (tab != null && mounted) goTo(tab);
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final toUpload = store.documentsToUpload.length;
        Widget body;
        if (store.overview == null) {
          body = store.loading
              ? const Center(child: CircularProgressIndicator(color: AppColors.orange))
              : _LoadError(message: store.error == null ? t('Something went wrong. Please try again.') : errorText(context, store.error!), onRetry: store.load);
        } else {
          body = IndexedStack(index: _tab, children: [
            HomeTab(store: store, goTo: goTo),
            JourneyTab(store: store),
            const ExploreTab(),
            DocumentsTab(store: store),
            MessagesTab(store: store),
          ]);
        }
        return Scaffold(
          body: body,
          bottomNavigationBar: NavigationBar(
            selectedIndex: _tab,
            onDestinationSelected: goTo,
            destinations: [
              NavigationDestination(icon: const Icon(Icons.home_outlined), selectedIcon: const Icon(Icons.home_rounded), label: t('Home')),
              NavigationDestination(icon: const Icon(Icons.route_outlined), selectedIcon: const Icon(Icons.route_rounded), label: t('Journey')),
              NavigationDestination(icon: const Icon(Icons.map_outlined), selectedIcon: const Icon(Icons.map_rounded), label: t('Explore')),
              NavigationDestination(
                icon: Badge(isLabelVisible: toUpload > 0, label: Text('$toUpload'), backgroundColor: AppColors.orange, textColor: AppColors.navy, child: const Icon(Icons.description_outlined)),
                selectedIcon: const Icon(Icons.description_rounded),
                label: t('Documents'),
              ),
              NavigationDestination(icon: const Icon(Icons.chat_bubble_outline_rounded), selectedIcon: const Icon(Icons.chat_bubble_rounded), label: t('Messages')),
            ],
          ),
        );
      },
    );
  }
}

class _LoadError extends StatelessWidget {
  const _LoadError({required this.message, required this.onRetry});
  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.cloud_off_rounded, size: 40, color: AppColors.muted),
            const SizedBox(height: 12),
            Text(message, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted)),
            const SizedBox(height: 16),
            OutlinedButton(style: OutlinedButton.styleFrom(minimumSize: const Size(160, 46)), onPressed: onRetry, child: Text(tr(context)('Try again'))),
            const SizedBox(height: 8),
            TextButton(onPressed: () => showAccountSheet(context), child: Text(tr(context)('Account'))),
          ]),
        ),
      );
}

/// The top bar used by every student tab: title (or custom leading content), notifications and account.
PreferredSizeWidget studentBar(BuildContext context, StudentStore store, {String? title, Widget? leading}) {
  return AppBar(
    titleSpacing: 16,
    title: leading ?? Text(title ?? ''),
    actions: [
      BarButton(icon: Icons.notifications_none_rounded, dot: (store.overview?.unreadNotifications ?? 0) > 0, tooltip: tr(context)('Notifications'), onPressed: () => showNotificationsSheet(context)),
      Padding(
        padding: const EdgeInsetsDirectional.only(end: 12),
        child: GestureDetector(onTap: () => showAccountSheet(context), child: PersonAvatar(store.overview?.student.name ?? '', size: 34, userId: store.overview?.student.id ?? appState.userId, hasPhoto: store.overview?.student.hasPhoto)),
      ),
    ],
  );
}

/// What Home, Journey, Documents and Messages show to a student who hasn't started an application yet, like the
/// portal's empty states, with a button to start one.
class NoApplicationCard extends StatelessWidget {
  const NoApplicationCard({super.key, required this.icon, required this.message, this.title});
  final IconData icon;
  final String? title;
  final String message;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return AppCard(
      padding: const EdgeInsets.all(20),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Align(alignment: AlignmentDirectional.centerStart, child: IconTile(icon, background: AppColors.orangeSoft, color: AppColors.orangeInk)),
        const SizedBox(height: 12),
        Text(title ?? t('You have no application yet'), style: display(context, 19)),
        const SizedBox(height: 6),
        Text(message, style: const TextStyle(color: AppColors.muted, height: 1.5)),
        const SizedBox(height: 16),
        FilledButton.icon(
          style: FilledButton.styleFrom(backgroundColor: AppColors.orange, foregroundColor: AppColors.navy),
          onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const NewApplicationScreen())),
          icon: const Icon(Icons.add_rounded),
          label: Text(t('Start an application')),
        ),
      ]),
    );
  }
}
