# Правила за Claude

## Команди

- Никога не пускай `npm`, `npx` или `node` директно на хоста. Винаги през `docker compose exec app <команда>`, например `docker compose exec app npx tsc --noEmit`.
- Тестовете се пускат с `docker compose exec app npm test`.

## Симулация (`src/sim/`)

- `src/sim/` не импортира `phaser`.
- Симулацията е детерминистична: без `Math.random()`, `Date.now()` и `performance.now()`.
- `src/sim/types.ts` не се променя без изрична молба.

## Спецификация

- Спецификацията е в `docs/spec.pdf`. Тя е източникът на истината за числа и правила.

## Git

- Комитвай само когато промптът изрично го поиска. Никога не push-вай към main и не прави merge.
