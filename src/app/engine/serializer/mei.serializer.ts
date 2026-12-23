import { Score, Measure, Voice, ChordEvent, GuitarNote } from '../model/score.model';
import {
  calculateFret,
  midiToMeiCourse,
  STANDARD_TUNING_MIDI,
} from '../guitar/fretboard.util';


function escapeXml(unsafe: string): string {
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case "'": return '&apos;';
      case '"': return '&quot;';
      default: return c;
    }
  });
}

function toRoman(num: number): string {
  let n = Math.floor(Number(num) || 1);
  let res = '';
  while (n >= 10) { res += 'X'; n -= 10; }
  if (n >= 9) { res += 'IX'; n -= 9; }
  if (n >= 5) { res += 'V'; n -= 5; }
  if (n >= 4) { res += 'IV'; n -= 4; }
  while (n >= 1) { res += 'I'; n -= 1; }
  return res || 'I';
}

function renderStandardPitchAttrs(note: GuitarNote): string {
  const pname = note.pitch.step.toLowerCase();
  const oct = note.pitch.octave;
  const accid = note.pitch.alter === 1 ? ' accid="s"' : note.pitch.alter === -1 ? ' accid="f"' : '';
  const headShape = note.harmonic ? ' head.shape="diamond"' : '';
  return `xml:id="${note.id}" pname="${pname}" oct="${oct}"${accid}${headShape}`;
}

function eventBeatsInMeter(ev: ChordEvent, beatType: number): number {
  const baseMap: Record<string, number> = { '1': 4, '2': 2, '4': 1, '8': 0.5, '16': 0.25, '32': 0.125, '64': 0.0625 };
  let q = baseMap[ev.duration] ?? 1;
  if (ev.dots === 1) q *= 1.5;
  if (ev.dots === 2) q *= 1.75;
  return q * (beatType / 4);
}

function renderStandardEvent(event: ChordEvent): string {
  const dots = event.dots ? ` dots="${event.dots}"` : '';
  if (event.isRest || event.notes.length === 0) {
    if (event.duration === '1' && !event.dots) {
      return `<mRest xml:id="${event.id}"/>`;
    }
    return `<rest xml:id="${event.id}" dur="${event.duration}"${dots}/>`;
  }
  if (event.notes.length === 1) {
    const n = event.notes.at(0)!;
    return `<note ${renderStandardPitchAttrs(n)} dur="${event.duration}"${dots}/>`;
  }
  const notesXml = event.notes.map((n) => `  <note ${renderStandardPitchAttrs(n)}/>`).join('\n');
  return `<chord xml:id="${event.id}" dur="${event.duration}"${dots}>\n${notesXml}\n</chord>`;
}

function renderGuitarStaves(
  staffData: { voices: Voice[]; barres: Measure['barres']; slurs: Measure['slurs'] },
  stdStaffNum: number,
  tabStaffNum: number | null,
  score: Score,
  annotations: string[]
): string {
  const tuning = score.tuning ?? STANDARD_TUNING_MIDI;
  const circledStrings = ['', '①', '②', '③', '④', '⑤', '⑥'];

  const visibleVoices = staffData.voices.filter((v) => {
    if (v.voiceNumber === 1) return true;
    const isEmptyBar = v.events.length === 1 && v.events.at(0)?.isRest && v.events.at(0)?.duration === '1';
    return !isEmptyBar;
  });

  const standardLayers = visibleVoices.map((v: Voice) => {
    const eventsXml = v.events.map(renderStandardEvent).join('\n        ');
    return `      <layer n="${v.voiceNumber}">\n        ${eventsXml}\n      </layer>`;
  }).join('\n');

  let out = `      <staff n="${stdStaffNum}">\n${standardLayers}\n      </staff>`;

  if (tabStaffNum !== null) {
    const tabLayers = visibleVoices.map((v: Voice) => {
      const eventsXml = v.events.map((ev) => renderTabEvent(ev, tuning)).join('\n        ');
      return `      <layer n="${v.voiceNumber}">\n        ${eventsXml}\n      </layer>`;
    }).join('\n');
    out += `\n      <staff n="${tabStaffNum}">\n${tabLayers}\n      </staff>`;
  }

  for (const voice of visibleVoices) {
    const isBassVoice = voice.voiceNumber === 2 || voice.voiceNumber === 4;
    const defaultPlace = isBassVoice ? 'below' : 'above';
    for (const ev of voice.events) {
      if (ev.dynamic) {
        const targetXmlId = ev.notes.at(0)?.id ?? ev.id;
        annotations.push(`      <dynam xml:id="dyn-${ev.id}" staff="${stdStaffNum}" startid="#${targetXmlId}">${ev.dynamic}</dynam>`);
      }
      for (const note of ev.notes) {
        const rhLabel = note.rhFinger ?? '';
        const lhLabel = note.lhFinger !== undefined ? `${note.guideFinger ? '-' : ''}${note.lhFinger}` : '';
        const combinedFing = [rhLabel, lhLabel].filter(Boolean).join(' ');
        if (combinedFing) {
          annotations.push(`      <fing xml:id="fing-${note.id}" staff="${stdStaffNum}" startid="#${note.id}" place="${defaultPlace}">${combinedFing}</fing>`);
        }
        if (note.string && note.showString) {
          const circled = circledStrings.at(note.string) ?? '';
          if (circled) {
            annotations.push(`      <dir xml:id="str-${note.id}" staff="${stdStaffNum}" startid="#${note.id}" place="${defaultPlace}"><rend fontstyle="normal">${circled}</rend></dir>`);
          }
        }
      }
    }
  }

  for (const barre of staffData.barres) {
    const label = `${barre.type === 'half' ? '\u00BDC' : 'C'}${toRoman(barre.fret)}`;
    annotations.push(`      <dir xml:id="barre-${barre.id}" staff="${stdStaffNum}" tstamp="1" startid="#${barre.startEventId}" place="above"><rend fontstyle="normal">${label}</rend></dir>`);
  }
  for (const slur of staffData.slurs) {
    annotations.push(`      <slur xml:id="slur-${slur.id}" staff="${stdStaffNum}" startid="#${slur.startNoteId}" endid="#${slur.endNoteId}"/>`);
  }

  return out;
}

export function scoreToMei(score: Score): string {
  const firstMeasure = score.measures.at(0);
  const beats = firstMeasure?.timeSignature?.beats ?? 4;
  const beatType = firstMeasure?.timeSignature?.beatType ?? 4;
  const keySig = score.keySignature;
  const keySigAttr = keySig ? ` key.sig="${keySig}"` : '';
  const meterAttr = ` meter.count="${beats}" meter.unit="${beatType}"`;
  const pagePos = score.pageNumberPosition ?? 'top-right';

  const subtitleXml = score.subtitle?.trim()
    ? `\n              <rend halign="center" valign="top" fontsize="12pt" fontstyle="italic">${escapeXml(score.subtitle)}</rend>`
    : '';
  const topPageNumXml = pagePos === 'top-right'
    ? `\n              <rend halign="right" valign="top" fontsize="10pt">1</rend>`
    : '';
  const pgFootXml = pagePos === 'bottom-center'
    ? `\n            <pgFoot>\n              <rend halign="center" valign="bottom" fontsize="10pt">- 1 -</rend>\n            </pgFoot>`
    : pagePos === 'bottom-right'
      ? `\n            <pgFoot>\n              <rend halign="right" valign="bottom" fontsize="10pt">1</rend>\n            </pgFoot>`
      : '';

  const activeTuning = score.tuning ?? STANDARD_TUNING_MIDI;
  const coursesXml = activeTuning
    .map((midi, idx) => {
      const c = midiToMeiCourse(midi);
      const accAttr = c.accid ? ` accid="${c.accid}"` : '';
      return `<course n="${idx + 1}" pname="${c.pname}" oct="${c.oct}"${accAttr}/>`;
    })
    .join('\n                  ');

  const buildTabDef = (n: number) => `
              <staffDef n="${n}" lines="6" notationtype="tab.guitar">
                <tuning>
                  ${coursesXml}
                </tuning>
              </staffDef>`;


  const g1Label = score.isDuet ? ' label="Gtr. I"' : '';
  let staffDefs = `<staffDef n="1" lines="5" clef.shape="G" clef.line="2" clef.dis="8" clef.dis.place="below"${meterAttr}${g1Label}${keySigAttr}/>`;
  if (score.showTablature) staffDefs += buildTabDef(2);

  if (score.isDuet) {
    const g2Num = score.showTablature ? 3 : 2;
    staffDefs += `\n              <staffDef n="${g2Num}" lines="5" clef.shape="G" clef.line="2" clef.dis="8" clef.dis.place="below"${meterAttr} label="Gtr. II"${keySigAttr}/>`;
    if (score.showTablature) staffDefs += buildTabDef(4);
  }

  const totalStaves = (score.isDuet ? 2 : 1) * (score.showTablature ? 2 : 1);
  const grpSymbolAttr = totalStaves > 1 ? ' symbol="bracket"' : '';
  const measuresXml = score.measures.map((m) => renderMeasure(m, score)).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<mei xmlns="http://music-encoding.org" meiversion="5.0">
  <meiHead>
    <fileDesc>
      <titleStmt>
        <title>${escapeXml(score.title)}</title>
        <composer>${escapeXml(score.composer)}</composer>
      </titleStmt>
    </fileDesc>
  </meiHead>
  <music>
    <body>
      <mdiv>
        <score>
          <scoreDef${meterAttr}>
            <pgHead>${topPageNumXml}
              <rend halign="center" valign="top" fontsize="18pt">${escapeXml(score.title)}</rend>${subtitleXml}
              <rend halign="right" valign="bottom" fontsize="11pt">${escapeXml(score.composer)}</rend>
            </pgHead>${pgFootXml}
            <staffGrp${grpSymbolAttr}>
              ${staffDefs}
            </staffGrp>
          </scoreDef>
          <section>
${measuresXml}
          </section>
        </score>
      </mdiv>
    </body>
  </music>
</mei>`;
}

function renderTabEvent(
  event: ChordEvent,
  tuning: [number, number, number, number, number, number],
  showTabStems = false
): string {
  const dots = event.dots ? ` dots="${event.dots}"` : '';
  if (event.isRest || event.notes.length === 0) {
    return `<rest xml:id="${event.id}-tab" dur="${event.duration}"${dots} visible="false"/>`;
  }
  const renderTabNote = (n: GuitarNote) => {
    const str = n.string ?? 1;
    const fret = n.fret ?? calculateFret(n.pitch, str, tuning) ?? 0;
    return `  <note xml:id="${n.id}-tab" tab.course="${str}" tab.fret="${fret}"/>`;
  };
  const notesXml = event.notes.map(renderTabNote).join('\n');
  const stemAttr = showTabStems ? '' : ' stem.visible="false"';
  return `<tabGrp xml:id="${event.id}-tab" dur="${event.duration}"${dots}${stemAttr}>\n${notesXml}\n</tabGrp>`;
}


function renderMeasure(measure: Measure, score: Score): string {
  const annotations: string[] = [];
  const g1TabNum = score.showTablature ? 2 : null;
  let stavesXml = renderGuitarStaves(measure, 1, g1TabNum, score, annotations);

  if (score.isDuet && measure.guitar2) {
    const g2StdNum = score.showTablature ? 3 : 2;
    const g2TabNum = score.showTablature ? 4 : null;
    stavesXml += '\n' + renderGuitarStaves(measure.guitar2, g2StdNum, g2TabNum, score, annotations);
  }

  const isLastMeasure = measure.number === score.measures.length;
  const rightBar = measure.rightBarline ?? (isLastMeasure ? 'end' : 'single');
  const leftAttr = measure.leftBarline ? ` left="${measure.leftBarline}"` : '';
  const rightAttr = rightBar !== 'single' ? ` right="${rightBar}"` : '';

  return `    <measure n="${measure.number}"${leftAttr}${rightAttr}>
${stavesXml}
${annotations.join('\n')}
    </measure>`;
}
