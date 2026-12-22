import { Injectable, signal } from '@angular/core';
import createVerovioModule from 'verovio/wasm';
import { VerovioToolkit } from 'verovio/esm';

@Injectable({ providedIn: 'root' })
export class VerovioService {
  private toolkit: VerovioToolkit | null = null;
  readonly isReady = signal(false);

  constructor() {
    this.init();
  }

  private async init(): Promise<void> {
    const VerovioModule = await createVerovioModule();
    this.toolkit = new VerovioToolkit(VerovioModule);
    this.toolkit.setOptions({
      font: 'Bravura',
      scale: 42,
      adjustPageHeight: true,
      pageWidth: 2100,
      pageMarginTop: 100,
      pageMarginBottom: 100,
      pageMarginLeft: 100,
      pageMarginRight: 100,
      spacingStaff: 12,
      spacingLinear: 0.45,
      spacingNonLinear: 0.65,
      fingeringScale: 0.75,
    });
    this.isReady.set(true);
  }

  renderMei(meiXml: string, page = 1): string {
    if (!this.toolkit || !this.isReady()) return '';
    this.toolkit.loadData(meiXml);
    return this.toolkit.renderToSVG(page);
  }
}
