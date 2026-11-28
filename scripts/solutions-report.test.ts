// Генерира docs/solutions.md от sweep-а (src/sim/testUtil.ts).
// Пуска се с `docker compose exec app npm run report:solutions` (REPORT=1). Не е в `npm test`.
// Файлът е извън src/, затова tsc не го проверява и може да ползва node:fs.
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { mergeRanges, sweepCells, SWEEP_DURS, SWEEP_IDS, SWEEP_STARTS, type SweepCell, type SweepRow } from '../src/sim/testUtil';

type Star = 'hair' | 'crash' | 'meet';
type Key = `${Star} ${SweepRow['id']} ${number}`;

const NAME: Record<SweepRow['id'], string> = {
  p1: 'Човек 1', tree: 'Дърво', granny: 'Баба', bus: 'Автобус', p2: 'Човек 2', dog: 'Куче',
};
const STARS: { key: Star; title: string }[] = [
  { key: 'hair', title: '★1 Кафе върху прическата (COFFEE_ON_P1)' },
  { key: 'crash', title: '★2 Катастрофа (CRASH)' },
  { key: 'meet', title: '★3 Среща (MEET)' },
];
const SHORT: Record<Star, string> = { hair: '★1', crash: '★2', meet: '★3' };

// Таблица 7.1 от спецификацията, за да се види разликата.
const SPEC: Partial<Record<Key, string>> = {
  'hair tree 1': '0.0–7.1',
  'hair p1 1': '8.9–9.5', 'hair p1 2': '8.9–9.5', 'hair p1 3': '8.9–9.5',
  'crash dog 2': '0.0–19.4', 'crash dog 3': '18.9–19.4',
  'crash p1 1': '0.0–6.1, 7.2–8.8',
  'crash granny 1': '8.3–9.4', 'crash granny 2': '7.3–8.0', 'crash granny 3': '6.3–7.0',
  'meet bus 2': '5.3–10.9', 'meet bus 3': '5.3–10.9',
  'meet p1 2': '0.0–5.1, 11.8–19.3', 'meet p1 3': '0.0–4.1, 10.8–19.3',
};

// Известни отклонения (be/07).
const KNOWN: Partial<Record<Key, string>> = {
  'hair p1 1': '8.8 е граничен тик: тригерът на бабата е точно на 8.800 (be/07)',
  'crash p1 1': '8.8 дава ★1 вместо ★2 (be/07)',
};

function has(cell: SweepCell, k: Star): boolean {
  return cell !== 'refused' && cell[k];
}

function note(star: Star, id: SweepRow['id'], dur: number, cells: SweepCell[], got: string): string {
  const key: Key = `${star} ${id} ${dur}`;
  const parts: string[] = [];
  const spec = SPEC[key];
  if (spec === undefined) parts.push('няма го в 7.1');
  else if (spec !== got) parts.push(`в 7.1: ${spec}`);
  if (KNOWN[key]) parts.push(KNOWN[key]!);
  // Други звезди от същото задържане.
  for (const other of STARS.map((s) => s.key).filter((k) => k !== star)) {
    const both = mergeRanges(SWEEP_STARTS, (i) => has(cells[i], star) && has(cells[i], other));
    if (both.length) parts.push(`при ${both.join(', ')} дава и ${SHORT[other]}`);
  }
  return parts.join('; ');
}

it('docs/solutions.md', () => {
  const cells = new Map<string, SweepCell[]>();
  for (const id of SWEEP_IDS) for (const dur of SWEEP_DURS) cells.set(`${id} ${dur}`, sweepCells(id, dur));
  const get = (id: SweepRow['id'], dur: number) => cells.get(`${id} ${dur}`)!;

  const lines: string[] = [
    'Генерирано от sweep-а. Не редактирай на ръка.',
    '',
    '# Решения по звезди',
    '',
    'Обновява се с `docker compose exec app npm run report:solutions`.',
    'Всеки елемент е задържан за 1, 2 и 3 сек. с начало на всеки 0.1 сек. от 0.0 до 29.9, по едно задържане на пускане.',
    '„Натисни между“ са слепените начала, при които звездата се получава.',
    '',
  ];

  for (const { key, title } of STARS) {
    lines.push(`## ${title}`, '', '| Елемент | Секунди | Натисни между | Бележка |', '| --- | --- | --- | --- |');
    for (const id of SWEEP_IDS) {
      for (const dur of SWEEP_DURS) {
        const c = get(id, dur);
        const ranges = mergeRanges(SWEEP_STARTS, (i) => has(c[i], key));
        if (!ranges.length) continue;
        const got = ranges.join(', ');
        lines.push(`| ${NAME[id]} | ${dur} | ${got} | ${note(key, id, dur, c, got)} |`);
      }
    }
    lines.push('');
  }

  lines.push('## Без звезда', '', 'Тези елементи и продължителности не дават нито една звезда при никое начало:', '');
  for (const id of SWEEP_IDS) {
    for (const dur of SWEEP_DURS) {
      if (!get(id, dur).some((x) => has(x, 'hair') || has(x, 'crash') || has(x, 'meet'))) lines.push(`- ${NAME[id]}, ${dur} сек.`);
    }
  }

  lines.push(
    '',
    '## Кога не може да се задържи',
    '',
    'Невидим елемент не може да се задържи: автобусът извън екрана, Човек 1 в автобуса, кучето в парка.',
    '',
    '| Елемент | Не може при |',
    '| --- | --- |',
  );
  for (const id of SWEEP_IDS) {
    const r = mergeRanges(SWEEP_STARTS, (i) => get(id, 1)[i] === 'refused');
    if (r.length) lines.push(`| ${NAME[id]} | ${r.join(', ')} |`);
  }
  lines.push('');

  writeFileSync('docs/solutions.md', lines.join('\n'));
}, 180_000); // целият sweep е ~45 сек.
