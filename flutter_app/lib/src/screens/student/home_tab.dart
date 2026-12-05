import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../i18n.dart';
import '../../models.dart';
import '../../theme.dart';
import '../../widgets.dart';
import 'journey_tab.dart';
import 'student_shell.dart';
import 'student_store.dart';
import 'universities.dart';

class HomeTab extends StatelessWidget {
  const HomeTab({super.key, required this.store, required this.goTo});
  final StudentStore store;
  final ValueChanged<int> goTo;

  String _greeting(Tr t, String name) {
    final hour = DateTime.now().hour;
    final first = name.split(' ').first;
    if (hour < 12) return t('Good morning, {name}', {'name': first});
    if (hour < 18) return t('Good afternoon, {name}', {'name': first});
    return t('Good evening, {name}', {'name': first});
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final overview = store.overview!;
    final application = overview.application;
    final apps = overview.applications;
    return Scaffold(
      appBar: studentBar(context, store,
          leading: GestureDetector(
            onTap: () => _pickApplication(context, apps),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              Flexible(child: Text(application?.university.isNotEmpty == true ? application!.university : t('Studio Italia'), overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600))),
              const Icon(Icons.keyboard_arrow_down_rounded, size: 20),
            ]),
          )),
      body: RefreshIndicator(
        color: AppColors.orange,
        onRefresh: store.load,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: [
          Text(_greeting(t, overview.student.name), style: display(context, 27)),
          const SizedBox(height: 14),
          if (application == null) ...[
            NoApplicationCard(icon: Icons.school_outlined, message: t('Choose your university and type of study. Your advisor is notified as soon as you create it.')),
            const SizedBox(height: 14),
            AppCard(
              padding: EdgeInsets.zero,
              child: _Row(icon: Icons.map_outlined, tone: Tone.orange, title: t('Explore universities'), subtitle: t('Regions, programmes and scholarships'), onTap: () => goTo(2)),
            ),
          ] else ...[
            if (application.archived) ...[_ArchivedBanner(store: store), const SizedBox(height: 14)],
            _NextStep(store: store, goTo: goTo),
            const SizedBox(height: 14),
            _JourneyCard(store: store, onTap: () => goTo(1)),
          ],
          if (store.nextCall != null) ...[const SizedBox(height: 14), _CallCard(call: store.nextCall!, advisor: overview.advisor)],
          if (application != null || overview.advisor != null) ...[
          const SizedBox(height: 14),
          AppCard(
            padding: EdgeInsets.zero,
            child: Column(children: [
              if (store.documentsToUpload.isNotEmpty) ...[
                _Row(
                  icon: Icons.description_outlined,
                  tone: Tone.orange,
                  title: store.documentsToUpload.length == 1 ? t('1 document to upload') : t('{count} documents to upload', {'count': store.documentsToUpload.length}),
                  onTap: () => goTo(3),
                ),
                const Divider(),
              ],
              if (application != null)
                _Row(
                  icon: Icons.school_outlined,
                  title: application.university,
                  subtitle: [
                    if (application.studyType.isNotEmpty) t(_studyType(application.studyType)),
                    if (application.applicationDate != null) t('applied {date}', {'date': t.dayMonth(application.applicationDate!)}),
                  ].join(' · '),
                  onTap: () => goTo(2),
                ),
              if (overview.advisor != null) ...[
                if (application != null) const Divider(),
                _Row(icon: Icons.chat_bubble_outline_rounded, title: overview.advisor!.name, subtitle: t('Your advisor'), onTap: () => goTo(4)),
              ],
            ]),
          ),
          ],
          if (application != null && !application.archived) ...[
            const SizedBox(height: 6),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: TextButton.icon(
                style: TextButton.styleFrom(foregroundColor: AppColors.muted2),
                onPressed: () => _archive(context),
                icon: const Icon(Icons.archive_outlined, size: 18),
                label: Text(t('Archive this application')),
              ),
            ),
          ],
        ]),
      ),
    );
  }

  Future<void> _archive(BuildContext context) async {
    final t = tr(context);
    final ok = await confirmAction(context,
        title: t('Archive this application?'),
        message: t('Use this if you are no longer pursuing it. Your advisor is told, and you can restore it later from the application list.'),
        confirm: t('Archive'));
    if (!ok) return;
    try {
      await store.setArchived(true);
      if (context.mounted) showMessage(context, t('Application archived'));
    } catch (error) {
      if (context.mounted) showMessage(context, errorText(context, error));
    }
  }

  void _pickApplication(BuildContext context, List<Application> apps) {
    final t = tr(context);
    final sorted = [...apps.where((app) => !app.archived), ...apps.where((app) => app.archived)];
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (context) => SafeArea(
        child: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
          for (final app in sorted)
            ListTile(
              leading: IconTile(app.archived ? Icons.archive_outlined : Icons.school_outlined, size: 36),
              title: Text(app.university.isEmpty ? app.title : app.university, style: TextStyle(color: app.archived ? AppColors.muted : null)),
              subtitle: Text(app.archived ? '${app.title} · ${t('Archived')}' : app.title),
              trailing: app.id == store.applicationId ? const Icon(Icons.check_rounded, color: AppColors.green) : null,
              onTap: () {
                Navigator.pop(context);
                store.switchApplication(app.id);
              },
            ),
          const Divider(),
          ListTile(
            leading: const IconTile(Icons.add_rounded, background: AppColors.orangeSoft, color: AppColors.orangeInk, size: 36),
            title: Text(tr(context)('New application')),
            onTap: () {
              final navigator = Navigator.of(context);
              navigator.pop();
              navigator.push(MaterialPageRoute(builder: (_) => const NewApplicationScreen()));
            },
          ),
          ]),
        ),
      ),
    );
  }
}

/// Shown on Home while the selected application is archived.
class _ArchivedBanner extends StatelessWidget {
  const _ArchivedBanner({required this.store});
  final StudentStore store;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return AppCard(
      color: AppColors.soft,
      child: Row(children: [
        const IconTile(Icons.archive_outlined, background: Colors.white, color: AppColors.muted2),
        const SizedBox(width: 12),
        Expanded(child: Text(t('This application is archived'), style: const TextStyle(fontWeight: FontWeight.w600))),
        TextButton(
          onPressed: () async {
            try {
              await store.setArchived(false);
              if (context.mounted) showMessage(context, t('Application restored'));
            } catch (error) {
              if (context.mounted) showMessage(context, errorText(context, error));
            }
          },
          child: Text(t('Restore')),
        ),
      ]),
    );
  }
}

String _studyType(String value) => switch (value) {
      'BACHELOR' => 'Bachelor',
      'MASTER' => 'Master',
      'PHD' => 'PhD',
      'COURSE' => 'Course',
      _ => value,
    };

class _NextStep extends StatelessWidget {
  const _NextStep({required this.store, required this.goTo});
  final StudentStore store;
  final ValueChanged<int> goTo;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final phase = store.currentPhase;
    String title;
    String? body;
    String? action;
    VoidCallback? onAction;
    if (phase == null) {
      title = t('Your advisor is preparing your journey');
    } else if (store.currentNeedsPayment) {
      title = t('Pay for {phase}', {'phase': t.server(phase.name)});
      action = '${t('Pay')} ${t.money(phase.priceCents)}';
      onAction = () => payForCurrentPhase(context, store);
    } else if (store.currentPaymentProcessing) {
      title = t('Your payment is processing');
      body = t('We will unlock {phase} once the payment is confirmed.', {'phase': t.server(phase.name)});
    } else if (!phase.priceShared && store.documentsToUpload.isEmpty) {
      title = t('{phase} price coming soon', {'phase': t.server(phase.name)});
      body = t('Your advisor shares the price once this phase is confirmed for you. You will be notified.');
    } else if (store.documentsToUpload.isNotEmpty) {
      title = t('Upload your documents');
      action = t('Open documents');
      onAction = () => goTo(3);
    } else {
      title = t.server(phase.name);
      body = t('Your advisor is working on this phase.');
    }
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(color: AppColors.navy, borderRadius: BorderRadius.circular(20)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text(t('Next step').toUpperCase(), style: TextStyle(color: AppColors.peach, fontSize: 11, fontWeight: FontWeight.w600, letterSpacing: isArabic(context) ? 0 : 1.3)),
        const SizedBox(height: 10),
        Text(title, style: display(context, 21, color: Colors.white)),
        if (body != null) ...[const SizedBox(height: 6), Text(body, style: const TextStyle(color: AppColors.navyMuted, fontSize: 13, height: 1.5))],
        if (action != null) ...[
          const SizedBox(height: 14),
          FilledButton(style: FilledButton.styleFrom(backgroundColor: AppColors.orange, foregroundColor: AppColors.navy), onPressed: onAction, child: Text(action)),
        ],
      ]),
    );
  }
}

class _JourneyCard extends StatelessWidget {
  const _JourneyCard({required this.store, required this.onTap});
  final StudentStore store;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final phases = store.phases;
    if (phases.isEmpty) return const SizedBox.shrink();
    final done = phases.where((phase) => phase.isDone).length;
    final current = store.currentPhase;
    final dots = <Widget>[];
    for (var i = 0; i < phases.length; i++) {
      final phase = phases[i];
      if (i > 0) dots.add(Expanded(child: Container(height: 2, margin: const EdgeInsets.symmetric(horizontal: 4), color: phase.isDone || phase.isCurrent ? AppColors.greenLine : AppColors.line2)));
      dots.add(_Dot(phase: phase));
    }
    return AppCard(
      onTap: onTap,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [
          Expanded(child: Text(t('Your journey'), style: display(context, 17))),
          Text(t('{done} of {total}', {'done': done, 'total': phases.length}), style: const TextStyle(color: AppColors.muted, fontSize: 13)),
        ]),
        const SizedBox(height: 14),
        Row(children: dots),
        if (current != null) ...[
          const SizedBox(height: 14),
          Row(children: [
            Expanded(child: Text(t.server(current.name), style: const TextStyle(fontWeight: FontWeight.w600))),
            if (store.currentNeedsPayment) StatusChip(t('Payment required'), tone: Tone.orange) else if (store.currentPaymentProcessing) StatusChip(t('Processing'), tone: Tone.blue) else StatusChip(t('In progress'), tone: Tone.orange),
          ]),
        ],
      ]),
    );
  }
}

class _Dot extends StatelessWidget {
  const _Dot({required this.phase});
  final Phase phase;

  @override
  Widget build(BuildContext context) {
    if (phase.isDone) {
      return Container(width: 26, height: 26, decoration: const BoxDecoration(color: AppColors.greenSoft, shape: BoxShape.circle), child: const Icon(Icons.check_rounded, size: 15, color: AppColors.green));
    }
    final current = phase.isCurrent;
    return Container(
      width: 26,
      height: 26,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: current ? AppColors.orange : Colors.white,
        shape: BoxShape.circle,
        border: current ? null : Border.all(color: const Color(0xFFC8D3DE), width: 1.5),
        boxShadow: current ? const [BoxShadow(color: Color(0x33ED8B45), spreadRadius: 5)] : null,
      ),
      child: Text('${phase.order}', style: TextStyle(fontFamily: textFont, fontSize: 12, fontWeight: FontWeight.w700, color: current ? AppColors.navy : AppColors.muted2)),
    );
  }
}

class _CallCard extends StatelessWidget {
  const _CallCard({required this.call, this.advisor});
  final Appointment call;
  final Person? advisor;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final start = call.startsAt!;
    final joinable = call.meetingUrl.isNotEmpty;
    return AppCard(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      child: Row(children: [
        Container(
          width: 50,
          height: 54,
          decoration: BoxDecoration(color: AppColors.blueSoft, borderRadius: BorderRadius.circular(12)),
          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
            Text(t.monthShort(start).toUpperCase(), style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, color: AppColors.link)),
            Text('${start.toLocal().day}', style: displayNumber(20, color: AppColors.navy)),
          ]),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(t('Consulting call'), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
            const SizedBox(height: 2),
            Text('${t.weekdayTime(start)} · ${t('{minutes} min', {'minutes': call.minutes})}', style: const TextStyle(color: AppColors.muted, fontSize: 13)),
          ]),
        ),
        if (joinable)
          FilledButton.icon(
            style: FilledButton.styleFrom(minimumSize: const Size(0, 40), backgroundColor: AppColors.navy, padding: const EdgeInsets.symmetric(horizontal: 14)),
            onPressed: () => launchUrl(Uri.parse(call.meetingUrl), mode: LaunchMode.externalApplication),
            icon: const Icon(Icons.videocam_outlined, size: 18),
            label: Text(t('Join')),
          ),
      ]),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({required this.icon, required this.title, this.subtitle, this.onTap, this.tone});
  final IconData icon;
  final String title;
  final String? subtitle;
  final VoidCallback? onTap;
  final Tone? tone;

  @override
  Widget build(BuildContext context) {
    final orange = tone == Tone.orange;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
        child: Row(children: [
          IconTile(icon, background: orange ? AppColors.orangeSoft : AppColors.soft, color: orange ? AppColors.orangeInk : AppColors.navy),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
              if (subtitle != null && subtitle!.isNotEmpty) Text(subtitle!, style: const TextStyle(fontSize: 13, color: AppColors.muted)),
            ]),
          ),
          const Icon(Icons.chevron_right_rounded, color: AppColors.muted, textDirection: null),
        ]),
      ),
    );
  }
}
