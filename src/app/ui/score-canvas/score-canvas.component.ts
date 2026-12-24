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
import { AudioPlaybackService } from '../../engine/audio-playback.service';

@Component({
  selector: 'app-score-canvas',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './score-canvas.component.html',
  styleUrl: './score-canvas.component.scss',
})
export class ScoreCanvasComponent implements AfterViewInit {
  readonly store = inject(ScoreStore);
  private readonly verovio = inject(VerovioService);
  private readonly audio = inject(AudioPlaybackService);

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
      const selId = this.store.selectedElementId();
      const write = this.store.writeMode();
      const playing = this.audio.isPlaying();
      if (this.viewReady) {
        this.applySelectionHighlight(selId, write || playing);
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
      this.applySelectionHighlight(
        this.store.selectedElementId(),
        this.store.writeMode() || this.audio.isPlaying()
      );
    }
  }

  private injectHitTargets(svgEl: SVGSVGElement): void {
    const ns = svgEl.namespaceURI!;
    svgEl.querySelectorAll('.measure').forEach((mEl) => {
      try {
        const bbox = (mEl as SVGGraphicsElement).getBBox();
        if (bbox.width <= 0 || bbox.height <= 0) return;
        const rect = document.createElementNS(ns, 'rect');
        rect.setAttribute('class', 'measure-hit-target');
        rect.setAttribute('x', String(bbox.x));
        rect.setAttribute('y', String(bbox.y));
        rect.setAttribute('width', String(bbox.width));
        rect.setAttribute('height', String(bbox.height));
        rect.setAttribute('fill', 'transparent');
        rect.setAttribute('pointer-events', 'all');
        mEl.insertBefore(rect, mEl.firstChild);
      } catch {
        // Ignore detached elements
      }
    });

    svgEl.querySelectorAll('.notehead, .rest, .mRest, .tabGrp').forEach((el) => {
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

  private applySelectionHighlight(selId: string | null, showCaret: boolean): void {
    const host = this.svgHost?.nativeElement;
    if (!host) return;
    host.querySelectorAll('.is-selected').forEach((el) => el.classList.remove('is-selected'));
    host.querySelectorAll('.caret-line').forEach((el) => el.remove());

    if (!selId) return;
    const target = host.querySelector<SVGGraphicsElement>(`[id="${selId}"]`);
    if (!target) return;

    target.classList.add('is-selected');

    if (!showCaret) return;
    const svgEl = host.querySelector('svg');
    if (!svgEl || !svgEl.namespaceURI) return;

    try {
      const bbox = target.getBBox();
      const staffEl = target.closest('.staff') as SVGGraphicsElement | null;
      const staffBox = staffEl ? staffEl.getBBox() : bbox;
      const caretX = bbox.x - Math.max(4, bbox.width * 0.25);
      const y1 = Math.min(bbox.y, staffBox.y) - Math.max(14, staffBox.height * 0.18);
      const y2 = Math.max(bbox.y + bbox.height, staffBox.y + staffBox.height) + Math.max(14, staffBox.height * 0.18);

      const line = document.createElementNS(svgEl.namespaceURI, 'line');
      line.setAttribute('class', 'caret-line');
      line.setAttribute('x1', String(caretX));
      line.setAttribute('x2', String(caretX));
      line.setAttribute('y1', String(y1));
      line.setAttribute('y2', String(y2));
      line.setAttribute('vector-effect', 'non-scaling-stroke');
      svgEl.appendChild(line);
    } catch {
      // Ignore if element has no bounding box
    }
  }

  onSvgClick(event: MouseEvent): void {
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
