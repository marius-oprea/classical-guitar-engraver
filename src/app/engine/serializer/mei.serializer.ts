import {
  ChordEvent,
  GuitarNote,
  GuitarStaffData,
  Measure,
  Score,
} from '../model/score.model';
import { getStepAndAlterFromMidi, STANDARD_TUNING_MIDI } from '../guitar/fretboard.util';

type BarreItem = GuitarStaffData['barres'][number];
type SlurItem = GuitarStaffData['slurs'][number];

const KEY_SIG_MEI: Record<string, string> = {
  C: '0',
  G: '1s',
  D: '2s',
  A: '3s',
  E: '4s',
  B: '5s',
  F: '1f',
  Bb: '2f',
  Eb: '3f',
  Ab: '4f',
};

function fifthsToMei(fifths?: number): string | null {
  if (fifths === undefined) return null;
  if (fifths === 0) return '0';
  return fifths > 0 ? `${fifths}s` : `${Math.abs(fifths)}f`;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toRoman(num: number): string {
  const map: Array<[number, string]> = Array.of(
    [12, 'XII'],
    [11, 'XI'],
    [10, 'X'],
    [9, 'IX'],
    [8, 'VIII'],
    [7, 'VII'],
    [6, 'VI'],
    [5, 'V'],
    [4, 'IV'],
    [3, 'III'],
    [2, 'II'],
    [1, 'I']
  );
  for (const [val, sym] of map) {
    if (num >= val) return sym;
  }
  return 'I';
}

function formatScordaturaLabel(tuning: readonly number[]): string {
  const diffs: string[] = Array.of<string>();
  const strBadges = Array.of('①', '②', '③', '④', '⑤', '⑥');
  const noteNames = Array.of('C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B');
  for (let i = 0; i < 6; i++) {
    const cur = tuning.at(i) ?? STANDARD_TUNING_MIDI.at(i)!;
    const std = STANDARD_TUNING_MIDI.at(i)!;
    if (cur !== std) {
      const name = noteNames.at(((cur % 12) + 12) % 12) ?? '';
      diffs.push(`${strBadges.at(i)} = ${name}`);
    }
  }
  return diffs.join(', ');
}

function renderStandardNote(n: GuitarNote, ev: ChordEvent): string {
  const isChordMember = ev.notes.length > 1;
  const durAttr = isChordMember ? '' : ` dur="${ev.duration}"`;
  const dotsAttr = !isChordMember && ev.dots ? ` dots="${ev.dots}"` : '';
  const graceAttr = !isChordMember && ev.isGrace ? ' grace="acc"' : '';
  const tremAttr = !isChordMember && ev.tremolo ? ` stem.mod="${ev.tremolo}slash"` : '';
  const headAttr = n.deadNote ? ' head.shape="x"' : n.harmonic ? ' head.shape="diamond"' : '';
  const accAttr =
    n.pitch.alter === 2 ? ' accid="ss"' :
    n.pitch.alter === 1 ? ' accid="s"' :
    n.pitch.alter === -2 ? ' accid="ff"' :
    n.pitch.alter === -1 ? ' accid="f"' :
    n.pitch.alter === 0 ? ' accid="n"' : '';
  const articXml = ev.articulation && ev.notes.at(0)?.id === n.id
    ? `<artic artic="${ev.articulation}"/>`
    : '';
  return `<note xml:id="${n.id}" pname="${n.pitch.step.toLowerCase()}" oct="${n.pitch.octave}"${durAttr}${dotsAttr}${graceAttr}${tremAttr}${headAttr}${accAttr}>${articXml}</note>`;
}

function renderStandardEvent(
  ev: ChordEvent,
  score: Score,
  barresStartingHere: BarreItem[],
  slursStartingHere: SlurItem[],
  allNotesById: Map<string, { note: GuitarNote; eventId: string }>,
  measureControls: string[]
): string {
  if (ev.isRest) {
    const dotsAttr = ev.dots ? ` dots="${ev.dots}"` : '';
    const tupletOpen = ev.tuplet ? `<tuplet num="${ev.tuplet.split(':')[0]}" numbase="${ev.tuplet.split(':')[1]}">` : '';
    const tupletClose = ev.tuplet ? '</tuplet>' : '';
    return `${tupletOpen}<rest xml:id="${ev.id}" dur="${ev.duration}"${dotsAttr}/>${tupletClose}`;
  }

  const anchorId = ev.notes.at(0)?.id ?? ev.id;

  for (const n of ev.notes) {
    if (n.lhFinger !== undefined) {
      const prefix = n.guideFinger ? '-' : '';
      const rawFinger = `${prefix}${n.lhFinger}`;
      const fingerLabel = n.cautionaryFinger ? `(${rawFinger})` : rawFinger;
      measureControls.push(`<fing startid="#${n.id}" place="above">${fingerLabel}</fing>`);
    }
    if (n.rhAlternate) {
      measureControls.push(`<dir startid="#${n.id}" place="above"><rend fontstyle="italic">${escapeXml(n.rhAlternate)}</rend></dir>`);
    } else if (n.rhFinger) {
      measureControls.push(`<dir startid="#${n.id}" place="above"><rend fontstyle="italic">${n.rhFinger}</rend></dir>`);
    }
    const showStr = n.showString ?? (score.showStringNumbers && n.string !== undefined && n.fret !== undefined && n.fret > 0);
    if (showStr && n.string) {
      const strCircle = Array.of('①', '②', '③', '④', '⑤', '⑥').at(n.string - 1) ?? '';
      if (strCircle) {
        const extAttr = n.stringExtender ? ' tstamp2="0m+4" extender="true"' : '';
        measureControls.push(`<dir xml:id="str-${n.id}" startid="#${n.id}"${extAttr} place="above"><rend fontstyle="normal" fontweight="bold">${strCircle}</rend></dir>`);
      }
    }
    if (n.openStringCircle) {
      measureControls.push(`<dir startid="#${n.id}" place="above">○</dir>`);
    }
    if (n.harmonic === 'artificial') {
      measureControls.push(`<dir startid="#${n.id}" place="above">harm. 8va</dir>`);
    } else if (n.harmonic === 'touch4') {
      measureControls.push(`<dir startid="#${n.id}" place="above">harm. ◇+4</dir>`);
    }
    if (n.tieToNext) measureControls.push(`<tie startid="#${n.id}"/>`);
    if (n.wavyGliss) measureControls.push(`<gliss startid="#${n.id}" lform="wavy"/>`);
    else if (n.glissToNext) measureControls.push(`<gliss startid="#${n.id}"/>`);
  }

  for (const b of barresStartingHere) {
    const spanTag = b.topString ? `(${b.topString})` : '';
    const label = b.type === 'half' ? `½B ${toRoman(b.fret)}${spanTag}` : `B ${toRoman(b.fret)}${spanTag}`;
    const endAttr = b.endEventId && b.endEventId !== b.startEventId ? ` endid="#${b.endEventId}"` : ' tstamp2="0m+4"';
    measureControls.push(`<dir xml:id="${b.id}" startid="#${anchorId}"${endAttr} place="above" extender="true">${label}</dir>`);
  }

  for (const sl of slursStartingHere) {
    const endTarget = allNotesById.get(sl.endEventId)?.note.id ?? sl.endEventId;
    measureControls.push(`<slur xml:id="${sl.id}" startid="#${anchorId}" endid="#${endTarget}" curvedir="above"/>`);
  }

  if (ev.dynamic) measureControls.push(`<dynam xml:id="dynam-${ev.id}" startid="#${anchorId}" place="below">${escapeXml(ev.dynamic)}</dynam>`);
  if (ev.hairpin) measureControls.push(`<hairpin startid="#${anchorId}" form="${ev.hairpin}" place="below"/>`);
  if (ev.fermata) measureControls.push(`<fermata startid="#${anchorId}" place="above"/>`);
  if (ev.nonArpeggiato) {
    const arpegTarget = ev.notes.length > 1 ? ev.id : anchorId;
    measureControls.push(`<arpeg plist="#${arpegTarget}" form="nonarp"/>`);
  } else if (ev.arpeggio || ev.arpeggioDir) {
    const arpegTarget = ev.notes.length > 1 ? ev.id : anchorId;
    const orderAttr = ev.arpeggioDir ? ` order="${ev.arpeggioDir}" arrow="true"` : '';
    measureControls.push(`<arpeg plist="#${arpegTarget}"${orderAttr}/>`);
  }
  if (ev.strumDir) {
    measureControls.push(`<dir startid="#${anchorId}" place="above"><rend fontweight="bold">${ev.strumDir === 'up' ? '↑' : '↓'}</rend></dir>`);
  }
  if (ev.golpeSymbol) {
    measureControls.push(`<dir startid="#${anchorId}" place="above">⊕</dir>`);
  }
  if (ev.octaveLine) {
    const dis = ev.octaveLine === '15ma' ? '15' : '8';
    const disPlace = ev.octaveLine === '8vb' ? 'below' : 'above';
    measureControls.push(`<octave dis="${dis}" dis.place="${disPlace}" startid="#${anchorId}" tstamp2="0m+4" extender="true"/>`);
  }
  if (ev.letRing) measureControls.push(`<dir startid="#${anchorId}" place="above"><rend fontstyle="italic">l.v.</rend></dir>`);
  if (ev.vibrato) measureControls.push(`<trill startid="#${anchorId}" place="above"/>`);
  if (ev.techniqueText) measureControls.push(`<dir startid="#${anchorId}" place="above">${escapeXml(ev.techniqueText)}</dir>`);
  if (ev.ornament) measureControls.push(`<${ev.ornament} startid="#${anchorId}" place="above"/>`);
  if (ev.breathAfter) measureControls.push(`<breath startid="#${anchorId}"/>`);

  const notesXml = ev.notes.map((n) => renderStandardNote(n, ev)).join('');
  const tupletOpen = ev.tuplet ? `<tuplet num="${ev.tuplet.split(':')[0]}" numbase="${ev.tuplet.split(':')[1]}">` : '';
  const tupletClose = ev.tuplet ? '</tuplet>' : '';
  const chordXml = ev.notes.length > 1
    ? `<chord xml:id="${ev.id}" dur="${ev.duration}"${ev.dots ? ` dots="${ev.dots}"` : ''}${ev.isGrace ? ' grace="acc"' : ''}${ev.tremolo ? ` stem.mod="${ev.tremolo}slash"` : ''}>${notesXml}</chord>`
    : notesXml;

  return `${tupletOpen}${chordXml}${tupletClose}`;
}
function renderTabEvent(ev: ChordEvent, staffN: number): string {
  if (ev.isRest) {
    const dotsAttr = ev.dots ? ` dots="${ev.dots}"` : '';
    return `<rest xml:id="tab-${staffN}-${ev.id}" dur="${ev.duration}"${dotsAttr}/>`;
  }
  const dotsAttr = ev.dots ? ` dots="${ev.dots}"` : '';
  const notesXml = ev.notes
    .map((n) => {
      const course = n.string ?? 1;
      const fret = n.deadNote ? 'x' : (n.fret ?? 0);
      return `<note xml:id="tab-${staffN}-${n.id}" tab.course="${course}" tab.fret="${fret}"/>`;
    })
    .join('');
  return `<tabGrp xml:id="tab-${staffN}-${ev.id}" dur="${ev.duration}"${dotsAttr}>${notesXml}</tabGrp>`;
}

function renderStaffForMeasure(
  m: Measure,
  staffData: GuitarStaffData,
  score: Score,
  stdStaffN: number,
  tabStaffN: number | null,
  allNotesById: Map<string, { note: GuitarNote; eventId: string }>,
  measureControls: string[]
): string {
  const layersXml = staffData.voices
    .map((v) => {
      const stemDir = v.voiceNumber === 1 ? ' stem.dir="up"' : ' stem.dir="down"';
      const eventsXml = v.events
        .map((ev) => {
          const noteIds = new Set(ev.notes.map((n) => n.id));
          noteIds.add(ev.id);
          const barresHere = staffData.barres.filter((b) => noteIds.has(b.startEventId));
          const slursHere = staffData.slurs.filter((sl) => noteIds.has(sl.startEventId));
          return renderStandardEvent(ev, score, barresHere, slursHere, allNotesById, measureControls);
        })
        .join('');
      return `<layer n="${v.voiceNumber}"${stemDir}>${eventsXml}</layer>`;
    })
    .join('');

  let out = `<staff n="${stdStaffN}">${layersXml}</staff>`;

  if (tabStaffN !== null) {
    const tabLayersXml = staffData.voices
      .map((v) => {
        const eventsXml = v.events.map((ev) => renderTabEvent(ev, tabStaffN)).join('');
        return `<layer n="${v.voiceNumber}">${eventsXml}</layer>`;
      })
      .join('');
    out += `<staff n="${tabStaffN}">${tabLayersXml}</staff>`;
  }

  return out;
}

export function scoreToMei(score: Score): string {
  const keySig = KEY_SIG_MEI[score.keySignature ?? 'C'] ?? '0';
  const firstTs = score.measures.at(0)?.timeSignature ?? { beats: 4, beatType: 4 };
  const tuning = score.tuning ?? STANDARD_TUNING_MIDI;
  const tuningCoursesXml = tuning
    .map((midi, idx) => {
      const { step, alter, octave } = getStepAndAlterFromMidi(midi);
      const acc = alter === 1 ? 's' : alter === -1 ? 'f' : '';
      return `<course n="${idx + 1}" pname="${step.toLowerCase()}" oct="${octave}" accid="${acc}"/>`;
    })
    .join('');

  const tabStemsAttr = score.showTabStems ? ' tab.align="bottom"' : ' stem.visible="false"';
  const g1TabStaffDef = score.showTablature
    ? `<staffDef n="2" lines="6" notationtype="tab.guitar"${tabStemsAttr}><tuning>${tuningCoursesXml}</tuning></staffDef>`
    : '';

  const duetStaffDefs = score.isDuet
    ? `<staffGrp symbol="bracket"><staffDef n="${score.showTablature ? 3 : 2}" lines="5" clef.shape="G" clef.line="2" clef.dis="8" clef.dis.place="below" keysig="${keySig}" meter.count="${firstTs.beats}" meter.unit="${firstTs.beatType}"/>${
        score.showTablature
          ? `<staffDef n="4" lines="6" notationtype="tab.guitar"${tabStemsAttr}><tuning>${tuningCoursesXml}</tuning></staffDef>`
          : ''
      }</staffGrp>`
    : '';

  const allNotesById = new Map<string, { note: GuitarNote; eventId: string }>();
  for (const m of score.measures) {
    for (const v of m.voices) {
      for (const ev of v.events) {
        for (const n of ev.notes) allNotesById.set(n.id, { note: n, eventId: ev.id });
      }
    }
    if (m.guitar2) {
      for (const v of m.guitar2.voices) {
        for (const ev of v.events) {
          for (const n of ev.notes) allNotesById.set(n.id, { note: n, eventId: ev.id });
        }
      }
    }
  }

  const scordaturaText = score.showScordaturaBadge ? formatScordaturaLabel(tuning) : '';

  const measuresXml = score.measures
    .map((m, idx) => {
      const leftAttr = m.leftBarline === 'rptstart' ? ' left="rptstart"' : '';
      const rightAttr = m.rightBarline && m.rightBarline !== 'single' ? ` right="${m.rightBarline}"` : '';
      const sysBreak = m.systemBreak && idx > 0 ? '<sb/>' : '';
      const pgBreak = m.pageBreak && idx > 0 ? '<pb/>' : '';
      const measureControls: string[] = Array.of<string>();
      const g1Xml = renderStaffForMeasure(m, m, score, 1, score.showTablature ? 2 : null, allNotesById, measureControls);
      const g2Xml =
        score.isDuet && m.guitar2
          ? renderStaffForMeasure(m, m.guitar2, score, score.showTablature ? 3 : 2, score.showTablature ? 4 : null, allNotesById, measureControls)
          : '';
      const anchorNoteId = m.voices.at(0)?.events.at(0)?.notes.at(0)?.id ?? m.voices.at(0)?.events.at(0)?.id ?? '';
      if (idx === 0 && scordaturaText) {
        measureControls.push(`<dir startid="#${anchorNoteId}" place="above"><rend fontweight="bold">${escapeXml(scordaturaText)}</rend></dir>`);
      }
      if (m.tempoText || m.tempoBpmMark || m.metricModulation) {
        const tempoLabel = [m.tempoText, m.tempoBpmMark ? `(♩ = ${m.tempoBpmMark})` : '', m.metricModulation].filter(Boolean).join(' ');
        measureControls.push(`<tempo startid="#${anchorNoteId}" place="above">${escapeXml(tempoLabel)}</tempo>`);
      }
      if (m.rehearsalMark) measureControls.push(`<reh place="above">${escapeXml(m.rehearsalMark)}</reh>`);
      if (m.segno) measureControls.push(`<segno place="above"/>`);
      if (m.coda) measureControls.push(`<coda place="above"/>`);
      if (m.toCoda) measureControls.push(`<dir place="above">To Coda</dir>`);
      if (m.navigationText) measureControls.push(`<dir place="above">${escapeXml(m.navigationText)}</dir>`);
      const mKey = fifthsToMei(m.keySignature?.fifths);
      const mTs = m.timeSignature;
      const scoreDefChange =
        idx > 0 && (mKey !== null || mTs)
          ? `<scoreDef${mKey !== null ? ` keysig="${mKey}"` : ''}${mTs ? ` meter.count="${mTs.beats}" meter.unit="${mTs.beatType}"${mTs.symbol ? ` meter.sym="${mTs.symbol}"` : ''}` : ''}/>`
          : '';
      const measureTag = `<measure n="${idx + 1}"${leftAttr}${rightAttr}>${g1Xml}${g2Xml}${measureControls.join('')}</measure>`;
      const wrapped = m.volta ? `<ending n="${m.volta}." label="${m.volta}." lendsym="angledown">${measureTag}</ending>` : measureTag;
      return `${pgBreak}${sysBreak}${scoreDefChange}${wrapped}`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<mei xmlns="http://music-encoding.org" meiversion="5.0">
  <meiHead><fileDesc><titleStmt><title>${escapeXml(score.title)}</title></titleStmt><pubStmt/></fileDesc></meiHead>
  <music><body><mdiv><score><scoreDef keysig="${keySig}" meter.count="${firstTs.beats}" meter.unit="${firstTs.beatType}"><pgHead/>
    <staffGrp><staffGrp symbol="bracket"><staffDef n="1" lines="5" clef.shape="G" clef.line="2" clef.dis="8" clef.dis.place="below"/>${g1TabStaffDef}</staffGrp>${duetStaffDefs}</staffGrp>
  </scoreDef><section>${measuresXml}</section></score></mdiv></body></music>
</mei>`;
}
