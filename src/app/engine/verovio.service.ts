import { Injectable } from '@angular/core';
import createVerovioModule from 'verovio/wasm';
import { VerovioToolkit } from 'verovio/esm';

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
    measureNumberMode: 'system' | 'every' | 'none' = 'system'
  ): Promise<string> {
    const tk = await this.getToolkit();
    const mnumInterval = measureNumberMode === 'every' ? 1 : measureNumberMode === 'none' ? 0 : 0;
    tk.setOptions({
      pageWidth: 1850,
      pageHeight: 2600,
      scale: 42,
      adjustPageHeight: true,
      breaks: 'auto',
      mnumInterval,
      font: 'Leipzig',
    });
    tk.loadData(mei);
    return tk.renderToSVG(1);
  }
}
