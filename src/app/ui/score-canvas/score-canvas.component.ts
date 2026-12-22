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
  template: `
    <div class="engraving-viewport">
      @if (!verovio.isReady()) {
        <div class="loading-banner">Loading Bravura &amp; Verovio Engraving Engine...</div>
      } @else {
        <div
          #svgHost
          class="sheet-page"
          [innerHTML]="renderedSvg()"
          (click)="onCanvasClick($event)">
        </div>
      }
    </div>
  `,
  styles: [`
    :host ::ng-deep .sheet-page > svg .staff:nth-of-type(2) .rest {
      display: none;
    }
    .engraving-viewport {
      display: flex;
      justify-content: center;
      padding: 28px 16px 80px;
      background: #e2e8f0;
      min-height: calc(100vh - 96px);
      overflow-y: auto;
    }
    .loading-banner {
      padding: 24px 32px;
      background: #ffffff;
      border-radius: 8px;
      font-weight: 500;
      color: #334155;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
    }
    .sheet-page {
      background: #ffffff;
      width: 100%;
      max-width: 980px;
      min-height: 1120px;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.14);
      border-radius: 2px;
      padding: 12px;
      cursor: default;
    }
    :host ::ng-deep .sheet-page svg {
      width: 100%;
      height: auto;
      display: block;
    }
    :host ::ng-deep .sheet-page .note,
    :host ::ng-deep .sheet-page .rest {
      cursor: pointer;
    }
    :host ::ng-deep .sheet-page .is-selected-caret {
      fill: #0284c7 !important;
      stroke: #0284c7 !important;
    }
    @media print {
      .engraving-viewport {
        padding: 0;
        background: #ffffff;
      }
      .sheet-page {
        box-shadow: none;
        max-width: 100%;
        padding: 0;
      }
      :host ::ng-deep .sheet-page .is-selected-caret {
        fill: #000000 !important;
        stroke: #000000 !important;
      }
    }      
  `]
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
