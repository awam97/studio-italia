import 'package:material_ui/material_ui.dart';

import '../../i18n.dart';
import '../../models.dart';
import '../../theme.dart';
import '../../widgets.dart';

/// A conversation: day labels, bubbles (mine on the end side) and a composer. Used by students, advisors and the IT admin.
class ChatThread extends StatefulWidget {
  const ChatThread({super.key, required this.messages, required this.myId, this.onSend, required this.emptyText, this.loading = false, this.otherSide});
  final List<ChatMessage> messages;
  final String? myId;

  /// Null for a read-only conversation (the IT admin), which has no composer.
  final Future<void> Function(String text)? onSend;
  final String emptyText;
  final bool loading;

  /// For the IT admin, who reads conversations between a student and an advisor: messages from this person sit on the start side.
  final String? otherSide;

  @override
  State<ChatThread> createState() => _ChatThreadState();
}

class _ChatThreadState extends State<ChatThread> {
  final _input = TextEditingController();
  bool _sending = false;

  @override
  void dispose() {
    _input.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty || _sending) return;
    setState(() => _sending = true);
    try {
      await widget.onSend!(text);
      _input.clear();
    } catch (error) {
      if (mounted) showMessage(context, errorText(context, error));
    }
    if (mounted) setState(() => _sending = false);
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final messages = widget.messages.toList()..sort((a, b) => (a.createdAt ?? DateTime(0)).compareTo(b.createdAt ?? DateTime(0)));
    return Column(
      children: [
        Expanded(
          child: widget.loading
              ? const Center(child: CircularProgressIndicator(color: AppColors.orange))
              : messages.isEmpty
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(32),
                    child: Text(
                      widget.emptyText,
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: AppColors.muted, height: 1.5),
                    ),
                  ),
                )
              : ListView.builder(
                  reverse: true,
                  padding: const EdgeInsets.fromLTRB(14, 14, 14, 10),
                  itemCount: messages.length,
                  itemBuilder: (context, index) {
                    final message = messages[messages.length - 1 - index];
                    final previous = index + 1 < messages.length ? messages[messages.length - 2 - index] : null;
                    final mine = widget.otherSide != null ? message.senderId != widget.otherSide : message.senderId == widget.myId;
                    final newDay = previous?.createdAt == null || message.createdAt == null || !DateUtils.isSameDay(previous!.createdAt!.toLocal(), message.createdAt!.toLocal());
                    return Column(
                      children: [
                        if (newDay && message.createdAt != null) DayLabel(date: message.createdAt!),
                        ChatBubble(message: message, mine: mine, showName: widget.otherSide != null),
                      ],
                    );
                  },
                ),
        ),
        if (widget.onSend != null)
          Container(
            decoration: const BoxDecoration(
              color: Colors.white,
              border: Border(top: BorderSide(color: AppColors.line)),
            ),
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
            child: SafeArea(
              top: false,
              child: Row(
                children: [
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
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(22),
                          borderSide: const BorderSide(color: AppColors.line2),
                        ),
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(22),
                          borderSide: const BorderSide(color: AppColors.line2),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(22),
                          borderSide: const BorderSide(color: AppColors.orange, width: 1.5),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    tooltip: t('Send'),
                    style: IconButton.styleFrom(backgroundColor: AppColors.orange, foregroundColor: AppColors.navy, fixedSize: const Size(44, 44)),
                    onPressed: _sending ? null : _send,
                    icon: Directionality.of(context) == TextDirection.rtl ? Transform.flip(flipX: true, child: const Icon(Icons.send_rounded, size: 20)) : const Icon(Icons.send_rounded, size: 20),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

class DayLabel extends StatelessWidget {
  const DayLabel({super.key, required this.date});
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

class ChatBubble extends StatelessWidget {
  const ChatBubble({super.key, required this.message, required this.mine, this.showName = false});
  final ChatMessage message;
  final bool mine;
  final bool showName;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    const radius = Radius.circular(18);
    final ink = mine ? Colors.white : AppColors.ink;
    return Align(
      alignment: mine ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart,
      child: Container(
        constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * .78),
        margin: const EdgeInsets.symmetric(vertical: 4),
        padding: const EdgeInsets.fromLTRB(14, 10, 14, 8),
        decoration: BoxDecoration(
          color: mine ? AppColors.navy : Colors.white,
          border: mine ? null : Border.all(color: AppColors.line),
          borderRadius: BorderRadiusDirectional.only(topStart: radius, topEnd: radius, bottomStart: mine ? radius : const Radius.circular(6), bottomEnd: mine ? const Radius.circular(6) : radius),
        ),
        // IntrinsicWidth keeps the bubble as wide as its longest line, not the whole row.
        child: IntrinsicWidth(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (showName && message.senderName.isNotEmpty)
                Text(
                  message.senderName,
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: ink.withValues(alpha: .75)),
                ),
              Text(
                message.body,
                textDirection: textDirectionOf(message.body),
                textAlign: TextAlign.start,
                style: TextStyle(fontSize: 15, height: 1.4, color: ink),
              ),
              if (message.createdAt != null) Text(t.time(message.createdAt!), textAlign: TextAlign.end, style: TextStyle(fontSize: 11, color: ink.withValues(alpha: .6))),
            ],
          ),
        ),
      ),
    );
  }
}
