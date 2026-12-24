import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  effect,
  inject,
  signal,
} from '@angular/core';
import { ScoreStore } from '../../state/score.store';
import { VerovioService } from '../../engine/verovio.service';
import { AudioPlaybackService, PlayheadFrame } from '../../engine/audio-playback.service';

@Component({
  selector: 'app-score-canvas',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './score-canvas.component.html',
  styleUrl: './score-canvas.component.scss',
})
export class ScoreCanvasComponent implements AfterViewInit {
  readonly store = inject(ScoreStore);
  readonly audio = inject(AudioPlaybackService);
  private readonly verovio = inject(VerovioService);

  @ViewChild('svgHost', { static: true }) svgHost!: ElementRef<HTMLDivElement>;

  readonly editingField = signal<'title' | 'subtitle' | 'composer' | null>(null);
  private viewReady = false;

  constructor() {
    effect(() => {
      const mei = this.store.meiXml();
      const mode = this.store.score().measureNumberMode ?? 'system';
      if (this.viewReady) {
        void this.renderScore(mei, mode);
      }
    });

    effect(() => {
      const frame = this.audio.playheadFrame();
      const playId = this.audio.playbackCursorId();
      const write = this.store.writeMode();
      const playing = this.audio.isPlaying();
      const selId = playing ? (frame?.eventId ?? playId) : write ? this.store.selectedElementId() : null;
      if (this.viewReady) {
        this.applySelectionHighlight(selId, write || playing, playing ? frame : null);
      }
    });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    void this.renderScore(
      this.store.meiXml(),
      this.store.score().measureNumberMode ?? 'system'
    );
  }


  startEdit(field: 'title' | 'subtitle' | 'composer'): void {
    if (!this.store.writeMode()) return;
    this.editingField.set(field);
    window.setTimeout(() => {
      const inp = document.querySelector<HTMLInputElement>(
        '.title-input, .subtitle-input, .composer-input'
      );
      inp?.focus();
      inp?.select();
    }, 0);
  }

  commitTitle(val: string): void {
    const s = this.store.score();
    this.store.updateMetadata(val, s.composer, s.subtitle);
    this.editingField.set(null);
  }

  commitSubtitle(val: string): void {
    const s = this.store.score();
    this.store.updateMetadata(s.title, s.composer, val);
    this.editingField.set(null);
  }

  commitComposer(val: string): void {
    const s = this.store.score();
    this.store.updateMetadata(s.title, val, s.subtitle);
    this.editingField.set(null);
  }

  private async renderScore(mei: string, mnumMode: 'system' | 'every' | 'none'): Promise<void> {
    const svg = await this.verovio.renderMeiToSvg(mei, mnumMode);
    if (!svg || !this.svgHost?.nativeElement) return;
    const host = this.svgHost.nativeElement;
    host.innerHTML = svg;

    const svgEl = host.querySelector('svg');
    if (svgEl) {
      this.injectHitTargets(svgEl);
      const playing = this.audio.isPlaying();
      const write = this.store.writeMode();
      const selId = playing ? this.audio.playbackCursorId() : write ? this.store.selectedElementId() : null;
      this.applySelectionHighlight(selId, write || playing);
    }
  }

  private injectHitTargets(svgEl: SVGSVGElement): void {
    const ns = svgEl.namespaceURI!;
    svgEl.querySelectorAll('.measure').forEach((mEl) => {
      try {
        const mBox = (mEl as SVGGraphicsElement).getBBox();
        if (mBox.width <= 0 || mBox.height <= 0) return;
        const staves = Array.from(mEl.querySelectorAll<SVGGraphicsElement>('.staff'));
        let top = mBox.y;
        let bottom = mBox.y + mBox.height;
        if (staves.length > 0) {
          const firstBounds = this.getStaffLinesBounds(staves.at(0)!, mBox);
          const lastBounds = this.getStaffLinesBounds(staves.at(-1)!, mBox);
          top = firstBounds.top;
          bottom = lastBounds.bottom;
        }
        const rect = document.createElementNS(ns, 'rect');
        rect.setAttribute('class', 'measure-hit-target');
        rect.setAttribute('x', String(mBox.x));
        rect.setAttribute('y', String(top));
        rect.setAttribute('width', String(mBox.width));
        rect.setAttribute('height', String(Math.max(40, bottom - top)));
        rect.setAttribute('fill', 'transparent');
        rect.setAttribute('pointer-events', 'all');
        mEl.insertBefore(rect, mEl.firstChild);
      } catch {
        // Ignore detached elements
      }
    });

    svgEl.querySelectorAll('.notehead, .rest, .mRest, .tabGrp, .dynam, .fing, .barre, .dir').forEach((el) => {
      try {
        const bbox = (el as SVGGraphicsElement).getBBox();
        if (bbox.width <= 0 || bbox.height <= 0) return;
        const rect = document.createElementNS(ns, 'rect');
        rect.setAttribute('class', 'hit-target');
        rect.setAttribute('x', String(bbox.x - 4));
        rect.setAttribute('y', String(bbox.y - 4));
        rect.setAttribute('width', String(bbox.width + 8));
        rect.setAttribute('height', String(bbox.height + 8));
        rect.setAttribute('fill', 'transparent');
        rect.setAttribute('pointer-events', 'all');
        el.appendChild(rect);
      } catch {
        // Ignore detached elements
      }
    });
  }

  private getStaffLinesBounds(staffEl: SVGGraphicsElement | null, fallback: DOMRect): { top: number; bottom: number } {
    if (!staffEl) return { top: fallback.y, bottom: fallback.y + fallback.height };
    const linePaths = Array.from(staffEl.querySelectorAll<SVGGraphicsElement>(':scope > path')).slice(0, 5);
    if (linePaths.length === 0) {
      const sb = staffEl.getBBox();
      return { top: sb.y, bottom: sb.y + sb.height };
    }
    let top = Infinity;
    let bottom = -Infinity;
    for (const p of linePaths) {
      const b = p.getBBox();
      if (b.y < top) top = b.y;
      if (b.y + b.height > bottom) bottom = b.y + b.height;
    }
    return { top, bottom };
  }

  private applySelectionHighlight(selId: string | null, showCaret: boolean, frame: PlayheadFrame | null = null): void {
    const host = this.svgHost?.nativeElement;
    if (!host) return;
    host.querySelectorAll('.is-selected').forEach((el) => el.classList.remove('is-selected'));
    host.querySelectorAll('.caret-line').forEach((el) => el.remove());

    if (!selId) return;
    const target = host.querySelector<SVGGraphicsElement>(`[id="${selId}"]`);
    if (!target) return;

    target.classList.add('is-selected');

    if (!showCaret) return;
    const container = target.parentElement ?? host.querySelector('svg');
    const ns = target.namespaceURI;
    if (!container || !ns) return;

    try {
      const bbox = target.getBBox();
      const staffEl = target.closest('.staff') as SVGGraphicsElement | null;
      const measureEl = target.closest('.measure') as SVGGraphicsElement | null;
      const { top, bottom } = this.getStaffLinesBounds(staffEl, bbox);
      const staffHeight = Math.max(400, bottom - top);
      const pad = staffHeight * 0.24;

      let caretX = bbox.x - Math.max(45, bbox.width * 0.25);
      if (frame && frame.ratio > 0) {
        const nextEl = frame.nextEventId ? host.querySelector<SVGGraphicsElement>(`[id="${frame.nextEventId}"]`) : null;
        const sameMeasure = nextEl && nextEl.closest('.measure') === measureEl;
        const endX = sameMeasure
          ? nextEl.getBBox().x - Math.max(45, nextEl.getBBox().width * 0.25)
          : measureEl
            ? measureEl.getBBox().x + measureEl.getBBox().width - 40
            : bbox.x + bbox.width;
        if (endX > caretX) caretX = caretX + (endX - caretX) * frame.ratio;
      }

      const line = document.createElementNS(ns, 'line');
      line.setAttribute('class', 'caret-line');
      line.setAttribute('x1', String(caretX));
      line.setAttribute('x2', String(caretX));
      line.setAttribute('y1', String(top - pad));
      line.setAttribute('y2', String(bottom + pad));
      line.setAttribute('vector-effect', 'non-scaling-stroke');
      container.appendChild(line);
    } catch {
      // Ignore if element has no bounding box
    }
  }

  onSvgClick(event: MouseEvent): void {
    if (!this.store.writeMode() || this.audio.isPlaying()) return;
    const rawTarget = event.target as Element | null;
    if (!rawTarget) return;

    const annEl = rawTarget.closest('.dynam, .fing, .barre, .slur, .dir');
    if (annEl && annEl.id) {
      this.store.selectAnnotation(annEl.id);
      return;
    }

    const noteOrRest = rawTarget.closest('.note, .rest, .mRest, .tabGrp');
    if (noteOrRest && noteOrRest.id) {
      this.store.selectElement(noteOrRest.id);
      return;
    }

    const measureEl = rawTarget.closest('.measure');
    if (measureEl) {
      const firstRestOrNote = measureEl.querySelector('.note, .rest, .mRest');
      if (firstRestOrNote && firstRestOrNote.id) {
        this.store.selectElement(firstRestOrNote.id);
      }
    }
  }

  onCanvasBackgroundClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.editingField.set(null);
    }
  }
}
