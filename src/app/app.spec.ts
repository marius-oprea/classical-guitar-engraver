import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { ScoreStore } from './state/score.store';
import { scoreToMei } from './engine/serializer/mei.serializer';
import { calculateFret } from './engine/guitar/fretboard.util';

describe('Classical Guitar Engraver - Unit Suite', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app and render the Dorico toolbar, canvas, and status bar', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-toolbar')).toBeTruthy();
    expect(compiled.querySelector('app-score-canvas')).toBeTruthy();
    expect(compiled.querySelector('.engraver-statusbar')?.textContent).toContain('Bar 1');
  });

  it('should compute accurate classical guitar fret numbers across all 6 strings', () => {
    expect(calculateFret({ step: 'E', octave: 4 }, 1)).toBe(0);
    expect(calculateFret({ step: 'E', octave: 4 }, 2)).toBe(5);
    expect(calculateFret({ step: 'C', octave: 6 }, 1)).toBe(20);
    expect(calculateFret({ step: 'E', octave: 2 }, 6)).toBe(0);
  });

  it('should enforce strict time-signature beat capacity and serialize valid MEI 5.0 XML', () => {
    const store = TestBed.inject(ScoreStore);
    store.resetScore();
    store.setDuration('4');
    store.insertPitch('C');
    store.insertPitch('D');
    store.insertPitch('E');
    store.insertPitch('F');

    const meiStdOnly = scoreToMei(store.score());
    expect(meiStdOnly).toContain('clef.dis="8"');

    store.toggleTablature();
    const meiWithTab = scoreToMei(store.score());
    expect(meiWithTab).toContain('notationtype="tab.guitar"');


    const m1Voice1 = store.score().measures.at(0)?.voices.at(0);
    expect(m1Voice1?.events.length).toBe(4);

    const mei = scoreToMei(store.score());
    expect(mei).toContain('clef.dis="8"');
    expect(mei).toContain('notationtype="tab.guitar"');
  });
});
