import 'package:material_ui/material_ui.dart';

import 'api.dart';
import 'i18n.dart';
import 'theme.dart';

class AppCard extends StatelessWidget {
  const AppCard({super.key, required this.child, this.padding = const EdgeInsets.all(16), this.color = Colors.white, this.borderColor = AppColors.line, this.onTap});
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color color;
  final Color borderColor;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final shape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: BorderSide(color: borderColor));
    return Material(
      color: color,
      shape: shape,
      clipBehavior: Clip.antiAlias,
      child: InkWell(onTap: onTap, child: Padding(padding: padding, child: child)),
    );
  }
}

enum Tone { orange, grey, green, red, blue }

class StatusChip extends StatelessWidget {
  const StatusChip(this.label, {super.key, this.tone = Tone.grey, this.icon});
  final String label;
  final Tone tone;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (tone) {
      Tone.orange => (AppColors.orangeSoft, AppColors.orangeText),
      Tone.green => (AppColors.greenSoft, AppColors.green),
      Tone.red => (AppColors.redSoft, AppColors.red),
      Tone.blue => (AppColors.blueSoft, AppColors.link),
      Tone.grey => (AppColors.soft, AppColors.muted2),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        if (icon != null) ...[Icon(icon, size: 13, color: fg), const SizedBox(width: 3)],
        Text(label, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: fg)),
      ]),
    );
  }
}

class IconTile extends StatelessWidget {
  const IconTile(this.icon, {super.key, this.background = AppColors.soft, this.color = AppColors.navy, this.size = 40});
  final IconData icon;
  final Color background;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(color: background, borderRadius: BorderRadius.circular(size * 0.3)),
        child: Icon(icon, size: size * 0.5, color: color),
      );
}

class Avatar extends StatelessWidget {
  const Avatar(this.initials, {super.key, this.size = 40, this.background = const Color(0xFFF6C3A0), this.color = const Color(0xFF7A3A10)});
  final String initials;
  final double size;
  final Color background;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(color: background, shape: BoxShape.circle),
        child: Text(initials, style: TextStyle(fontFamily: textFont, fontWeight: FontWeight.w700, fontSize: size * 0.36, color: color)),
      );
}

/// The grey segmented control from the mockups (To upload / In review / Approved).
class Segments extends StatelessWidget {
  const Segments({super.key, required this.labels, required this.selected, required this.onChanged});
  final List<String> labels;
  final int selected;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(color: AppColors.segment, borderRadius: BorderRadius.circular(12)),
      child: Row(children: [
        for (var i = 0; i < labels.length; i++)
          Expanded(
            child: GestureDetector(
              onTap: () => onChanged(i),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 4),
                decoration: BoxDecoration(
                  color: i == selected ? Colors.white : Colors.transparent,
                  borderRadius: BorderRadius.circular(10),
                  boxShadow: i == selected ? const [BoxShadow(color: Color(0x24102B45), blurRadius: 3, offset: Offset(0, 1))] : null,
                ),
                child: Text(labels[i],
                    textAlign: TextAlign.center,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 13, fontWeight: i == selected ? FontWeight.w600 : FontWeight.w500, color: i == selected ? AppColors.ink : AppColors.muted2)),
              ),
            ),
          ),
      ]),
    );
  }
}

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.title, {super.key, this.trailing});
  final String title;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(2, 6, 2, 8),
        child: Row(children: [
          Expanded(child: Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600))),
          ?trailing,
        ]),
      );
}

/// Loads data, shows a spinner, an error with "Try again", or the content; pull down to refresh.
class Loader<T> extends StatefulWidget {
  const Loader({super.key, required this.load, required this.builder});
  final Future<T> Function() load;
  final Widget Function(BuildContext context, T data, Future<void> Function() reload) builder;

  @override
  State<Loader<T>> createState() => _LoaderState<T>();
}

class _LoaderState<T> extends State<Loader<T>> {
  T? _data;
  Object? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _reload();
  }

  Future<void> _reload() async {
    try {
      final data = await widget.load();
      if (!mounted) return;
      setState(() {
        _data = data;
        _error = null;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    if (_loading) return const Center(child: CircularProgressIndicator(color: AppColors.orange));
    if (_data == null) {
      final message = _error is ApiException ? t.server((_error as ApiException).message) : t('Something went wrong. Please try again.');
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.cloud_off_rounded, size: 40, color: AppColors.muted),
            const SizedBox(height: 12),
            Text(message, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted)),
            const SizedBox(height: 16),
            OutlinedButton(
                style: OutlinedButton.styleFrom(minimumSize: const Size(160, 46)),
                onPressed: () {
                  setState(() => _loading = true);
                  _reload();
                },
                child: Text(t('Try again'))),
          ]),
        ),
      );
    }
    return RefreshIndicator(color: AppColors.orange, onRefresh: _reload, child: widget.builder(context, _data as T, _reload));
  }
}

void showMessage(BuildContext context, String message) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(message)));
}

String errorText(BuildContext context, Object error) =>
    error is ApiException ? tr(context).server(error.message) : tr(context)('Something went wrong. Please try again.');

/// A small icon button with an optional orange dot, used in top bars.
class BarButton extends StatelessWidget {
  const BarButton({super.key, required this.icon, required this.onPressed, this.dot = false, this.tooltip});
  final IconData icon;
  final VoidCallback onPressed;
  final bool dot;
  final String? tooltip;

  @override
  Widget build(BuildContext context) => IconButton(
        tooltip: tooltip,
        onPressed: onPressed,
        icon: Badge(isLabelVisible: dot, smallSize: 9, backgroundColor: AppColors.orange, child: Icon(icon, color: AppColors.ink)),
      );
}

/// Direction for text people wrote (messages, notes, file names): Arabic text reads right to left even in the
/// English app, and English text keeps its punctuation in place in the Arabic app.
TextDirection textDirectionOf(String text) {
  for (final rune in text.runes) {
    if ((rune >= 0x0590 && rune <= 0x08FF) || (rune >= 0xFB1D && rune <= 0xFEFC)) return TextDirection.rtl;
    if ((rune >= 0x41 && rune <= 0x5A) || (rune >= 0x61 && rune <= 0x7A) || (rune >= 0xC0 && rune <= 0x24F)) return TextDirection.ltr;
  }
  return TextDirection.ltr;
}
