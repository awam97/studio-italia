import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../app_state.dart';
import '../i18n.dart';
import '../theme.dart';
import '../widgets.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  bool _hidden = true;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final t = tr(context);
    if (!_email.text.contains('@') || _password.text.length < 8) {
      setState(() => _error = t('Enter your email and a password of at least 8 characters.'));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await appState.signIn(_email.text, _password.text);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = errorText(context, error);
      });
    }
  }

  void _openPortal(String path) => launchUrl(appState.api.portalUrl(path), mode: LaunchMode.externalApplication);

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final arabic = appState.locale.isArabic;
    return Scaffold(
      backgroundColor: AppColors.navy,
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [AppColors.navy, Color(0xFF1A3D60), Color(0xFF24507A)], stops: [0, .58, 1]),
        ),
        child: SafeArea(
          child: LayoutBuilder(
            builder: (context, constraints) => SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: ConstrainedBox(
                constraints: BoxConstraints(minHeight: constraints.maxHeight),
                child: Column(children: [
                  Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size(0, 36),
                          foregroundColor: Colors.white,
                          side: const BorderSide(color: Color(0x47FFFFFF)),
                          shape: const StadiumBorder(),
                          textStyle: TextStyle(fontFamily: arabic ? textFont : arabicFont, fontSize: 13, fontWeight: FontWeight.w500),
                        ),
                        onPressed: () => appState.setLocale(arabic ? 'en' : 'ar'),
                        icon: const Icon(Icons.language_rounded, size: 16),
                        label: Text(arabic ? 'English' : 'العربية'),
                      ),
                    ),
                  ),
                  const SizedBox(height: 40),
                  Image.asset('assets/images/logo-white.png', width: 190),
                  const SizedBox(height: 32),
                  Container(
                    padding: const EdgeInsets.fromLTRB(20, 22, 20, 20),
                    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), boxShadow: const [
                      BoxShadow(color: Color(0x73000000), blurRadius: 40, offset: Offset(0, 20), spreadRadius: -18),
                    ]),
                    child: AutofillGroup(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                        TextField(
                          controller: _email,
                          keyboardType: TextInputType.emailAddress,
                          autofillHints: const [AutofillHints.email],
                          textInputAction: TextInputAction.next,
                          textDirection: TextDirection.ltr,
                          decoration: InputDecoration(labelText: t('Email')),
                        ),
                        const SizedBox(height: 14),
                        TextField(
                          controller: _password,
                          obscureText: _hidden,
                          autofillHints: const [AutofillHints.password],
                          onSubmitted: (_) => _submit(),
                          decoration: InputDecoration(
                            labelText: t('Password'),
                            suffixIcon: IconButton(
                              tooltip: _hidden ? t('Show password') : t('Hide password'),
                              icon: Icon(_hidden ? Icons.visibility_outlined : Icons.visibility_off_outlined, color: AppColors.muted),
                              onPressed: () => setState(() => _hidden = !_hidden),
                            ),
                          ),
                        ),
                        Align(
                          alignment: AlignmentDirectional.centerEnd,
                          child: TextButton(
                            onPressed: () => _openPortal('/forgot-password'),
                            child: Text(t('Forgot password?'), style: const TextStyle(color: AppColors.link, fontWeight: FontWeight.w600, fontSize: 13)),
                          ),
                        ),
                        if (_error != null)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: Text(_error!, style: const TextStyle(color: AppColors.red, fontSize: 13)),
                          ),
                        FilledButton(
                          style: FilledButton.styleFrom(backgroundColor: AppColors.orange, foregroundColor: AppColors.navy),
                          onPressed: _busy ? null : _submit,
                          child: _busy
                              ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4, color: AppColors.navy))
                              : Text(t('Sign in')),
                        ),
                      ]),
                    ),
                  ),
                  const SizedBox(height: 22),
                  Wrap(alignment: WrapAlignment.center, crossAxisAlignment: WrapCrossAlignment.center, children: [
                    Text(t('New here?'), style: const TextStyle(color: AppColors.navyMuted, fontSize: 14)),
                    TextButton(
                      onPressed: () => _openPortal('/register'),
                      child: Text(t('Create an account'), style: const TextStyle(color: AppColors.peach, fontWeight: FontWeight.w700, fontSize: 14)),
                    ),
                  ]),
                  const SizedBox(height: 16),
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
