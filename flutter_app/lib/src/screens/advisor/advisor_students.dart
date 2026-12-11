import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:material_ui/material_ui.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../models.dart';
import '../../theme.dart';
import '../../widgets.dart';
import '../auth_screens.dart' show FormError, OrangeButton;
import '../common/conversations.dart';
import '../common/document_viewer.dart';
import '../student/universities.dart' show FilterPill;
import 'advisor_shell.dart';
import 'advisor_store.dart';

/// Opens a student's screen. [tab]: 0 profile, 1 journey, 2 documents, 3 payments.
Future<void> openStudent(BuildContext context, AdvisorStore store, String applicationId, {int tab = 0}) =>
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => StudentDetailScreen(store: store, applicationId: applicationId, initialTab: tab)));

class StudentsTab extends StatefulWidget {
  const StudentsTab({super.key, required this.store});
  final AdvisorStore store;

  @override
  State<StudentsTab> createState() => _StudentsTabState();
}

class _StudentsTabState extends State<StudentsTab> {
  String _query = '';
  // null: all, 0: waiting on me, n: phase n, -1: archived
  int? _filter;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final store = widget.store;
    final archived = store.archivedStudents;
    final active = store.students;
    final students = _filter == -1 ? archived : active;
    final waiting = active.where(store.waitingOnMe).length;
    final orders = active.map((item) => item.currentPhase?.order).whereType<int>().toSet().toList()..sort();
    final query = _query.trim().toLowerCase();
    final shown = students.where((item) {
      if (_filter == 0 && !store.waitingOnMe(item)) return false;
      if (_filter != null && _filter! > 0 && item.currentPhase?.order != _filter) return false;
      return query.isEmpty || '${item.student.name} ${item.student.email} ${item.university}'.toLowerCase().contains(query);
    }).toList()
      ..sort((a, b) => (store.waitingOnMe(b) ? 1 : 0).compareTo(store.waitingOnMe(a) ? 1 : 0));
    final notStarted = store.notStarted.where((person) => query.isEmpty || '${person.name} ${person.email}'.toLowerCase().contains(query)).toList();
    return Scaffold(
      appBar: advisorBar(context, store, title: t('Students'), actions: [
        IconButton(tooltip: t('New student'), onPressed: () => showNewStudentSheet(context, store), icon: const Icon(Icons.add_rounded)),
      ]),
      body: RefreshIndicator(
        color: AppColors.orange,
        onRefresh: store.load,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: [
          TextField(
            onChanged: (value) => setState(() => _query = value),
            decoration: InputDecoration(hintText: t('Search students'), prefixIcon: const Icon(Icons.search_rounded, color: AppColors.muted)),
          ),
          const SizedBox(height: 10),
          SizedBox(
            height: 38,
            child: ListView(scrollDirection: Axis.horizontal, children: [
              FilterPill(label: t('All'), count: active.length, selected: _filter == null, onTap: () => setState(() => _filter = null)),
              FilterPill(label: t('Waiting on me'), count: waiting, selected: _filter == 0, onTap: () => setState(() => _filter = 0)),
              for (final order in orders) FilterPill(label: t('Phase {number}', {'number': order}), selected: _filter == order, onTap: () => setState(() => _filter = order)),
              if (archived.isNotEmpty) FilterPill(label: t('Archived'), count: archived.length, selected: _filter == -1, onTap: () => setState(() => _filter = -1)),
            ]),
          ),
          const SizedBox(height: 12),
          if (shown.isEmpty && notStarted.isEmpty)
            EmptyState(icon: Icons.people_outline_rounded, title: t(students.isEmpty ? 'No students yet' : 'No students match'), body: students.isEmpty ? t('Add a student with the + button.') : null)
          else if (shown.isNotEmpty)
            AppCard(
              padding: EdgeInsets.zero,
              child: Column(children: [
                for (var i = 0; i < shown.length; i++) ...[
                  if (i > 0) const Divider(),
                  _StudentRow(student: shown[i], waiting: store.waitingOnMe(shown[i]), onTap: () => openStudent(context, store, shown[i].applicationId)),
                ],
              ]),
            ),
          if (notStarted.isNotEmpty && (_filter == null)) ...[
            const SizedBox(height: 16),
            SectionTitle(t('No application yet'), trailing: Text('${notStarted.length}', style: const TextStyle(color: AppColors.muted))),
            AppCard(
              padding: EdgeInsets.zero,
              child: Column(children: [
                for (var i = 0; i < notStarted.length; i++) ...[
                  if (i > 0) const Divider(),
                  ListTile(
                    leading: PersonAvatar(notStarted[i].name, size: 38, userId: notStarted[i].id, hasPhoto: notStarted[i].hasPhoto),
                    title: Text(notStarted[i].name, style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text(notStarted[i].email, textDirection: TextDirection.ltr),
                  ),
                ],
              ]),
            ),
          ],
        ]),
      ),
    );
  }
}

class _StudentRow extends StatelessWidget {
  const _StudentRow({required this.student, required this.waiting, required this.onTap});
  final AdvisorStudent student;
  final bool waiting;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final phases = student.phases;
    final current = student.currentPhase;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(children: [
          PersonAvatar(student.student.name, size: 40, userId: student.student.id, hasPhoto: student.student.hasPhoto),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(student.student.name, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15)),
              Text(student.university, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: AppColors.muted, fontSize: 13)),
            ]),
          ),
          const SizedBox(width: 8),
          Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Row(mainAxisSize: MainAxisSize.min, children: [
              for (final phase in phases)
                Container(
                  width: 12,
                  height: 4,
                  margin: const EdgeInsets.only(left: 2),
                  decoration: BoxDecoration(borderRadius: BorderRadius.circular(2), color: phase.isDone ? AppColors.greenLine : phase.isCurrent ? AppColors.orange : AppColors.line2),
                ),
            ]),
            const SizedBox(height: 5),
            Text(current == null ? t(student.status == 'COMPLETED' ? 'Completed' : 'Not started') : t('Phase {number}', {'number': current.order}), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
          ]),
          const SizedBox(width: 8),
          Container(width: 8, height: 8, decoration: BoxDecoration(shape: BoxShape.circle, color: waiting ? AppColors.orange : Colors.transparent)),
        ]),
      ),
    );
  }
}

class StudentDetailScreen extends StatefulWidget {
  const StudentDetailScreen({super.key, required this.store, required this.applicationId, this.initialTab = 0});
  final AdvisorStore store;
  final String applicationId;
  final int initialTab;

  @override
  State<StudentDetailScreen> createState() => _StudentDetailScreenState();
}

class _StudentDetailScreenState extends State<StudentDetailScreen> {
  late int _tab = widget.initialTab;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return ListenableBuilder(
      listenable: widget.store,
      builder: (context, _) {
        final item = widget.store.byApplication(widget.applicationId);
        if (item == null) return Scaffold(appBar: AppBar(), body: EmptyState(icon: Icons.person_off_outlined, title: t('This student is no longer assigned to you')));
        final current = item.currentPhase;
        return Scaffold(
          appBar: AppBar(title: Text(t('Students')), actions: [
            PopupMenuButton<String>(
              icon: const Icon(Icons.more_vert_rounded),
              onSelected: (value) => switch (value) {
                'archive' => _setArchived(context, widget.store, item, !item.archived),
                'delete' => _deleteStudent(context, widget.store, item),
                _ => showScheduleCallSheet(context, widget.store, item),
              },
              itemBuilder: (context) => [
                if (!item.archived) PopupMenuItem(value: 'call', child: Text(t('Schedule a call'))),
                PopupMenuItem(value: 'archive', child: Text(t(item.archived ? 'Restore application' : 'Archive application'))),
                PopupMenuItem(value: 'delete', child: Text(t('Delete student'), style: const TextStyle(color: AppColors.red))),
              ],
            ),
          ]),
          body: RefreshIndicator(
            color: AppColors.orange,
            onRefresh: widget.store.load,
            child: ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 32), children: [
              Center(child: PersonAvatar(item.student.name, size: 72, userId: item.student.id, hasPhoto: item.student.hasPhoto)),
              const SizedBox(height: 10),
              Text(item.student.name, textAlign: TextAlign.center, style: display(context, 24)),
              const SizedBox(height: 2),
              Text(
                [item.university, if (current != null) t('Phase {number}', {'number': current.order})].join(' · '),
                textAlign: TextAlign.center,
                style: const TextStyle(color: AppColors.muted),
              ),
              if (item.programme.isNotEmpty) Text(item.programme, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted, fontSize: 13)),
              if (item.archived) ...[
                const SizedBox(height: 8),
                Center(child: StatusChip(t('Archived'), icon: Icons.archive_outlined)),
                if (archiveReasonLabel(item.archiveReason) != null || item.archiveNote.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      [
                        if (archiveReasonLabel(item.archiveReason) != null) t(archiveReasonLabel(item.archiveReason)!),
                        if (item.archiveNote.isNotEmpty) '“${item.archiveNote}”',
                      ].join(' · '),
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: AppColors.muted, fontSize: 13),
                    ),
                  ),
              ],
              const SizedBox(height: 14),
              Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                _Action(
                  icon: Icons.chat_bubble_outline_rounded,
                  label: t('Message'),
                  onTap: () => ConversationScreen.open(context, applicationId: item.applicationId, studentName: item.student.name, onChanged: widget.store.load),
                ),
                const SizedBox(width: 28),
                _Action(icon: Icons.upload_file_outlined, label: t('Request'), onTap: () => showRequestDocumentSheet(context, widget.store, item)),
                if (!item.archived) ...[
                  const SizedBox(width: 28),
                  _Action(icon: Icons.event_outlined, label: t('Call'), onTap: () => showScheduleCallSheet(context, widget.store, item)),
                ],
              ]),
              const SizedBox(height: 16),
              Segments(labels: [t('Profile'), t('Journey'), t('Documents'), t('Payments')], selected: _tab, onChanged: (value) => setState(() => _tab = value)),
              const SizedBox(height: 12),
              if (_tab == 0) StudentProfileDetails(store: widget.store, item: item),
              if (_tab == 1) _JourneyList(store: widget.store, item: item),
              if (_tab == 2) _DocumentList(store: widget.store, item: item),
              if (_tab == 3) _PaymentList(store: widget.store, item: item),
            ]),
          ),
        );
      },
    );
  }
}

/// Why an application is archived; the same codes and English labels as lib/archive-reasons.ts on the website.
const archiveReasons = <(String, String)>[
  ('COST', 'The phases cost too much'),
  ('CHANGED_PLANS', 'Changed plans or postponed'),
  ('OTHER_COUNTRY', 'Chose another country'),
  ('OTHER_AGENCY', 'Going with another agency or alone'),
  ('NOT_ADMITTED', 'Not admitted or no suitable programme'),
  ('VISA', 'Visa or document problems'),
  ('NO_RESPONSE', 'Stopped responding'),
  ('DUPLICATE', 'Duplicate or test application'),
  ('OTHER', 'Other reason'),
];

String? archiveReasonLabel(String code) => archiveReasons.where((reason) => reason.$1 == code).firstOrNull?.$2;

Future<void> _setArchived(BuildContext context, AdvisorStore store, AdvisorStudent item, bool archived) async {
  final t = tr(context);
  if (archived) {
    final done = await showFormSheet<bool>(context, title: t('Archive this application'), builder: (sheet) => _ArchiveForm(store: store, item: item));
    if (done == true && context.mounted) showMessage(context, t('Application archived'));
    return;
  }
  final ok = await confirmAction(context,
      title: t('Restore this application?'),
      message: t('{name} gets it back in their active applications and is told. Its documents, payments and messages are as they were.', {'name': item.student.name}),
      confirm: t('Restore'));
  if (!ok || !context.mounted) return;
  try {
    await store.setArchived(item.applicationId, false);
    if (context.mounted) showMessage(context, t('Application restored'));
  } catch (error) {
    if (context.mounted) showMessage(context, errorText(context, error));
  }
}

/// Permanently deletes a (test) student after the advisor types their email. Students with paid, processing or
/// refunded payments are kept (the portal refuses too).
Future<void> _deleteStudent(BuildContext context, AdvisorStore store, AdvisorStudent item) async {
  final t = tr(context);
  final kept = store.studentsIncludingArchived
      .where((other) => other.student.id == item.student.id)
      .any((other) => other.payments.any((payment) => const ['PAID', 'PROCESSING', 'REFUNDED'].contains(payment.status)));
  if (kept) {
    await confirmAction(context, title: t('Delete student'), message: t('This student has paid or processing payments, so their records are kept. Archive the application instead.'), confirm: t('OK'));
    return;
  }
  final deleted = await showFormSheet<bool>(context, title: t('Delete {name}?', {'name': item.student.name}), builder: (sheet) => _DeleteStudentForm(store: store, item: item));
  if (deleted == true && context.mounted) {
    Navigator.of(context).pop();
    showMessage(context, t('Student deleted'));
  }
}

class _DeleteStudentForm extends StatefulWidget {
  const _DeleteStudentForm({required this.store, required this.item});
  final AdvisorStore store;
  final AdvisorStudent item;

  @override
  State<_DeleteStudentForm> createState() => _DeleteStudentFormState();
}

class _DeleteStudentFormState extends State<_DeleteStudentForm> {
  final _email = TextEditingController();
  bool _busy = false;
  String? _error;

  bool get _matches => _email.text.trim().toLowerCase() == widget.item.student.email.trim().toLowerCase();

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_matches) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await appState.api.delete('/api/advisor/students/${Uri.encodeComponent(widget.item.student.id)}', {'confirmEmail': _email.text.trim()});
      await widget.store.load();
      if (mounted) Navigator.pop(context, true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = errorText(context, error);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final email = widget.item.student.email;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Text(
          t('This permanently deletes the account with its applications, documents and files, messages, calls, unpaid payment records and history. It cannot be undone. Use it for test accounts; for a real student who stops, archive the application instead.'),
          style: const TextStyle(color: AppColors.muted, fontSize: 14, height: 1.4),
        ),
      ),
      LabeledField(
        label: t('Type {email} to confirm', {'email': email}),
        child: TextField(
          controller: _email,
          enabled: !_busy,
          keyboardType: TextInputType.emailAddress,
          autocorrect: false,
          textDirection: TextDirection.ltr,
          decoration: InputDecoration(hintText: email),
          onChanged: (_) => setState(() {}),
        ),
      ),
      FormError(_error),
      FilledButton.icon(
        style: FilledButton.styleFrom(backgroundColor: AppColors.red, minimumSize: const Size.fromHeight(48)),
        onPressed: _busy || !_matches ? null : _submit,
        icon: _busy ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : const Icon(Icons.delete_outline_rounded),
        label: Text(t('Delete permanently')),
      ),
    ]);
  }
}

/// Pick why the application is archived (required) and add an optional note (required for "Other reason").
class _ArchiveForm extends StatefulWidget {
  const _ArchiveForm({required this.store, required this.item});
  final AdvisorStore store;
  final AdvisorStudent item;

  @override
  State<_ArchiveForm> createState() => _ArchiveFormState();
}

class _ArchiveFormState extends State<_ArchiveForm> {
  final _note = TextEditingController();
  String? _reason;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final t = tr(context);
    if (_reason == null) {
      setState(() => _error = t('Choose a reason'));
      return;
    }
    if (_reason == 'OTHER' && _note.text.trim().isEmpty) {
      setState(() => _error = t('Add a short note about the reason'));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.store.setArchived(widget.item.applicationId, true, reason: _reason, note: _note.text);
      if (mounted) Navigator.pop(context, true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = errorText(context, error);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final item = widget.item;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Text(
          t('{application} leaves your active students. Its history stays, {name} keeps their account and is told, and you can restore it at any time.', {'application': item.university.isEmpty ? t('This application') : item.university, 'name': item.student.name}),
          style: const TextStyle(color: AppColors.muted, fontSize: 14, height: 1.4),
        ),
      ),
      LabeledField(
        label: t('Why is it being archived?'),
        child: Wrap(spacing: 8, runSpacing: 4, children: [
          for (final reason in archiveReasons)
            ChoiceChip(
              label: Text(t(reason.$2)),
              selected: _reason == reason.$1,
              onSelected: _busy ? null : (_) => setState(() {
                _reason = reason.$1;
                _error = null;
              }),
            ),
        ]),
      ),
      LabeledField(
        label: t(_reason == 'OTHER' ? 'Note' : 'Note (optional)'),
        child: TextField(
          controller: _note,
          enabled: !_busy,
          minLines: 2,
          maxLines: 4,
          maxLength: 500,
          textCapitalization: TextCapitalization.sentences,
          decoration: InputDecoration(hintText: t('What did the student say? Anything to remember if they come back…')),
        ),
      ),
      FormError(_error),
      OrangeButton(label: t('Archive application'), icon: Icons.archive_outlined, busy: _busy, onPressed: _submit),
    ]);
  }
}

class _Action extends StatelessWidget {
  const _Action({required this.icon, required this.label, required this.onTap});
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(6),
          child: Column(children: [
            Container(
              width: 46,
              height: 46,
              decoration: BoxDecoration(color: Colors.white, shape: BoxShape.circle, border: Border.all(color: AppColors.line2)),
              child: Icon(icon, size: 21, color: AppColors.navy),
            ),
            const SizedBox(height: 5),
            Text(label, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w500)),
          ]),
        ),
      );
}

/// The student's personal details, study destination, other applications and calls: what an advisor
/// needs to know about the person before a call or a review.
class StudentProfileDetails extends StatelessWidget {
  const StudentProfileDetails({super.key, required this.store, required this.item});
  final AdvisorStore store;
  final AdvisorStudent item;

  static const _studyTypes = {'COURSE': 'Course', 'BACHELOR': 'Bachelor', 'MASTER': 'Master', 'PHD': 'PhD'};

  static int? ageFrom(String dateOfBirth, [DateTime? today]) {
    final birth = DateTime.tryParse(dateOfBirth.length >= 10 ? dateOfBirth.substring(0, 10) : dateOfBirth);
    if (birth == null) return null;
    final now = today ?? DateTime.now();
    var age = now.year - birth.year;
    if (now.month < birth.month || (now.month == birth.month && now.day < birth.day)) age -= 1;
    return age >= 0 && age < 130 ? age : null;
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final json = item.json['student'] as Map<String, dynamic>? ?? const {};
    final phone = '${json['phone'] ?? ''}'.trim();
    final city = '${json['city'] ?? ''}'.trim();
    final dateOfBirth = '${json['dateOfBirth'] ?? ''}'.trim();
    final birth = DateTime.tryParse(dateOfBirth);
    final age = ageFrom(dateOfBirth);
    final application = item.application;
    final studyType = _studyTypes['${application['studyType'] ?? ''}'];
    final applied = DateTime.tryParse('${application['applicationDate'] ?? ''}');
    final others = store.studentsIncludingArchived.where((other) => other.student.id == item.student.id && other.applicationId != item.applicationId).toList();
    final upcoming = store.appointments.where((call) => call['applicationId'] == item.applicationId).toList();
    final past = store.pastAppointments.where((call) => call['applicationId'] == item.applicationId).toList();
    final missing = Text(t('Not filled'), style: const TextStyle(color: AppColors.muted));
    // What the student wrote when starting the application (JSON from the intake form; plain text from older versions).
    final studies = _intake(application['previousStudies'], 'fieldOfStudy');
    final certificate = _intake(application['languageCertifications'], 'type');

    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _Section(title: t('Personal details'), rows: [
        _DetailRow(label: t('Email'), value: Text(item.student.email, textDirection: TextDirection.ltr), onTap: item.student.email.isEmpty ? null : () => launchUrl(Uri(scheme: 'mailto', path: item.student.email))),
        _DetailRow(label: t('Phone'), value: phone.isEmpty ? missing : Text(phone, textDirection: TextDirection.ltr), onTap: phone.isEmpty ? null : () => launchUrl(Uri(scheme: 'tel', path: phone.replaceAll(RegExp(r'\s+'), '')))),
        _DetailRow(label: t('City'), value: city.isEmpty ? missing : Text(city)),
        _DetailRow(label: t('Date of birth'), value: birth == null ? missing : Text(age == null ? t.date(birth) : '${t.date(birth)} · ${t('{age} years', {'age': age})}')),
      ]),
      const SizedBox(height: 14),
      _Section(title: t('Study destination'), rows: [
        _DetailRow(label: t('University'), value: item.university.isEmpty ? missing : Text(item.university)),
        if (item.programme.isNotEmpty) _DetailRow(label: t('Programme'), value: Text(item.programme)),
        _DetailRow(label: t('Type of study'), value: studyType == null ? missing : Text(t(studyType))),
        _DetailRow(label: t('Date of application'), value: applied == null ? missing : Text(t.date(applied))),
      ]),
      if (studies.isNotEmpty) ...[
        const SizedBox(height: 14),
        _Section(title: t('Previous studies'), rows: [
          for (final (label, key) in [('Education level', 'educationLevel'), ('Country', 'country'), ('University or institution', 'university'), ('Field of study', 'fieldOfStudy'), ('Graduation year', 'graduationYear')])
            _DetailRow(label: t(label), value: '${studies[key] ?? ''}'.trim().isEmpty ? missing : Text(key == 'educationLevel' || key == 'country' ? t('${studies[key]}') : '${studies[key]}')),
        ]),
      ],
      if (certificate.isNotEmpty) ...[
        const SizedBox(height: 14),
        _Section(title: t('Language certifications'), rows: [
          _DetailRow(label: t('Certificate type'), value: Text(t('${certificate['type'] ?? 'None'}'))),
          if ('${certificate['level'] ?? ''}'.trim().isNotEmpty) _DetailRow(label: t('Score or level'), value: Text('${certificate['level']}')),
          if (DateTime.tryParse('${certificate['date'] ?? ''}') != null) _DetailRow(label: t('Issue date'), value: Text(t.date(DateTime.parse('${certificate['date']}')))),
        ]),
      ],
      if (others.isNotEmpty) ...[
        const SizedBox(height: 14),
        _Section(title: t('Applications'), rows: [
          for (final other in others)
            _DetailRow(
              label: other.university.isEmpty ? '${other.application['title'] ?? ''}' : other.university,
              value: Text(other.archived ? t('Archived') : t('Phase {number}', {'number': other.currentPhase?.order ?? '-'})),
              onTap: () => Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => StudentDetailScreen(store: store, applicationId: other.applicationId))),
            ),
        ]),
      ],
      const SizedBox(height: 14),
      _Section(title: t('Calls'), rows: [
        if (upcoming.isEmpty && past.isEmpty) _DetailRow(label: t('No calls yet'), value: const SizedBox.shrink()),
        for (final call in upcoming) _callRow(context, call, upcoming: true),
        for (final call in past) _callRow(context, call, upcoming: false),
      ]),
    ]);
  }

  static Map<String, dynamic> _intake(dynamic value, String textKey) {
    final text = '${value ?? ''}'.trim();
    if (text.isEmpty) return const {};
    try {
      final decoded = jsonDecode(text);
      if (decoded is Map<String, dynamic>) return decoded;
    } catch (_) {}
    return {textKey: text};
  }

  Widget _callRow(BuildContext context, Map<String, dynamic> call, {required bool upcoming}) {
    final t = tr(context);
    final starts = DateTime.tryParse('${call['startsAt']}')?.toLocal();
    final held = call['status'] == 'COMPLETED';
    final url = '${call['meetingUrl'] ?? ''}';
    return _DetailRow(
      label: starts == null ? '' : '${t.dayMonth(starts)} · ${t.time(starts)}',
      value: StatusChip(t(upcoming ? 'Upcoming' : held ? 'Held' : 'Missed'), tone: upcoming ? Tone.blue : held ? Tone.green : Tone.red),
      onTap: upcoming && url.isNotEmpty ? () => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication) : null,
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.rows});
  final String title;
  final List<Widget> rows;

  @override
  Widget build(BuildContext context) => AppCard(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 6),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(title, style: display(context, 17)),
          const SizedBox(height: 4),
          for (var i = 0; i < rows.length; i++) ...[if (i > 0) const Divider(height: 1), rows[i]],
        ]),
      );
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value, this.onTap});
  final String label;
  final Widget value;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 11),
          child: Row(children: [
            Expanded(child: Text(label, style: const TextStyle(color: AppColors.muted, fontSize: 13))),
            const SizedBox(width: 12),
            Flexible(
              flex: 2,
              child: Align(
                alignment: AlignmentDirectional.centerEnd,
                child: DefaultTextStyle.merge(
                  textAlign: TextAlign.end,
                  style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14, color: onTap == null ? AppColors.ink : AppColors.link),
                  child: value,
                ),
              ),
            ),
          ]),
        ),
      );
}

class _JourneyList extends StatelessWidget {
  const _JourneyList({required this.store, required this.item});
  final AdvisorStore store;
  final AdvisorStudent item;

  Future<void> _move(BuildContext context, Phase phase) async {
    final t = tr(context);
    final ok = await confirmAction(context,
        title: t('Move to {phase}?', {'phase': t.server(phase.name)}), message: t('The student is told about the new phase. If it has a price, they are asked to pay before you start.'), confirm: t('Move'));
    if (!ok) return;
    try {
      await appState.api.post('/api/advisor/phases/${Uri.encodeComponent(phase.id)}/move', {});
      await store.load();
    } catch (error) {
      if (context.mounted) showMessage(context, errorText(context, error));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final phases = item.phases;
    return AppCard(
      padding: EdgeInsets.zero,
      child: Column(children: [
        for (var i = 0; i < phases.length; i++) ...[
          if (i > 0) const Divider(),
          ListTile(
            leading: Container(
              width: 30,
              height: 30,
              alignment: Alignment.center,
              decoration: BoxDecoration(shape: BoxShape.circle, color: phases[i].isDone ? AppColors.greenSoft : phases[i].isCurrent ? AppColors.orange : AppColors.soft),
              child: phases[i].isDone
                  ? const Icon(Icons.check_rounded, size: 17, color: AppColors.green)
                  : Text('${phases[i].order}', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13, color: phases[i].isCurrent ? AppColors.navy : AppColors.muted)),
            ),
            title: Text(t.server(phases[i].name), style: TextStyle(fontWeight: phases[i].isCurrent ? FontWeight.w700 : FontWeight.w500)),
            subtitle: Text(phases[i].priceCents > 0 ? t.money(phases[i].priceCents) : t('Included')),
            trailing: phases[i].isCurrent
                ? StatusChip(t('Current'), tone: Tone.orange)
                : TextButton(onPressed: () => _move(context, phases[i]), child: Text(t('Move here'))),
          ),
        ],
      ]),
    );
  }
}

class _DocumentList extends StatelessWidget {
  const _DocumentList({required this.store, required this.item});
  final AdvisorStore store;
  final AdvisorStudent item;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final documents = item.documents
      ..sort((a, b) => _rank(a.status).compareTo(_rank(b.status)));
    if (documents.isEmpty) return EmptyState(icon: Icons.description_outlined, title: t('No documents yet'), body: t('Request one with the Request button.'));
    return AppCard(
      padding: EdgeInsets.zero,
      child: Column(children: [
        for (var i = 0; i < documents.length; i++) ...[
          if (i > 0) const Divider(),
          _DocumentRow(store: store, item: item, document: documents[i]),
        ],
      ]),
    );
  }

  static int _rank(String status) => switch (status) { 'PENDING_REVIEW' => 0, 'REQUIRED' => 1, 'REJECTED' => 2, _ => 3 };
}

class _DocumentRow extends StatelessWidget {
  const _DocumentRow({required this.store, required this.item, required this.document});
  final AdvisorStore store;
  final AdvisorStudent item;
  final StudentDocument document;

  bool get _hasFile => document.json['hasFile'] == true;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final (label, tone) = switch (document.status) {
      'APPROVED' => ('Approved', Tone.green),
      'REJECTED' => ('Changes asked', Tone.red),
      'REQUIRED' => ('Requested', Tone.orange),
      _ => ('In review', Tone.blue),
    };
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
      leading: const IconTile(Icons.description_outlined, size: 36),
      title: Text(document.name, maxLines: 1, overflow: TextOverflow.ellipsis, textDirection: textDirectionOf(document.name), style: const TextStyle(fontWeight: FontWeight.w600)),
      subtitle: document.advisorNote.isEmpty ? null : Text(document.advisorNote, maxLines: 2, overflow: TextOverflow.ellipsis),
      trailing: document.status == 'PENDING_REVIEW'
          ? FilledButton(
              style: FilledButton.styleFrom(minimumSize: const Size(0, 36), padding: const EdgeInsets.symmetric(horizontal: 16), backgroundColor: AppColors.navy),
              onPressed: () => reviewDocument(context, store, item, document),
              child: Text(t('Review')),
            )
          : StatusChip(t(label), tone: tone, icon: document.status == 'APPROVED' ? Icons.check_rounded : null),
      onTap: _hasFile ? () => DocumentViewer.open(context, documentId: document.id, name: document.name, mimeType: document.mimeType, subtitle: item.student.name) : null,
    );
  }
}

/// Opens the document with Approve and Needs changes under it.
Future<void> reviewDocument(BuildContext context, AdvisorStore store, AdvisorStudent item, StudentDocument document) async {
  final t = tr(context);
  Future<void> decide(BuildContext viewer, String status, String note) async {
    try {
      await appState.api.patch('/api/advisor/documents/${Uri.encodeComponent(document.id)}', {'status': status, 'advisorNote': note});
      await store.load();
      if (viewer.mounted) {
        Navigator.pop(viewer);
        showMessage(viewer, status == 'APPROVED' ? t('Document approved') : t('Changes requested'));
      }
    } catch (error) {
      if (viewer.mounted) showMessage(viewer, errorText(viewer, error));
    }
  }

  await DocumentViewer.open<void>(
    context,
    documentId: document.id,
    name: document.name,
    mimeType: document.mimeType,
    subtitle: item.student.name,
    actions: Builder(
      builder: (viewer) => Row(children: [
        Expanded(
          child: OutlinedButton(
            style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(50)),
            onPressed: () async {
              final note = await showFormSheet<String>(viewer, title: t('Needs changes'), builder: (sheet) => const _NoteForm());
              if (note != null && viewer.mounted) await decide(viewer, 'REJECTED', note);
            },
            child: Text(t('Needs changes')),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: FilledButton.icon(
            style: FilledButton.styleFrom(backgroundColor: AppColors.green),
            onPressed: () => decide(viewer, 'APPROVED', ''),
            icon: const Icon(Icons.check_rounded),
            label: Text(t('Approve')),
          ),
        ),
      ]),
    ),
  );
}

class _NoteForm extends StatefulWidget {
  const _NoteForm();

  @override
  State<_NoteForm> createState() => _NoteFormState();
}

class _NoteFormState extends State<_NoteForm> {
  final _note = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      LabeledField(
        label: t('What should the student change?'),
        child: TextField(controller: _note, autofocus: true, minLines: 3, maxLines: 6, maxLength: 500, textCapitalization: TextCapitalization.sentences),
      ),
      FormError(_error),
      FilledButton(
        style: FilledButton.styleFrom(backgroundColor: AppColors.red),
        onPressed: () {
          if (_note.text.trim().isEmpty) {
            setState(() => _error = t('Tell the student what to change.'));
            return;
          }
          Navigator.pop(context, _note.text.trim());
        },
        child: Text(t('Ask for changes')),
      ),
    ]);
  }
}

class _PaymentList extends StatelessWidget {
  const _PaymentList({required this.store, required this.item});
  final AdvisorStore store;
  final AdvisorStudent item;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final payments = item.payments..sort((a, b) => (b.createdAt ?? DateTime(0)).compareTo(a.createdAt ?? DateTime(0)));
    if (payments.isEmpty) return EmptyState(icon: Icons.euro_rounded, title: t('No payments yet'), body: t('A payment is created when the student starts a paid phase.'));
    return AppCard(
      padding: EdgeInsets.zero,
      child: Column(children: [
        for (var i = 0; i < payments.length; i++) ...[
          if (i > 0) const Divider(),
          Builder(builder: (context) {
            final payment = payments[i];
            final phase = item.phases.where((phase) => phase.id == payment.phaseId).firstOrNull;
            final (label, tone) = paymentStatus(payment.status);
            final when = payment.paidAt ?? payment.createdAt;
            final manage = payment.json['canManage'] == true;
            return ListTile(
              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
              leading: IconTile(Icons.euro_rounded, background: payment.status == 'PAID' ? AppColors.greenSoft : AppColors.soft, color: payment.status == 'PAID' ? AppColors.green : AppColors.navy, size: 36),
              title: Text(phase == null ? t('Payment') : t.server(phase.name), style: const TextStyle(fontWeight: FontWeight.w600)),
              subtitle: Text([t.money(payment.amountCents, payment.currency), if (when != null) t.dayMonth(when)].join(' · ')),
              trailing: StatusChip(t(label), tone: tone),
              onTap: manage ? () => showEditPaymentSheet(context, store, item, payment) : null,
            );
          }),
        ],
      ]),
    );
  }
}

Future<void> showEditPaymentSheet(BuildContext context, AdvisorStore store, AdvisorStudent item, Payment payment) {
  final t = tr(context);
  final phase = item.phases.where((phase) => phase.id == payment.phaseId).firstOrNull;
  return showFormSheet<void>(context, title: t('Edit payment'), builder: (sheet) => _EditPaymentForm(store: store, payment: payment, subtitle: '${phase == null ? '' : t.server(phase.name)} · ${item.student.name}'));
}

class _EditPaymentForm extends StatefulWidget {
  const _EditPaymentForm({required this.store, required this.payment, required this.subtitle});
  final AdvisorStore store;
  final Payment payment;
  final String subtitle;

  @override
  State<_EditPaymentForm> createState() => _EditPaymentFormState();
}

class _EditPaymentFormState extends State<_EditPaymentForm> {
  late final _amount = TextEditingController(text: (widget.payment.amountCents / 100).toStringAsFixed(2));
  late final _note = TextEditingController(text: '${widget.payment.json['advisorNote'] ?? ''}');
  bool _busy = false;
  String? _error;

  String get _path => '/api/advisor/payments/${Uri.encodeComponent(widget.payment.id)}';

  @override
  void dispose() {
    _amount.dispose();
    _note.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action();
      await widget.store.load();
      if (mounted) Navigator.pop(context);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = errorText(context, error);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Text(widget.subtitle, style: const TextStyle(color: AppColors.muted)),
      const SizedBox(height: 12),
      LabeledField(
        label: t('Amount'),
        child: TextField(controller: _amount, textDirection: TextDirection.ltr, keyboardType: const TextInputType.numberWithOptions(decimal: true), decoration: const InputDecoration(prefixText: '€ ')),
      ),
      LabeledField(label: t('Note for the student'), child: TextField(controller: _note, minLines: 2, maxLines: 4, maxLength: 500, textCapitalization: TextCapitalization.sentences)),
      FormError(_error),
      FilledButton(
        onPressed: _busy
            ? null
            : () {
                final value = double.tryParse(_amount.text.replaceAll(',', '.').trim());
                if (value == null || value <= 0) {
                  setState(() => _error = t('Enter an amount above zero'));
                  return;
                }
                _run(() => appState.api.patch(_path, {'amountCents': (value * 100).round(), 'advisorNote': _note.text.trim()}));
              },
        child: Text(t('Save')),
      ),
      const SizedBox(height: 4),
      TextButton(
        onPressed: _busy
            ? null
            : () async {
                final ok = await confirmAction(context, title: t('Delete this payment record?'), message: t('Only unpaid records can be deleted.'), confirm: t('Delete'), destructive: true);
                if (ok) _run(() => appState.api.delete(_path));
              },
        child: Text(t('Delete record'), style: const TextStyle(color: AppColors.red)),
      ),
    ]);
  }
}

Future<void> showRequestDocumentSheet(BuildContext context, AdvisorStore store, AdvisorStudent item) {
  final t = tr(context);
  return showFormSheet<void>(context, title: t('Request a document'), builder: (sheet) => _RequestForm(store: store, item: item));
}

class _RequestForm extends StatefulWidget {
  const _RequestForm({required this.store, required this.item});
  final AdvisorStore store;
  final AdvisorStudent item;

  @override
  State<_RequestForm> createState() => _RequestFormState();
}

class _RequestFormState extends State<_RequestForm> {
  static const _suggestions = ['Passport', 'Transcript', 'IELTS certificate', 'Bank statement', 'Diploma'];
  final _name = TextEditingController();
  final _note = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _note.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final t = tr(context);
    if (_name.text.trim().length < 2) {
      setState(() => _error = t('Name the document you need.'));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await appState.api.post('/api/advisor/documents', {'applicationId': widget.item.applicationId, 'name': _name.text.trim(), 'advisorNote': _note.text.trim()});
      await widget.store.load();
      if (mounted) {
        Navigator.pop(context);
        showMessage(context, t('Request sent'));
      }
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = errorText(context, error);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      LabeledField(
        label: t('Student'),
        child: InputDecorator(
          decoration: const InputDecoration(),
          child: Row(children: [
            PersonAvatar(widget.item.student.name, size: 26, userId: widget.item.student.id, hasPhoto: widget.item.student.hasPhoto),
            const SizedBox(width: 8),
            Expanded(child: Text('${widget.item.student.name} · ${widget.item.university}', maxLines: 1, overflow: TextOverflow.ellipsis)),
          ]),
        ),
      ),
      LabeledField(label: t('Document name'), child: TextField(controller: _name, autofocus: true, textCapitalization: TextCapitalization.sentences)),
      Wrap(spacing: 6, runSpacing: 6, children: [
        for (final name in _suggestions)
          ActionChip(
            label: Text(t(name)),
            shape: const StadiumBorder(),
            side: const BorderSide(color: AppColors.line2),
            backgroundColor: Colors.white,
            onPressed: () => setState(() => _name.text = t(name)),
          ),
      ]),
      const SizedBox(height: 12),
      LabeledField(label: t('Instructions (optional)'), child: TextField(controller: _note, minLines: 2, maxLines: 4, maxLength: 500, textCapitalization: TextCapitalization.sentences)),
      FormError(_error),
      OrangeButton(label: t('Send request'), icon: Icons.send_rounded, busy: _busy, onPressed: _submit),
    ]);
  }
}

Future<void> showNewStudentSheet(BuildContext context, AdvisorStore store) {
  final t = tr(context);
  return showFormSheet<void>(context, title: t('New student'), builder: (sheet) => _NewStudentForm(store: store));
}

class _NewStudentForm extends StatefulWidget {
  const _NewStudentForm({required this.store});
  final AdvisorStore store;

  @override
  State<_NewStudentForm> createState() => _NewStudentFormState();
}

class _NewStudentFormState extends State<_NewStudentForm> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _created;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final t = tr(context);
    if (_name.text.trim().length < 2 || !_email.text.contains('@')) {
      setState(() => _error = t('Enter the student\'s name and email.'));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final data = await appState.api.post('/api/advisor/student-accounts', {'name': _name.text.trim(), 'email': _email.text.trim()}) as Map<String, dynamic>;
      await widget.store.load();
      if (mounted) setState(() => _created = data);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = errorText(context, error);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final created = _created;
    if (created != null) {
      final student = created['student'] as Map<String, dynamic>? ?? const {};
      return CreatedAccount(name: '${student['name'] ?? _name.text}', email: '${student['email'] ?? _email.text}', password: '${created['temporaryPassword'] ?? ''}', note: t('Share it with the student. They choose their own when they first sign in.'));
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      LabeledField(label: t('Full name'), child: TextField(controller: _name, autofocus: true, textCapitalization: TextCapitalization.words)),
      LabeledField(label: t('Email'), child: TextField(controller: _email, keyboardType: TextInputType.emailAddress, textDirection: TextDirection.ltr)),
      FormError(_error),
      OrangeButton(label: t('Create account'), busy: _busy, onPressed: _submit),
    ]);
  }
}

/// The new account's temporary password, with a Copy button.
class CreatedAccount extends StatelessWidget {
  const CreatedAccount({super.key, required this.name, required this.email, required this.password, required this.note});
  final String name;
  final String email;
  final String password;
  final String note;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        PersonAvatar(name, size: 40),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(name, style: const TextStyle(fontWeight: FontWeight.w600)),
            Text(email, textDirection: TextDirection.ltr, style: const TextStyle(color: AppColors.muted, fontSize: 13)),
          ]),
        ),
      ]),
      const SizedBox(height: 14),
      Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: AppColors.soft, borderRadius: BorderRadius.circular(14)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(t('Temporary password'), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
          const SizedBox(height: 4),
          Row(children: [
            Expanded(child: SelectableText(password, textDirection: TextDirection.ltr, style: const TextStyle(fontFamily: 'monospace', fontSize: 18, fontWeight: FontWeight.w700, letterSpacing: 1))),
            OutlinedButton(
              style: OutlinedButton.styleFrom(minimumSize: const Size(0, 36)),
              onPressed: () {
                Clipboard.setData(ClipboardData(text: password));
                showMessage(context, t('Copied'));
              },
              child: Text(t('Copy')),
            ),
          ]),
          const SizedBox(height: 6),
          Text(note, style: const TextStyle(color: AppColors.muted, fontSize: 12, height: 1.4)),
        ]),
      ),
      const SizedBox(height: 16),
      FilledButton(onPressed: () => Navigator.pop(context), child: Text(t('Done'))),
    ]);
  }
}

/// The advisor books a call for a student who didn't book it themselves. [item] is preselected when opened from a student.
Future<void> showScheduleCallSheet(BuildContext context, AdvisorStore store, [AdvisorStudent? item]) {
  final t = tr(context);
  if (item == null && store.students.isEmpty) {
    showMessage(context, t('Add a student first'));
    return Future.value();
  }
  return showFormSheet<void>(context, title: t('Schedule a call'), builder: (sheet) => _ScheduleCallForm(store: store, item: item));
}

class _ScheduleCallForm extends StatefulWidget {
  const _ScheduleCallForm({required this.store, this.item});
  final AdvisorStore store;
  final AdvisorStudent? item;

  @override
  State<_ScheduleCallForm> createState() => _ScheduleCallFormState();
}

class _ScheduleCallFormState extends State<_ScheduleCallForm> {
  static const _lengths = [30, 45, 60];
  late AdvisorStudent? _student = widget.item ?? (widget.store.students.length == 1 ? widget.store.students.first : null);
  late DateTime _day = _defaultDay();
  TimeOfDay _time = const TimeOfDay(hour: 10, minute: 0);
  int _minutes = 30;
  bool _busy = false;
  String? _error;

  static DateTime _defaultDay() {
    final tomorrow = DateUtils.dateOnly(DateTime.now()).add(const Duration(days: 1));
    // Skip the weekend for the suggested day.
    return tomorrow.weekday == DateTime.saturday ? tomorrow.add(const Duration(days: 2)) : tomorrow.weekday == DateTime.sunday ? tomorrow.add(const Duration(days: 1)) : tomorrow;
  }

  DateTime get _start => DateTime(_day.year, _day.month, _day.day, _time.hour, _time.minute);

  Future<void> _pickDay() async {
    final today = DateUtils.dateOnly(DateTime.now());
    final picked = await showDatePicker(context: context, firstDate: today, lastDate: today.add(const Duration(days: 365)), initialDate: _day.isBefore(today) ? today : _day);
    if (picked != null) setState(() => _day = picked);
  }

  Future<void> _pickTime() async {
    final picked = await showTimePicker(context: context, initialTime: _time, builder: (context, child) => MediaQuery(data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: true), child: child!));
    if (picked != null) setState(() => _time = picked);
  }

  Future<void> _pickStudent() async {
    final t = tr(context);
    final students = widget.store.students;
    final picked = await showModalBottomSheet<AdvisorStudent>(
      context: context,
      isScrollControlled: true,
      builder: (context) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * .7),
          child: ListView(shrinkWrap: true, children: [
            Padding(padding: const EdgeInsets.fromLTRB(20, 16, 20, 8), child: Text(t('Student'), style: display(context, 19))),
            for (final student in students)
              ListTile(
                leading: PersonAvatar(student.student.name, size: 36, userId: student.student.id, hasPhoto: student.student.hasPhoto),
                title: Text(student.student.name),
                subtitle: Text(student.university, maxLines: 1, overflow: TextOverflow.ellipsis),
                onTap: () => Navigator.pop(context, student),
              ),
          ]),
        ),
      ),
    );
    if (picked != null) setState(() => _student = picked);
  }

  Future<void> _submit() async {
    final t = tr(context);
    final student = _student;
    if (student == null) {
      setState(() => _error = t('Choose a student'));
      return;
    }
    if (_start.isBefore(DateTime.now())) {
      setState(() => _error = t('Choose a time in the future'));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await appState.api.post('/api/advisor/appointments', {
        'applicationId': student.applicationId,
        'studentId': student.student.id,
        'startsAt': _start.toUtc().toIso8601String(),
        'endsAt': _start.add(Duration(minutes: _minutes)).toUtc().toIso8601String(),
      });
      await widget.store.load();
      if (mounted) {
        Navigator.pop(context);
        showMessage(context, t('Call scheduled. {name} has been told.', {'name': student.student.name.split(' ').first}));
      }
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = errorText(context, error);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final student = _student;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      LabeledField(
        label: t('Student'),
        child: InkWell(
          borderRadius: BorderRadius.circular(13),
          onTap: widget.item == null ? _pickStudent : null,
          child: InputDecorator(
            decoration: InputDecoration(suffixIcon: widget.item == null ? const Icon(Icons.keyboard_arrow_down_rounded, color: AppColors.muted) : null),
            child: student == null
                ? Text(t('Choose a student'), style: const TextStyle(color: AppColors.muted))
                : Row(children: [
                    PersonAvatar(student.student.name, size: 26, userId: student.student.id, hasPhoto: student.student.hasPhoto),
                    const SizedBox(width: 8),
                    Expanded(child: Text(student.student.name, maxLines: 1, overflow: TextOverflow.ellipsis)),
                  ]),
          ),
        ),
      ),
      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
          child: LabeledField(
            label: t('Day'),
            child: InkWell(
              borderRadius: BorderRadius.circular(13),
              onTap: _pickDay,
              child: InputDecorator(
                decoration: const InputDecoration(suffixIcon: Icon(Icons.calendar_today_outlined, size: 18, color: AppColors.muted)),
                child: Text(t.date(_day)),
              ),
            ),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: LabeledField(
            label: t('Time'),
            child: InkWell(
              borderRadius: BorderRadius.circular(13),
              onTap: _pickTime,
              child: InputDecorator(
                decoration: const InputDecoration(suffixIcon: Icon(Icons.schedule_rounded, size: 18, color: AppColors.muted)),
                child: Text(t.time(_start), textDirection: TextDirection.ltr),
              ),
            ),
          ),
        ),
      ]),
      LabeledField(
        label: t('Length'),
        child: Wrap(spacing: 8, children: [
          for (final minutes in _lengths)
            ChoiceChip(
              label: Text(t('{count} min', {'count': minutes})),
              selected: _minutes == minutes,
              onSelected: (_) => setState(() => _minutes = minutes),
            ),
        ]),
      ),
      Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Text(
          widget.store.google['connected'] == true ? t('The student is told and the call gets a Google Meet link.') : t('The student is told. Connect Google in More to add Meet links automatically.'),
          style: const TextStyle(color: AppColors.muted, fontSize: 13, height: 1.4),
        ),
      ),
      FormError(_error),
      OrangeButton(label: t('Schedule call'), icon: Icons.event_available_outlined, busy: _busy, onPressed: _submit),
    ]);
  }
}
