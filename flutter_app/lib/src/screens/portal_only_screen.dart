import 'package:material_ui/material_ui.dart';

import 'portal_page.dart';

/// Advisors and IT admins get their own native screens in the next updates; until then the app shows their portal.
/// Signing out on the portal page signs out of the app too (see PortalPage).
class PortalOnlyScreen extends StatelessWidget {
  const PortalOnlyScreen({super.key, required this.role});
  final String role;

  @override
  Widget build(BuildContext context) => Scaffold(body: PortalPage(path: role == 'it_admin' ? '/it-admin' : '/advisor', embedded: true));
}
