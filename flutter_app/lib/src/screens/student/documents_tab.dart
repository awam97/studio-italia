import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';

import '../../app_state.dart';
import '../../i18n.dart';
import '../../models.dart';
import '../../theme.dart';
import '../../widgets.dart';
import 'student_shell.dart';
import 'student_store.dart';

const _maxBytes = 5 * 1024 * 1024;

class DocumentsTab extends StatefulWidget {
  const DocumentsTab({super.key, required this.store});
  final StudentStore store;

  @override
  State<DocumentsTab> createState() => _DocumentsTabState();
}

class _DocumentsTabState extends State<DocumentsTab> {
  int _segment = 0;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final documents = widget.store.overview?.documents ?? const <StudentDocument>[];
    final toUpload = documents.where((item) => item.needsUpload).toList();
    final inReview = documents.where((item) => item.status == 'PENDING_REVIEW').toList();
    final approved = documents.where((item) => item.status == 'APPROVED').toList();
    final shown = [toUpload, inReview, approved][_segment];
    return Scaffold(
      appBar: studentBar(context, widget.store, title: t('Documents')),
      floatingActionButton: !widget.store.hasApplication ? null : FloatingActionButton.extended(
        backgroundColor: AppColors.orange,
        foregroundColor: AppColors.navy,
        onPressed: () => uploadDocument(context, widget.store),
        icon: const Icon(Icons.upload_rounded),
        label: Text(t('Upload'), style: const TextStyle(fontWeight: FontWeight.w700)),
      ),
      body: RefreshIndicator(
        color: AppColors.orange,
        onRefresh: widget.store.load,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 6, 16, 96), children: !widget.store.hasApplication
            ? [NoApplicationCard(icon: Icons.description_outlined, message: t('Start an application first, then upload the documents your advisor asks for.'))]
            : [
          Segments(
            labels: ['${t('To upload')} ${toUpload.length}', '${t('In review')} ${inReview.length}', '${t('Approved')} ${approved.length}'],
            selected: _segment,
            onChanged: (value) => setState(() => _segment = value),
          ),
          const SizedBox(height: 14),
          if (shown.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 48),
              child: Column(children: [
                const Icon(Icons.task_alt_rounded, size: 40, color: AppColors.greenLine),
                const SizedBox(height: 10),
                Text([t('Nothing to upload right now.'), t('No documents waiting for review.'), t('No approved documents yet.')][_segment], style: const TextStyle(color: AppColors.muted)),
              ]),
            ),
          for (final document in shown) Padding(padding: const EdgeInsets.only(bottom: 10), child: _DocumentCard(store: widget.store, document: document)),
        ]),
      ),
    );
  }
}

class _DocumentCard extends StatelessWidget {
  const _DocumentCard({required this.store, required this.document});
  final StudentStore store;
  final StudentDocument document;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final (tone, label, tileBg, tileFg) = switch (document.status) {
      'REQUIRED' => (Tone.orange, t('Requested'), AppColors.orangeSoft, AppColors.orangeInk),
      'REJECTED' => (Tone.red, t('Needs changes'), AppColors.redSoft, AppColors.red),
      'PENDING_REVIEW' => (Tone.blue, t('In review'), AppColors.blueSoft, AppColors.link),
      _ => (Tone.green, t('Approved'), AppColors.greenSoft, AppColors.green),
    };
    final meta = <String>[
      if (document.mimeType.isNotEmpty) document.mimeType.split('/').last.toUpperCase(),
      if (document.sizeBytes > 0) _size(document.sizeBytes),
    ].join(' · ');
    return AppCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [
          IconTile(Icons.description_outlined, background: tileBg, color: tileFg),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(document.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
              if (meta.isNotEmpty) Text(meta, style: const TextStyle(color: AppColors.muted, fontSize: 13)),
            ]),
          ),
          const SizedBox(width: 8),
          StatusChip(label, tone: tone, icon: document.status == 'APPROVED' ? Icons.check_rounded : null),
        ]),
        if (document.status == 'REJECTED' && document.advisorNote.isNotEmpty) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(color: AppColors.redSoft, borderRadius: BorderRadius.circular(12)),
            child: Text(document.advisorNote, textDirection: textDirectionOf(document.advisorNote), style: const TextStyle(color: Color(0xFF7A2A2A), fontSize: 13, height: 1.45)),
          ),
        ],
        if (document.needsUpload) ...[
          const SizedBox(height: 12),
          document.status == 'REQUIRED'
              ? FilledButton.icon(
                  style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(44), backgroundColor: AppColors.orange, foregroundColor: AppColors.navy),
                  onPressed: () => uploadDocument(context, store, request: document),
                  icon: const Icon(Icons.upload_rounded, size: 19),
                  label: Text(t('Upload')),
                )
              : OutlinedButton.icon(
                  onPressed: () => uploadDocument(context, store),
                  icon: const Icon(Icons.upload_rounded, size: 19),
                  label: Text(t('Upload again')),
                ),
        ],
      ]),
    );
  }
}

String _size(int bytes) => bytes >= 1024 * 1024 ? '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB' : '${(bytes / 1024).ceil()} KB';

class _Picked {
  _Picked(this.bytes, this.name, this.mimeType);
  final Uint8List bytes;
  final String name;
  final String mimeType;
}

/// The upload sheet: scan with the camera, choose a photo or choose a file, then send it to the portal.
Future<void> uploadDocument(BuildContext context, StudentStore store, {StudentDocument? request}) async {
  final t = tr(context);
  final source = await showModalBottomSheet<String>(
    context: context,
    builder: (context) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(request == null ? t('Upload a document') : t('Upload {name}', {'name': request.name}), style: display(context, 20)),
          const SizedBox(height: 8),
          for (final (key, icon, label) in [
            ('camera', Icons.photo_camera_outlined, t('Scan with camera')),
            ('photos', Icons.image_outlined, t('Choose from photos')),
            ('file', Icons.folder_open_outlined, t('Choose a file')),
          ])
            ListTile(
              contentPadding: const EdgeInsets.symmetric(horizontal: 4),
              leading: IconTile(icon),
              title: Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
              trailing: const Icon(Icons.chevron_right_rounded, color: AppColors.muted),
              onTap: () => Navigator.pop(context, key),
            ),
          const SizedBox(height: 6),
          Text(t('PDF, JPG or PNG, up to 5 MB'), textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
        ]),
      ),
    ),
  );
  if (source == null || !context.mounted) return;

  _Picked? picked;
  try {
    if (source == 'file') {
      final files = await FilePicker.pickFiles(type: FileType.custom, allowedExtensions: const ['pdf', 'jpg', 'jpeg', 'png']);
      if (files.isNotEmpty) {
        final file = files.first;
        final extension = (file.extension ?? '').toLowerCase();
        final mime = extension == 'pdf' ? 'application/pdf' : extension == 'png' ? 'image/png' : 'image/jpeg';
        picked = _Picked(await file.readAsBytes(), file.name, mime);
      }
    } else {
      final image = await ImagePicker().pickImage(source: source == 'camera' ? ImageSource.camera : ImageSource.gallery, imageQuality: 82, maxWidth: 2400);
      if (image != null) {
        final name = image.name.toLowerCase().endsWith('.png') ? image.name : '${image.name.split('.').first}.jpg';
        picked = _Picked(await image.readAsBytes(), name, name.endsWith('.png') ? 'image/png' : 'image/jpeg');
      }
    }
  } catch (_) {
    if (context.mounted) showMessage(context, t('Allow access to your camera and photos in Settings to upload.'));
    return;
  }
  if (picked == null || !context.mounted) return;
  if (picked.bytes.length > _maxBytes) {
    showMessage(context, t('The file must be smaller than 5 MB'));
    return;
  }

  showMessage(context, t('Uploading…'));
  try {
    await appState.api.upload('/api/student/documents/upload', bytes: picked.bytes, filename: picked.name, mimeType: picked.mimeType, fields: {
      if (store.applicationId != null) 'applicationId': store.applicationId!,
      if (request != null && request.status == 'REQUIRED') 'documentId': request.id,
    });
    await store.load();
    if (context.mounted) showMessage(context, t('Uploaded. Your advisor will review it.'));
  } catch (error) {
    if (context.mounted) showMessage(context, errorText(context, error));
  }
}
