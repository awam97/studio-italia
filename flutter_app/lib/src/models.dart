// Data from the portal API. Field names follow student-portal/lib/local-repository.ts.

String _s(dynamic value) => value is String ? value : (value?.toString() ?? '');
int _i(dynamic value) => value is int ? value : (value is num ? value.toInt() : int.tryParse('$value') ?? 0);
DateTime? _d(dynamic value) => value is String ? DateTime.tryParse(value) : null;
List<Map<String, dynamic>> _list(dynamic value) => value is List ? value.whereType<Map<String, dynamic>>().toList() : const [];

class Person {
  Person(this.json);
  final Map<String, dynamic> json;
  String get id => _s(json['id']);
  String get name => _s(json['name']);
  String get email => _s(json['email']);

  /// Whether the person set a profile photo; null when the API didn't say.
  bool? get hasPhoto => json.containsKey('hasPhoto') ? json['hasPhoto'] == true : json.containsKey('avatarStorageKey') ? _s(json['avatarStorageKey']).isNotEmpty : null;
  String get initials {
    final parts = name.trim().split(RegExp(r'\s+')).where((part) => part.isNotEmpty).toList();
    if (parts.isEmpty) return '?';
    return (parts.first[0] + (parts.length > 1 ? parts.last[0] : '')).toUpperCase();
  }
}

class Application {
  Application(this.json);
  final Map<String, dynamic> json;
  String get id => _s(json['id']);
  String get title => _s(json['title']);
  String get university => _s(json['university']);
  String get studyType => _s(json['studyType']);
  String get programme => _s(json['programme']);
  String get currentPhase => _s(json['currentPhase']);
  int get progress => _i(json['progress']);
  DateTime? get applicationDate => _d(json['applicationDate']);
  /// Archived by the student or advisor (abandoned); kept for its history.
  bool get archived => json['archived'] == true || _s(json['archivedAt']).isNotEmpty;
}

class Phase {
  Phase(this.json);
  final Map<String, dynamic> json;
  String get id => _s(json['id']);
  String get name => _s(json['name']);
  int get order => _i(json['order']);
  String get status => _s(json['status']); // LOCKED, CURRENT, COMPLETED
  int get priceCents => _i(json['priceCents']);
  /// False until the advisor shares this phase's price (the server then sends priceCents 0).
  bool get priceShared => json['priceShared'] != false;
  bool get isCurrent => status == 'CURRENT';
  bool get isDone => status == 'COMPLETED';
}

class Payment {
  Payment(this.json);
  final Map<String, dynamic> json;
  String get id => _s(json['id']);
  String get phaseId => _s(json['phaseId']);
  int get amountCents => _i(json['amountCents']);
  String get currency => _s(json['currency']).isEmpty ? 'EUR' : _s(json['currency']);
  String get status => _s(json['status']); // REQUIRES_PAYMENT, PROCESSING, PAID, FAILED, REFUNDED
  DateTime? get paidAt => _d(json['paidAt']);
  DateTime? get createdAt => _d(json['createdAt']);
}

class StudentDocument {
  StudentDocument(this.json);
  final Map<String, dynamic> json;
  String get id => _s(json['id']);
  String get name => _s(json['name']);
  String get status => _s(json['status']); // REQUIRED, PENDING_REVIEW, APPROVED, REJECTED
  String get advisorNote => _s(json['advisorNote']);
  int get sizeBytes => _i(json['sizeBytes']);
  String get mimeType => _s(json['mimeType']);
  DateTime? get createdAt => _d(json['createdAt']);
  bool get needsUpload => status == 'REQUIRED' || status == 'REJECTED';
}

class Appointment {
  Appointment(this.json);
  final Map<String, dynamic> json;
  String get id => _s(json['id']);
  DateTime? get startsAt => _d(json['startsAt']);
  DateTime? get endsAt => _d(json['endsAt']);
  String get status => _s(json['status']);
  String get meetingUrl => _s(json['meetingUrl']);
  int get minutes => (startsAt != null && endsAt != null) ? endsAt!.difference(startsAt!).inMinutes : 30;
}

class ChatMessage {
  ChatMessage(this.json);
  final Map<String, dynamic> json;
  String get id => _s(json['id']);
  String get senderId => _s(json['senderId']);
  String get senderName => _s(json['senderName']);
  String get body => _s(json['body']);
  DateTime? get createdAt => _d(json['createdAt']);
}

class StudentOverview {
  StudentOverview(this.json);
  final Map<String, dynamic> json;
  Person get student => Person(json['student'] as Map<String, dynamic>? ?? const {});
  Person? get advisor => json['advisor'] is Map<String, dynamic> ? Person(json['advisor'] as Map<String, dynamic>) : null;
  Application? get application => json['application'] is Map<String, dynamic> ? Application(json['application'] as Map<String, dynamic>) : null;
  List<Application> get applications => _list(json['applications']).map(Application.new).toList();
  List<StudentDocument> get documents => _list(json['documents']).map(StudentDocument.new).toList();
  List<Phase> get phases => _list(json['phases']).map(Phase.new).toList()..sort((a, b) => a.order.compareTo(b.order));
  int get unreadNotifications => _list(json['notifications']).where((item) => item['read'] != true).length;
}

List<Payment> paymentsFrom(dynamic data) => _list(data is Map ? data['payments'] : null).map(Payment.new).toList();
List<Appointment> appointmentsFrom(dynamic data) => _list(data is Map ? data['appointments'] : null).map(Appointment.new).toList();
List<ChatMessage> messagesFrom(dynamic data) => _list(data is Map ? data['messages'] : null).map(ChatMessage.new).toList();
