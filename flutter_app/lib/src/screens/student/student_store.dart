import 'package:material_ui/material_ui.dart';

import '../../api.dart';
import '../../app_state.dart';
import '../../models.dart';

/// Everything the student tabs show, loaded once and refreshed after each change.
class StudentStore extends ChangeNotifier {
  StudentOverview? overview;
  List<Payment> payments = const [];
  List<Appointment> appointments = const [];
  Object? error;
  bool loading = true;
  String? applicationId;

  String get _query => applicationId == null ? '' : '?applicationId=${Uri.encodeQueryComponent(applicationId!)}';

  Future<void> load() async {
    try {
      final api = appState.api;
      final results = await Future.wait([
        api.get('/api/student/overview$_query').catchError((Object caught) => caught is ApiException && caught.status == 404 ? null : throw caught),
        api.get('/api/student/payments$_query'),
        api.get('/api/student/appointments$_query'),
      ]);
      overview = StudentOverview(results[0] as Map<String, dynamic>? ?? await _withoutApplication());
      applicationId ??= overview!.application?.id;
      payments = paymentsFrom(results[1]);
      appointments = appointmentsFrom(results[2]);
      error = null;
    } catch (caught) {
      error = caught;
    }
    loading = false;
    notifyListeners();
  }

  /// The portal answers 404 to a student who has no application yet. The tabs still work for them: Explore, profile
  /// and notifications as usual, and Home, Journey, Documents and Messages invite them to start an application.
  Future<Map<String, dynamic>> _withoutApplication() async {
    final results = await Future.wait([appState.api.get('/api/profile'), appState.api.get('/api/notifications')]);
    return {
      'student': (results[0] as Map<String, dynamic>)['user'],
      'advisor': null,
      'application': null,
      'applications': const [],
      'phases': const [],
      'documents': const [],
      'notifications': (results[1] as Map<String, dynamic>)['notifications'] ?? const [],
    };
  }

  /// False for a student who hasn't started any application yet.
  bool get hasApplication => overview?.application != null;

  Future<void> switchApplication(String id) async {
    applicationId = id;
    loading = true;
    notifyListeners();
    await load();
  }

  /// Archives the shown application (or restores it). After archiving, the next active application is shown.
  Future<void> setArchived(bool archived) async {
    final id = applicationId ?? overview?.application?.id;
    if (id == null) return;
    await appState.api.post('/api/student/applications/${Uri.encodeComponent(id)}/archive', {'archived': archived});
    if (archived) {
      final next = (overview?.applications ?? const <Application>[]).where((app) => app.id != id && !app.archived).firstOrNull;
      if (next != null) applicationId = next.id;
    }
    await load();
  }

  List<Phase> get phases => overview?.phases ?? const [];
  Phase? get currentPhase => phases.where((phase) => phase.isCurrent).firstOrNull;

  Payment? paymentFor(Phase phase) {
    final forPhase = payments.where((payment) => payment.phaseId == phase.id).toList();
    return forPhase.where((payment) => payment.status == 'PAID').firstOrNull ?? forPhase.where((payment) => payment.status == 'PROCESSING').firstOrNull;
  }

  /// The current phase still has to be paid before the advisor starts on it.
  bool get currentNeedsPayment {
    final phase = currentPhase;
    if (phase == null || phase.priceCents <= 0) return false;
    return paymentFor(phase) == null;
  }

  bool get currentPaymentProcessing {
    final phase = currentPhase;
    return phase != null && paymentFor(phase)?.status == 'PROCESSING';
  }

  List<StudentDocument> get documentsToUpload => (overview?.documents ?? const []).where((document) => document.needsUpload).toList();

  Appointment? get nextCall {
    final now = DateTime.now();
    final upcoming = appointments.where((item) => item.status == 'BOOKED' && (item.endsAt ?? item.startsAt)?.isAfter(now) == true).toList()
      ..sort((a, b) => a.startsAt!.compareTo(b.startsAt!));
    return upcoming.firstOrNull;
  }

  /// Starts a Stripe checkout for the current phase and returns the page to open.
  Future<String?> startPayment() async {
    final data = await appState.api.post('/api/student/payments', {if (applicationId != null) 'applicationId': applicationId}) as Map<String, dynamic>;
    await load();
    return data['checkoutUrl'] as String?;
  }
}
