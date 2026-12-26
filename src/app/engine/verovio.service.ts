import { Injectable } from '@angular/core';
import createVerovioModule from 'verovio/wasm';
import { VerovioToolkit } from 'verovio/esm';
import { ChordDiagramSpec } from './model/score.model';

export interface RenderedPageResult {
  svg: string;
  pageCount: number;
  renderedPage: number;
}

@Injectable({ providedIn: 'root' })
export class VerovioService {
  private toolkitPromise: Promise<VerovioToolkit> | null = null;

  private getToolkit(): Promise<VerovioToolkit> {
    if (!this.toolkitPromise) {
      this.toolkitPromise = createVerovioModule().then((mod) => new VerovioToolkit(mod));
    }
    return this.toolkitPromise;
  }

  async renderMeiToSvg(
    mei: string,
    measureNumberMode: 'system' | 'every' | 'none' = 'system',
    page = 1
  ): Promise<RenderedPageResult> {
    const tk = await this.getToolkit();
    const mnumInterval = measureNumberMode === 'every' ? 1 : 0;
    const hasManualBreaks = mei.includes('<pb/>') || mei.includes('<sb/>');
    tk.setOptions({
      pageWidth: 1850,
      pageHeight: 2600,
      scale: 42,
      adjustPageHeight: false,
      breaks: hasManualBreaks ? 'encoded' : 'auto',
      mnumInterval,
      font: 'Leipzig',
    });
    tk.loadData(mei);
    const pageCount = Math.max(1, tk.getPageCount());
    const renderedPage = Math.min(Math.max(1, Math.floor(page)), pageCount);
    const svg = tk.renderToSVG(renderedPage);
    return { svg, pageCount, renderedPage };
  }
}

export function appendChordDiagramToSvg(
  ns: string,
  container: Element,
  spec: ChordDiagramSpec,
  centerX: number,
  topY: number
): void {
  const stringGap = 24;
  const fretGap = 28;
  const numStrings = 6;
  const numFrets = 4;
  const gridW = (numStrings - 1) * stringGap;
  const gridH = numFrets * fretGap;
  const startX = centerX - gridW / 2;
  const startY = topY - gridH - 28;

  const group = document.createElementNS(ns, 'g');
  group.setAttribute('class', 'chord-diagram-group');

  const title = document.createElementNS(ns, 'text');
  title.setAttribute('x', String(centerX));
  title.setAttribute('y', String(startY - 26));
  title.setAttribute('text-anchor', 'middle');
  title.setAttribute('font-family', 'Georgia, Times New Roman, serif');
  title.setAttribute('font-size', '28');
  title.setAttribute('font-weight', '700');
  title.setAttribute('fill', '#1c1917');
  title.textContent = spec.name;
  group.appendChild(title);

  if (spec.baseFret > 1) {
    const baseLabel = document.createElementNS(ns, 'text');
    baseLabel.setAttribute('x', String(startX - 14));
    baseLabel.setAttribute('y', String(startY + fretGap * 0.72));
    baseLabel.setAttribute('text-anchor', 'end');
    baseLabel.setAttribute('font-family', 'Georgia, Times New Roman, serif');
    baseLabel.setAttribute('font-size', '22');
    baseLabel.setAttribute('font-weight', '600');
    baseLabel.setAttribute('fill', '#1c1917');
    baseLabel.textContent = `${spec.baseFret}fr`;
    group.appendChild(baseLabel);
  } else {
    const nut = document.createElementNS(ns, 'line');
    nut.setAttribute('x1', String(startX - 2));
    nut.setAttribute('x2', String(startX + gridW + 2));
    nut.setAttribute('y1', String(startY));
    nut.setAttribute('y2', String(startY));
    nut.setAttribute('stroke', '#1c1917');
    nut.setAttribute('stroke-width', '7');
    group.appendChild(nut);
  }

  for (let f = 0; f <= numFrets; f++) {
    const y = startY + f * fretGap;
    const fretLine = document.createElementNS(ns, 'line');
    fretLine.setAttribute('x1', String(startX));
    fretLine.setAttribute('x2', String(startX + gridW));
    fretLine.setAttribute('y1', String(y));
    fretLine.setAttribute('y2', String(y));
    fretLine.setAttribute('stroke', '#1c1917');
    fretLine.setAttribute('stroke-width', '2.2');
    group.appendChild(fretLine);
  }

  for (let s = 0; s < numStrings; s++) {
    const x = startX + s * stringGap;
    const strLine = document.createElementNS(ns, 'line');
    strLine.setAttribute('x1', String(x));
    strLine.setAttribute('x2', String(x));
    strLine.setAttribute('y1', String(startY));
    strLine.setAttribute('y2', String(startY + gridH));
    strLine.setAttribute('stroke', '#1c1917');
    strLine.setAttribute('stroke-width', '2.2');
    group.appendChild(strLine);
  }

  if (spec.barreFret && spec.barreFret >= spec.baseFret) {
    const relBarre = spec.barreFret - spec.baseFret + 1;
    if (relBarre >= 1 && relBarre <= numFrets) {
      let firstIdx = -1;
      let lastIdx = -1;
      spec.frets.forEach((fr, idx) => {
        if (typeof fr === 'number' && fr >= spec.barreFret!) {
          if (firstIdx === -1) firstIdx = idx;
          lastIdx = idx;
        }
      });
      if (firstIdx >= 0 && lastIdx > firstIdx) {
        const barreY = startY + (relBarre - 0.5) * fretGap;
        const barreBar = document.createElementNS(ns, 'rect');
        barreBar.setAttribute('x', String(startX + firstIdx * stringGap - 8));
        barreBar.setAttribute('y', String(barreY - 7));
        barreBar.setAttribute('width', String((lastIdx - firstIdx) * stringGap + 16));
        barreBar.setAttribute('height', '14');
        barreBar.setAttribute('rx', '7');
        barreBar.setAttribute('fill', '#1c1917');
        group.appendChild(barreBar);
      }
    }
  }

  spec.frets.forEach((fretVal, idx) => {
    const x = startX + idx * stringGap;
    if (fretVal === 'x') {
      const mute = document.createElementNS(ns, 'text');
      mute.setAttribute('x', String(x));
      mute.setAttribute('y', String(startY - 8));
      mute.setAttribute('text-anchor', 'middle');
      mute.setAttribute('font-family', 'sans-serif');
      mute.setAttribute('font-size', '18');
      mute.setAttribute('font-weight', '700');
      mute.setAttribute('fill', '#1c1917');
      mute.textContent = '×';
      group.appendChild(mute);
    } else if (fretVal === 0) {
      const open = document.createElementNS(ns, 'circle');
      open.setAttribute('cx', String(x));
      open.setAttribute('cy', String(startY - 13));
      open.setAttribute('r', '5.5');
      open.setAttribute('fill', 'none');
      open.setAttribute('stroke', '#1c1917');
      open.setAttribute('stroke-width', '2.2');
      group.appendChild(open);
    } else {
      const relFret = fretVal - spec.baseFret + 1;
      if (relFret >= 1 && relFret <= numFrets) {
        const dotY = startY + (relFret - 0.5) * fretGap;
        const dot = document.createElementNS(ns, 'circle');
        dot.setAttribute('cx', String(x));
        dot.setAttribute('cy', String(dotY));
        dot.setAttribute('r', '8.5');
        dot.setAttribute('fill', '#1c1917');
        group.appendChild(dot);

        const finger = spec.fingers?.at(idx);
        if (finger && finger > 0) {
          const fTxt = document.createElementNS(ns, 'text');
          fTxt.setAttribute('x', String(x));
          fTxt.setAttribute('y', String(dotY + 5));
          fTxt.setAttribute('text-anchor', 'middle');
          fTxt.setAttribute('font-family', 'sans-serif');
          fTxt.setAttribute('font-size', '13');
          fTxt.setAttribute('font-weight', '700');
          fTxt.setAttribute('fill', '#ffffff');
          fTxt.textContent = String(finger);
          group.appendChild(fTxt);
        }
      }
    }
  });

  container.appendChild(group);
}

