import 'package:material_ui/material_ui.dart';
import 'package:image_picker/image_picker.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../theme.dart';
import '../../widgets.dart';
import '../auth_screens.dart';

/// Personal details, password, language and sign out. The same screen for every role.
class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  static Future<void> open(BuildContext context) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const ProfileScreen()));

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Scaffold(
      appBar: AppBar(title: Text(t('Profile'))),
      body: Loader<Map<String, dynamic>>(
        load: () async => ((await appState.api.get('/api/profile')) as Map<String, dynamic>)['user'] as Map<String, dynamic>,
        builder: (context, user, reload) => _ProfileForm(user: user),
      ),
    );
  }
}

class _ProfileForm extends StatefulWidget {
  const _ProfileForm({required this.user});
  final Map<String, dynamic> user;

  @override
  State<_ProfileForm> createState() => _ProfileFormState();
}

class _ProfileFormState extends State<_ProfileForm> {
  late final _name = TextEditingController(text: '${widget.user['name'] ?? ''}');
  late final _city = TextEditingController(text: '${widget.user['city'] ?? ''}');
  late final _phone = TextEditingController(text: '${widget.user['phone'] ?? ''}');
  late DateTime? _birth = DateTime.tryParse('${widget.user['dateOfBirth'] ?? ''}');
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    _city.dispose();
    _phone.dispose();
    super.dispose();
  }

  String get _birthValue => _birth == null ? '' : '${_birth!.year.toString().padLeft(4, '0')}-${_birth!.month.toString().padLeft(2, '0')}-${_birth!.day.toString().padLeft(2, '0')}';

  Map<String, dynamic> get _details => {'name': _name.text.trim(), 'dateOfBirth': _birthValue, 'city': _city.text.trim(), 'phone': _phone.text.trim()};

  Future<void> _save() async {
    final t = tr(context);
    setState(() => _busy = true);
    try {
      await appState.api.patch('/api/profile', _details);
      if (mounted) showMessage(context, t('Profile saved'));
    } catch (error) {
      if (mounted) showMessage(context, errorText(context, error));
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _pickBirth() async {
    final now = DateTime.now();
    final picked = await showDatePicker(context: context, firstDate: DateTime(1900), lastDate: now, initialDate: _birth ?? DateTime(now.year - 20, 1, 1), initialDatePickerMode: DatePickerMode.year);
    if (picked != null) setState(() => _birth = picked);
  }

  Future<void> _changePassword() async {
    final t = tr(context);
    final changed = await showFormSheet<bool>(context, title: t('Change password'), builder: (context) => _PasswordForm(details: _details));
    if (changed == true && mounted) showMessage(context, t('Password changed'));
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final name = '${widget.user['name'] ?? ''}';
    final arabic = appState.locale.isArabic;
    return ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 32), children: [
      Row(children: [
        _PhotoPicker(name: name, hasPhoto: widget.user['hasPhoto'] as bool?),
        const SizedBox(width: 14),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(name, style: display(context, 22)),
            Text('${widget.user['email'] ?? ''}', textDirection: TextDirection.ltr, style: const TextStyle(color: AppColors.muted, fontSize: 13)),
          ]),
        ),
      ]),
      const SizedBox(height: 18),
      AppCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(t('Personal details'), style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15)),
          const SizedBox(height: 12),
          LabeledField(label: t('Full name'), child: TextField(controller: _name, textCapitalization: TextCapitalization.words)),
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(
              child: LabeledField(
                label: t('Date of birth'),
                child: InkWell(
                  borderRadius: BorderRadius.circular(13),
                  onTap: _pickBirth,
                  child: InputDecorator(
                    decoration: const InputDecoration(suffixIcon: Icon(Icons.calendar_today_outlined, size: 18, color: AppColors.muted)),
                    child: Text(_birth == null ? t('Not set') : t.date(_birth!), style: TextStyle(color: _birth == null ? AppColors.muted : AppColors.ink)),
                  ),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(child: LabeledField(label: t('City'), child: TextField(controller: _city, textCapitalization: TextCapitalization.words))),
          ]),
          LabeledField(label: t('Phone'), child: TextField(controller: _phone, keyboardType: TextInputType.phone, textDirection: TextDirection.ltr)),
          FilledButton(
            onPressed: _busy ? null : _save,
            child: _busy ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white)) : Text(t('Save changes')),
          ),
        ]),
      ),
      const SizedBox(height: 12),
      AppCard(
        padding: EdgeInsets.zero,
        child: Column(children: [
          ListTile(
            leading: const IconTile(Icons.lock_outline_rounded, size: 34),
            title: Text(t('Change password')),
            trailing: const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
            onTap: _changePassword,
          ),
          const Divider(),
          ListTile(
            leading: const IconTile(Icons.language_rounded, background: AppColors.blueSoft, color: AppColors.link, size: 34),
            title: Text(t('Language')),
            trailing: LanguageSwitch(arabic: arabic),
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
    ]);
  }
}

class LanguageSwitch extends StatelessWidget {
  const LanguageSwitch({super.key, required this.arabic, this.onChanged});
  final bool arabic;
  final VoidCallback? onChanged;

  @override
  Widget build(BuildContext context) => SegmentedButton<String>(
        showSelectedIcon: false,
        style: SegmentedButton.styleFrom(visualDensity: VisualDensity.compact, selectedBackgroundColor: AppColors.navy, selectedForegroundColor: Colors.white),
        segments: const [
          ButtonSegment(value: 'en', label: Text('EN', style: TextStyle(fontFamily: textFont))),
          ButtonSegment(value: 'ar', label: Text('ع', style: TextStyle(fontFamily: arabicFont))),
        ],
        selected: {arabic ? 'ar' : 'en'},
        onSelectionChanged: (value) {
          onChanged?.call();
          appState.setLocale(value.first);
        },
      );
}

class _PasswordForm extends StatefulWidget {
  const _PasswordForm({required this.details});
  final Map<String, dynamic> details;

  @override
  State<_PasswordForm> createState() => _PasswordFormState();
}

class _PasswordFormState extends State<_PasswordForm> {
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _confirm = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _current.dispose();
    _next.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final t = tr(context);
    if (_next.text.length < passwordMinLength) {
      setState(() => _error = t('Password must contain between {min} and 200 characters', {'min': passwordMinLength}));
      return;
    }
    if (_next.text != _confirm.text) {
      setState(() => _error = t('Passwords do not match'));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await appState.api.patch('/api/profile', {...widget.details, 'currentPassword': _current.text, 'newPassword': _next.text, 'confirmPassword': _confirm.text});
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
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      PasswordField(controller: _current, label: t('Current password')),
      const SizedBox(height: 12),
      PasswordField(controller: _next, label: t('New password'), hint: t('At least {count} characters', {'count': passwordMinLength}), newPassword: true),
      const SizedBox(height: 12),
      PasswordField(controller: _confirm, label: t('Confirm password'), newPassword: true, onSubmitted: (_) => _submit()),
      const SizedBox(height: 16),
      FormError(_error),
      FilledButton(
        onPressed: _busy ? null : _submit,
        child: _busy ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white)) : Text(t('Change password')),
      ),
    ]);
  }
}

/// The profile photo with a camera badge: tap to choose a new photo from the phone.
class _PhotoPicker extends StatefulWidget {
  const _PhotoPicker({required this.name, required this.hasPhoto});
  final String name;
  final bool? hasPhoto;

  @override
  State<_PhotoPicker> createState() => _PhotoPickerState();
}

class _PhotoPickerState extends State<_PhotoPicker> {
  bool _busy = false;
  late bool? _hasPhoto = widget.hasPhoto;

  static String? _mimeOf(List<int> bytes) {
    if (bytes.length > 3 && bytes[0] == 0xff && bytes[1] == 0xd8 && bytes[2] == 0xff) return 'image/jpeg';
    if (bytes.length > 8 && bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4e && bytes[3] == 0x47) return 'image/png';
    if (bytes.length > 12 && String.fromCharCodes(bytes.sublist(0, 4)) == 'RIFF' && String.fromCharCodes(bytes.sublist(8, 12)) == 'WEBP') return 'image/webp';
    return null;
  }

  Future<void> _pick() async {
    final t = tr(context);
    XFile? image;
    try {
      image = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 85, maxWidth: 800, maxHeight: 800);
    } catch (_) {
      if (mounted) showMessage(context, t('Allow access to your camera and photos in Settings to upload.'));
      return;
    }
    if (image == null) return;
    final bytes = await image.readAsBytes();
    final mime = _mimeOf(bytes);
    if (!mounted) return;
    if (mime == null) {
      showMessage(context, t('Only JPG, PNG, and WebP images are allowed'));
      return;
    }
    if (bytes.length > 2 * 1024 * 1024) {
      showMessage(context, t('The profile photo must be smaller than 2 MB'));
      return;
    }
    setState(() => _busy = true);
    try {
      await appState.api.upload('/api/profile/avatar', bytes: bytes, filename: mime == 'image/png' ? 'photo.png' : mime == 'image/webp' ? 'photo.webp' : 'photo.jpg', mimeType: mime);
      PersonAvatar.photoChanged(appState.userId ?? '');
      _hasPhoto = true;
      if (mounted) showMessage(context, t('Profile photo updated'));
    } catch (error) {
      if (mounted) showMessage(context, errorText(context, error));
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: tr(context)('Change photo'),
      child: GestureDetector(
        onTap: _busy ? null : _pick,
        child: Stack(clipBehavior: Clip.none, children: [
          PersonAvatar(widget.name, size: 60, userId: appState.userId, hasPhoto: _hasPhoto),
          if (_busy) const Positioned.fill(child: Center(child: SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4, color: AppColors.orange)))),
          PositionedDirectional(
            end: -2,
            bottom: -2,
            child: Container(
              width: 24,
              height: 24,
              decoration: BoxDecoration(color: AppColors.navy, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 2)),
              child: const Icon(Icons.photo_camera_rounded, size: 13, color: Colors.white),
            ),
          ),
        ]),
      ),
    );
  }
}
