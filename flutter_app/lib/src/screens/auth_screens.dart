import 'package:material_ui/material_ui.dart';

import '../app_state.dart';
import '../i18n.dart';
import '../theme.dart';
import '../widgets.dart';

const passwordMinLength = 12;

/// The navy gradient behind sign-in, create account, forgot password and first password.
class AuthBackground extends StatelessWidget {
  const AuthBackground({super.key, required this.child, this.onBack, this.backLabel});
  final Widget child;
  final VoidCallback? onBack;
  final String? backLabel;

  @override
  Widget build(BuildContext context) {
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
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  if (onBack != null)
                    Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: TextButton.icon(
                        style: TextButton.styleFrom(foregroundColor: Colors.white, padding: const EdgeInsets.symmetric(horizontal: 4)),
                        onPressed: onBack,
                        icon: const Icon(Icons.chevron_left_rounded),
                        label: Text(backLabel ?? '', style: const TextStyle(fontWeight: FontWeight.w500)),
                      ),
                    ),
                  child,
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Heading and line of text in white, above the form card.
class AuthHeading extends StatelessWidget {
  const AuthHeading({super.key, required this.title, this.subtitle, this.icon});
  final String title;
  final String? subtitle;
  final IconData? icon;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 18, 4, 20),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (icon != null) ...[IconTile(icon!, background: const Color(0x26FFFFFF), color: AppColors.peach, size: 48), const SizedBox(height: 18)],
          Text(title, style: display(context, 28, color: Colors.white)),
          if (subtitle != null) ...[const SizedBox(height: 6), Text(subtitle!, style: const TextStyle(color: AppColors.navyMuted, height: 1.45))],
        ]),
      );
}

/// The white card that holds a sign-in form.
class AuthCard extends StatelessWidget {
  const AuthCard({super.key, required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.fromLTRB(20, 22, 20, 20),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), boxShadow: const [
          BoxShadow(color: Color(0x73000000), blurRadius: 40, offset: Offset(0, 20), spreadRadius: -18),
        ]),
        child: AutofillGroup(child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children)),
      );
}

class PasswordField extends StatefulWidget {
  const PasswordField({super.key, required this.controller, required this.label, this.hint, this.newPassword = false, this.onSubmitted});
  final TextEditingController controller;
  final String label;
  final String? hint;
  final bool newPassword;
  final ValueChanged<String>? onSubmitted;

  @override
  State<PasswordField> createState() => _PasswordFieldState();
}

class _PasswordFieldState extends State<PasswordField> {
  bool _hidden = true;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return TextField(
      controller: widget.controller,
      obscureText: _hidden,
      autofillHints: [widget.newPassword ? AutofillHints.newPassword : AutofillHints.password],
      onSubmitted: widget.onSubmitted,
      decoration: InputDecoration(
        labelText: widget.label,
        helperText: widget.hint,
        suffixIcon: IconButton(
          tooltip: _hidden ? t('Show password') : t('Hide password'),
          icon: Icon(_hidden ? Icons.visibility_outlined : Icons.visibility_off_outlined, color: AppColors.muted),
          onPressed: () => setState(() => _hidden = !_hidden),
        ),
      ),
    );
  }
}

class OrangeButton extends StatelessWidget {
  const OrangeButton({super.key, required this.label, required this.onPressed, this.busy = false, this.icon});
  final String label;
  final VoidCallback? onPressed;
  final bool busy;
  final IconData? icon;

  @override
  Widget build(BuildContext context) => FilledButton(
        style: FilledButton.styleFrom(backgroundColor: AppColors.orange, foregroundColor: AppColors.navy),
        onPressed: busy ? null : onPressed,
        child: busy
            ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4, color: AppColors.navy))
            : Row(mainAxisSize: MainAxisSize.min, children: [if (icon != null) ...[Icon(icon, size: 19), const SizedBox(width: 8)], Flexible(child: Text(label))]),
      );
}

class FormError extends StatelessWidget {
  const FormError(this.message, {super.key});
  final String? message;

  @override
  Widget build(BuildContext context) => message == null
      ? const SizedBox.shrink()
      : Padding(padding: const EdgeInsets.only(bottom: 12), child: Text(message!, style: const TextStyle(color: AppColors.red, fontSize: 13, height: 1.4)));
}

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    for (final controller in [_name, _email, _password, _confirm]) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    final t = tr(context);
    String? problem;
    if (_name.text.trim().length < 2) {
      problem = t('Enter your full name.');
    } else if (!_email.text.contains('@')) {
      problem = t('Enter a valid email address');
    } else if (_password.text.length < passwordMinLength) {
      problem = t('Password must contain between {min} and 200 characters', {'min': passwordMinLength});
    } else if (_password.text != _confirm.text) {
      problem = t('Passwords do not match');
    }
    if (problem != null) {
      setState(() => _error = problem);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await appState.register(name: _name.text, email: _email.text, password: _password.text);
      if (mounted) Navigator.of(context).popUntil((route) => route.isFirst);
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
    return AuthBackground(
      onBack: () => Navigator.pop(context),
      backLabel: t('Sign in'),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        AuthHeading(title: t('Create your account'), subtitle: t('Start your study application in Italy.')),
        AuthCard(children: [
          TextField(controller: _name, textCapitalization: TextCapitalization.words, autofillHints: const [AutofillHints.name], textInputAction: TextInputAction.next, decoration: InputDecoration(labelText: t('Full name'))),
          const SizedBox(height: 14),
          TextField(
            controller: _email,
            keyboardType: TextInputType.emailAddress,
            autofillHints: const [AutofillHints.email],
            textInputAction: TextInputAction.next,
            textDirection: TextDirection.ltr,
            decoration: InputDecoration(labelText: t('Email')),
          ),
          const SizedBox(height: 14),
          PasswordField(controller: _password, label: t('Password'), hint: t('At least {count} characters', {'count': passwordMinLength}), newPassword: true),
          const SizedBox(height: 14),
          PasswordField(controller: _confirm, label: t('Confirm password'), newPassword: true, onSubmitted: (_) => _submit()),
          const SizedBox(height: 16),
          FormError(_error),
          OrangeButton(label: t('Create account'), busy: _busy, onPressed: _submit),
        ]),
        const SizedBox(height: 18),
        Wrap(alignment: WrapAlignment.center, crossAxisAlignment: WrapCrossAlignment.center, children: [
          Text(t('Already have an account?'), style: const TextStyle(color: AppColors.navyMuted, fontSize: 14)),
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(t('Sign in'), style: const TextStyle(color: AppColors.peach, fontWeight: FontWeight.w700, fontSize: 14)),
          ),
        ]),
        const SizedBox(height: 16),
      ]),
    );
  }
}

class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key, this.email = ''});
  final String email;

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  late final _email = TextEditingController(text: widget.email);
  bool _busy = false;
  bool _sent = false;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final t = tr(context);
    if (!_email.text.contains('@')) {
      setState(() => _error = t('Enter a valid email address'));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await appState.api.post('/api/auth/forgot-password', {'email': _email.text.trim()});
      if (mounted) setState(() => _sent = true);
    } catch (error) {
      if (mounted) setState(() => _error = errorText(context, error));
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return AuthBackground(
      onBack: () => Navigator.pop(context),
      backLabel: t('Sign in'),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        AuthHeading(title: t('Reset your password'), subtitle: t("We'll email you a link to choose a new password.")),
        AuthCard(children: [
          TextField(
            controller: _email,
            keyboardType: TextInputType.emailAddress,
            autofillHints: const [AutofillHints.email],
            textDirection: TextDirection.ltr,
            onSubmitted: (_) => _submit(),
            decoration: InputDecoration(labelText: t('Email')),
          ),
          const SizedBox(height: 16),
          FormError(_error),
          OrangeButton(label: t('Send reset link'), busy: _busy, onPressed: _submit),
        ]),
        if (_sent) ...[
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(color: const Color(0x1FFFFFFF), borderRadius: BorderRadius.circular(18), border: Border.all(color: const Color(0x33FFFFFF))),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const IconTile(Icons.mail_outline_rounded, background: Color(0x26FFFFFF), color: AppColors.peach, size: 38),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(t('Check your email'), style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: 15)),
                  const SizedBox(height: 3),
                  Text(t('If an account uses this email, a reset link is on its way.'), style: const TextStyle(color: AppColors.navyMuted, fontSize: 13, height: 1.45)),
                ]),
              ),
            ]),
          ),
        ],
      ]),
    );
  }
}

/// Accounts made by an advisor or the IT admin start with a temporary password: the first sign-in replaces it.
class FirstPasswordScreen extends StatefulWidget {
  const FirstPasswordScreen({super.key});

  @override
  State<FirstPasswordScreen> createState() => _FirstPasswordScreenState();
}

class _FirstPasswordScreenState extends State<FirstPasswordScreen> {
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final t = tr(context);
    if (_password.text.length < passwordMinLength) {
      setState(() => _error = t('Password must contain between {min} and 200 characters', {'min': passwordMinLength}));
      return;
    }
    if (_password.text != _confirm.text) {
      setState(() => _error = t('Passwords do not match'));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await appState.api.post('/api/auth/change-password', {'password': _password.text});
      appState.passwordChanged();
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
    return AuthBackground(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const SizedBox(height: 40),
        AuthHeading(icon: Icons.lock_outline_rounded, title: t('Choose your password'), subtitle: t('Your account was created with a temporary password. Choose your own to continue.')),
        AuthCard(children: [
          PasswordField(controller: _password, label: t('New password'), hint: t('At least {count} characters', {'count': passwordMinLength}), newPassword: true),
          const SizedBox(height: 14),
          PasswordField(controller: _confirm, label: t('Confirm password'), newPassword: true, onSubmitted: (_) => _submit()),
          const SizedBox(height: 16),
          FormError(_error),
          OrangeButton(label: t('Save and continue'), busy: _busy, onPressed: _submit),
        ]),
        const SizedBox(height: 12),
        Center(child: TextButton(onPressed: appState.signOut, child: Text(t('Sign out'), style: const TextStyle(color: AppColors.navyMuted)))),
      ]),
    );
  }
}
