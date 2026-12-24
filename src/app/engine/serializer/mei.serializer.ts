import {
  Score,
  Measure,
  ChordEvent,
  GuitarNote,
  GuitarString,
  GuitarStaffData,
  BarlineType,
} from '../model/score.model';
import {
  calculateFret,
  findBestStringForPitch,
  midiToMeiCourse,
  STANDARD_TUNING_MIDI,
} from '../guitar/fretboard.util';

const KEY_SIG_MAP: Record<string, string> = {
  C: '0', Am: '0',
  G: '1s', Em: '1s',
  D: '2s', Bm: '2s',
  A: '3s', 'F#m': '3s',
  E: '4s', 'C#m': '4s',
  B: '5s', 'G#m': '5s',
  F: '1f', Dm: '1f',
  Bb: '2f', Gm: '2f',
  Eb: '3f', Cm: '3f',
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getRomanNumeral(fret: number): string {
  const numerals = [
    '', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
    'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX',
  ];
  return numerals[fret] || String(fret);
}

function getCircledStringNumber(str: number): string {
  const circles = ['', '①', '②', '③', '④', '⑤', '⑥'];
  return circles[str] || String(str);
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

  if (ev.isRest) {
    if (ev.duration === '1') return `<mRest xml:id="${ev.id}"/>`;
    return `<rest xml:id="${ev.id}" dur="${ev.duration}"${dotsAttr}/>`;
  }
  if (ev.notes.length === 0) return '';

  const anchorId = ev.notes.length === 1 ? ev.notes[0].id : ev.id;

  if (ev.dynamic) annotationsXml.push(`<dynam startid="#${anchorId}" place="below">${escapeXml(ev.dynamic)}</dynam>`);
  if (ev.fermata) annotationsXml.push(`<fermata startid="#${anchorId}" place="above"/>`);
  if (ev.arpeggio) annotationsXml.push(`<arpeg startid="#${anchorId}"/>`);
  if (ev.ornament === 'trill') annotationsXml.push(`<trill startid="#${anchorId}" place="above"/>`);
  if (ev.ornament === 'mordent') annotationsXml.push(`<mordent startid="#${anchorId}" place="above"/>`);
  if (ev.ornament === 'turn') annotationsXml.push(`<turn startid="#${anchorId}" place="above"/>`);
  if (ev.letRing) annotationsXml.push(`<dir startid="#${anchorId}" place="above" fontstyle="italic">let ring</dir>`);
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
    const shouldShowString = n.showString !== undefined ? n.showString : showStringNumbers;
    if (shouldShowString && n.string) {
      annotationsXml.push(`<dir xml:id="str-${n.id}" startid="#${n.id}" place="above">${getCircledStringNumber(n.string)}</dir>`);
    }
  };

  if (ev.notes.length === 1) {
    const n = ev.notes[0];
    const pname = n.pitch.step.toLowerCase();
    const accidAttr = n.pitch.alter === 1 ? ` accid="s"` : n.pitch.alter === -1 ? ` accid="f"` : '';
    const harmonicAttr = n.harmonic ? ` head.shape="diamond"` : '';
    emitNoteAnnotations(n);

    if (ev.tremolo) {
      return `<bTrem><note xml:id="${n.id}" dur="${ev.duration}"${dotsAttr} stem.mod="${ev.tremolo}slash" pname="${pname}" oct="${n.pitch.octave}"${accidAttr}${harmonicAttr}>${articChild}</note></bTrem>`;
    }
    return articChild
      ? `<note xml:id="${n.id}" dur="${ev.duration}"${dotsAttr}${graceAttr} pname="${pname}" oct="${n.pitch.octave}"${accidAttr}${harmonicAttr}>${articChild}</note>`
      : `<note xml:id="${n.id}" dur="${ev.duration}"${dotsAttr}${graceAttr} pname="${pname}" oct="${n.pitch.octave}"${accidAttr}${harmonicAttr}/>`;
  }

  const notesXml = ev.notes
    .map((n) => {
      const pname = n.pitch.step.toLowerCase();
      const accidAttr = n.pitch.alter === 1 ? ` accid="s"` : n.pitch.alter === -1 ? ` accid="f"` : '';
      const harmonicAttr = n.harmonic ? ` head.shape="diamond"` : '';
      emitNoteAnnotations(n);
      return `<note xml:id="${n.id}" pname="${pname}" oct="${n.pitch.octave}"${accidAttr}${harmonicAttr}/>`;
    })
    .join('\n                  ');

  const chordEl = `<chord xml:id="${ev.id}" dur="${ev.duration}"${dotsAttr}${graceAttr}>\n                  ${notesXml}${articChild}\n                </chord>`;
  return ev.tremolo ? `<bTrem>${chordEl}</bTrem>` : chordEl;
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
    }
  }

  return `<staff n="${stdStaffN}">\n              ${stdLayersXml}\n            </staff>${tabStaffXml}`;
}

export function scoreToMei(score: Score): string {
  const showTab = score.showTablature;
  const showTabStems = Boolean(score.showTabStems);
  const showStringNumbers = Boolean(score.showStringNumbers);
  const isDuet = Boolean(score.isDuet);
  const activeTuning: [number, number, number, number, number, number] =
    score.tuning ?? [...STANDARD_TUNING_MIDI];
  const firstMeasureTs = score.measures[0]?.timeSignature ?? { beats: 4, beatType: 4 };
  const keySigCode = score.keySignature ? KEY_SIG_MAP[score.keySignature] ?? '0' : '0';
  const mnumVisible = score.measureNumberMode === 'none' ? 'false' : 'true';

  const coursesXml = activeTuning
    .map((midi, idx) => {
      const c = midiToMeiCourse(midi);
      const accAttr = c.accid ? ` accid="${c.accid}"` : '';
      return `<course n="${idx + 1}" pname="${c.pname}" oct="${c.oct}"${accAttr}/>`;
    })
    .join('\n                  ');

  const buildStandardDef = (n: number) => `
              <staffDef n="${n}" lines="5" clef.shape="G" clef.line="2" clef.dis="8" clef.dis.place="below">
                <instrDef midi.channel="0" midi.instrnum="24"/>
              </staffDef>`;

  const buildTabDef = (n: number) => `
              <staffDef n="${n}" lines="6" notationtype="tab.guitar">
                <tuning>
                  ${coursesXml}
                </tuning>
              </staffDef>`;

  let staffGrpXml = '';
  if (!isDuet) {
    staffGrpXml = `
            <staffGrp symbol="bracket">
              ${buildStandardDef(1)}${showTab ? buildTabDef(2) : ''}
            </staffGrp>`;
  } else if (!showTab) {
    staffGrpXml = `
            <staffGrp symbol="bracket">
              ${buildStandardDef(1)}
              ${buildStandardDef(2)}
            </staffGrp>`;
  } else {
    staffGrpXml = `
            <staffGrp symbol="brace">
              <staffGrp symbol="bracket">
                ${buildStandardDef(1)}
                ${buildTabDef(2)}
              </staffGrp>
              <staffGrp symbol="bracket">
                ${buildStandardDef(3)}
                ${buildTabDef(4)}
              </staffGrp>
            </staffGrp>`;
  }

  const measuresXml = score.measures
    .map((m: Measure, idx: number) => {
      const annotationsXml: string[] = [];
      let stavesXml = '';

      if (!isDuet) {
        stavesXml = renderGuitarStaves(
          m,
          1,
          showTab ? 2 : null,
          activeTuning,
          showStringNumbers,
          annotationsXml
        );
      } else {
        const g2: GuitarStaffData = m.guitar2 ?? {
          voices: [
            { voiceNumber: 1, events: [] },
            { voiceNumber: 2, events: [] },
          ],
          barres: [],
          slurs: [],
        };

        const g1Xml = renderGuitarStaves(
          m,
          1,
          showTab ? 2 : null,
          activeTuning,
          showStringNumbers,
          annotationsXml
        );
        const g2Xml = renderGuitarStaves(
          g2,
          showTab ? 3 : 2,
          showTab ? 4 : null,
          activeTuning,
          showStringNumbers,
          annotationsXml
        );
        stavesXml = `${g1Xml}\n            ${g2Xml}`;
      }

      const isLast = idx === score.measures.length - 1;
      const rightBar: BarlineType = m.rightBarline ?? (isLast ? 'end' : 'single');
      const leftAttr = m.leftBarline ? ` left="${m.leftBarline}"` : '';
      const rightAttr = rightBar !== 'single' ? ` right="${rightBar}"` : '';

      return `
          <measure n="${m.number}"${leftAttr}${rightAttr}>
            ${stavesXml}
            ${annotationsXml.join('\n            ')}
          </measure>`;
    })
    .join('\n');

  const subtitleXml = score.subtitle
    ? `\n              <rend halign="center" valign="top" fontstyle="italic" fontsize="11pt">${escapeXml(score.subtitle)}</rend>`
    : '';

  const pagePos = score.pageNumberPosition ?? 'top-right';
  const topRightPageXml =
    pagePos === 'top-right'
      ? `\n              <rend halign="right" valign="top"><num type="page"/></rend>`
      : '';
  const pgFootXml =
    pagePos === 'bottom-center'
      ? `\n            <pgFoot>\n              <rend halign="center" valign="bottom"><num type="page"/></rend>\n            </pgFoot>`
      : pagePos === 'bottom-right'
      ? `\n            <pgFoot>\n              <rend halign="right" valign="bottom"><num type="page"/></rend>\n            </pgFoot>`
      : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<mei xmlns="http://music-encoding.org" meiversion="5.0">
  <meiHead>
    <fileDesc>
      <titleStmt>
        <title>${escapeXml(score.title)}</title>
        <composer>${escapeXml(score.composer ?? '')}</composer>
      </titleStmt>
      <pubStmt/>
    </fileDesc>
  </meiHead>
  <music>
    <body>
      <mdiv>
        <score>
          <scoreDef meter.count="${firstMeasureTs.beats}" meter.unit="${firstMeasureTs.beatType}" key.sig="${keySigCode}" mnum.visible="${mnumVisible}" tab.showstems="${showTabStems}">
            <pgHead>
              <rend halign="center" valign="top" fontsize="18pt">${escapeXml(score.title)}</rend>${subtitleXml}
              <rend halign="right" valign="bottom" fontsize="11pt">${escapeXml(score.composer ?? '')}</rend>${topRightPageXml}
            </pgHead>${pgFootXml}${staffGrpXml}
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
