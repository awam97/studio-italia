import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../models.dart';
import '../../theme.dart';
import '../../widgets.dart';
import 'student_store.dart';

/// Chat with the advisor, like the portal's Messages page.
class MessagesTab extends StatefulWidget {
  const MessagesTab({super.key, required this.store});
  final StudentStore store;

  @override
  State<MessagesTab> createState() => _MessagesTabState();
}

class _MessagesTabState extends State<MessagesTab> {
  final _input = TextEditingController();
  List<ChatMessage> _messages = const [];
  bool _loading = true;
  bool _sending = false;
  Timer? _timer;

  String get _query => widget.store.applicationId == null ? '' : '?applicationId=${Uri.encodeQueryComponent(widget.store.applicationId!)}';

  @override
  void initState() {
    super.initState();
    _load();
    _timer = Timer.periodic(const Duration(seconds: 20), (_) => _load());
  }

  @override
  void dispose() {
    _timer?.cancel();
    _input.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final data = await appState.api.get('/api/messages$_query');
      if (!mounted) return;
      setState(() {
        _messages = messagesFrom(data)..sort((a, b) => (a.createdAt ?? DateTime(0)).compareTo(b.createdAt ?? DateTime(0)));
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty || _sending) return;
    setState(() => _sending = true);
    try {
      await appState.api.post('/api/messages', {'body': text, if (widget.store.applicationId != null) 'applicationId': widget.store.applicationId});
      _input.clear();
      await _load();
    } catch (error) {
      if (mounted) showMessage(context, errorText(context, error));
    }
    if (mounted) setState(() => _sending = false);
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final advisor = widget.store.overview?.advisor;
    final me = widget.store.overview?.student.id;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 16,
        shape: const Border(bottom: BorderSide(color: AppColors.line)),
        backgroundColor: Colors.white,
        title: Row(children: [
          Avatar(advisor?.initials ?? '?', size: 36, background: AppColors.navy, color: AppColors.peach),
          const SizedBox(width: 10),
          Expanded(child: Text(advisor?.name ?? t('Your advisor'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600))),
        ]),
      ),
      body: Column(children: [
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator(color: AppColors.orange))
              : _messages.isEmpty
                  ? Center(child: Padding(padding: const EdgeInsets.all(32), child: Text(t('Write to your advisor here. They usually reply within a working day.'), textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted, height: 1.5))))
                  : ListView.builder(
                      reverse: true,
                      padding: const EdgeInsets.fromLTRB(14, 14, 14, 10),
                      itemCount: _messages.length,
                      itemBuilder: (context, index) {
                        final message = _messages[_messages.length - 1 - index];
                        final previous = index + 1 < _messages.length ? _messages[_messages.length - 2 - index] : null;
                        final mine = message.senderId == me;
                        final newDay = previous?.createdAt == null || message.createdAt == null || !DateUtils.isSameDay(previous!.createdAt!.toLocal(), message.createdAt!.toLocal());
                        return Column(children: [
                          if (newDay && message.createdAt != null) _DayLabel(date: message.createdAt!),
                          _Bubble(message: message, mine: mine),
                        ]);
                      },
                    ),
        ),
        Container(
          decoration: const BoxDecoration(color: Colors.white, border: Border(top: BorderSide(color: AppColors.line))),
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
          child: SafeArea(
            top: false,
            child: Row(children: [
              Expanded(
                child: TextField(
                  controller: _input,
                  minLines: 1,
                  maxLines: 5,
                  maxLength: 2000,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: InputDecoration(
                    hintText: t('Write a message'),
                    counterText: '',
                    isDense: true,
                    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(22), borderSide: const BorderSide(color: AppColors.line2)),
                    enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(22), borderSide: const BorderSide(color: AppColors.line2)),
                    focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(22), borderSide: const BorderSide(color: AppColors.orange, width: 1.5)),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              IconButton.filled(
                tooltip: t('Send'),
                style: IconButton.styleFrom(backgroundColor: AppColors.orange, foregroundColor: AppColors.navy, fixedSize: const Size(44, 44)),
                onPressed: _sending ? null : _send,
                icon: Directionality.of(context) == TextDirection.rtl
                    ? Transform.flip(flipX: true, child: const Icon(Icons.send_rounded, size: 20))
                    : const Icon(Icons.send_rounded, size: 20),
              ),
            ]),
          ),
        ),
      ]),
    );
  }
}

class _DayLabel extends StatelessWidget {
  const _DayLabel({required this.date});
  final DateTime date;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final today = DateUtils.isSameDay(date.toLocal(), DateTime.now());
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
        decoration: BoxDecoration(color: AppColors.segment, borderRadius: BorderRadius.circular(999)),
        child: Text(today ? t('Today') : t.date(date), style: const TextStyle(fontSize: 12, color: AppColors.muted)),
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.message, required this.mine});
  final ChatMessage message;
  final bool mine;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    const radius = Radius.circular(18);
    return Align(
      alignment: mine ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart,
      child: Container(
        constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * .78),
        margin: const EdgeInsets.symmetric(vertical: 4),
        padding: const EdgeInsets.fromLTRB(14, 10, 14, 8),
        decoration: BoxDecoration(
          color: mine ? AppColors.navy : Colors.white,
          border: mine ? null : Border.all(color: AppColors.line),
          borderRadius: BorderRadiusDirectional.only(
            topStart: radius,
            topEnd: radius,
            bottomStart: mine ? radius : const Radius.circular(6),
            bottomEnd: mine ? const Radius.circular(6) : radius,
          ),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Align(alignment: AlignmentDirectional.centerStart, child: Text(message.body, textDirection: textDirectionOf(message.body), style: TextStyle(fontSize: 15, height: 1.4, color: mine ? Colors.white : AppColors.ink))),
          if (message.createdAt != null) Text(t.time(message.createdAt!), style: TextStyle(fontSize: 11, color: (mine ? Colors.white : AppColors.ink).withValues(alpha: .6))),
        ]),
      ),
    );
  }
}
