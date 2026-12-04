import 'package:material_ui/material_ui.dart';

import '../../app_state.dart';
import '../../models.dart';

/// One of the advisor's students with their application (an entry of /api/advisor/workspace).
class AdvisorStudent {
  AdvisorStudent(this.json);
  final Map<String, dynamic> json;

  Person get student => Person(json['student'] as Map<String, dynamic>? ?? const {});
  Map<String, dynamic> get application => json['application'] as Map<String, dynamic>? ?? const {};
  String get applicationId => '${application['id'] ?? ''}';
  String get university => '${application['university'] ?? ''}';
  String get programme => '${application['programme'] ?? ''}';
  String get status => '${application['status'] ?? ''}';
  bool get archived => application['archived'] == true;
  /// Why it was archived: a code from archiveReasons (empty when none was given).
  String get archiveReason => '${application['archiveReason'] ?? ''}';
  String get archiveNote => '${application['archiveNote'] ?? ''}';
  List<Phase> get phases => _list(json['phases']).map(Phase.new).toList()..sort((a, b) => a.order.compareTo(b.order));
  List<StudentDocument> get documents => _list(json['documents']).map(StudentDocument.new).toList();
  List<Payment> get payments => _list(json['payments']).map(Payment.new).toList();
  Phase? get currentPhase => phases.where((phase) => phase.isCurrent).firstOrNull;
  List<StudentDocument> get toReview => documents.where((document) => document.status == 'PENDING_REVIEW').toList();

  static List<Map<String, dynamic>> _list(dynamic value) => value is List ? value.whereType<Map<String, dynamic>>().toList() : const [];
}

/// A student and advisor's messages (an entry of /api/messages for advisors and the IT admin).
class Conversation {
  Conversation(this.json);
  final Map<String, dynamic> json;

  String get applicationId => '${json['applicationId'] ?? ''}';
  Person get student => Person(json['student'] as Map<String, dynamic>? ?? const {});
  Person? get advisor => json['advisor'] is Map<String, dynamic> ? Person(json['advisor'] as Map<String, dynamic>) : null;
  List<ChatMessage> get messages => messagesFrom(json);
  ChatMessage? get last {
    final all = messages..sort((a, b) => (a.createdAt ?? DateTime(0)).compareTo(b.createdAt ?? DateTime(0)));
    return all.lastOrNull;
  }

  int unreadFor(String? userId) => (json['messages'] as List? ?? const []).whereType<Map<String, dynamic>>().where((item) => item['recipientId'] == userId && item['read'] != true).length;
}

/// Everything the advisor tabs show, loaded once and refreshed after each change.
class AdvisorStore extends ChangeNotifier {
  Map<String, dynamic>? workspace;
  Map<String, dynamic> me = const {};
  String get myName => '${me['name'] ?? ''}';
  List<Conversation> conversations = const [];
  Object? error;
  bool loading = true;

  Future<void> load() async {
    try {
      final results = await Future.wait([appState.api.get('/api/advisor/workspace'), appState.api.get('/api/messages'), appState.api.get('/api/profile')]);
      me = (results[2] as Map<String, dynamic>)['user'] as Map<String, dynamic>? ?? const {};
      workspace = results[0] as Map<String, dynamic>;
      conversations = ((results[1] as Map<String, dynamic>)['conversations'] as List? ?? const []).whereType<Map<String, dynamic>>().map(Conversation.new).toList();
      error = null;
    } catch (caught) {
      error = caught;
    }
    loading = false;
    notifyListeners();
  }

  List<AdvisorStudent> get _all => (workspace?['students'] as List? ?? const []).whereType<Map<String, dynamic>>().map(AdvisorStudent.new).toList();

  /// Active applications; archived ones are listed separately.
  List<AdvisorStudent> get students => _all.where((item) => !item.archived).toList();
  List<AdvisorStudent> get studentsIncludingArchived => _all;
  List<AdvisorStudent> get archivedStudents => _all.where((item) => item.archived).toList();

  /// Calls whose time has passed (last 30 days, newest first). BOOKED ones were not marked as held: missed.
  List<Map<String, dynamic>> get pastAppointments => (workspace?['pastAppointments'] as List? ?? const []).whereType<Map<String, dynamic>>().toList();

  Future<void> setArchived(String applicationId, bool archived, {String? reason, String? note}) async {
    await appState.api.post('/api/advisor/applications/${Uri.encodeComponent(applicationId)}/archive', {
      'archived': archived,
      if (reason != null) 'reason': reason,
      if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
    });
    await load();
  }
  List<Person> get notStarted => (workspace?['notStarted'] as List? ?? const []).whereType<Map<String, dynamic>>().map(Person.new).toList();
  List<Map<String, dynamic>> get appointments => (workspace?['appointments'] as List? ?? const []).whereType<Map<String, dynamic>>().toList()
    ..sort((a, b) => '${a['startsAt']}'.compareTo('${b['startsAt']}'));
  List<Map<String, dynamic>> get prices => (workspace?['prices'] as List? ?? const []).whereType<Map<String, dynamic>>().toList();
  Map<String, dynamic> get stats => workspace?['stats'] as Map<String, dynamic>? ?? const {};
  Map<String, dynamic> get google => workspace?['google'] as Map<String, dynamic>? ?? const {};

  AdvisorStudent? byApplication(String applicationId) => _all.where((item) => item.applicationId == applicationId).firstOrNull;

  int get unreadCount => conversations.fold(0, (sum, item) => sum + item.unreadFor(appState.userId));

  /// Students waiting on the advisor: documents to review, a payment to check or an unread message.
  bool waitingOnMe(AdvisorStudent item) =>
      item.toReview.isNotEmpty ||
      item.payments.any((payment) => payment.status == 'PROCESSING') ||
      conversations.any((conversation) => conversation.applicationId == item.applicationId && conversation.unreadFor(appState.userId) > 0);
}
