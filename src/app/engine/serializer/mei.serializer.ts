import {
  Score,
  ChordEvent,
  GuitarNote,
  GuitarString,
  GuitarStaffData,
  PageNumberPosition,
} from '../model/score.model';
import {
  calculateFret,
  findBestStringForPitch,
  STANDARD_TUNING_MIDI,
} from '../guitar/fretboard.util';

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(new RegExp('&', 'g'), '&amp;')
    .replace(new RegExp('<', 'g'), '&lt;')
    .replace(new RegExp('>', 'g'), '&gt;')
    .replace(new RegExp('"', 'g'), '&quot;')
    .replace(new RegExp("'", 'g'), '&apos;');
}

function getCircledStringNumber(strNum: GuitarString): string {
  const map: Record<GuitarString, string> = {
    1: '①',
    2: '②',
    3: '③',
    4: '④',
    5: '⑤',
    6: '⑥',
  };
  return map[strNum] ?? '';
}

function getRomanNumeral(fret: number): string {
  const numerals = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
  return numerals[fret] ?? String(fret);
}

function keySigToMei(key?: string): string {
  if (!key) return '';
  const normalized = key.trim();
  const map: Record<string, string> = {
    C: '0', Am: '0',
    G: '1s', Em: '1s',
    D: '2s', Bm: '2s',
    A: '3s', 'F#m': '3s',
    E: '4s', 'C#m': '4s',
    B: '5s', 'G#m': '5s',
    'F#': '6s', 'D#m': '6s',
    F: '1f', Dm: '1f',
    Bb: '2f', Gm: '2f',
    Eb: '3f', Cm: '3f',
    Ab: '4f', Fm: '4f',
    Db: '5f', Bbm: '5f',
    Gb: '6f', Ebm: '6f',
  };
  const val = map[normalized];
  return val ? ` key.sig="${val}"` : '';
}

function midiToMeiPitch(midi: number): { pname: string; oct: number; accid?: string } {
  const names = ['c', 'c', 'd', 'd', 'e', 'f', 'f', 'g', 'g', 'a', 'a', 'b'];
  const sharps = [false, true, false, true, false, false, true, false, true, false, true, false];
  const semitone = ((midi % 12) + 12) % 12;
  const oct = Math.floor(midi / 12) - 1;
  return {
    pname: names[semitone],
    oct,
    accid: sharps[semitone] ? 's' : undefined,
  };
}

function renderStandardEvent(
  ev: ChordEvent,
  voiceNum: number,
  tuning: number[],
  showStringNumbers: boolean,
  annotationsXml: string[]
): string {
  const dotsAttr = ev.dots ? ` dots="${ev.dots}"` : '';
  const graceAttr = ev.isGrace ? ` grace="acc"` : '';
  const articChild = ev.articulation ? `<artic artic="${ev.articulation}"/>` : '';

  const wrapTuplet = (xml: string): string => {
    if (!ev.tuplet) return xml;
    const [num, numbase] = ev.tuplet.split(':');
    return `<tuplet num="${num}" numbase="${numbase}" bracket.visible="true" num.format="count">${xml}</tuplet>`;
  };

  if (ev.isRest) {
    if (ev.duration === '1') return `<mRest xml:id="${ev.id}"/>`;
    return wrapTuplet(`<rest xml:id="${ev.id}" dur="${ev.duration}"${dotsAttr}/>`);
  }
  if (ev.notes.length === 0) return '';

  const anchorId = ev.notes.length === 1 ? ev.notes[0].id : ev.id;

  if (ev.dynamic) annotationsXml.push(`<dynam startid="#${anchorId}" place="below">${escapeXml(ev.dynamic)}</dynam>`);
  if (ev.hairpin) annotationsXml.push(`<hairpin startid="#${anchorId}" tstamp2="0m+2" form="${ev.hairpin}" place="below"/>`);
  if (ev.articulation && ev.notes.length > 1) annotationsXml.push(`<artic startid="#${anchorId}" artic="${ev.articulation}"/>`);
  if (ev.fermata) annotationsXml.push(`<fermata startid="#${anchorId}" place="above"/>`);
  if (ev.arpeggio) annotationsXml.push(`<arpeg startid="#${anchorId}"/>`);
  if (ev.ornament === 'trill') annotationsXml.push(`<trill startid="#${anchorId}" place="above"/>`);
  if (ev.ornament === 'mordent') annotationsXml.push(`<mordent startid="#${anchorId}" place="above"/>`);
  if (ev.ornament === 'turn') annotationsXml.push(`<turn startid="#${anchorId}" place="above"/>`);
  if (ev.letRing) annotationsXml.push(`<dir startid="#${anchorId}" place="above" fontstyle="italic">l.v.</dir>`);
  if (ev.vibrato) annotationsXml.push(`<dir startid="#${anchorId}" place="above" fontstyle="italic">vib. ~~~</dir>`);
  if (ev.techniqueText) annotationsXml.push(`<dir startid="#${anchorId}" place="above" fontstyle="italic">${escapeXml(ev.techniqueText)}</dir>`);
  if (ev.breathAfter) annotationsXml.push(`<breath startid="#${anchorId}"/>`);

  const emitNoteAnnotations = (n: GuitarNote) => {
    if (n.lhFinger !== undefined) {
      const fText = n.guideFinger ? `-${n.lhFinger}` : `${n.lhFinger}`;
      annotationsXml.push(`<fing startid="#${n.id}" place="above">${fText}</fing>`);
    }
    if (n.rhFinger) {
      const rhPlace = voiceNum === 2 ? 'below' : 'above';
      annotationsXml.push(`<dir startid="#${n.id}" place="${rhPlace}">${n.rhFinger}</dir>`);
    }
    if (n.harmonic === 'artificial') {
      annotationsXml.push(`<dir startid="#${n.id}" place="above">harm. 8va</dir>`);
    }
    const shouldShowString = n.showString !== undefined ? n.showString : showStringNumbers;
    if (shouldShowString && n.string) {
      annotationsXml.push(`<dir xml:id="str-${n.id}" startid="#${n.id}" place="above">${getCircledStringNumber(n.string)}</dir>`);
    }
  };

  const renderSingleNote = (n: GuitarNote, withDur: boolean) => {
    const pname = n.pitch.step.toLowerCase();
    const accMap: Record<number, string> = { 2: ` accid="ss"`, 1: ` accid="s"`, '-1': ` accid="f"`, '-2': ` accid="ff"` };
    const accidAttr = n.pitch.alter ? (accMap[n.pitch.alter] ?? '') : '';
    const harmonicAttr = n.harmonic ? ` head.shape="diamond"` : '';
    emitNoteAnnotations(n);
    if (!withDur) {
      return `<note xml:id="${n.id}" pname="${pname}" oct="${n.pitch.octave}"${accidAttr}${harmonicAttr}/>`;
    }
    if (ev.tremolo) {
      return wrapTuplet(`<bTrem><note xml:id="${n.id}" dur="${ev.duration}"${dotsAttr} stem.mod="${ev.tremolo}slash" pname="${pname}" oct="${n.pitch.octave}"${accidAttr}${harmonicAttr}>${articChild}</note></bTrem>`);
    }
    const noteXml = articChild
      ? `<note xml:id="${n.id}" dur="${ev.duration}"${dotsAttr}${graceAttr} pname="${pname}" oct="${n.pitch.octave}"${accidAttr}${harmonicAttr}>${articChild}</note>`
      : `<note xml:id="${n.id}" dur="${ev.duration}"${dotsAttr}${graceAttr} pname="${pname}" oct="${n.pitch.octave}"${accidAttr}${harmonicAttr}/>`;
    return wrapTuplet(noteXml);
  };

  if (ev.notes.length === 1) return renderSingleNote(ev.notes[0], true);

  const notesXml = ev.notes.map((n) => renderSingleNote(n, false)).join('\n                  ');
  const chordEl = `<chord xml:id="${ev.id}" dur="${ev.duration}"${dotsAttr}${graceAttr}>\n                  ${notesXml}\n                </chord>`;
  return wrapTuplet(ev.tremolo ? `<bTrem>${chordEl}</bTrem>` : chordEl);
}


function renderGuitarStaves(
  staffData: GuitarStaffData,
  stdStaffN: number,
  tabStaffN: number | null,
  tuning: [number, number, number, number, number, number],
  showStringNumbers: boolean,
  annotationsXml: string[]
): string {
  const stdLayersXml = staffData.voices
    .map((v) => {
      const eventsXml = v.events
        .map((ev) => renderStandardEvent(ev, v.voiceNumber, tuning, showStringNumbers, annotationsXml))
        .join('\n                ');
      return `<layer n="${v.voiceNumber}">\n                ${eventsXml}\n              </layer>`;
    })
    .join('\n              ');

  let tabStaffXml = '';
  if (tabStaffN !== null) {
    const tabLayersXml = staffData.voices
      .map((v) => {
        const eventsXml = v.events
          .map((ev) => {
            const dotsAttr = ev.dots ? ` dots="${ev.dots}"` : '';
            if (ev.isRest) {
              return `<rest xml:id="${ev.id}-tab" dur="${ev.duration}"${dotsAttr}/>`;
            }
            if (ev.notes.length === 0) return '';

            const tabNotesXml = ev.notes
              .map((n) => {
                const preferred = n.string ?? (v.voiceNumber === 2 ? 6 : 1);
                const bestStr: GuitarString = findBestStringForPitch(n.pitch, preferred, tuning) ?? preferred;
                const fret =
                  n.fret !== undefined && n.string !== undefined
                    ? n.fret
                    : calculateFret(n.pitch, bestStr, tuning) ?? 0;
                return `<note xml:id="${n.id}-tab" tab.course="${bestStr}" tab.fret="${fret}"/>`;
              })
              .join('\n                  ');

            return `<tabGrp xml:id="${ev.id}-tab" dur="${ev.duration}"${dotsAttr}>\n                  ${tabNotesXml}\n                </tabGrp>`;
          })
          .join('\n                ');

        return `<layer n="${v.voiceNumber}">\n                ${eventsXml}\n              </layer>`;
      })
      .join('\n              ');

    tabStaffXml = `\n            <staff n="${tabStaffN}">\n              ${tabLayersXml}\n            </staff>`;
  }

  for (const barre of staffData.barres) {
    const prefix = barre.type === 'half' ? '½B ' : 'B ';
    const label = `${prefix}${getRomanNumeral(barre.fret)}`;
    annotationsXml.push(
      `<dir xml:id="barre-${barre.id}" startid="#${barre.startEventId}" endid="#${barre.endEventId}" place="above">${label}</dir>`
    );
  }

  for (const slur of staffData.slurs) {
    annotationsXml.push(
      `<slur xml:id="slur-${slur.id}" startid="#${slur.startEventId}" endid="#${slur.endEventId}" curvedir="above"/>`
    );
  }

  for (const v of staffData.voices) {
    for (let i = 0; i < v.events.length - 1; i++) {
      const n1 = v.events[i].notes[0];
      const n2 = v.events[i + 1].notes[0];
      if (n1?.glissToNext && n2) {
        annotationsXml.push(`<gliss startid="#${n1.id}" endid="#${n2.id}" lform="solid"/>`);
      }
      if (n1?.tieToNext && n2) {
        annotationsXml.push(`<tie startid="#${n1.id}" endid="#${n2.id}"/>`);
      }
    }
  }

  return `<staff n="${stdStaffN}">\n              ${stdLayersXml}\n            </staff>${tabStaffXml}`;
}

function renderPageHeaderFooter(pos: PageNumberPosition): string {
  if (pos === 'hidden') return '';
  if (pos === 'bottom-center') {
    return `\n          <pgFoot>\n            <rend halign="center" fontsize="9pt"><num type="page"/></rend>\n          </pgFoot>`;
  }
  if (pos === 'bottom-right') {
    return `\n          <pgFoot>\n            <rend halign="right" fontsize="9pt"><num type="page"/></rend>\n          </pgFoot>`;
  }
  return `\n          <pgHead>\n            <rend halign="right" fontsize="9pt"><num type="page"/></rend>\n          </pgHead>`;
}

export function scoreToMei(score: Score): string {
  const firstMeasure = score.measures.at(0);
  const ts = firstMeasure?.timeSignature ?? { beats: 4, beatType: 4 };
  const keyAttr = keySigToMei(score.keySignature);
  const tuning = score.tuning ?? STANDARD_TUNING_MIDI;
  const pageNumXml = renderPageHeaderFooter(score.pageNumberPosition ?? 'top-right');
  const mnumVisible = (score.measureNumberMode ?? 'system') === 'none' ? ' mnum.visible="false"' : '';
  const meiNs = 'http://music-encoding.org' + '/ns/mei';

  const tuningXml = tuning
    .map((midi, idx) => {
      const p = midiToMeiPitch(midi);
      const accAttr = p.accid ? ` accid="${p.accid}"` : '';
      return `<course n="${idx + 1}" pname="${p.pname}" oct="${p.oct}"${accAttr}/>`;
    })
    .join('\n                ');

  const tabStemsAttr = score.showTabStems ? '' : ' tab.line="6"';
  const buildGuitarDef = (stdN: number, tabN: number | null, label: string) => {
    const labelXml = label ? `<label>${escapeXml(label)}</label>` : '';
    const stdDef = `<staffDef n="${stdN}" lines="5" clef.shape="G" clef.line="2" clef.dis="8" clef.dis.place="below" meter.count="${ts.beats}" meter.unit="${ts.beatType}"${keyAttr}>${labelXml}</staffDef>`;
    if (tabN === null) return stdDef;
    const tabDef = `<staffDef n="${tabN}" lines="6" notationtype="tab.guitar"${tabStemsAttr}><tuning>\n                ${tuningXml}\n              </tuning></staffDef>`;
    return `<staffGrp symbol="bracket">\n              ${stdDef}\n              ${tabDef}\n            </staffGrp>`;
  };

  let staffGrpXml = '';
  if (score.isDuet) {
    const g2StdN = score.showTablature ? 3 : 2;
    const g1 = buildGuitarDef(1, score.showTablature ? 2 : null, 'Guitar I');
    const g2 = buildGuitarDef(g2StdN, score.showTablature ? 4 : null, 'Guitar II');
    staffGrpXml = `<staffGrp symbol="brace">\n            ${g1}\n            ${g2}\n          </staffGrp>`;
  } else {
    staffGrpXml = `<staffGrp>\n            ${buildGuitarDef(1, score.showTablature ? 2 : null, '')}\n          </staffGrp>`;
  }

  const measuresXml = score.measures
    .map((m) => {
      const mTs = m.timeSignature ?? ts;
      const leftAttr = m.leftBarline ? ` left="${m.leftBarline}"` : '';
      const rightAttr = m.rightBarline ? ` right="${m.rightBarline}"` : '';
      const annotationsXml: string[] = [];

      if (m.tempoText) annotationsXml.push(`<tempo place="above" staff="1" tstamp="1">${escapeXml(m.tempoText)}</tempo>`);
      if (m.rehearsalMark) annotationsXml.push(`<reh place="above" staff="1" tstamp="1">${escapeXml(m.rehearsalMark)}</reh>`);
      if (m.navigationText) annotationsXml.push(`<dir place="above" staff="1" tstamp="${mTs.beats + 1}" fontstyle="italic">${escapeXml(m.navigationText)}</dir>`);

      const g1Xml = renderGuitarStaves(m, 1, score.showTablature ? 2 : null, tuning, Boolean(score.showStringNumbers), annotationsXml);
      let g2Xml = '';
      if (score.isDuet && m.guitar2) {
        const g2Std = score.showTablature ? 3 : 2;
        const g2Tab = score.showTablature ? 4 : null;
        g2Xml = '\n            ' + renderGuitarStaves(m.guitar2, g2Std, g2Tab, tuning, Boolean(score.showStringNumbers), annotationsXml);
      }

      const annBlock = annotationsXml.length > 0 ? '\n            ' + annotationsXml.join('\n            ') : '';
      const mXml = `<measure n="${m.number}"${leftAttr}${rightAttr}>\n            ${g1Xml}${g2Xml}${annBlock}\n          </measure>`;
      return m.volta ? `<ending n="${m.volta}">\n            ${mXml}\n          </ending>` : mXml;
    })
    .join('\n          ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<mei xmlns="${meiNs}" meiversion="5.0">
  <meiHead>
    <fileDesc><titleStmt><title>${escapeXml(score.title)}</title></titleStmt><pubStmt/></fileDesc>
  </meiHead>
  <music>
    <body>
      <mdiv>
        <score>
          <scoreDef${mnumVisible}>${pageNumXml}
            ${staffGrpXml}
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
