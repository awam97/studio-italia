import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../api.dart';
import '../app_state.dart';
import '../theme.dart';

/// Shows a portal page the app has no native screen for yet (university profiles, the advisor and IT admin portals),
/// signed in with the app's session.
class PortalPage extends StatefulWidget {
  const PortalPage({super.key, required this.path, this.title = '', this.embedded = false});
  final String path;
  final String title;

  /// True when the page is a whole tab (no app bar of its own).
  final bool embedded;

  static Future<void> open(BuildContext context, String path, {String title = ''}) =>
      Navigator.of(context).push(MaterialPageRoute(builder: (_) => PortalPage(path: path, title: title)));

  @override
  State<PortalPage> createState() => _PortalPageState();
}

class _PortalPageState extends State<PortalPage> {
  late final WebViewController _controller;
  int _progress = 0;

  @override
  void initState() {
    super.initState();
    final host = Uri.parse(apiBase).host;
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(AppColors.background)
      ..setUserAgent('StudioItaliaApp Flutter')
      ..setNavigationDelegate(NavigationDelegate(
        onProgress: (value) => mounted ? setState(() => _progress = value) : null,
        onNavigationRequest: (request) {
          final uri = Uri.tryParse(request.url);
          // The portal's own sign-out ends at /login: sign the app out as well.
          if (uri != null && uri.host == host && uri.path == '/login') {
            appState.signOut();
            return NavigationDecision.prevent;
          }
          // Portal pages and Stripe checkout stay here; Google Meet and other sites open in their own apps.
          if (uri == null || uri.host == host || uri.host.endsWith('stripe.com') || uri.scheme == 'about' || uri.scheme == 'data') return NavigationDecision.navigate;
          launchUrl(uri, mode: LaunchMode.externalApplication);
          return NavigationDecision.prevent;
        },
      ));
    _start(host);
  }

  Future<void> _start(String host) async {
    final cookies = WebViewCookieManager();
    final session = appState.api.sessionCookieValue;
    if (session != null) {
      await cookies.setCookie(WebViewCookie(name: Api.sessionCookieName, value: session, domain: host, path: '/'));
    }
    await cookies.setCookie(WebViewCookie(name: 'lang', value: appState.locale.value, domain: host, path: '/'));
    await _controller.loadRequest(appState.api.portalUrl(widget.path));
  }

  @override
  Widget build(BuildContext context) {
    final body = Stack(children: [
      WebViewWidget(controller: _controller),
      if (_progress < 100) LinearProgressIndicator(value: _progress / 100, minHeight: 2, color: AppColors.orange, backgroundColor: Colors.transparent),
    ]);
    if (widget.embedded) return SafeArea(bottom: false, child: body);
    return Scaffold(
      appBar: AppBar(title: Text(widget.title), backgroundColor: Colors.white, shape: const Border(bottom: BorderSide(color: AppColors.line))),
      body: body,
    );
  }
}
