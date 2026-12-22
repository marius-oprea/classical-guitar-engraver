import { Score, Measure, Voice, ChordEvent, GuitarNote } from '../model/score.model';
import { calculateFret, STANDARD_TUNING_MIDI } from '../guitar/fretboard.util';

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

function renderStandardEvent(event: ChordEvent): string {
  const dots = event.dots ? ` dots="${event.dots}"` : '';
  if (event.isRest || event.notes.length === 0) {
    return `<rest xml:id="${event.id}" dur="${event.duration}"${dots}/>`;
  }
  if (event.notes.length === 1) {
    const n = event.notes.at(0)!;
    return `<note ${renderStandardPitchAttrs(n)} dur="${event.duration}"${dots}/>`;
  }
  const notesXml = event.notes.map((n) => `  <note ${renderStandardPitchAttrs(n)}/>`).join('\n');
  return `<chord xml:id="${event.id}" dur="${event.duration}"${dots}>\n${notesXml}\n</chord>`;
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


function renderMeasure(measure: Measure, score: Score, showTabStems = false): string {
  const tuning = score.tuning ?? STANDARD_TUNING_MIDI;

  const standardLayers = measure.voices.map((v: Voice) => {
    const eventsXml = v.events.map(renderStandardEvent).join('\n        ');
    return `      <layer n="${v.voiceNumber}">\n        ${eventsXml}\n      </layer>`;
  }).join('\n');

  let tabStaffXml = '';
  if (score.showTablature) {
    const tabLayers = measure.voices.map((v: Voice) => {
      const eventsXml = v.events.map((ev) => renderTabEvent(ev, tuning, score.showTabStems)).join('\n        ');
      return `      <layer n="${v.voiceNumber}">\n        ${eventsXml}\n      </layer>`;
    }).join('\n');
    tabStaffXml = `\n      <staff n="2">\n${tabLayers}\n      </staff>`;
  }

  const annotations: string[] = [];
  const circledStrings = ['', '①', '②', '③', '④', '⑤', '⑥'];

  for (const voice of measure.voices) {
    const isBassVoice = voice.voiceNumber === 2 || voice.voiceNumber === 4;
    const defaultPlace = isBassVoice ? 'below' : 'above';

    for (const ev of voice.events) {
      if (ev.dynamic) {
        const targetXmlId = ev.notes.at(0)?.id ?? ev.id;
        annotations.push(`      <dynam staff="1" startid="#${targetXmlId}">${ev.dynamic}</dynam>`);
      }
      if (ev.arpeggio && ev.arpeggio !== 'none') {
        annotations.push(`      <arpeg staff="1" startid="#${ev.id}" order="${ev.arpeggio}"/>`);
      }
      for (const note of ev.notes) {
        const rhLabel = note.rhFinger ?? '';
        const lhLabel = note.lhFinger !== undefined ? `${note.guideFinger ? '-' : ''}${note.lhFinger}` : '';
        const combinedFing = [rhLabel, lhLabel].filter(Boolean).join(' ');
        if (combinedFing) {
          annotations.push(`      <fing staff="1" startid="#${note.id}" place="${defaultPlace}">${combinedFing}</fing>`);
        }
        if (note.string && score.showStringNumbers) {
          const circled = circledStrings.at(note.string) ?? '';
          if (circled) {
            annotations.push(`      <dir staff="1" startid="#${note.id}" place="${defaultPlace}"><rend fontstyle="normal">${circled}</rend></dir>`);
          }
        }
      }
    }
  }

  for (const barre of measure.barres) {
    const label = `${barre.type === 'half' ? '\u00BDC' : 'C'}${toRoman(barre.fret)}`;
    annotations.push(`      <dir staff="1" tstamp="1" startid="#${barre.startEventId}" place="above"><rend fontstyle="normal">${label}</rend></dir>`);
  }

  for (const slur of measure.slurs) {
    annotations.push(`      <slur staff="1" startid="#${slur.startNoteId}" endid="#${slur.endNoteId}"/>`);
  }

  const isLastMeasure = measure.number === score.measures.length;
  const rightBar = measure.rightBarline ?? (isLastMeasure ? 'end' : 'single');
  const leftAttr = measure.leftBarline ? ` left="${measure.leftBarline}"` : '';
  const rightAttr = rightBar !== 'single' ? ` right="${rightBar}"` : '';

  return `    <measure n="${measure.number}"${leftAttr}${rightAttr}>
      <staff n="1">
${standardLayers}
      </staff>${tabStaffXml}
${annotations.join('\n')}
    </measure>`;
}

export function scoreToMei(score: Score): string {
  const firstMeasure = score.measures.at(0);
  const beats = firstMeasure?.timeSignature?.beats ?? 4;
  const beatType = firstMeasure?.timeSignature?.beatType ?? 4;
  const keySig = (score as Score & { keySignature?: string }).keySignature;
  const keySigAttr = keySig ? ` key.sig="${keySig}"` : '';

  const tabStaffDef = score.showTablature
    ? `\n              <staffDef n="2" lines="6" notationtype="tab.guitar">
                <tuning>
                  <course n="1" pname="e" oct="4"/>
                  <course n="2" pname="b" oct="3"/>
                  <course n="3" pname="g" oct="3"/>
                  <course n="4" pname="d" oct="3"/>
                  <course n="5" pname="a" oct="2"/>
                  <course n="6" pname="e" oct="2"/>
                </tuning>
              </staffDef>`
    : '';


  const measuresXml = score.measures.map((m) => renderMeasure(m, score, score.showTabStems)).join('\n');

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
          <scoreDef meter.count="${beats}" meter.unit="${beatType}">
            <pgHead>
              <rend halign="center" valign="top" fontsize="18pt">${escapeXml(score.title)}</rend>
              <rend halign="right" valign="bottom" fontsize="11pt">${escapeXml(score.composer)}</rend>
            </pgHead>
            <staffGrp symbol="bracket">
              <staffDef n="1" lines="5" clef.shape="G" clef.line="2" clef.dis="8" clef.dis.place="below"${keySigAttr}/>${tabStaffDef}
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
