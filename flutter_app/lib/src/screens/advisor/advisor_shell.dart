import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../models.dart';
import '../../theme.dart';
import '../../widgets.dart';
import '../common/conversations.dart';
import '../common/profile_screen.dart';
import '../student/universities.dart' show FilterPill;
import 'advisor_store.dart';
import 'advisor_students.dart';

class AdvisorShell extends StatefulWidget {
  const AdvisorShell({super.key});

  @override
  State<AdvisorShell> createState() => _AdvisorShellState();
}

class _AdvisorShellState extends State<AdvisorShell> with WidgetsBindingObserver {
  final store = AdvisorStore();
  int _tab = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    store.load();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    store.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) store.load();
  }

  void goTo(int tab) => setState(() => _tab = tab);

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final unread = store.unreadCount;
        Widget body;
        if (store.workspace == null) {
          body = store.loading
              ? const Center(child: CircularProgressIndicator(color: AppColors.orange))
              : LoadError(message: store.error == null ? t('Something went wrong. Please try again.') : errorText(context, store.error!), onRetry: store.load);
        } else {
          body = IndexedStack(index: _tab, children: [
            _TodayTab(store: store, goTo: goTo),
            StudentsTab(store: store),
            _CallsTab(store: store),
            _MessagesTab(store: store),
            _PaymentsTab(store: store),
          ]);
        }
        return Scaffold(
          body: body,
          bottomNavigationBar: NavigationBar(
            selectedIndex: _tab,
            onDestinationSelected: goTo,
            destinations: [
              NavigationDestination(icon: const Icon(Icons.home_outlined), selectedIcon: const Icon(Icons.home_rounded), label: t('Today')),
              NavigationDestination(icon: const Icon(Icons.people_outline_rounded), selectedIcon: const Icon(Icons.people_rounded), label: t('Students')),
              NavigationDestination(icon: const Icon(Icons.calendar_today_outlined), selectedIcon: const Icon(Icons.calendar_today_rounded), label: t('Calls')),
              NavigationDestination(
                icon: Badge(isLabelVisible: unread > 0, label: Text('$unread'), backgroundColor: AppColors.orange, textColor: AppColors.navy, child: const Icon(Icons.chat_bubble_outline_rounded)),
                selectedIcon: const Icon(Icons.chat_bubble_rounded),
                label: t('Messages'),
              ),
              NavigationDestination(icon: const Icon(Icons.euro_rounded), selectedIcon: const Icon(Icons.euro_rounded), label: t('Payments')),
            ],
          ),
        );
      },
    );
  }
}

class LoadError extends StatelessWidget {
  const LoadError({super.key, required this.message, required this.onRetry});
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
            TextButton(onPressed: () => ProfileScreen.open(context), child: Text(tr(context)('Profile'))),
          ]),
        ),
      );
}

/// Title on the start side, the advisor's avatar (opens More) on the end side.
PreferredSizeWidget advisorBar(BuildContext context, AdvisorStore store, {required String title, List<Widget> actions = const []}) {
  return AppBar(
    titleSpacing: 16,
    title: Text(title),
    actions: [
      ...actions,
      Padding(
        padding: const EdgeInsetsDirectional.only(end: 12, start: 4),
        child: GestureDetector(
          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => MoreScreen(store: store))),
          child: Semantics(button: true, label: tr(context)('More'), child: PersonAvatar(store.myName, size: 34)),
        ),
      ),
    ],
  );
}

String greeting(Tr t, String name) {
  final hour = DateTime.now().hour;
  final first = name.trim().split(RegExp(r'\s+')).first;
  final text = hour < 12 ? 'Good morning, {name}' : hour < 18 ? 'Good afternoon, {name}' : 'Good evening, {name}';
  return t(text, {'name': first});
}

class _TodayTab extends StatelessWidget {
  const _TodayTab({required this.store, required this.goTo});
  final AdvisorStore store;
  final ValueChanged<int> goTo;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final stats = store.stats;
    final now = DateTime.now();
    final weekEnd = DateUtils.dateOnly(now).add(Duration(days: 8 - now.weekday));
    final callsThisWeek = store.appointments.where((item) {
      final starts = DateTime.tryParse('${item['startsAt']}')?.toLocal();
      return starts != null && starts.isBefore(weekEnd);
    }).length;
    final todayCalls = store.appointments.where((item) {
      final starts = DateTime.tryParse('${item['startsAt']}')?.toLocal();
      return starts != null && DateUtils.isSameDay(starts, now);
    }).toList();
    final tasks = <Widget>[];
    for (final student in store.students) {
      for (final document in student.toReview) {
        tasks.add(_TaskRow(
          icon: Icons.description_outlined,
          title: t('Review {name}', {'name': document.name}),
          subtitle: student.student.name,
          onTap: () => openStudent(context, store, student.applicationId, tab: 1),
        ));
      }
      for (final payment in student.payments.where((payment) => payment.status == 'PROCESSING')) {
        tasks.add(_TaskRow(
          icon: Icons.euro_rounded,
          tone: Tone.green,
          title: t('Check payment of {amount}', {'amount': t.money(payment.amountCents, payment.currency)}),
          subtitle: student.student.name,
          onTap: () => openStudent(context, store, student.applicationId, tab: 2),
        ));
      }
    }
    for (final conversation in store.conversations.where((item) => item.unreadFor(appState.userId) > 0)) {
      tasks.add(_TaskRow(
        icon: Icons.chat_bubble_outline_rounded,
        tone: Tone.orange,
        title: t('Reply to message'),
        subtitle: conversation.student.name,
        onTap: () => ConversationScreen.open(context, applicationId: conversation.applicationId, studentName: conversation.student.name, onChanged: store.load),
      ));
    }
    for (final person in store.notStarted) {
      tasks.add(_TaskRow(icon: Icons.person_add_alt_outlined, tone: Tone.blue, title: t('Waiting for an application'), subtitle: person.name, onTap: () => goTo(1)));
    }
    return Scaffold(
      appBar: advisorBar(context, store, title: ''),
      body: RefreshIndicator(
        color: AppColors.orange,
        onRefresh: store.load,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: [
          Text(greeting(t, store.myName), style: display(context, 26)),
          const SizedBox(height: 14),
          Row(children: [
            Expanded(child: StatTile(value: '${store.students.length}', label: t('Active students'), onTap: () => goTo(1))),
            const SizedBox(width: 8),
            Expanded(child: StatTile(value: '$callsThisWeek', label: t('Calls this week'), onTap: () => goTo(2))),
            const SizedBox(width: 8),
            Expanded(child: StatTile(value: t.money((stats['collectedThisMonth'] as num? ?? 0).toInt()).replaceAll('.00', ''), label: t('Paid this month'), onTap: () => goTo(4))),
          ]),
          const SizedBox(height: 18),
          SectionTitle(t('Needs you today'), trailing: tasks.isEmpty ? null : StatusChip('${tasks.length}', tone: Tone.orange)),
          if (tasks.isEmpty)
            AppCard(child: Row(children: [
              const IconTile(Icons.task_alt_rounded, background: AppColors.greenSoft, color: AppColors.green),
              const SizedBox(width: 12),
              Expanded(child: Text(t('All caught up'), style: const TextStyle(fontWeight: FontWeight.w600))),
            ]))
          else
            AppCard(padding: EdgeInsets.zero, child: Column(children: [for (var i = 0; i < tasks.length; i++) ...[if (i > 0) const Divider(), tasks[i]]])),
          const SizedBox(height: 18),
          SectionTitle(t("Today's calls"), trailing: Text('${todayCalls.length}', style: const TextStyle(color: AppColors.muted))),
          if (todayCalls.isEmpty)
            AppCard(child: Text(t('No calls today'), style: const TextStyle(color: AppColors.muted)))
          else
            AppCard(padding: EdgeInsets.zero, child: Column(children: [for (var i = 0; i < todayCalls.length; i++) ...[if (i > 0) const Divider(), CallRow(store: store, call: todayCalls[i])]])),
        ]),
      ),
    );
  }
}

class _TaskRow extends StatelessWidget {
  const _TaskRow({required this.icon, required this.title, required this.subtitle, required this.onTap, this.tone = Tone.blue});
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final Tone tone;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (tone) {
      Tone.green => (AppColors.greenSoft, AppColors.green),
      Tone.orange => (AppColors.orangeSoft, AppColors.orangeInk),
      _ => (AppColors.blueSoft, AppColors.link),
    };
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
        child: Row(children: [
          IconTile(icon, background: bg, color: fg, size: 36),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
              Text(subtitle, style: const TextStyle(color: AppColors.muted, fontSize: 13)),
            ]),
          ),
          const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
        ]),
      ),
    );
  }
}

/// A booked call: time, student, and Join (or a menu to add a Meet link or cancel).
class CallRow extends StatelessWidget {
  const CallRow({super.key, required this.store, required this.call});
  final AdvisorStore store;
  final Map<String, dynamic> call;

  Future<void> _addMeet(BuildContext context) async {
    try {
      await appState.api.post('/api/advisor/appointments/${Uri.encodeComponent('${call['id']}')}/meet', {});
      await store.load();
    } catch (error) {
      if (context.mounted) showMessage(context, errorText(context, error));
    }
  }

  Future<void> _cancel(BuildContext context) async {
    final t = tr(context);
    final ok = await confirmAction(context, title: t('Cancel this call?'), message: t('The student gets an email that the call is cancelled.'), confirm: t('Cancel call'), destructive: true);
    if (!ok) return;
    try {
      await appState.api.delete('/api/advisor/appointments/${Uri.encodeComponent('${call['id']}')}');
      await store.load();
    } catch (error) {
      if (context.mounted) showMessage(context, errorText(context, error));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final starts = DateTime.tryParse('${call['startsAt']}')?.toLocal();
    final ends = DateTime.tryParse('${call['endsAt']}')?.toLocal();
    final minutes = starts != null && ends != null ? ends.difference(starts).inMinutes : 30;
    final url = '${call['meetingUrl'] ?? ''}';
    final name = '${call['studentName'] ?? ''}';
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 10, 6, 10),
      child: Row(children: [
        SizedBox(
          width: 52,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(starts == null ? '' : t.time(starts), style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
            Text(t('{count} min', {'count': minutes}), style: const TextStyle(color: AppColors.muted, fontSize: 11)),
          ]),
        ),
        PersonAvatar(name, size: 36),
        const SizedBox(width: 10),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(name, style: const TextStyle(fontWeight: FontWeight.w600)),
            Text(url.isEmpty ? t('No Meet link yet') : t('Google Meet'), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
          ]),
        ),
        if (url.isNotEmpty)
          FilledButton.icon(
            style: FilledButton.styleFrom(minimumSize: const Size(0, 38), padding: const EdgeInsets.symmetric(horizontal: 14), backgroundColor: AppColors.navy),
            onPressed: () => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication),
            icon: const Icon(Icons.videocam_outlined, size: 18),
            label: Text(t('Join')),
          ),
        PopupMenuButton<String>(
          icon: const Icon(Icons.more_vert_rounded, color: AppColors.muted),
          onSelected: (value) => value == 'meet' ? _addMeet(context) : _cancel(context),
          itemBuilder: (context) => [
            if (url.isEmpty && store.google['connected'] == true) PopupMenuItem(value: 'meet', child: Text(t('Create Meet link'))),
            PopupMenuItem(value: 'cancel', child: Text(t('Cancel call'), style: const TextStyle(color: AppColors.red))),
          ],
        ),
      ]),
    );
  }
}

class _CallsTab extends StatefulWidget {
  const _CallsTab({required this.store});
  final AdvisorStore store;

  @override
  State<_CallsTab> createState() => _CallsTabState();
}

class _CallsTabState extends State<_CallsTab> {
  DateTime? _day;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final today = DateUtils.dateOnly(DateTime.now());
    final days = [for (var i = 0; i < 14; i++) today.add(Duration(days: i))];
    final calls = widget.store.appointments;
    DateTime? startOf(Map<String, dynamic> call) => DateTime.tryParse('${call['startsAt']}')?.toLocal();
    final shown = _day == null ? calls : calls.where((call) => startOf(call) != null && DateUtils.isSameDay(startOf(call), _day)).toList();
    final groups = <DateTime, List<Map<String, dynamic>>>{};
    for (final call in shown) {
      final starts = startOf(call);
      if (starts != null) groups.putIfAbsent(DateUtils.dateOnly(starts), () => []).add(call);
    }
    return Scaffold(
      appBar: advisorBar(context, widget.store, title: t('Calls')),
      body: RefreshIndicator(
        color: AppColors.orange,
        onRefresh: widget.store.load,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: [
          SizedBox(
            height: 74,
            child: ListView(scrollDirection: Axis.horizontal, children: [
              for (final day in days)
                Padding(
                  padding: const EdgeInsetsDirectional.only(end: 6),
                  child: _DayCell(
                    day: day,
                    selected: _day != null && DateUtils.isSameDay(day, _day),
                    count: calls.where((call) => startOf(call) != null && DateUtils.isSameDay(startOf(call), day)).length,
                    onTap: () => setState(() => _day = _day != null && DateUtils.isSameDay(day, _day) ? null : day),
                  ),
                ),
            ]),
          ),
          const SizedBox(height: 8),
          if (groups.isEmpty)
            EmptyState(icon: Icons.event_available_outlined, title: t(_day == null ? 'No calls booked' : 'No calls on this day'), body: t('Students book calls from their app or the portal.'))
          else
            for (final entry in groups.entries) ...[
              SectionTitle(DateUtils.isSameDay(entry.key, today) ? t('Today') : t.date(entry.key), trailing: Text('${entry.value.length}', style: const TextStyle(color: AppColors.muted))),
              AppCard(padding: EdgeInsets.zero, child: Column(children: [for (var i = 0; i < entry.value.length; i++) ...[if (i > 0) const Divider(), CallRow(store: widget.store, call: entry.value[i])]])),
              const SizedBox(height: 10),
            ],
        ]),
      ),
    );
  }
}

class _DayCell extends StatelessWidget {
  const _DayCell({required this.day, required this.selected, required this.count, required this.onTap});
  final DateTime day;
  final bool selected;
  final int count;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final fg = selected ? Colors.white : AppColors.ink;
    return Material(
      color: selected ? AppColors.navy : Colors.transparent,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: onTap,
        child: SizedBox(
          width: 48,
          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
            Text(t.weekdayShort(day), style: TextStyle(fontSize: 11, color: selected ? AppColors.navyMuted : AppColors.muted)),
            const SizedBox(height: 2),
            Text('${day.day}', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: fg)),
            const SizedBox(height: 3),
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              for (var i = 0; i < count.clamp(0, 3); i++)
                Container(width: 4, height: 4, margin: const EdgeInsets.symmetric(horizontal: 1), decoration: BoxDecoration(shape: BoxShape.circle, color: selected ? AppColors.peach : AppColors.orange)),
            ]),
          ]),
        ),
      ),
    );
  }
}

class _MessagesTab extends StatelessWidget {
  const _MessagesTab({required this.store});
  final AdvisorStore store;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Scaffold(
      appBar: advisorBar(context, store, title: t('Messages')),
      body: ConversationList(
        conversations: store.conversations,
        onRefresh: store.load,
        onOpen: (conversation) => ConversationScreen.open(context, applicationId: conversation.applicationId, studentName: conversation.student.name, onChanged: store.load),
      ),
    );
  }
}

(String, Tone) paymentStatus(String status) => switch (status) {
      'PAID' => ('Paid', Tone.green),
      'PROCESSING' => ('Processing', Tone.blue),
      'FAILED' => ('Failed', Tone.red),
      'REFUNDED' => ('Refunded', Tone.grey),
      _ => ('Not paid', Tone.orange),
    };

class _PaymentsTab extends StatefulWidget {
  const _PaymentsTab({required this.store});
  final AdvisorStore store;

  @override
  State<_PaymentsTab> createState() => _PaymentsTabState();
}

class _PaymentsTabState extends State<_PaymentsTab> {
  int _filter = 0;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final stats = widget.store.stats;
    final rows = <(AdvisorStudent, Payment)>[
      for (final student in widget.store.students)
        for (final payment in student.payments) (student, payment),
    ]..sort((a, b) => (b.$2.paidAt ?? b.$2.createdAt ?? DateTime(0)).compareTo(a.$2.paidAt ?? a.$2.createdAt ?? DateTime(0)));
    final toCollect = rows.where((row) => row.$2.status != 'PAID' && row.$2.status != 'REFUNDED').toList();
    final paid = rows.where((row) => row.$2.status == 'PAID').toList();
    final shown = [rows, toCollect, paid][_filter];
    final months = (stats['revenueMonths'] as List? ?? const []).whereType<Map<String, dynamic>>().toList();
    return Scaffold(
      appBar: advisorBar(context, widget.store, title: t('Payments')),
      body: RefreshIndicator(
        color: AppColors.orange,
        onRefresh: widget.store.load,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: [
          Row(children: [
            Expanded(
              child: StatTile(
                value: t.money((stats['collectedThisMonth'] as num? ?? 0).toInt()).replaceAll('.00', ''),
                label: t('Received in {month}', {'month': t.monthShort(DateTime.now())}),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: StatTile(
                value: t.money((stats['toCollect'] as num? ?? 0).toInt()).replaceAll('.00', ''),
                label: t('To collect · {count}', {'count': stats['toCollectCount'] ?? 0}),
              ),
            ),
          ]),
          if (months.isNotEmpty) ...[
            const SizedBox(height: 10),
            AppCard(
              child: MonthBars(
                values: [for (final month in months) (t.monthShort(DateTime.parse('${month['key']}-01')), (month['value'] as num? ?? 0).toInt())],
                format: (cents) => cents >= 100000 ? '${(cents / 100000).toStringAsFixed(1)}k' : '${(cents / 100).round()}',
              ),
            ),
          ],
          const SizedBox(height: 12),
          Row(children: [
            FilterPill(label: t('All'), selected: _filter == 0, onTap: () => setState(() => _filter = 0)),
            FilterPill(label: t('To collect'), count: toCollect.length, selected: _filter == 1, onTap: () => setState(() => _filter = 1)),
            FilterPill(label: t('Paid'), selected: _filter == 2, onTap: () => setState(() => _filter = 2)),
          ]),
          const SizedBox(height: 12),
          if (shown.isEmpty)
            EmptyState(icon: Icons.euro_rounded, title: t('No payments here'))
          else
            AppCard(
              padding: EdgeInsets.zero,
              child: Column(children: [
                for (var i = 0; i < shown.length; i++) ...[
                  if (i > 0) const Divider(),
                  _PaymentRow(student: shown[i].$1, payment: shown[i].$2, onTap: () => openStudent(context, widget.store, shown[i].$1.applicationId, tab: 2)),
                ],
              ]),
            ),
        ]),
      ),
    );
  }
}

class _PaymentRow extends StatelessWidget {
  const _PaymentRow({required this.student, required this.payment, required this.onTap});
  final AdvisorStudent student;
  final Payment payment;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final phase = student.phases.where((phase) => phase.id == payment.phaseId).firstOrNull;
    final (label, tone) = paymentStatus(payment.status);
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
        child: Row(children: [
          PersonAvatar(student.student.name, size: 36),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(student.student.name, style: const TextStyle(fontWeight: FontWeight.w600)),
              Text(phase == null ? '' : t.server(phase.name), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
            ]),
          ),
          Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Text(t.money(payment.amountCents, payment.currency), style: const TextStyle(fontWeight: FontWeight.w700)),
            const SizedBox(height: 3),
            StatusChip(t(label), tone: tone),
          ]),
        ]),
      ),
    );
  }
}

/// Profile, activity, phase prices, Google Meet and language.
class MoreScreen extends StatelessWidget {
  const MoreScreen({super.key, required this.store});
  final AdvisorStore store;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final google = store.google;
    final connected = google['connected'] == true;
    return Scaffold(
      appBar: AppBar(title: Text(t('More'))),
      body: ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: [
        AppCard(
          padding: EdgeInsets.zero,
          child: ListTile(
            contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
            leading: const IconTile(Icons.person_outline_rounded, background: AppColors.navy, color: AppColors.peach, size: 40),
            title: Text(t('Profile'), style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text(t('Name, contact details and password')),
            trailing: const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
            onTap: () => ProfileScreen.open(context),
          ),
        ),
        const SizedBox(height: 12),
        AppCard(
          padding: EdgeInsets.zero,
          child: Column(children: [
            _MoreRow(icon: Icons.timeline_rounded, title: t('Recent activity'), onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const AdvisorActivityScreen()))),
            const Divider(),
            _MoreRow(icon: Icons.sell_outlined, tone: Tone.green, title: t('Phases and pricing'), onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => PhasePricesScreen(store: store)))),
          ]),
        ),
        const SizedBox(height: 12),
        AppCard(
          padding: EdgeInsets.zero,
          child: Column(children: [
            _MoreRow(
              icon: Icons.videocam_outlined,
              tone: Tone.green,
              title: t('Google Meet'),
              value: google['configured'] != true ? t('Not available') : connected ? t('Connected') : t('Not connected'),
              onTap: () => _showGoogle(context, connected),
            ),
            const Divider(),
            ListTile(
              leading: const IconTile(Icons.language_rounded, background: AppColors.blueSoft, color: AppColors.link, size: 34),
              title: Text(t('Language')),
              trailing: LanguageSwitch(arabic: appState.locale.isArabic),
            ),
          ]),
        ),
        const SizedBox(height: 12),
        OutlinedButton(
          style: OutlinedButton.styleFrom(foregroundColor: AppColors.red),
          onPressed: () {
            Navigator.of(context).popUntil((route) => route.isFirst);
            appState.signOut();
          },
          child: Text(t('Sign out')),
        ),
      ]),
    );
  }

  void _showGoogle(BuildContext context, bool connected) {
    final t = tr(context);
    final email = '${store.google['email'] ?? ''}';
    showFormSheet<void>(
      context,
      title: t('Google Meet'),
      builder: (context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text(
          connected
              ? t('Calls get a Meet link from {email}.', {'email': email})
              : t('Connect your Google account once on the Studio Italia website. After that, calls students book get a Meet link automatically.'),
          style: const TextStyle(color: AppColors.muted2, height: 1.5),
        ),
        const SizedBox(height: 16),
        if (!connected)
          FilledButton.icon(
            onPressed: () => launchUrl(appState.api.portalUrl('/advisor/appointments'), mode: LaunchMode.externalApplication),
            icon: const Icon(Icons.open_in_new_rounded, size: 18),
            label: Text(t('Open the website')),
          ),
      ]),
    );
  }
}

class _MoreRow extends StatelessWidget {
  const _MoreRow({required this.icon, required this.title, required this.onTap, this.value, this.tone = Tone.blue});
  final IconData icon;
  final String title;
  final String? value;
  final VoidCallback onTap;
  final Tone tone;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = tone == Tone.green ? (AppColors.greenSoft, AppColors.green) : (AppColors.blueSoft, AppColors.link);
    return ListTile(
      leading: IconTile(icon, background: bg, color: fg, size: 34),
      title: Text(title),
      trailing: Row(mainAxisSize: MainAxisSize.min, children: [
        if (value != null) Text(value!, style: const TextStyle(color: AppColors.muted, fontSize: 13)),
        const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
      ]),
      onTap: onTap,
    );
  }
}

class PhasePricesScreen extends StatefulWidget {
  const PhasePricesScreen({super.key, required this.store});
  final AdvisorStore store;

  @override
  State<PhasePricesScreen> createState() => _PhasePricesScreenState();
}

class _PhasePricesScreenState extends State<PhasePricesScreen> {
  late final List<Map<String, dynamic>> _prices = widget.store.prices;
  late final _controllers = [for (final price in _prices) TextEditingController(text: (((price['priceCents'] as num?) ?? 0) / 100).toStringAsFixed(0))];
  bool _busy = false;

  @override
  void dispose() {
    for (final controller in _controllers) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    final t = tr(context);
    final prices = <Map<String, dynamic>>[];
    for (var i = 0; i < _prices.length; i++) {
      final value = double.tryParse(_controllers[i].text.replaceAll(',', '.').trim());
      if (value == null || value < 0) {
        showMessage(context, t('Enter a price for every phase'));
        return;
      }
      prices.add({'order': _prices[i]['order'], 'priceCents': (value * 100).round()});
    }
    setState(() => _busy = true);
    try {
      await appState.api.put('/api/advisor/phase-prices', {'prices': prices});
      await widget.store.load();
      if (mounted) {
        showMessage(context, t('Prices saved'));
        Navigator.pop(context);
      }
    } catch (error) {
      if (mounted) showMessage(context, errorText(context, error));
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final counts = {for (final phase in (widget.store.stats['phases'] as List? ?? const []).whereType<Map<String, dynamic>>()) phase['order']: phase['count']};
    return Scaffold(
      appBar: AppBar(title: Text(t('Phases and pricing'))),
      body: ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: [
        Text(t('Prices apply to every new payment.'), style: const TextStyle(color: AppColors.muted)),
        const SizedBox(height: 12),
        AppCard(
          padding: EdgeInsets.zero,
          child: Column(children: [
            for (var i = 0; i < _prices.length; i++) ...[
              if (i > 0) const Divider(),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                child: Row(children: [
                  Container(
                    width: 28,
                    height: 28,
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(color: AppColors.orangeSoft, shape: BoxShape.circle),
                    child: Text('${_prices[i]['order']}', style: const TextStyle(color: AppColors.orangeText, fontWeight: FontWeight.w700, fontSize: 13)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(t.server('${_prices[i]['name']}'), style: const TextStyle(fontWeight: FontWeight.w600)),
                      Text(studentCount(t, counts[_prices[i]['order']] as num?), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                    ]),
                  ),
                  SizedBox(
                    width: 100,
                    child: TextField(
                      controller: _controllers[i],
                      textAlign: TextAlign.end,
                      textDirection: TextDirection.ltr,
                      keyboardType: const TextInputType.numberWithOptions(decimal: true),
                      decoration: const InputDecoration(prefixText: '€ ', isDense: true),
                    ),
                  ),
                ]),
              ),
            ],
          ]),
        ),
        const SizedBox(height: 16),
        FilledButton(
          onPressed: _busy ? null : _save,
          child: _busy ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white)) : Text(t('Save')),
        ),
      ]),
    );
  }
}

/// Audit log entries, filtered by kind (advisor and IT admin).
class ActivityFeed extends StatefulWidget {
  const ActivityFeed({super.key, required this.path, this.filters = const ['Document', 'Payment', 'Appointment']});
  final String path;
  final List<String> filters;

  @override
  State<ActivityFeed> createState() => _ActivityFeedState();
}

class _ActivityFeedState extends State<ActivityFeed> {
  String? _entity;
  static const _labels = {'Document': 'Documents', 'Payment': 'Payments', 'Appointment': 'Calls', 'User': 'People', 'Message': 'Messages'};

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Loader<List<Map<String, dynamic>>>(
      load: () async => (((await appState.api.get(widget.path)) as Map<String, dynamic>)['activity'] as List? ?? const []).whereType<Map<String, dynamic>>().toList(),
      builder: (context, entries, _) {
        final shown = _entity == null ? entries : entries.where((entry) => entry['entity'] == _entity).toList();
        return Column(children: [
          SizedBox(
            height: 46,
            child: ListView(scrollDirection: Axis.horizontal, padding: const EdgeInsets.fromLTRB(16, 0, 16, 8), children: [
              FilterPill(label: t('All'), selected: _entity == null, onTap: () => setState(() => _entity = null)),
              for (final entity in widget.filters) FilterPill(label: t(_labels[entity] ?? entity), selected: _entity == entity, onTap: () => setState(() => _entity = entity)),
            ]),
          ),
          Expanded(child: ActivityList(entries: shown, myId: appState.userId ?? '')),
        ]);
      },
    );
  }
}

class AdvisorActivityScreen extends StatelessWidget {
  const AdvisorActivityScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: Text(tr(context)('Recent activity'))), body: const ActivityFeed(path: '/api/advisor/activity'));
}
