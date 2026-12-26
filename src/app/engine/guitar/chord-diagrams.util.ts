import { ChordDiagramSpec } from '../model/score.model';

type FretTuple = [number | 'x', number | 'x', number | 'x', number | 'x', number | 'x', number | 'x'];
type FingerTuple = [number, number, number, number, number, number];

function chord(
  name: string,
  baseFret: number,
  frets: FretTuple,
  fingers: FingerTuple,
  barreFret?: number,
): ChordDiagramSpec {
  return { name, baseFret, frets, fingers, barreFret };
}

export const CLASSICAL_CHORD_PRESETS: readonly ChordDiagramSpec[] = [
  chord('E', 1, Array.of<number | 'x'>(0, 2, 2, 1, 0, 0) as FretTuple, Array.of(0, 2, 3, 1, 0, 0) as FingerTuple),
  chord('Em', 1, Array.of<number | 'x'>(0, 2, 2, 0, 0, 0) as FretTuple, Array.of(0, 2, 3, 0, 0, 0) as FingerTuple),
  chord('E7', 1, Array.of<number | 'x'>(0, 2, 0, 1, 0, 0) as FretTuple, Array.of(0, 2, 0, 1, 0, 0) as FingerTuple),
  chord('Am', 1, Array.of<number | 'x'>('x', 0, 2, 2, 1, 0) as FretTuple, Array.of(0, 0, 2, 3, 1, 0) as FingerTuple),
  chord('A', 1, Array.of<number | 'x'>('x', 0, 2, 2, 2, 0) as FretTuple, Array.of(0, 0, 1, 2, 3, 0) as FingerTuple),
  chord('A7', 1, Array.of<number | 'x'>('x', 0, 2, 0, 2, 0) as FretTuple, Array.of(0, 0, 2, 0, 3, 0) as FingerTuple),
  chord('C', 1, Array.of<number | 'x'>('x', 3, 2, 0, 1, 0) as FretTuple, Array.of(0, 3, 2, 0, 1, 0) as FingerTuple),
  chord('Cmaj7', 1, Array.of<number | 'x'>('x', 3, 2, 0, 0, 0) as FretTuple, Array.of(0, 3, 2, 0, 0, 0) as FingerTuple),
  chord('G', 1, Array.of<number | 'x'>(3, 2, 0, 0, 0, 3) as FretTuple, Array.of(2, 1, 0, 0, 0, 3) as FingerTuple),
  chord('G7', 1, Array.of<number | 'x'>(3, 2, 0, 0, 0, 1) as FretTuple, Array.of(3, 2, 0, 0, 0, 1) as FingerTuple),
  chord('D', 1, Array.of<number | 'x'>('x', 'x', 0, 2, 3, 2) as FretTuple, Array.of(0, 0, 0, 1, 3, 2) as FingerTuple),
  chord('Dm', 1, Array.of<number | 'x'>('x', 'x', 0, 2, 3, 1) as FretTuple, Array.of(0, 0, 0, 2, 3, 1) as FingerTuple),
  chord('D7', 1, Array.of<number | 'x'>('x', 'x', 0, 2, 1, 2) as FretTuple, Array.of(0, 0, 0, 2, 1, 3) as FingerTuple),
  chord('F', 1, Array.of<number | 'x'>(1, 3, 3, 2, 1, 1) as FretTuple, Array.of(1, 3, 4, 2, 1, 1) as FingerTuple, 1),
  chord('B7', 1, Array.of<number | 'x'>('x', 2, 1, 2, 0, 2) as FretTuple, Array.of(0, 2, 1, 3, 0, 4) as FingerTuple),
  chord('Bm', 2, Array.of<number | 'x'>('x', 2, 4, 4, 3, 2) as FretTuple, Array.of(0, 1, 3, 4, 2, 1) as FingerTuple, 2),
];
