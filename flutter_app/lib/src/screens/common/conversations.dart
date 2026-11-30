import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../models.dart';
import '../../theme.dart';
import '../../widgets.dart';
import '../advisor/advisor_store.dart';
import 'chat.dart';

/// The list of conversations with search and an Unread filter (advisor Messages, IT admin People > Students).
class ConversationList extends StatefulWidget {
  const ConversationList({super.key, required this.conversations, required this.onOpen, this.showAdvisor = false, this.onRefresh});
  final List<Conversation> conversations;
  final void Function(Conversation conversation) onOpen;
  final bool showAdvisor;
  final Future<void> Function()? onRefresh;

  @override
  State<ConversationList> createState() => _ConversationListState();
}

class _ConversationListState extends State<ConversationList> {
  String _query = '';
  bool _unreadOnly = false;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final me = appState.userId;
    final unread = widget.conversations.where((item) => item.unreadFor(me) > 0).length;
    final query = _query.trim().toLowerCase();
    final shown = widget.conversations.where((item) {
      if (_unreadOnly && item.unreadFor(me) == 0) return false;
      if (query.isEmpty) return true;
      return '${item.student.name} ${item.student.email} ${item.advisor?.name ?? ''}'.toLowerCase().contains(query);
    }).toList()
      ..sort((a, b) => (b.last?.createdAt ?? DateTime(0)).compareTo(a.last?.createdAt ?? DateTime(0)));
    final list = ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: [
      TextField(
        onChanged: (value) => setState(() => _query = value),
        decoration: InputDecoration(hintText: t(widget.showAdvisor ? 'Search students' : 'Search conversations'), prefixIcon: const Icon(Icons.search_rounded, color: AppColors.muted)),
      ),
      if (!widget.showAdvisor) ...[
        const SizedBox(height: 10),
        Row(children: [
          _Pill(label: t('All'), selected: !_unreadOnly, onTap: () => setState(() => _unreadOnly = false)),
          _Pill(label: t('Unread'), count: unread, selected: _unreadOnly, onTap: () => setState(() => _unreadOnly = true)),
        ]),
      ],
      const SizedBox(height: 12),
      if (shown.isEmpty)
        EmptyState(icon: Icons.chat_bubble_outline_rounded, title: t(_unreadOnly ? 'No unread messages' : 'No conversations yet'))
      else
        AppCard(
          padding: EdgeInsets.zero,
          child: Column(children: [
            for (var i = 0; i < shown.length; i++) ...[
              if (i > 0) const Divider(),
              _ConversationRow(conversation: shown[i], showAdvisor: widget.showAdvisor, onTap: () => widget.onOpen(shown[i])),
            ],
          ]),
        ),
    ]);
    return widget.onRefresh == null ? list : RefreshIndicator(color: AppColors.orange, onRefresh: widget.onRefresh!, child: list);
  }
}

class _Pill extends StatelessWidget {
  const _Pill({required this.label, required this.selected, required this.onTap, this.count = 0});
  final String label;
  final bool selected;
  final VoidCallback onTap;
  final int count;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsetsDirectional.only(end: 8),
        child: ChoiceChip(
          label: Text(count > 0 ? '$label  $count' : label),
          selected: selected,
          onSelected: (_) => onTap(),
          showCheckmark: false,
          selectedColor: AppColors.navy,
          backgroundColor: Colors.white,
          side: BorderSide(color: selected ? AppColors.navy : AppColors.line2),
          shape: const StadiumBorder(),
          labelStyle: TextStyle(fontWeight: FontWeight.w600, fontSize: 13, color: selected ? Colors.white : AppColors.ink),
        ),
      );
}

class _ConversationRow extends StatelessWidget {
  const _ConversationRow({required this.conversation, required this.onTap, this.showAdvisor = false});
  final Conversation conversation;
  final VoidCallback onTap;
  final bool showAdvisor;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final last = conversation.last;
    final unread = conversation.unreadFor(appState.userId);
    final when = last?.createdAt?.toLocal();
    String stamp = '';
    if (when != null) {
      final now = DateTime.now();
      stamp = DateUtils.isSameDay(when, now)
          ? t.time(when)
          : DateUtils.isSameDay(when, now.subtract(const Duration(days: 1)))
              ? t('Yesterday')
              : t.dayMonth(when);
    }
    final subtitle = showAdvisor ? t('Advisor: {name}', {'name': conversation.advisor?.name ?? '–'}) : (last?.body ?? t('No messages yet'));
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(children: [
          PersonAvatar(conversation.student.name, size: 42, userId: conversation.student.id, hasPhoto: conversation.student.hasPhoto),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(conversation.student.name, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15)),
              const SizedBox(height: 2),
              Text(subtitle, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: unread > 0 ? AppColors.ink : AppColors.muted, fontSize: 13)),
            ]),
          ),
          const SizedBox(width: 8),
          Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Text(stamp, style: TextStyle(fontSize: 12, color: unread > 0 ? AppColors.orangeInk : AppColors.muted, fontWeight: unread > 0 ? FontWeight.w600 : FontWeight.w400)),
            const SizedBox(height: 4),
            if (unread > 0)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 1),
                decoration: BoxDecoration(color: AppColors.orange, borderRadius: BorderRadius.circular(99)),
                child: Text('$unread', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.navy)),
              )
            else if (showAdvisor)
              const Icon(Icons.chevron_right_rounded, color: AppColors.muted, size: 20),
          ]),
        ]),
      ),
    );
  }
}

/// One conversation. Advisors write to the student; the IT admin reads it without a composer.
class ConversationScreen extends StatefulWidget {
  const ConversationScreen({super.key, required this.applicationId, required this.studentName, this.startSideId, this.subtitle, this.readOnly = false, this.onChanged});
  final String applicationId;
  final String studentName;
  /// In a read-only conversation, messages from this person sit on the start side.
  final String? startSideId;
  final String? subtitle;
  final bool readOnly;
  final VoidCallback? onChanged;

  static Future<void> open(BuildContext context, {required String applicationId, required String studentName, String? startSideId, String? subtitle, bool readOnly = false, VoidCallback? onChanged}) =>
      Navigator.of(context).push(MaterialPageRoute(
        builder: (_) => ConversationScreen(applicationId: applicationId, studentName: studentName, startSideId: startSideId, subtitle: subtitle, readOnly: readOnly, onChanged: onChanged),
      ));

  @override
  State<ConversationScreen> createState() => _ConversationScreenState();
}

class _ConversationScreenState extends State<ConversationScreen> {
  List<ChatMessage> _messages = const [];
  Person? _student;
  bool _loading = true;
  Timer? _timer;
  bool _markedAny = false;

  @override
  void initState() {
    super.initState();
    _load();
    _timer = Timer.periodic(const Duration(seconds: 20), (_) => _load());
  }

  @override
  void dispose() {
    _timer?.cancel();
    if (_markedAny) widget.onChanged?.call();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final data = await appState.api.get('/api/messages') as Map<String, dynamic>;
      final conversation = (data['conversations'] as List? ?? const []).whereType<Map<String, dynamic>>().map(Conversation.new).where((item) => item.applicationId == widget.applicationId).firstOrNull;
      if (!mounted) return;
      setState(() {
        _messages = conversation?.messages ?? const [];
        _student = conversation?.student ?? _student;
        _loading = false;
      });
      if (!widget.readOnly && conversation != null) {
        final unread = (conversation.json['messages'] as List? ?? const []).whereType<Map<String, dynamic>>().where((item) => item['recipientId'] == appState.userId && item['read'] != true);
        for (final message in unread) {
          _markedAny = true;
          appState.api.patch('/api/messages/${Uri.encodeComponent('${message['id']}')}', {}).ignore();
        }
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Scaffold(
      appBar: AppBar(
        shape: const Border(bottom: BorderSide(color: AppColors.line)),
        backgroundColor: Colors.white,
        title: Row(children: [
          PersonAvatar(widget.studentName, size: 36, userId: _student?.id, hasPhoto: _student?.hasPhoto),
          const SizedBox(width: 10),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(widget.studentName, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
              if (widget.subtitle != null) Text(widget.subtitle!, style: const TextStyle(fontSize: 12, color: AppColors.muted, fontWeight: FontWeight.w400)),
            ]),
          ),
          if (widget.readOnly) StatusChip(t('Read only')),
        ]),
      ),
      body: ChatThread(
        messages: _messages,
        myId: appState.userId,
        otherSide: widget.readOnly ? widget.startSideId : null,
        loading: _loading,
        emptyText: t(widget.readOnly ? 'No messages yet' : 'No messages yet. Say hello to start the conversation.'),
        onSend: widget.readOnly
            ? null
            : (text) async {
                await appState.api.post('/api/messages', {'body': text, 'applicationId': widget.applicationId});
                widget.onChanged?.call();
                await _load();
              },
      ),
    );
  }
}
