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
      setTimeout(() => {
        this.injectHitTargets();
        this.highlightSelectedElement(selectedId);
      }, 0);
    });
  }

  /**
   * Adds invisible bounding-box <rect> overlays inside every notehead and rest
   * so clicking the hollow interior of half notes, whole notes, or diamond harmonics
   * always registers cleanly.
   */
  private injectHitTargets(): void {
    const host = this.svgHost?.nativeElement;
    if (!host) return;

    host.querySelectorAll('.notehead, .rest').forEach((el) => {
      if (el.querySelector('.hit-target')) return;
      const graphicsEl = el as SVGGraphicsElement;
      if (typeof graphicsEl.getBBox !== 'function') return;

      const bbox = graphicsEl.getBBox();
      if (bbox.width <= 0 || bbox.height <= 0) return;

      const pad = 40;
      const rect = document.createElementNS(el.namespaceURI!, 'rect');
      rect.setAttribute('class', 'hit-target');
      rect.setAttribute('x', String(bbox.x - pad));
      rect.setAttribute('y', String(bbox.y - pad));
      rect.setAttribute('width', String(bbox.width + pad * 2));
      rect.setAttribute('height', String(bbox.height + pad * 2));
      rect.setAttribute('fill', 'transparent');
      rect.setAttribute('stroke', 'none');
      rect.setAttribute('pointer-events', 'all');
      el.appendChild(rect);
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
    const target = event.target as HTMLElement;
    const musicalEl = target.closest('.note, .rest, .chord');
    if (musicalEl?.id) {
      const cleanId = musicalEl.id.replace(/-tab$/, '');
      this.store.selectElementById(cleanId);
    }
  }
}
