import 'dart:convert';

import 'package:material_ui/material_ui.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../theme.dart';
import '../../widgets.dart';
import '../auth_screens.dart' show FormError, OrangeButton;

/// Set by the student tabs so a new application opens right away.
void Function(String id)? newApplicationCreated;

/// Starts a study application, like the portal's "Start a study application" page: the student confirms their
/// general information and tells their advisor about their previous studies and language certifications. The
/// advisor then picks universities and programmes with them, so students no longer choose a university here.
class NewApplicationScreen extends StatefulWidget {
  const NewApplicationScreen({super.key, this.onCreated});

  /// Called with the new application's id, so the student tabs can switch to it.
  final void Function(String id)? onCreated;

  static Future<void> open(BuildContext context) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const NewApplicationScreen()));

  @override
  State<NewApplicationScreen> createState() => _NewApplicationScreenState();
}

/// Same values as EDUCATION_LEVELS and LANGUAGE_CERTIFICATES in student-portal/lib/study-history-catalog.ts, used
/// until /api/student/study-history answers (and if an older server doesn't have it).
const _defaultLevels = ['High school', 'Bachelor', 'Master', 'PhD', 'Other'];
const _defaultCertificates = ['IELTS', 'TOEFL', 'Cambridge English', 'Duolingo English Test', 'Italian language certificate', 'Other', 'None'];
const _otherInstitution = 'Other institution';

class _NewApplicationScreenState extends State<NewApplicationScreen> {
  Map<String, dynamic>? _profile;
  List<String> _countries = const [];
  List<String> _levels = _defaultLevels;
  List<String> _certificates = _defaultCertificates;
  final Map<String, List<String>> _institutions = {};

  String? _level;
  String? _country;
  String? _institution;
  final _customInstitution = TextEditingController();
  final _field = TextEditingController();
  final _year = TextEditingController();
  String? _certificate;
  final _score = TextEditingController();
  DateTime? _certificateDate;

  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final controller in [_customInstitution, _field, _year, _score]) {
      controller.dispose();
    }
    super.dispose();
  }

  static List<String> _strings(dynamic value) => value is List ? value.map((item) => '$item').toList() : const [];

  Future<void> _load() async {
    try {
      final profile = await appState.api.get('/api/profile') as Map<String, dynamic>?;
      if (mounted) setState(() => _profile = profile?['user'] as Map<String, dynamic>? ?? const {});
    } catch (_) {
      if (mounted) setState(() => _profile = const {});
    }
    try {
      final data = await appState.api.get('/api/student/study-history') as Map<String, dynamic>;
      if (!mounted) return;
      setState(() {
        _countries = _strings(data['countries']);
        if (_strings(data['educationLevels']).isNotEmpty) _levels = _strings(data['educationLevels']);
        if (_strings(data['languageCertificates']).isNotEmpty) _certificates = _strings(data['languageCertificates']);
      });
    } catch (_) {
      // Without the list the student types the country and institution instead.
    }
  }

  Future<List<String>> _institutionsFor(String country) async {
    final cached = _institutions[country];
    if (cached != null) return cached;
    final data = await appState.api.get('/api/student/study-history?country=${Uri.encodeQueryComponent(country)}') as Map<String, dynamic>;
    return _institutions[country] = _strings(data['universities']);
  }

  Future<void> _pickCountry() async {
    final picked = await _pickFrom(context, title: tr(context)('Country'), options: _countries, translate: true);
    if (picked == null || picked == _country) return;
    setState(() {
      _country = picked;
      _institution = null;
      _customInstitution.clear();
    });
  }

  Future<void> _pickInstitution() async {
    final t = tr(context);
    if (_country == null) return;
    List<String> options;
    try {
      options = await _institutionsFor(_country!);
    } catch (_) {
      options = const [_otherInstitution];
    }
    if (!mounted) return;
    final picked = await _pickFrom(context, title: t('University or institution'), options: options, translate: false, pinned: _otherInstitution);
    if (picked != null) setState(() => _institution = picked);
  }

  Future<void> _pickCertificate() async {
    final picked = await _pickFrom(context, title: tr(context)('Certificate type'), options: _certificates, translate: true, searchable: false);
    if (picked != null) setState(() => _certificate = picked);
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(context: context, firstDate: DateTime(now.year - 15), lastDate: now, initialDate: _certificateDate ?? now);
    if (picked != null) setState(() => _certificateDate = picked);
  }

  String get _institutionName => _institution == _otherInstitution ? _customInstitution.text.trim() : (_institution ?? '');

  Future<void> _submit() async {
    final t = tr(context);
    final year = int.tryParse(_year.text.trim());
    final country = _country;
    if (_level == null || country == null || _institutionName.isEmpty || _field.text.trim().isEmpty || year == null) {
      setState(() => _error = t('Complete your previous studies information.'));
      return;
    }
    if (year < 1950 || year > DateTime.now().year + 6) {
      setState(() => _error = t('Enter a valid graduation year.'));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    final date = _certificateDate;
    try {
      final data = await appState.api.post('/api/student/applications', {
        'intake': true,
        'previousStudies': jsonEncode({'educationLevel': _level, 'country': _country, 'university': _institutionName, 'fieldOfStudy': _field.text.trim(), 'graduationYear': '$year'}),
        'languageCertifications': jsonEncode({
          'type': _certificate ?? 'None',
          'level': _score.text.trim(),
          'date': date == null ? '' : '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}',
        }),
      }) as Map<String, dynamic>?;
      if (!mounted) return;
      final id = (data?['application'] as Map<String, dynamic>?)?['id'] ?? data?['id'];
      showMessage(context, t('Your information was submitted to your advisor.'));
      Navigator.of(context).popUntil((route) => route.isFirst);
      if (id != null) (widget.onCreated ?? newApplicationCreated)?.call('$id');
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
    final profile = _profile;
    Widget picker({required String? value, required String placeholder, required VoidCallback? onTap, IconData icon = Icons.expand_more_rounded}) => InkWell(
          borderRadius: BorderRadius.circular(13),
          onTap: onTap,
          child: InputDecorator(
            decoration: InputDecoration(enabled: onTap != null, suffixIcon: Icon(icon, size: 20, color: AppColors.muted)),
            child: Text(value ?? placeholder, maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(color: value == null ? AppColors.muted : AppColors.ink)),
          ),
        );
    String shown(String key) {
      final value = '${profile?[key] ?? ''}'.trim();
      if (value.isEmpty) return t('Not provided');
      final date = key == 'dateOfBirth' ? DateTime.tryParse(value) : null;
      return date == null ? value : t.date(date);
    }

    return Scaffold(
      appBar: AppBar(title: Text(t('Start a study application'))),
      body: profile == null
          ? const Center(child: CircularProgressIndicator(color: AppColors.orange))
          : ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 32), children: [
              _Card(title: t('About you'), subtitle: t('Confirm your general information and tell your advisor about your background.'), children: [
                for (final (label, key) in [('Name', 'name'), ('Email', 'email'), ('Date of birth', 'dateOfBirth'), ('City', 'city'), ('Phone', 'phone')])
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 7),
                    child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      SizedBox(width: 112, child: Text(t(label), style: const TextStyle(color: AppColors.muted2, fontSize: 13))),
                      Expanded(
                        child: Text(shown(key),
                            textDirection: key == 'email' || key == 'phone' ? TextDirection.ltr : null,
                            textAlign: TextAlign.end,
                            style: TextStyle(fontWeight: FontWeight.w600, color: shown(key) == t('Not provided') ? AppColors.muted : AppColors.ink)),
                      ),
                    ]),
                  ),
                const SizedBox(height: 4),
                Text(t('You can change these in your profile.'), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
              ]),
              const SizedBox(height: 14),
              _Card(title: t('Previous studies'), children: [
                LabeledField(
                  label: t('Education level'),
                  child: Wrap(spacing: 8, runSpacing: 8, children: [
                    for (final level in _levels)
                      ChoiceChip(label: Text(t(level)), selected: _level == level, onSelected: (_) => setState(() => _level = level), selectedColor: AppColors.orangeSoft, showCheckmark: false),
                  ]),
                ),
                LabeledField(
                  label: t('Country'),
                  child: _countries.isEmpty
                      ? TextField(onChanged: (value) => _country = value.trim().isEmpty ? null : value.trim(), decoration: InputDecoration(hintText: t('Select country')))
                      : picker(value: _country == null ? null : t(_country!), placeholder: t('Select country'), onTap: _pickCountry),
                ),
                LabeledField(
                  label: t('University or institution'),
                  child: _countries.isEmpty
                      ? TextField(onChanged: (value) => setState(() => _institution = value.trim().isEmpty ? null : value.trim()), decoration: InputDecoration(hintText: t('Enter institution name')))
                      : picker(
                          value: _institution == null ? null : _institution == _otherInstitution ? t(_otherInstitution) : _institution,
                          placeholder: _country == null ? t('Select country first') : t('Select institution'),
                          onTap: _country == null ? null : _pickInstitution,
                        ),
                ),
                if (_institution == _otherInstitution)
                  LabeledField(label: t('Institution name'), child: TextField(controller: _customInstitution, decoration: InputDecoration(hintText: t('Enter institution name')))),
                LabeledField(label: t('Field of study'), child: TextField(controller: _field, textCapitalization: TextCapitalization.sentences, decoration: InputDecoration(hintText: t('Computer science, business…')))),
                LabeledField(
                  label: t('Graduation year'),
                  child: TextField(controller: _year, keyboardType: TextInputType.number, maxLength: 4, decoration: InputDecoration(hintText: '${DateTime.now().year}', counterText: '')),
                ),
              ]),
              const SizedBox(height: 14),
              _Card(title: t('Language certifications'), subtitle: t('Optional'), children: [
                LabeledField(label: t('Certificate type'), child: picker(value: _certificate == null ? null : t(_certificate!), placeholder: t('Select certificate'), onTap: _pickCertificate)),
                if (_certificate != 'None') ...[
                  LabeledField(label: t('Score or level'), child: TextField(controller: _score, decoration: InputDecoration(hintText: t('IELTS 6.5, B2…')))),
                  LabeledField(
                    label: t('Issue date'),
                    child: picker(value: _certificateDate == null ? null : t.date(_certificateDate!), placeholder: t('Choose a date'), onTap: _pickDate, icon: Icons.calendar_today_outlined),
                  ),
                ],
              ]),
              const SizedBox(height: 16),
              FormError(_error),
              OrangeButton(label: t('Submit information'), busy: _busy, onPressed: _submit),
              const SizedBox(height: 18),
              _NextSteps(),
            ]),
    );
  }
}

class _Card extends StatelessWidget {
  const _Card({required this.title, this.subtitle, required this.children});
  final String title;
  final String? subtitle;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => AppCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(title, style: display(context, 19)),
          if (subtitle != null) ...[const SizedBox(height: 4), Text(subtitle!, style: const TextStyle(color: AppColors.muted, height: 1.4))],
          const SizedBox(height: 14),
          ...children,
        ]),
      );
}

class _NextSteps extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final steps = [
      (t('Your advisor is notified'), t('Your advisor gets an email and reviews your information.')),
      (t('Advisor review'), t('They assess your previous studies and language certifications.')),
      (t('Documents are requested'), t('They appear in your Documents checklist.')),
    ];
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Text(t('What happens next'), style: const TextStyle(fontWeight: FontWeight.w700)),
      const SizedBox(height: 10),
      for (final (index, step) in steps.indexed)
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            CircleAvatar(radius: 12, backgroundColor: AppColors.orangeSoft, child: Text('${index + 1}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.orangeInk))),
            const SizedBox(width: 10),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(step.$1, style: const TextStyle(fontWeight: FontWeight.w600)),
                Text(step.$2, style: const TextStyle(color: AppColors.muted, fontSize: 13, height: 1.4)),
              ]),
            ),
          ]),
        ),
    ]);
  }
}

/// A bottom sheet list to choose one option, with a search box for long lists. [pinned] stays first.
Future<String?> _pickFrom(BuildContext context, {required String title, required List<String> options, required bool translate, bool searchable = true, String? pinned}) {
  final t = tr(context);
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    builder: (context) {
      var query = '';
      return StatefulBuilder(
        builder: (context, setSheet) {
          String label(String option) => translate || option == _otherInstitution ? t(option) : option;
          final needle = query.trim().toLowerCase();
          final shown = options.where((option) => option != pinned && (needle.isEmpty || option.toLowerCase().contains(needle) || label(option).toLowerCase().contains(needle))).toList();
          if (pinned != null && options.contains(pinned)) shown.insert(0, pinned);
          return DraggableScrollableSheet(
            expand: false,
            initialChildSize: searchable ? .85 : .5,
            maxChildSize: .92,
            builder: (context, controller) => Column(children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 16, 12, 4),
                child: Row(children: [
                  Expanded(child: Text(title, style: display(context, 19))),
                  IconButton(onPressed: () => Navigator.pop(context), icon: const Icon(Icons.close_rounded), tooltip: t('Close')),
                ]),
              ),
              if (searchable)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                  child: TextField(
                    onChanged: (value) => setSheet(() => query = value),
                    decoration: InputDecoration(hintText: t('Search'), prefixIcon: const Icon(Icons.search_rounded, color: AppColors.muted)),
                  ),
                ),
              Expanded(
                child: ListView.separated(
                  controller: controller,
                  itemCount: shown.length,
                  separatorBuilder: (_, _) => const Divider(),
                  itemBuilder: (context, index) => ListTile(title: Text(label(shown[index])), onTap: () => Navigator.pop(context, shown[index])),
                ),
              ),
            ]),
          );
        },
      );
    },
  );
}
