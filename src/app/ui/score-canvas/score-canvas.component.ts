import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  computed,
  effect,
  inject,
  signal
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
    // 1. Measure hit rect locked strictly to the 5 staff lines (uniform height regardless of C6/E2 ledger lines)
    svg.querySelectorAll('.measure').forEach((measureEl) => {
      if (measureEl.querySelector('.measure-hit-area')) return;
      try {
        const mBox = (measureEl as SVGGraphicsElement).getBBox();
        const staffLines = Array.from(measureEl.querySelectorAll('.staffLine')) as SVGGraphicsElement[];
        let topY = mBox.y;
        let bottomY = mBox.y + mBox.height;

        if (staffLines.length > 0) {
          topY = Infinity;
          bottomY = -Infinity;
          for (const line of staffLines) {
            const lb = line.getBBox();
            if (lb.y < topY) topY = lb.y;
            if (lb.y + lb.height > bottomY) bottomY = lb.y + lb.height;
          }
        }

        const height = Math.max(bottomY - topY, 40);
        if (mBox.width <= 0 || height <= 0) return;

        const rect = document.createElementNS(measureEl.namespaceURI!, 'rect');
        rect.setAttribute('class', 'measure-hit-area');
        rect.setAttribute('x', String(mBox.x));
        rect.setAttribute('y', String(topY - 40));
        rect.setAttribute('width', String(mBox.width));
        rect.setAttribute('height', String(height + 80));
        rect.setAttribute('fill', 'transparent');
        rect.setAttribute('stroke', 'none');
        rect.setAttribute('pointer-events', 'all');
        measureEl.insertBefore(rect, measureEl.firstChild);
      } catch {
        // Ignore unrendered measure geometry
      }
    });

    // 2. Notehead, rest, whole-measure rest, and annotation hit targets
    const targets = svg.querySelectorAll('.notehead, .rest, .mRest, .fing, .dir, .slur, .dynam');
    targets.forEach((el) => {
      if (el.querySelector('.hit-target')) return;
      try {
        const bbox = (el as SVGGraphicsElement).getBBox();
        const isRest = el.classList.contains('rest') || el.classList.contains('mRest');
        const minW = isRest ? 28 : 16;
        const minH = isRest ? 28 : 16;
        const w = Math.max(bbox.width + 8, minW);
        const h = Math.max(bbox.height + 8, minH);
        const cx = bbox.x + bbox.width / 2;
        const cy = bbox.y + bbox.height / 2;

        const rect = document.createElementNS(el.namespaceURI!, 'rect');
        rect.setAttribute('class', 'hit-target');
        rect.setAttribute('x', String(cx - w / 2));
        rect.setAttribute('y', String(cy - h / 2));
        rect.setAttribute('width', String(w));
        rect.setAttribute('height', String(h));
        rect.setAttribute('fill', 'transparent');
        rect.setAttribute('stroke', 'none');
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
    host.querySelectorAll('.engraver-caret-line').forEach((el) => el.remove());

    const annId = this.store.selectedAnnotationId();
    if (annId) {
      const annEl = host.querySelector(`[id="${annId}"]`);
      annEl?.classList.add('is-selected-caret');
    }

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
        const staffLines = Array.from(parentStaff.querySelectorAll('.staffLine')) as SVGGraphicsElement[];
        let topY = parentStaff.getBBox().y;
        let bottomY = topY + parentStaff.getBBox().height;
        if (staffLines.length > 0) {
          topY = Math.min(...staffLines.map((l) => l.getBBox().y));
          bottomY = Math.max(...staffLines.map((l) => l.getBBox().y + l.getBBox().height));
        }

        const line = document.createElementNS(primaryEl.namespaceURI!, 'line');
        const xPos = Math.max(0, bbox.x - 60);
        line.setAttribute('class', 'engraver-caret-line');
        line.setAttribute('x1', String(xPos));
        line.setAttribute('x2', String(xPos));
        line.setAttribute('y1', String(topY - 120));
        line.setAttribute('y2', String(bottomY + 120));
        line.setAttribute('stroke', '#f97316');
        line.setAttribute('stroke-width', '36');
        parentStaff.appendChild(line);
      }
    }
  }

  onCanvasClick(event: MouseEvent): void {
    const target = event.target as Element | null;
    if (!target) return;

    // 1. Direct click on an annotation symbol (fingering, string number, barre, slur, dynamic)
    const annEl = target.closest('.fing, .dir, .slur, .dynam');
    const annId = annEl?.getAttribute('id') ?? annEl?.getAttribute('xml:id');
    if (annId) {
      this.store.selectAnnotation(annId);
      return;
    }

    // 2. Direct click on a note, chord, rest, or whole-measure rest
    const musicalEl = target.closest('.note, .rest, .mRest, .chord');
    const rawId = musicalEl?.getAttribute('id') ?? musicalEl?.getAttribute('xml:id');
    if (rawId) {
      this.store.selectElement(rawId);
      return;
    }

    // 3. Clicking anywhere inside a measure -> select horizontally nearest note or rest
    const measureEl = target.closest('.measure');
    if (!measureEl) return;

    const candidates = Array.from(measureEl.querySelectorAll('.note, .rest, .mRest'));
    if (candidates.length === 0) return;

    let bestId: string | null = null;
    let bestDist = Infinity;

    for (const el of candidates) {
      const id = el.getAttribute('id') ?? el.getAttribute('xml:id');
      if (!id) continue;
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const dist = Math.abs(event.clientX - centerX);
      if (dist < bestDist) {
        bestDist = dist;
        bestId = id;
      }
    }

    if (bestId) {
      this.store.selectElement(bestId);
    }
  }

  readonly editingField = signal<'title' | 'subtitle' | 'composer' | null>(null);

  startHeaderEdit(field: 'title' | 'subtitle' | 'composer'): void {
    this.editingField.set(field);
    setTimeout(() => {
      const input = document.querySelector('.inline-header-input') as HTMLInputElement | null;
      input?.focus();
      input?.select();
    }, 0);
  }

  commitHeaderEdit(field: 'title' | 'subtitle' | 'composer', value: string): void {
    if (this.editingField() !== field) return;
    const s = this.store.score();
    if (field === 'title') {
      this.store.updateMetadata(value, s.composer, s.subtitle);
    } else if (field === 'subtitle') {
      this.store.updateMetadata(s.title, s.composer, value);
    } else {
      this.store.updateMetadata(s.title, value, s.subtitle);
    }
    this.editingField.set(null);
    (document.activeElement as HTMLElement | null)?.blur();
  }

}
