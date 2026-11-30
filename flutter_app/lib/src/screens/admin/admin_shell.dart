import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../theme.dart';
import '../../widgets.dart';
import '../advisor/advisor_shell.dart' show ActivityFeed, LoadError, greeting;
import '../advisor/advisor_store.dart';
import '../advisor/advisor_students.dart' show CreatedAccount;
import '../auth_screens.dart' show FormError, OrangeButton, PasswordField;
import '../common/conversations.dart';
import '../common/profile_screen.dart';

/// Dashboard numbers, advisors and conversations for the IT admin.
class AdminStore extends ChangeNotifier {
  Map<String, dynamic>? overview;
  List<Conversation> conversations = const [];
  Map<String, dynamic> me = const {};
  Object? error;
  bool loading = true;

  Future<void> load() async {
    try {
      final results = await Future.wait([appState.api.get('/api/it-admin/overview'), appState.api.get('/api/messages'), appState.api.get('/api/profile')]);
      overview = results[0] as Map<String, dynamic>;
      conversations = ((results[1] as Map<String, dynamic>)['conversations'] as List? ?? const []).whereType<Map<String, dynamic>>().map(Conversation.new).toList();
      me = (results[2] as Map<String, dynamic>)['user'] as Map<String, dynamic>? ?? const {};
      error = null;
    } catch (caught) {
      error = caught;
    }
    loading = false;
    notifyListeners();
  }

  Map<String, dynamic> get stats => overview?['stats'] as Map<String, dynamic>? ?? const {};
  List<Map<String, dynamic>> get advisors => (overview?['advisors'] as List? ?? const []).whereType<Map<String, dynamic>>().toList();
  bool get emailConfigured => overview?['emailConfigured'] == true;
}

class AdminShell extends StatefulWidget {
  const AdminShell({super.key});

  @override
  State<AdminShell> createState() => _AdminShellState();
}

class _AdminShellState extends State<AdminShell> with WidgetsBindingObserver {
  final store = AdminStore();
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

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        Widget body;
        if (store.overview == null) {
          body = store.loading
              ? const Center(child: CircularProgressIndicator(color: AppColors.orange))
              : LoadError(message: store.error == null ? t('Something went wrong. Please try again.') : errorText(context, store.error!), onRetry: store.load);
        } else {
          body = IndexedStack(index: _tab, children: [
            _OverviewTab(store: store, goTo: (tab) => setState(() => _tab = tab)),
            _PeopleTab(store: store),
            Scaffold(appBar: AppBar(titleSpacing: 16, title: Text(t('Activity'))), body: const ActivityFeed(path: '/api/it-admin/activity', filters: ['User', 'Document', 'Payment', 'Appointment'])),
            _SettingsTab(store: store),
          ]);
        }
        return Scaffold(
          body: body,
          bottomNavigationBar: NavigationBar(
            selectedIndex: _tab,
            onDestinationSelected: (tab) => setState(() => _tab = tab),
            destinations: [
              NavigationDestination(icon: const Icon(Icons.home_outlined), selectedIcon: const Icon(Icons.home_rounded), label: t('Overview')),
              NavigationDestination(icon: const Icon(Icons.people_outline_rounded), selectedIcon: const Icon(Icons.people_rounded), label: t('People')),
              NavigationDestination(icon: const Icon(Icons.timeline_rounded), selectedIcon: const Icon(Icons.timeline_rounded), label: t('Activity')),
              NavigationDestination(icon: const Icon(Icons.settings_outlined), selectedIcon: const Icon(Icons.settings_rounded), label: t('Settings')),
            ],
          ),
        );
      },
    );
  }
}

class _OverviewTab extends StatelessWidget {
  const _OverviewTab({required this.store, required this.goTo});
  final AdminStore store;
  final ValueChanged<int> goTo;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final stats = store.stats;
    final months = (stats['revenueMonths'] as List? ?? const []).whereType<Map<String, dynamic>>().toList();
    final workload = (stats['workload'] as List? ?? const []).whereType<Map<String, dynamic>>().toList();
    final phases = (stats['phases'] as List? ?? const []).whereType<Map<String, dynamic>>().toList();
    final topPhase = phases.fold<int>(0, (top, phase) => max(top, (phase['count'] as num? ?? 0).toInt()));
    return Scaffold(
      appBar: AppBar(titleSpacing: 16, title: const SizedBox.shrink()),
      body: RefreshIndicator(
        color: AppColors.orange,
        onRefresh: store.load,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: [
          Text(greeting(t, '${store.me['name'] ?? ''}'), style: display(context, 26)),
          const SizedBox(height: 14),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            childAspectRatio: 1.55,
            children: [
              StatTile(icon: Icons.people_outline_rounded, value: '${stats['students'] ?? 0}', label: t('Students'), onTap: () => goTo(1)),
              StatTile(icon: Icons.person_outline_rounded, value: '${stats['advisors'] ?? 0}', label: t('Advisors'), onTap: () => goTo(1)),
              StatTile(icon: Icons.euro_rounded, value: t.money((stats['collectedThisMonth'] as num? ?? 0).toInt()).replaceAll('.00', ''), label: t('Paid this month')),
              StatTile(icon: Icons.description_outlined, value: '${stats['activeApplications'] ?? 0}', label: t('Open applications')),
            ],
          ),
          if (months.isNotEmpty) ...[
            const SizedBox(height: 12),
            AppCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t('Payments received per month'), style: const TextStyle(fontWeight: FontWeight.w600)),
                const SizedBox(height: 12),
                MonthBars(
                  values: [for (final month in months) (t.monthShort(DateTime.parse('${month['key']}-01')), (month['value'] as num? ?? 0).toInt())],
                  format: (cents) => cents >= 100000 ? '${(cents / 100000).toStringAsFixed(1)}k' : '${(cents / 100).round()}',
                ),
              ]),
            ),
          ],
          if (phases.isNotEmpty) ...[
            const SizedBox(height: 18),
            SectionTitle(t('Students by phase')),
            AppCard(
              child: Column(children: [
                for (final phase in phases)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Row(children: [
                      Expanded(flex: 5, child: Text(t.server('${phase['name']}'), style: const TextStyle(fontSize: 13))),
                      Expanded(
                        flex: 4,
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(4),
                          child: LinearProgressIndicator(
                            minHeight: 8,
                            value: topPhase == 0 ? 0 : (phase['count'] as num? ?? 0) / topPhase,
                            backgroundColor: AppColors.soft,
                            color: AppColors.orange,
                          ),
                        ),
                      ),
                      SizedBox(width: 32, child: Text('${phase['count'] ?? 0}', textAlign: TextAlign.end, style: const TextStyle(fontWeight: FontWeight.w600))),
                    ]),
                  ),
              ]),
            ),
          ],
          if (workload.isNotEmpty) ...[
            const SizedBox(height: 18),
            SectionTitle(t('Advisor workload')),
            AppCard(
              padding: EdgeInsets.zero,
              child: Column(children: [
                for (var i = 0; i < workload.length; i++) ...[
                  if (i > 0) const Divider(),
                  ListTile(
                    leading: PersonAvatar('${workload[i]['name']}', size: 36, userId: '${workload[i]['id'] ?? ''}'),
                    title: Text('${workload[i]['name']}', style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text([
                      studentCount(t, workload[i]['students'] as num?),
                      if ((workload[i]['toReview'] as num? ?? 0) > 0) t('{count} to review', {'count': workload[i]['toReview']}),
                      if ((workload[i]['unread'] as num? ?? 0) > 0) t('{count} unread', {'count': workload[i]['unread']}),
                    ].join(' · ')),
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

class _PeopleTab extends StatefulWidget {
  const _PeopleTab({required this.store});
  final AdminStore store;

  @override
  State<_PeopleTab> createState() => _PeopleTabState();
}

class _PeopleTabState extends State<_PeopleTab> {
  int _segment = 0;
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final store = widget.store;
    final advisors = store.advisors;
    final query = _query.trim().toLowerCase();
    final shownAdvisors = advisors.where((item) => query.isEmpty || '${item['name']} ${item['email']}'.toLowerCase().contains(query)).toList();
    return Scaffold(
      appBar: AppBar(titleSpacing: 16, title: Text(t('People')), actions: [
        if (_segment == 0) IconButton(tooltip: t('New advisor'), onPressed: () => _newAdvisor(context), icon: const Icon(Icons.add_rounded)),
      ]),
      body: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
          child: Segments(
            labels: ['${t('Advisors')} ${advisors.length}', '${t('Students')} ${store.conversations.length}'],
            selected: _segment,
            onChanged: (value) => setState(() => _segment = value),
          ),
        ),
        Expanded(
          child: _segment == 1
              ? ConversationList(
                  conversations: store.conversations,
                  showAdvisor: true,
                  onRefresh: store.load,
                  onOpen: (conversation) => ConversationScreen.open(
                    context,
                    applicationId: conversation.applicationId,
                    studentName: conversation.student.name,
                    subtitle: t('Advisor: {name}', {'name': conversation.advisor?.name ?? '–'}),
                    startSideId: conversation.advisor?.id,
                    readOnly: true,
                  ),
                )
              : RefreshIndicator(
                  color: AppColors.orange,
                  onRefresh: store.load,
                  child: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: [
                    TextField(
                      onChanged: (value) => setState(() => _query = value),
                      decoration: InputDecoration(hintText: t('Search advisors'), prefixIcon: const Icon(Icons.search_rounded, color: AppColors.muted)),
                    ),
                    const SizedBox(height: 12),
                    if (shownAdvisors.isEmpty)
                      EmptyState(icon: Icons.person_outline_rounded, title: t('No advisors yet'))
                    else
                      AppCard(
                        padding: EdgeInsets.zero,
                        child: Column(children: [
                          for (var i = 0; i < shownAdvisors.length; i++) ...[
                            if (i > 0) const Divider(),
                            ListTile(
                              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
                              leading: PersonAvatar('${shownAdvisors[i]['name']}', size: 40, userId: '${shownAdvisors[i]['id'] ?? ''}', hasPhoto: shownAdvisors[i]['hasPhoto'] as bool?),
                              title: Text('${shownAdvisors[i]['name']}', style: const TextStyle(fontWeight: FontWeight.w600)),
                              subtitle: Text('${shownAdvisors[i]['email']}', textDirection: TextDirection.ltr),
                              trailing: Text(studentCount(t, shownAdvisors[i]['studentCount'] as num?), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                              onTap: () => _editAdvisor(context, shownAdvisors[i]),
                            ),
                          ],
                        ]),
                      ),
                  ]),
                ),
        ),
      ]),
    );
  }

  void _newAdvisor(BuildContext context) => showFormSheet<void>(context, title: tr(context)('New advisor'), builder: (sheet) => _NewAdvisorForm(store: widget.store));

  void _editAdvisor(BuildContext context, Map<String, dynamic> advisor) =>
      showFormSheet<void>(context, title: tr(context)('Edit advisor'), builder: (sheet) => _EditAdvisorForm(store: widget.store, advisor: advisor));
}

/// A random 14-character password for a new advisor; they replace it at first sign-in.
String temporaryPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  final random = Random.secure();
  final value = List.generate(12, (_) => chars[random.nextInt(chars.length)]).join();
  return '${value.substring(0, 4)}-${value.substring(4, 8)}-${value.substring(8)}';
}

class _NewAdvisorForm extends StatefulWidget {
  const _NewAdvisorForm({required this.store});
  final AdminStore store;

  @override
  State<_NewAdvisorForm> createState() => _NewAdvisorFormState();
}

class _NewAdvisorFormState extends State<_NewAdvisorForm> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController(text: temporaryPassword());
  bool _busy = false;
  bool _created = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final t = tr(context);
    if (_name.text.trim().length < 2 || !_email.text.contains('@')) {
      setState(() => _error = t("Enter the advisor's name and email."));
      return;
    }
    if (_password.text.length < 12) {
      setState(() => _error = t('Password must contain between {min} and 200 characters', {'min': 12}));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await appState.api.post('/api/it-admin/advisors', {'name': _name.text.trim(), 'email': _email.text.trim(), 'password': _password.text});
      await widget.store.load();
      if (mounted) setState(() => _created = true);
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
    if (_created) {
      return CreatedAccount(name: _name.text.trim(), email: _email.text.trim(), password: _password.text, note: t('Share it with the advisor. They choose their own when they first sign in.'));
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      LabeledField(label: t('Full name'), child: TextField(controller: _name, autofocus: true, textCapitalization: TextCapitalization.words)),
      LabeledField(label: t('Email'), child: TextField(controller: _email, keyboardType: TextInputType.emailAddress, textDirection: TextDirection.ltr)),
      PasswordField(controller: _password, label: t('Temporary password'), hint: t('They choose their own when they first sign in.')),
      const SizedBox(height: 16),
      FormError(_error),
      OrangeButton(label: t('Create account'), busy: _busy, onPressed: _submit),
    ]);
  }
}

class _EditAdvisorForm extends StatefulWidget {
  const _EditAdvisorForm({required this.store, required this.advisor});
  final AdminStore store;
  final Map<String, dynamic> advisor;

  @override
  State<_EditAdvisorForm> createState() => _EditAdvisorFormState();
}

class _EditAdvisorFormState extends State<_EditAdvisorForm> {
  late final _name = TextEditingController(text: '${widget.advisor['name'] ?? ''}');
  late final _email = TextEditingController(text: '${widget.advisor['email'] ?? ''}');
  late final _city = TextEditingController(text: '${widget.advisor['city'] ?? ''}');
  late final _phone = TextEditingController(text: '${widget.advisor['phone'] ?? ''}');
  bool _busy = false;
  String? _error;

  String get _path => '/api/it-admin/advisors/${Uri.encodeComponent('${widget.advisor['id']}')}';

  @override
  void dispose() {
    for (final controller in [_name, _email, _city, _phone]) {
      controller.dispose();
    }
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
    final students = (widget.advisor['studentCount'] as num? ?? 0).toInt();
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        PersonAvatar(_name.text, size: 40),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${widget.advisor['name']}', style: const TextStyle(fontWeight: FontWeight.w600)),
            Text(studentCount(t, students), style: const TextStyle(color: AppColors.muted, fontSize: 13)),
          ]),
        ),
      ]),
      const SizedBox(height: 14),
      LabeledField(label: t('Full name'), child: TextField(controller: _name, textCapitalization: TextCapitalization.words)),
      LabeledField(label: t('Email'), child: TextField(controller: _email, keyboardType: TextInputType.emailAddress, textDirection: TextDirection.ltr)),
      Row(children: [
        Expanded(child: LabeledField(label: t('City'), child: TextField(controller: _city, textCapitalization: TextCapitalization.words))),
        const SizedBox(width: 10),
        Expanded(child: LabeledField(label: t('Phone'), child: TextField(controller: _phone, keyboardType: TextInputType.phone, textDirection: TextDirection.ltr))),
      ]),
      FormError(_error),
      FilledButton(
        onPressed: _busy ? null : () => _run(() => appState.api.patch(_path, {'name': _name.text.trim(), 'email': _email.text.trim(), 'city': _city.text.trim(), 'phone': _phone.text.trim()})),
        child: Text(t('Save')),
      ),
      const SizedBox(height: 4),
      TextButton(
        onPressed: _busy
            ? null
            : () async {
                if (students > 0) {
                  setState(() => _error = t('Move their students to another advisor first.'));
                  return;
                }
                final ok = await confirmAction(context, title: t('Delete this advisor?'), message: t('Their account is removed and they can no longer sign in.'), confirm: t('Delete'), destructive: true);
                if (ok) _run(() => appState.api.delete(_path));
              },
        child: Text(t('Delete advisor'), style: const TextStyle(color: AppColors.red)),
      ),
    ]);
  }
}

class _SettingsTab extends StatelessWidget {
  const _SettingsTab({required this.store});
  final AdminStore store;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final name = '${store.me['name'] ?? ''}';
    return Scaffold(
      appBar: AppBar(titleSpacing: 16, title: Text(t('Settings'))),
      body: ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: [
        AppCard(
          padding: EdgeInsets.zero,
          child: ListTile(
            contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            leading: PersonAvatar(name, size: 44, userId: '${store.me['id'] ?? ''}', hasPhoto: store.me['hasPhoto'] as bool?),
            title: Text(name, style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text('${store.me['email'] ?? ''}', textDirection: TextDirection.ltr),
            trailing: const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
            onTap: () => ProfileScreen.open(context),
          ),
        ),
        const SizedBox(height: 12),
        AppCard(
          padding: EdgeInsets.zero,
          child: Column(children: [
            ListTile(
              leading: const IconTile(Icons.language_rounded, background: AppColors.blueSoft, color: AppColors.link, size: 34),
              title: Text(t('Language')),
              trailing: LanguageSwitch(arabic: appState.locale.isArabic),
            ),
            const Divider(),
            ListTile(
              leading: const IconTile(Icons.mail_outline_rounded, background: AppColors.greenSoft, color: AppColors.green, size: 34),
              title: Text(t('Outgoing email')),
              trailing: Row(mainAxisSize: MainAxisSize.min, children: [
                Text(store.emailConfigured ? t('Connected') : t('Not set up'), style: const TextStyle(color: AppColors.muted, fontSize: 13)),
                const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
              ]),
              onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => EmailSettingsScreen(store: store))),
            ),
          ]),
        ),
        const SizedBox(height: 12),
        OutlinedButton(
          style: OutlinedButton.styleFrom(foregroundColor: AppColors.red),
          onPressed: appState.signOut,
          child: Text(t('Sign out')),
        ),
      ]),
    );
  }
}

/// SMTP settings the portal sends its emails with.
class EmailSettingsScreen extends StatelessWidget {
  const EmailSettingsScreen({super.key, required this.store});
  final AdminStore store;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Scaffold(
      appBar: AppBar(title: Text(t('Outgoing email'))),
      body: Loader<Map<String, dynamic>>(
        load: () async => ((await appState.api.get('/api/it-admin/settings/smtp')) as Map<String, dynamic>)['smtp'] as Map<String, dynamic>,
        builder: (context, smtp, _) => _EmailForm(store: store, smtp: smtp),
      ),
    );
  }
}

class _EmailForm extends StatefulWidget {
  const _EmailForm({required this.store, required this.smtp});
  final AdminStore store;
  final Map<String, dynamic> smtp;

  @override
  State<_EmailForm> createState() => _EmailFormState();
}

class _EmailFormState extends State<_EmailForm> {
  static const _security = ['tls', 'starttls', 'none'];
  late final _host = TextEditingController(text: '${widget.smtp['host'] ?? ''}');
  late final _port = TextEditingController(text: '${widget.smtp['port'] ?? 587}');
  late final _username = TextEditingController(text: '${widget.smtp['username'] ?? ''}');
  final _password = TextEditingController();
  late final _fromName = TextEditingController(text: '${widget.smtp['fromName'] ?? ''}');
  late final _fromEmail = TextEditingController(text: '${widget.smtp['fromEmail'] ?? ''}');
  late String _securityValue = _security.contains(widget.smtp['security']) ? '${widget.smtp['security']}' : 'starttls';
  late bool _notifications = widget.smtp['notificationEmails'] != false;
  late bool _configured = widget.smtp['configured'] == true;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    for (final controller in [_host, _port, _username, _password, _fromName, _fromEmail]) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    final t = tr(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final data = await appState.api.put('/api/it-admin/settings/smtp', {
        'host': _host.text.trim(),
        'port': int.tryParse(_port.text.trim()) ?? 0,
        'security': _securityValue,
        'username': _username.text.trim(),
        'password': _password.text,
        'fromName': _fromName.text.trim(),
        'fromEmail': _fromEmail.text.trim(),
        'notificationEmails': _notifications,
      }) as Map<String, dynamic>;
      _password.clear();
      await widget.store.load();
      if (!mounted) return;
      setState(() => _configured = (data['smtp'] as Map<String, dynamic>?)?['configured'] == true);
      showMessage(context, t('Email settings saved'));
    } catch (error) {
      if (mounted) setState(() => _error = errorText(context, error));
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _test() async {
    final t = tr(context);
    final to = '${widget.store.me['email'] ?? ''}';
    setState(() => _busy = true);
    try {
      await appState.api.post('/api/it-admin/settings/smtp/test', {'to': to});
      if (mounted) showMessage(context, t('Test email sent to {email}', {'email': to}));
    } catch (error) {
      if (mounted) showMessage(context, errorText(context, error));
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final hasPassword = widget.smtp['hasPassword'] == true;
    return ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 32), children: [
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: StatusChip(_configured ? t('Connected') : t('Not set up'), tone: _configured ? Tone.green : Tone.orange, icon: _configured ? Icons.check_rounded : null),
      ),
      const SizedBox(height: 12),
      AppCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(flex: 3, child: LabeledField(label: t('SMTP host'), child: TextField(controller: _host, keyboardType: TextInputType.url, textDirection: TextDirection.ltr))),
            const SizedBox(width: 10),
            Expanded(child: LabeledField(label: t('Port'), child: TextField(controller: _port, keyboardType: TextInputType.number, textDirection: TextDirection.ltr))),
          ]),
          LabeledField(
            label: t('Security'),
            child: Segments(
              labels: ['SSL/TLS', 'STARTTLS', t('None')],
              selected: _security.indexOf(_securityValue),
              onChanged: (index) => setState(() => _securityValue = _security[index]),
            ),
          ),
          LabeledField(label: t('Username'), child: TextField(controller: _username, textDirection: TextDirection.ltr)),
          PasswordField(controller: _password, label: t('Password'), hint: hasPassword ? t('Leave empty to keep the saved password') : null),
          const SizedBox(height: 12),
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(child: LabeledField(label: t('Sender name'), child: TextField(controller: _fromName))),
            const SizedBox(width: 10),
            Expanded(child: LabeledField(label: t('Sender email'), child: TextField(controller: _fromEmail, keyboardType: TextInputType.emailAddress, textDirection: TextDirection.ltr))),
          ]),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            activeTrackColor: AppColors.green,
            title: Text(t('Email notifications')),
            value: _notifications,
            onChanged: (value) => setState(() => _notifications = value),
          ),
          FormError(_error),
          Row(children: [
            Expanded(
              child: OutlinedButton.icon(
                style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(50)),
                onPressed: _busy || !_configured ? null : _test,
                icon: const Icon(Icons.send_outlined, size: 18),
                label: Text(t('Send test email')),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(child: FilledButton(onPressed: _busy ? null : _save, child: Text(t('Save')))),
          ]),
        ]),
      ),
    ]);
  }
}
