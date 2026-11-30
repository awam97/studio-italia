import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../models.dart';
import '../../theme.dart';
import '../../widgets.dart';
import '../common/chat.dart';
import 'student_shell.dart';
import 'student_store.dart';

/// Chat with the advisor, like the portal's Messages page.
class MessagesTab extends StatefulWidget {
  const MessagesTab({super.key, required this.store});
  final StudentStore store;

  @override
  State<MessagesTab> createState() => _MessagesTabState();
}

class _MessagesTabState extends State<MessagesTab> {
  List<ChatMessage> _messages = const [];
  bool _loading = true;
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
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final data = await appState.api.get('/api/messages$_query');
      if (!mounted) return;
      setState(() {
        _messages = messagesFrom(data);
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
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
          PersonAvatar(advisor?.name ?? '?', size: 36, userId: advisor?.id, hasPhoto: advisor?.hasPhoto),
          const SizedBox(width: 10),
          Expanded(child: Text(advisor?.name ?? t('Your advisor'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600))),
        ]),
      ),
      body: !widget.store.hasApplication
          ? ListView(padding: const EdgeInsets.all(16), children: [
              NoApplicationCard(icon: Icons.chat_bubble_outline_rounded, message: t('Start an application and your advisor can chat with you here.')),
            ])
          : ChatThread(
        messages: _messages,
        myId: me,
        loading: _loading,
        emptyText: t('Write to your advisor here. They usually reply within a working day.'),
        onSend: (text) async {
          await appState.api.post('/api/messages', {'body': text, if (widget.store.applicationId != null) 'applicationId': widget.store.applicationId});
          await _load();
        },
      ),
    );
  }
}
