import { Injectable, signal } from '@angular/core';
import createVerovioModule from 'verovio/wasm';
import { VerovioToolkit } from 'verovio/esm';
import { MeasureNumberMode } from './model/score.model';

@Injectable({ providedIn: 'root' })
export class VerovioService {
  private tk: VerovioToolkit | null = null;
  readonly isReady = signal(false);

  constructor() {
    this.init();
  }

  private async init(): Promise<void> {
    const VerovioModule = await createVerovioModule();
    this.tk = new VerovioToolkit(VerovioModule);
    this.isReady.set(true);
  }

  renderMei(meiXml: string, page = 1, measureNumberMode: MeasureNumberMode = 'system'): string {
    if (!this.tk) return '';
    this.tk.setOptions({
      scale: 42,
      pageWidth: 2100,
      pageHeight: 2970,
      adjustPageHeight: true,
      footer: 'none',
      header: 'none',
      mnumInterval: measureNumberMode === 'every' ? 1 : 0,
    });
    this.tk.loadData(meiXml);
    return this.tk.renderToSVG(page);
  }

  getPageCount(): number {
    return this.tk ? this.tk.getPageCount() : 1;
  }
}
