import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';
import 'package:pdfrx/pdfrx.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../theme.dart';
import '../../widgets.dart';

/// Shows an uploaded document inside the app: PDFs page by page, photos zoomable.
/// [actions] sit under the document (the advisor's Approve / Needs changes).
class DocumentViewer extends StatelessWidget {
  const DocumentViewer({super.key, required this.documentId, required this.name, this.mimeType = '', this.subtitle, this.actions});
  final String documentId;
  final String name;
  final String mimeType;
  final String? subtitle;
  final Widget? actions;

  static Future<T?> open<T>(BuildContext context, {required String documentId, required String name, String mimeType = '', String? subtitle, Widget? actions}) =>
      Navigator.of(context).push<T>(MaterialPageRoute(builder: (_) => DocumentViewer(documentId: documentId, name: name, mimeType: mimeType, subtitle: subtitle, actions: actions)));

  bool _isPdf(Uint8List bytes) => mimeType.contains('pdf') || (bytes.length > 4 && bytes[0] == 0x25 && bytes[1] == 0x50 && bytes[2] == 0x44 && bytes[3] == 0x46);

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    return Scaffold(
      appBar: AppBar(
        title: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(name, overflow: TextOverflow.ellipsis, textDirection: textDirectionOf(name)),
          if (subtitle != null) Text(subtitle!, style: const TextStyle(fontSize: 12, color: AppColors.muted, fontWeight: FontWeight.w400)),
        ]),
      ),
      body: Column(children: [
        Expanded(
          child: Container(
            margin: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            decoration: BoxDecoration(color: AppColors.soft, borderRadius: BorderRadius.circular(18)),
            clipBehavior: Clip.antiAlias,
            child: Loader<Uint8List>(
              load: () => appState.api.getBytes('/api/documents/${Uri.encodeComponent(documentId)}/download'),
              builder: (context, bytes, _) {
                if (_isPdf(bytes)) return PdfViewer.data(bytes, sourceName: documentId);
                if (mimeType.startsWith('image/') || mimeType.isEmpty) {
                  return InteractiveViewer(
                    maxScale: 5,
                    child: Center(
                      child: Image.memory(bytes, errorBuilder: (_, _, _) => EmptyState(icon: Icons.insert_drive_file_outlined, title: t("This file can't be shown in the app"))),
                    ),
                  );
                }
                return ListView(children: [EmptyState(icon: Icons.insert_drive_file_outlined, title: t("This file can't be shown in the app"))]);
              },
            ),
          ),
        ),
        if (actions != null) SafeArea(top: false, child: Padding(padding: const EdgeInsets.fromLTRB(16, 0, 16, 12), child: actions)),
      ]),
    );
  }
}
