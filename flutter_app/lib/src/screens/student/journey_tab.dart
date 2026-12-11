import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../i18n.dart';
import '../../models.dart';
import '../../theme.dart';
import '../../widgets.dart';
import 'student_shell.dart';
import 'student_store.dart';

class JourneyTab extends StatelessWidget {
  const JourneyTab({super.key, required this.store});
  final StudentStore store;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final phases = store.phases;
    return Scaffold(
      appBar: studentBar(context, store, title: t('Journey')),
      body: RefreshIndicator(
        color: AppColors.orange,
        onRefresh: store.load,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 8, 16, 24), children: [
          if (!store.hasApplication)
            NoApplicationCard(icon: Icons.route_outlined, title: t('Your journey starts with an application'), message: t('Tell your advisor about your previous studies and language certificates. They are notified as soon as you send it.'))
          else if (phases.isEmpty)
            Padding(padding: const EdgeInsets.all(32), child: Text(t('Your advisor is preparing your journey'), textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted))),
          for (var i = 0; i < phases.length; i++) _Step(store: store, phase: phases[i], last: i == phases.length - 1),
        ]),
      ),
    );
  }
}

class _Step extends StatelessWidget {
  const _Step({required this.store, required this.phase, required this.last});
  final StudentStore store;
  final Phase phase;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final payment = store.paymentFor(phase);
    final current = phase.isCurrent;
    final needsPayment = current && store.currentNeedsPayment;

    Widget chip;
    if (payment?.status == 'PAID') {
      chip = StatusChip(t('Paid'), tone: Tone.green);
    } else if (payment?.status == 'PROCESSING') {
      chip = StatusChip(t('Processing'), tone: Tone.blue);
    } else if (needsPayment) {
      chip = StatusChip(t('Payment required'), tone: Tone.orange);
    } else if (phase.isDone) {
      chip = StatusChip(t('Done'), tone: Tone.green);
    } else if (current) {
      chip = StatusChip(t('In progress'), tone: Tone.orange);
    } else {
      chip = StatusChip(t('Upcoming'));
    }

    final details = <String>[
      if (phase.isDone && payment?.paidAt != null) t('Paid {date}', {'date': t.dayMonth(payment!.paidAt!)}),
      if (phase.priceCents > 0 && !needsPayment) t.money(phase.priceCents),
      if (!phase.priceShared && !phase.isDone) t('Price after your advisor confirms'),
    ];

    return IntrinsicHeight(
      child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        SizedBox(
          width: 30,
          child: Column(children: [
            _Number(phase: phase),
            if (!last) Expanded(child: Container(width: 2, margin: const EdgeInsets.only(top: 4), decoration: BoxDecoration(color: phase.isDone ? AppColors.greenLine : AppColors.line2, borderRadius: BorderRadius.circular(1)))),
          ]),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Padding(
            padding: EdgeInsets.only(bottom: last ? 0 : 12),
            child: AppCard(
              borderColor: needsPayment ? const Color(0xFFF2C4A2) : AppColors.line,
              padding: const EdgeInsets.all(14),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Row(children: [
                  Expanded(child: Text(t.server(phase.name), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600))),
                  const SizedBox(width: 8),
                  chip,
                ]),
                if (details.isNotEmpty) ...[const SizedBox(height: 6), Text(details.join(' · '), style: const TextStyle(color: AppColors.muted, fontSize: 13))],
                if (needsPayment) ...[
                  const SizedBox(height: 10),
                  Text(t.money(phase.priceCents), style: displayNumber(28)),
                  const SizedBox(height: 12),
                  FilledButton(
                    style: FilledButton.styleFrom(backgroundColor: AppColors.orange, foregroundColor: AppColors.navy),
                    onPressed: () => payForCurrentPhase(context, store),
                    child: Text(t('Pay')),
                  ),
                ],
              ]),
            ),
          ),
        ),
      ]),
    );
  }
}

class _Number extends StatelessWidget {
  const _Number({required this.phase});
  final Phase phase;

  @override
  Widget build(BuildContext context) {
    if (phase.isDone) {
      return Container(width: 30, height: 30, decoration: const BoxDecoration(color: AppColors.greenSoft, shape: BoxShape.circle), child: const Icon(Icons.check_rounded, size: 16, color: AppColors.green));
    }
    final current = phase.isCurrent;
    return Container(
      width: 30,
      height: 30,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: current ? AppColors.orange : Colors.white,
        shape: BoxShape.circle,
        border: current ? null : Border.all(color: const Color(0xFFC8D3DE), width: 1.5),
        boxShadow: current ? const [BoxShadow(color: Color(0x33ED8B45), spreadRadius: 5)] : null,
      ),
      child: Text('${phase.order}', style: TextStyle(fontFamily: textFont, fontSize: 13, fontWeight: FontWeight.w700, color: current ? AppColors.navy : AppColors.muted2)),
    );
  }
}

/// The pay sheet from the mockups: phase, amount, then Stripe checkout in the browser.
Future<void> payForCurrentPhase(BuildContext context, StudentStore store) async {
  final phase = store.currentPhase;
  if (phase == null) return;
  await showModalBottomSheet(
    context: context,
    builder: (sheetContext) => _PaySheet(store: store, phase: phase, parent: context),
  );
}

class _PaySheet extends StatefulWidget {
  const _PaySheet({required this.store, required this.phase, required this.parent});
  final StudentStore store;
  final Phase phase;
  final BuildContext parent;

  @override
  State<_PaySheet> createState() => _PaySheetState();
}

class _PaySheetState extends State<_PaySheet> {
  bool _busy = false;

  Future<void> _pay() async {
    setState(() => _busy = true);
    try {
      final url = await widget.store.startPayment();
      if (!mounted) return;
      Navigator.pop(context);
      if (url != null) await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
    } catch (error) {
      if (!mounted) return;
      setState(() => _busy = false);
      if (widget.parent.mounted) showMessage(widget.parent, errorText(widget.parent, error));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = tr(context);
    final phases = widget.store.phases;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Center(child: IconTile(Icons.route_rounded, background: AppColors.orangeSoft, color: AppColors.orangeInk, size: 52)),
          const SizedBox(height: 10),
          Text(t('Phase {order} of {total}', {'order': widget.phase.order, 'total': phases.length}), textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted, fontSize: 13)),
          const SizedBox(height: 4),
          Text(t.server(widget.phase.name), textAlign: TextAlign.center, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
          const SizedBox(height: 4),
          Text(t.money(widget.phase.priceCents), textAlign: TextAlign.center, style: displayNumber(40)),
          const SizedBox(height: 18),
          FilledButton.icon(
            style: FilledButton.styleFrom(backgroundColor: AppColors.orange, foregroundColor: AppColors.navy),
            onPressed: _busy ? null : _pay,
            icon: _busy ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2.2, color: AppColors.navy)) : const Icon(Icons.lock_outline_rounded, size: 19),
            label: Text(t('Pay securely {amount}', {'amount': t.money(widget.phase.priceCents)})),
          ),
          const SizedBox(height: 10),
          Text(t('Secure payment by Stripe'), textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
        ]),
      ),
    );
  }
}
