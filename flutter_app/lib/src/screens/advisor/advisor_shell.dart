import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../models.dart';
import '../../push.dart';
import '../../theme.dart';
import '../../widgets.dart';
import '../common/conversations.dart';
import '../common/profile_screen.dart';
import '../student/explore_tab.dart';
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
    Push.received.addListener(_pushReceived);
    Push.opened.addListener(_pushOpened);
    _pushOpened();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    Push.received.removeListener(_pushReceived);
    Push.opened.removeListener(_pushOpened);
    store.dispose();
    super.dispose();
  }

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
      'Message' => 3,
      'Appointment' => 2,
      'Document' => 1,
      'Application' => 1,
      'Payment' => 4,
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
          child: Semantics(button: true, label: tr(context)('More'), child: PersonAvatar(store.myName, size: 34, userId: '${store.me['id'] ?? ''}', hasPhoto: store.me['hasPhoto'] as bool?)),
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
    final recentMissed = store.pastAppointments.where((call) {
      final ends = DateTime.tryParse('${call['endsAt']}')?.toLocal();
      return call['status'] == 'BOOKED' && ends != null && now.difference(ends).inDays < 3;
    });
    for (final call in recentMissed) {
      final starts = DateTime.tryParse('${call['startsAt']}')?.toLocal();
      tasks.add(_TaskRow(
        icon: Icons.phone_missed_outlined,
        tone: Tone.orange,
        title: t('Missed call'),
        subtitle: [call['studentName'], if (starts != null) '${t.dayMonth(starts)} · ${t.time(starts)}'].join(' · '),
        onTap: () => goTo(2),
      ));
    }
    for (final person in store.notStarted) {
      tasks.add(_TaskRow(icon: Icons.person_add_alt_outlined, tone: Tone.blue, title: t('Waiting for an application'), subtitle: person.name, onTap: () => goTo(1)));
    }
    return Scaffold(
      appBar: advisorBar(context, store, title: '', actions: [
        IconButton(tooltip: t('Explore universities'), onPressed: () => ExploreTab.open(context), icon: const Icon(Icons.map_outlined)),
      ]),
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
        PersonAvatar(name, size: 36, userId: '${call['studentId'] ?? ''}', hasPhoto: call['hasPhoto'] as bool?),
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
    final past = _day == null ? widget.store.pastAppointments : const <Map<String, dynamic>>[];
    final missed = past.where((call) => call['status'] == 'BOOKED').length;
    return Scaffold(
      appBar: advisorBar(context, widget.store, title: t('Calls'), actions: [
        IconButton(tooltip: t('Schedule a call'), onPressed: () => showScheduleCallSheet(context, widget.store), icon: const Icon(Icons.add_rounded)),
      ]),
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
            EmptyState(icon: Icons.event_available_outlined, title: t(_day == null ? 'No calls booked' : 'No calls on this day'), body: t('Students book calls from their app, or schedule one with the + button.'))
          else
            for (final entry in groups.entries) ...[
              SectionTitle(DateUtils.isSameDay(entry.key, today) ? t('Today') : t.date(entry.key), trailing: Text('${entry.value.length}', style: const TextStyle(color: AppColors.muted))),
              AppCard(padding: EdgeInsets.zero, child: Column(children: [for (var i = 0; i < entry.value.length; i++) ...[if (i > 0) const Divider(), CallRow(store: widget.store, call: entry.value[i])]])),
              const SizedBox(height: 10),
            ],
          if (past.isNotEmpty) ...[
            const SizedBox(height: 8),
            SectionTitle(t('Past calls'), trailing: missed > 0 ? StatusChip(t('{count} missed', {'count': missed}), tone: Tone.red) : null),
            AppCard(padding: EdgeInsets.zero, child: Column(children: [for (var i = 0; i < past.length; i++) ...[if (i > 0) const Divider(), PastCallRow(store: widget.store, call: past[i])]])),
          ],
        ]),
      ),
    );
  }
}

/// A call whose time has passed: Missed until the advisor marks it as held, with Schedule again.
class PastCallRow extends StatelessWidget {
  const PastCallRow({super.key, required this.store, required this.call});
  final AdvisorStore store;
  final Map<String, dynamic> call;

  Future<void> _markHeld(BuildContext context) async {
    try {
      await appState.api.patch('/api/advisor/appointments/${Uri.encodeComponent('${call['id']}')}', {'status': 'COMPLETED'});
      await store.load();
    } catch (error) {
      if (context.mounted) showMessage(context, errorText(context, error));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final starts = DateTime.tryParse('${call['startsAt']}')?.toLocal();
    final name = '${call['studentName'] ?? ''}';
    final held = call['status'] == 'COMPLETED';
    final student = store.byApplication('${call['applicationId'] ?? ''}');
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 10, 6, 10),
      child: Row(children: [
        PersonAvatar(name, size: 36, userId: '${call['studentId'] ?? ''}', hasPhoto: call['hasPhoto'] as bool?),
        const SizedBox(width: 10),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(name, style: const TextStyle(fontWeight: FontWeight.w600)),
            Text(starts == null ? '' : '${t.dayMonth(starts)} · ${t.time(starts)}', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
          ]),
        ),
        StatusChip(t(held ? 'Held' : 'Missed'), tone: held ? Tone.green : Tone.red),
        PopupMenuButton<String>(
          icon: const Icon(Icons.more_vert_rounded, color: AppColors.muted),
          onSelected: (value) => value == 'held' ? _markHeld(context) : showScheduleCallSheet(context, store, student),
          itemBuilder: (context) => [
            if (!held) PopupMenuItem(value: 'held', child: Text(t('Mark as held'))),
            if (student != null && !student.archived) PopupMenuItem(value: 'again', child: Text(t('Schedule again'))),
          ],
        ),
      ]),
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
      for (final student in [...widget.store.students, ...widget.store.archivedStudents])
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
          PersonAvatar(student.student.name, size: 36, userId: student.student.id, hasPhoto: student.student.hasPhoto),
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

/// Profile, activity, phases, explore universities, Google Meet and language.
class MoreScreen extends StatelessWidget {
  const MoreScreen({super.key, required this.store});
  final AdvisorStore store;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final google = store.google;
        final connected = google['connected'] == true;
        return Scaffold(
          appBar: AppBar(title: Text(t('More'))),
          body: ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: [
            AppCard(
              padding: EdgeInsets.zero,
              child: ListTile(
                contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
                leading: PersonAvatar(store.myName, size: 40, userId: '${store.me['id'] ?? ''}', hasPhoto: store.me['hasPhoto'] as bool?),
                title: Text(t('Profile'), style: const TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text(t('Name, contact details and password')),
                trailing: const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
                onTap: () async {
                  await ProfileScreen.open(context);
                  store.load();
                },
              ),
            ),
            const SizedBox(height: 12),
            AppCard(
              padding: EdgeInsets.zero,
              child: Column(children: [
                _MoreRow(icon: Icons.account_balance_outlined, title: t('Explore universities'), onTap: () => ExploreTab.open(context)),
                const Divider(),
                _MoreRow(icon: Icons.sell_outlined, tone: Tone.green, title: t('Phases and pricing'), onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => PhaseTemplateScreen(store: store)))),
                const Divider(),
                _MoreRow(icon: Icons.timeline_rounded, title: t('Recent activity'), onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const AdvisorActivityScreen()))),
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
                  value: google['configured'] != true
                      ? t('Not available')
                      : google['needsReconnect'] == true
                          ? t('Reconnect')
                          : connected
                              ? t('Connected')
                              : t('Not connected'),
                  onTap: () => showGoogleSheet(context, store),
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
      },
    );
  }
}

/// Connect, reconnect or disconnect the advisor's own Google account (Meet links for calls), like Calls on the website.
/// Google doesn't allow its sign-in inside an app, so connecting opens the phone's browser with a one-time link;
/// the app reloads when the advisor comes back.
Future<void> showGoogleSheet(BuildContext context, AdvisorStore store) {
  final t = tr(context);
  return showFormSheet<void>(context, title: t('Google Meet'), builder: (sheet) => ListenableBuilder(listenable: store, builder: (sheet, _) => _GoogleSheet(store: store)));
}

class _GoogleSheet extends StatefulWidget {
  const _GoogleSheet({required this.store});
  final AdvisorStore store;

  @override
  State<_GoogleSheet> createState() => _GoogleSheetState();
}

class _GoogleSheetState extends State<_GoogleSheet> {
  bool _busy = false;
  String? _error;

  Future<void> _connect() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final data = await appState.api.post('/api/advisor/google/app-link', {}) as Map<String, dynamic>;
      final url = '${data['url'] ?? ''}';
      if (url.isNotEmpty) await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
    } catch (error) {
      if (mounted) setState(() => _error = errorText(context, error));
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _disconnect() async {
    final t = tr(context);
    final email = '${widget.store.google['email'] ?? ''}';
    final ok = await confirmAction(context,
        title: t('Disconnect Google Meet?'),
        message: t('New calls will no longer get a Meet link from {email}. Calls already booked keep their links.', {'email': email}),
        confirm: t('Disconnect'),
        destructive: true);
    if (!ok || !mounted) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await appState.api.delete('/api/advisor/google');
      await widget.store.load();
      if (mounted) showMessage(context, t('Google account disconnected. Calls already booked keep their links.'));
    } catch (error) {
      if (mounted) setState(() => _error = errorText(context, error));
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final google = widget.store.google;
    final configured = google['configured'] == true;
    final connected = google['connected'] == true;
    final reconnect = google['needsReconnect'] == true;
    final email = '${google['email'] ?? ''}';
    final children = <Widget>[];
    if (!configured) {
      children.add(Text(t("Google Meet isn't set up for this portal yet. Ask the IT admin to add the Google OAuth keys."), style: const TextStyle(color: AppColors.muted2, height: 1.5)));
    } else if (connected || reconnect) {
      children.addAll([
        AppCard(
          child: Row(children: [
            IconTile(reconnect ? Icons.warning_amber_rounded : Icons.check_circle_outline_rounded, background: reconnect ? AppColors.orangeSoft : AppColors.greenSoft, color: reconnect ? AppColors.orangeInk : AppColors.green),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(email, textDirection: TextDirection.ltr, style: const TextStyle(fontWeight: FontWeight.w600)),
                Text(t(reconnect ? 'Needs reconnecting' : 'Connected'), style: const TextStyle(color: AppColors.muted, fontSize: 13)),
              ]),
            ),
          ]),
        ),
        const SizedBox(height: 12),
        Text(
          reconnect
              ? t('Google stopped accepting the connection. Reconnect to keep adding Meet links.')
              : t('Each booked call is added to this Google Calendar with a Meet link. The student gets the link in the portal and by email.'),
          style: const TextStyle(color: AppColors.muted2, height: 1.5),
        ),
        const SizedBox(height: 16),
        if (reconnect) ...[
          FilledButton.icon(onPressed: _busy ? null : _connect, icon: const Icon(Icons.open_in_new_rounded, size: 18), label: Text(t('Reconnect'))),
          const SizedBox(height: 8),
        ],
        OutlinedButton(
          style: OutlinedButton.styleFrom(foregroundColor: AppColors.red),
          onPressed: _busy ? null : _disconnect,
          child: Text(t('Disconnect')),
        ),
      ]);
    } else {
      children.addAll([
        Text(
          t('Connect your Google account once. Every call a student books is then added to your Google Calendar with a Google Meet link, and the link is shared with the student. Free Gmail accounts work.'),
          style: const TextStyle(color: AppColors.muted2, height: 1.5),
        ),
        const SizedBox(height: 8),
        Text(t('Google opens in your browser. When you are done, come back to the app.'), style: const TextStyle(color: AppColors.muted, fontSize: 13, height: 1.4)),
        const SizedBox(height: 16),
        FilledButton.icon(onPressed: _busy ? null : _connect, icon: const Icon(Icons.open_in_new_rounded, size: 18), label: Text(t('Connect Google account'))),
      ]);
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      ...children,
      if (_error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_error!, style: const TextStyle(color: AppColors.red, fontSize: 13))),
    ]);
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

class _PhaseDraft {
  _PhaseDraft({required this.id, required String name, required int priceCents, required this.active, this.isNew = false})
      : name = TextEditingController(text: name),
        price = TextEditingController(text: (priceCents / 100).toStringAsFixed(2));
  final String id;
  final TextEditingController name;
  final TextEditingController price;
  bool active;
  final bool isNew;

  int? get cents {
    final value = double.tryParse(price.text.replaceAll(',', '.').trim());
    return value == null ? null : (value * 100).round();
  }

  void dispose() {
    name.dispose();
    price.dispose();
  }
}

/// The advisor's phase template, like Phases and pricing on the website: add, rename, reorder, price, archive or
/// delete phases, then save. New applications copy the template; existing applications keep their history.
class PhaseTemplateScreen extends StatefulWidget {
  const PhaseTemplateScreen({super.key, required this.store});
  final AdvisorStore store;

  @override
  State<PhaseTemplateScreen> createState() => _PhaseTemplateScreenState();
}

class _PhaseTemplateScreenState extends State<PhaseTemplateScreen> {
  List<Map<String, dynamic>> _saved = const [];
  List<_PhaseDraft> _drafts = [];
  bool _loading = true;
  bool _busy = false;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final draft in _drafts) {
      draft.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final data = await appState.api.get('/api/advisor/phase-templates') as Map<String, dynamic>;
      _reset((data['phases'] as List? ?? const []).whereType<Map<String, dynamic>>().toList());
    } catch (error) {
      _error = error;
    }
    if (mounted) setState(() => _loading = false);
  }

  void _reset(List<Map<String, dynamic>> phases) {
    for (final draft in _drafts) {
      draft.dispose();
    }
    _saved = phases..sort((a, b) => ((a['order'] as num?) ?? 0).compareTo((b['order'] as num?) ?? 0));
    _drafts = [
      for (final phase in _saved)
        _PhaseDraft(id: '${phase['id']}', name: '${phase['name'] ?? ''}', priceCents: ((phase['priceCents'] as num?) ?? 0).toInt(), active: phase['isActive'] != false),
    ];
    for (final draft in _drafts) {
      draft.name.addListener(_changed);
      draft.price.addListener(_changed);
    }
  }

  void _changed() => setState(() {});

  /// How many changes, and a summary such as "phases added: 1, prices changed: 2" (the website's wording).
  (int, String) _changes(Tr t) {
    final byId = {for (final phase in _saved) '${phase['id']}': phase};
    var added = 0, archived = 0, restored = 0, renamed = 0, priced = 0;
    for (final draft in _drafts) {
      final original = byId[draft.id];
      if (original == null) {
        added++;
        continue;
      }
      if ('${original['name']}' != draft.name.text.trim()) renamed++;
      if (((original['priceCents'] as num?) ?? 0).toInt() != draft.cents) priced++;
      final wasActive = original['isActive'] != false;
      if (wasActive && !draft.active) archived++;
      if (!wasActive && draft.active) restored++;
    }
    final removed = _saved.where((phase) => !_drafts.any((draft) => draft.id == '${phase['id']}')).length;
    final keptDrafts = _drafts.where((draft) => byId.containsKey(draft.id)).map((draft) => draft.id).join(',');
    final keptSaved = _saved.where((phase) => _drafts.any((draft) => draft.id == '${phase['id']}')).map((phase) => '${phase['id']}').join(',');
    final reordered = keptDrafts != keptSaved;
    final parts = [
      if (added > 0) t('phases added: {count}', {'count': added}),
      if (removed > 0) t('deleted: {count}', {'count': removed}),
      if (archived > 0) t('archived: {count}', {'count': archived}),
      if (restored > 0) t('made active: {count}', {'count': restored}),
      if (renamed > 0) t('names changed: {count}', {'count': renamed}),
      if (priced > 0) t('prices changed: {count}', {'count': priced}),
      if (reordered) t('order changed'),
    ];
    return (added + removed + archived + restored + renamed + priced + (reordered ? 1 : 0), parts.join(t('list separator')));
  }

  void _add() {
    final draft = _PhaseDraft(id: 'new-${DateTime.now().microsecondsSinceEpoch}', name: tr(context)('New phase'), priceCents: 0, active: true, isNew: true);
    draft.name.addListener(_changed);
    draft.price.addListener(_changed);
    setState(() => _drafts = [..._drafts, draft]);
  }

  void _remove(_PhaseDraft draft) {
    setState(() => _drafts = _drafts.where((item) => item != draft).toList());
  }

  Future<void> _discard() async {
    final t = tr(context);
    final (_, summary) = _changes(t);
    final ok = await confirmAction(context, title: t('Discard your changes?'), message: t('Unsaved changes ({summary}) will be lost.', {'summary': summary}), confirm: t('Discard'), destructive: true);
    if (ok && mounted) setState(() => _reset(_saved));
  }

  Future<void> _save() async {
    final t = tr(context);
    for (final draft in _drafts) {
      if (draft.name.text.trim().isEmpty) {
        showMessage(context, t('Every phase needs a name.'));
        return;
      }
      final cents = draft.cents;
      if (cents == null || cents < 0 || cents > 10000000) {
        showMessage(context, t('Enter a price for {name} between €0 and €100,000.', {'name': draft.name.text.trim()}));
        return;
      }
    }
    if (!_drafts.any((draft) => draft.active)) {
      showMessage(context, t('Keep at least one phase active.'));
      return;
    }
    final (_, summary) = _changes(t);
    final ok = await confirmAction(context,
        title: t('Save the phase template?'),
        message: t('{summary}. New applications will use the new template; existing applications keep their history.', {'summary': summary.isEmpty ? '' : '${summary[0].toUpperCase()}${summary.substring(1)}'}),
        confirm: t('Save template'));
    if (!ok || !mounted) return;
    setState(() => _busy = true);
    try {
      final data = await appState.api.put('/api/advisor/phase-templates', {
        'phases': [
          for (var i = 0; i < _drafts.length; i++)
            {if (!_drafts[i].isNew) 'id': _drafts[i].id, 'order': i + 1, 'name': _drafts[i].name.text.trim(), 'priceCents': _drafts[i].cents, 'isActive': _drafts[i].active},
        ],
      }) as Map<String, dynamic>;
      _reset((data['phases'] as List? ?? const []).whereType<Map<String, dynamic>>().toList());
      widget.store.load();
      if (mounted) showMessage(context, t('Phases saved. New applications will use them.'));
    } catch (error) {
      if (mounted) showMessage(context, errorText(context, error));
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final (count, summary) = _loading ? (0, '') : _changes(t);
    final activeCounts = <int, int>{};
    for (final item in widget.store.students) {
      final order = item.currentPhase?.order;
      if (order != null) activeCounts[order] = (activeCounts[order] ?? 0) + 1;
    }
    Widget body;
    if (_loading) {
      body = const Center(child: CircularProgressIndicator(color: AppColors.orange));
    } else if (_error != null) {
      body = LoadError(message: errorText(context, _error!), onRetry: _load);
    } else {
      body = ReorderableListView.builder(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
        buildDefaultDragHandles: false,
        header: Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: Text(t('New applications will copy this template. Existing applications keep their current history.'), style: const TextStyle(color: AppColors.muted, height: 1.4)),
        ),
        footer: Padding(
          padding: const EdgeInsets.only(top: 4),
          child: OutlinedButton.icon(onPressed: _busy || _drafts.length >= 20 ? null : _add, icon: const Icon(Icons.add_rounded, size: 18), label: Text(t('Add phase'))),
        ),
        itemCount: _drafts.length,
        onReorderItem: (from, to) => setState(() {
          final next = [..._drafts];
          final item = next.removeAt(from);
          next.insert(to, item);
          _drafts = next;
        }),
        itemBuilder: (context, index) {
          final draft = _drafts[index];
          final active = activeCounts[index + 1] ?? 0;
          final note = draft.isNew
              ? t('Not saved yet')
              : !draft.active
                  ? t('Archived · hidden from new applications')
                  : active > 0
                      ? t('Active applications: {count}', {'count': active})
                      : '';
          return Padding(
            key: ValueKey(draft.id),
            padding: const EdgeInsets.only(bottom: 10),
            child: AppCard(
              color: draft.active ? Colors.white : AppColors.soft,
              padding: const EdgeInsets.fromLTRB(6, 10, 12, 10),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                ReorderableDragStartListener(
                  index: index,
                  enabled: !_busy,
                  child: const Padding(padding: EdgeInsets.fromLTRB(6, 12, 6, 12), child: Icon(Icons.drag_indicator_rounded, color: AppColors.muted)),
                ),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    Row(children: [
                      Container(
                        width: 28,
                        height: 28,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(color: draft.active ? AppColors.orangeSoft : AppColors.line, shape: BoxShape.circle),
                        child: Text('${index + 1}', style: TextStyle(color: draft.active ? AppColors.orangeText : AppColors.muted2, fontWeight: FontWeight.w700, fontSize: 13)),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: draft.name,
                          enabled: !_busy,
                          maxLength: 80,
                          textCapitalization: TextCapitalization.sentences,
                          decoration: InputDecoration(isDense: true, counterText: '', hintText: t('Name')),
                        ),
                      ),
                    ]),
                    const SizedBox(height: 8),
                    Row(children: [
                      SizedBox(
                        width: 120,
                        child: TextField(
                          controller: draft.price,
                          enabled: !_busy,
                          textDirection: TextDirection.ltr,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          decoration: const InputDecoration(prefixText: '€ ', isDense: true),
                        ),
                      ),
                      const Spacer(),
                      Text(t(draft.active ? 'Active' : 'Archived'), style: const TextStyle(fontSize: 13, color: AppColors.muted2)),
                      Switch(value: draft.active, onChanged: _busy ? null : (value) => setState(() => draft.active = value)),
                      if (draft.isNew || !draft.active)
                        IconButton(
                          tooltip: t('Delete {name}', {'name': draft.name.text}),
                          onPressed: _busy ? null : () => _remove(draft),
                          icon: const Icon(Icons.delete_outline_rounded, color: AppColors.red),
                        ),
                    ]),
                    if (note.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 2), child: Text(note, style: const TextStyle(color: AppColors.muted, fontSize: 12))),
                  ]),
                ),
              ]),
            ),
          );
        },
      );
    }
    return PopScope(
      canPop: count == 0,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final ok = await confirmAction(context, title: t('Discard your changes?'), message: t('Unsaved changes ({summary}) will be lost.', {'summary': summary}), confirm: t('Discard'), destructive: true);
        if (ok && context.mounted) {
          setState(() => _reset(_saved));
          Navigator.of(context).pop();
        }
      },
      child: Scaffold(
        appBar: AppBar(title: Text(t('Phases and pricing'))),
        body: body,
        bottomNavigationBar: count == 0
            ? null
            : Container(
                decoration: const BoxDecoration(color: Colors.white, border: Border(top: BorderSide(color: AppColors.line))),
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
                child: SafeArea(
                  top: false,
                  child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    Text(t('Unsaved changes: {count}', {'count': count}), style: const TextStyle(fontWeight: FontWeight.w600)),
                    Text(summary, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                    const SizedBox(height: 8),
                    Row(children: [
                      Expanded(child: OutlinedButton(onPressed: _busy ? null : _discard, child: Text(t('Discard')))),
                      const SizedBox(width: 10),
                      Expanded(
                        child: FilledButton(
                          onPressed: _busy ? null : _save,
                          child: _busy ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white)) : Text(t('Save template')),
                        ),
                      ),
                    ]),
                  ]),
                ),
              ),
      ),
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
