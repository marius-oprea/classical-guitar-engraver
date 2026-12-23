import { Injectable, effect, inject } from '@angular/core';
import { ScoreStore } from './score.store';
import { Score } from '../engine/model/score.model';

const AUTOSAVE_STORAGE_KEY = 'classical_guitar_engraver_autosave_v1';

@Injectable({ providedIn: 'root' })
export class FileSystemService {
  private readonly store = inject(ScoreStore);

  constructor() {
    this.restoreAutosave();

    effect(() => {
      const current = this.store.score();
      try {
        localStorage.setItem(AUTOSAVE_STORAGE_KEY, JSON.stringify(current));
      } catch {
        // Ignore storage quota or private-mode restrictions
      }
    });
  }

  private restoreAutosave(): void {
    try {
      const raw = localStorage.getItem(AUTOSAVE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Score;
      if (parsed && Array.isArray(parsed.measures) && parsed.measures.length > 0) {
        this.store.loadScore(parsed);
      }
    } catch {
      // Ignore corrupt autosave entries
    }
  }

  clearAutosave(): void {
    try {
      localStorage.removeItem(AUTOSAVE_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  private sanitizeFilename(title: string): string {
    const clean = (title || 'untitled-guitar-score')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\-_]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return clean || 'untitled-guitar-score';
  }

  private triggerDownload(content: string, filename: string, mimeType: string): void {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  saveProjectJson(): void {
    const score = this.store.score();
    const filename = `${this.sanitizeFilename(score.title)}.guitar.json`;
    const json = JSON.stringify(score, null, 2);
    this.triggerDownload(json, filename, 'application/json;charset=utf-8');
  }

  openProjectJson(file: File): Promise<void> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result)) as Score;
          if (!parsed || !Array.isArray(parsed.measures) || parsed.measures.length === 0) {
            reject(new Error('Invalid .guitar.json score file'));
            return;
          }
          this.store.loadScore(parsed);
          resolve();
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }

  exportMei(): void {
    const score = this.store.score();
    const filename = `${this.sanitizeFilename(score.title)}.mei`;
    const mei = this.store.meiXml();
    this.triggerDownload(mei, filename, 'application/mei+xml;charset=utf-8');
  }

  exportSvg(): void {
    const score = this.store.score();
    const svgEl = document.querySelector('.svg-host > svg');
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgMarkup = serializer.serializeToString(svgEl);
    const filename = `${this.sanitizeFilename(score.title)}.svg`;
    this.triggerDownload(svgMarkup, filename, 'image/svg+xml;charset=utf-8');
  }

  printPdf(): void {
    window.print();
  }
}
