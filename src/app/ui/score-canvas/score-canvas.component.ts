import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  computed,
  effect,
  inject,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { VerovioService } from '../../engine/verovio.service';
import { ScoreStore } from '../../state/score.store';

@Component({
  selector: 'app-score-canvas',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './score-canvas.component.html',
  styleUrl: './score-canvas.component.scss'
})
export class ScoreCanvasComponent {
  readonly verovio = inject(VerovioService);
  readonly store = inject(ScoreStore);
  private sanitizer = inject(DomSanitizer);

  @ViewChild('svgHost') svgHost?: ElementRef<HTMLDivElement>;

  readonly renderedSvg = computed(() => {
    const ready = this.verovio.isReady();
    const mei = this.store.meiXml();
    if (!ready) return '';
    const rawSvg = this.verovio.renderMei(mei, 1);
    return this.sanitizer.bypassSecurityTrustHtml(rawSvg);
  });

  constructor() {
    effect(() => {
      this.renderedSvg();
      const selectedId = this.store.selectedElementId();
      this.store.writeMode();
      setTimeout(() => {
        const svg = this.svgHost?.nativeElement.querySelector('svg') as SVGSVGElement | null;
        if (!svg) return;
        this.injectHitTargets(svg);
        this.highlightSelectedElement(selectedId);
      }, 0);
    });
  }

  /**
   * Adds invisible bounding-box <rect> overlays inside every notehead and rest
   * so clicking the hollow interior of half notes, whole notes, or diamond harmonics
   * always registers cleanly.
   */
  private injectHitTargets(svg: SVGSVGElement): void {
    const targets = svg.querySelectorAll('.notehead, .rest, .mRest');
    targets.forEach((el) => {
      if (el.querySelector('.hit-target')) return;
      try {
        const bbox = (el as SVGGraphicsElement).getBBox();
        const isRest = el.classList.contains('rest') || el.classList.contains('mRest');
        const minW = isRest ? 28 : 14;
        const minH = isRest ? 28 : 14;
        const w = Math.max(bbox.width + 6, minW);
        const h = Math.max(bbox.height + 6, minH);
        const cx = bbox.x + bbox.width / 2;
        const cy = bbox.y + bbox.height / 2;

        const rect = document.createElementNS(el.namespaceURI!, 'rect');
        rect.setAttribute('class', 'hit-target');
        rect.setAttribute('x', String(cx - w / 2));
        rect.setAttribute('y', String(cy - h / 2));
        rect.setAttribute('width', String(w));
        rect.setAttribute('height', String(h));
        rect.setAttribute('fill', 'transparent');
        rect.setAttribute('pointer-events', 'all');
        el.appendChild(rect);
      } catch {
        // Ignore elements without rendered geometry
      }
    });
  }

  private highlightSelectedElement(selectedId: string | null): void {
    const host = this.svgHost?.nativeElement;
    if (!host) return;
    host.querySelectorAll('.is-selected-caret').forEach((el) => el.classList.remove('is-selected-caret'));
    host.querySelectorAll('.dorico-caret-line').forEach((el) => el.remove());

    if (!selectedId) return;
    const cleanId = selectedId.replace(/-tab$/, '');
    const primaryEl = host.querySelector(`[id="${cleanId}"]`) as SVGGraphicsElement | null;

    host.querySelectorAll(`[id="${cleanId}"], [id="${cleanId}-tab"]`).forEach((el) => {
      el.classList.add('is-selected-caret');
    });

    if (primaryEl && this.store.writeMode() && typeof primaryEl.getBBox === 'function') {
      const bbox = primaryEl.getBBox();
      const parentStaff = primaryEl.closest('.staff') as SVGGraphicsElement | null;
      if (bbox.width > 0 && parentStaff) {
        const staffBox = parentStaff.getBBox();
        const line = document.createElementNS(primaryEl.namespaceURI!, 'line');
        const xPos = Math.max(0, bbox.x - 60);
        line.setAttribute('class', 'dorico-caret-line');
        line.setAttribute('x1', String(xPos));
        line.setAttribute('x2', String(xPos));
        line.setAttribute('y1', String(staffBox.y - 120));
        line.setAttribute('y2', String(staffBox.y + staffBox.height + 120));
        line.setAttribute('stroke', '#f97316');
        line.setAttribute('stroke-width', '36');
        parentStaff.appendChild(line);
      }
    }
  }

  onCanvasClick(event: MouseEvent): void {
    const target = event.target as Element | null;
    if (!target) return;

    // 1. Direct click on a note, chord, rest, or whole-measure rest
    const musicalEl = target.closest('.note, .rest, .mRest, .chord');
    const rawId = musicalEl?.getAttribute('id') ?? musicalEl?.getAttribute('xml:id');
    if (rawId) {
      this.store.selectElement(rawId);
      return;
    }

    // 2. Fallback: clicking anywhere inside a measure selects its active rest or first event
    const measureEl = target.closest('.measure');
    if (measureEl) {
      const restEl = measureEl.querySelector('.mRest, .rest');
      const restId = restEl?.getAttribute('id') ?? restEl?.getAttribute('xml:id');
      if (restId) {
        this.store.selectElement(restId);
        return;
      }
      const firstNote = measureEl.querySelector('.note');
      const noteId = firstNote?.getAttribute('id') ?? firstNote?.getAttribute('xml:id');
      if (noteId) {
        this.store.selectElement(noteId);
      }
    }
  }
}
