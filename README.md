# amusnet-razqdka

Игра с Vite, TypeScript и Phaser. Разработката е изцяло в Docker, затова на Windows не ти трябват Node и npm.

## Какво трябва

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) с включен WSL 2
- [Git](https://git-scm.com/)

## Първо пускане

В папката на проекта:

```sh
copy .env.example .env
docker compose build
docker compose up
```

После отвори http://localhost:5173.

> `docker compose up` ще заработи, след като добавим `package.json` в следващия бранч. Дотогава контейнерът спира с грешка от `npm install`.

## Команди

| Какво | Команда |
| --- | --- |
| Пускане | `docker compose up` |
| Спиране | `Ctrl+C`, после `docker compose down` |
| Тестове | `docker compose exec app npm test` |
| Пълен sweep на задържанията (~45 сек.) | `docker compose exec app npm run test:sweep` |
| Обновяване на `docs/solutions.md` от sweep-а (~45 сек.) | `docker compose exec app npm run report:solutions` |
| Lint | `docker compose exec app npm run lint` |
| Нов пакет | `docker compose exec app npm install <име>` |
| След `git pull` с нов `package.json` | `docker compose restart app` |
| Чисто начало | `docker compose down -v`, после `docker compose up --build` |

`npm test` не пуска пълния sweep (`src/sim/sweep.test.ts`), защото е бавен. От be/09 нататък го пускай с `npm run test:sweep` след всяка промяна на число в `src/sim/config.ts`. Ако snapshot-ът се промени, промяната е развалила или преместила решение на пъзела.

`docker compose exec` работи само докато `docker compose up` върви в друг терминал.

## VS Code в контейнера

1. Инсталирай разширението [Dev Containers](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers).
2. Отвори папката на проекта, натисни `F1` и избери **Dev Containers: Reopen in Container**.
3. VS Code работи вътре в контейнера и терминалът му е в `/app`, затова там `npm` команди се пускат директно.

## Проблеми на Windows

### Няма презареждане при запис

**Какво се вижда:** записваш файл, но играта в браузъра не се променя.

**Как се оправя:** провери, че в `compose.yaml` има `CHOKIDAR_USEPOLLING: "true"`, и пусни `docker compose up` наново. Ако пак не тръгва, презареди страницата ръчно с `Ctrl+F5`.

### Зает порт

**Какво се вижда:** `docker compose up` спира с `port is already allocated` или `Bind for 0.0.0.0:5173 failed`.

**Как се оправя:** в `.env` смени `VITE_PORT`, например на `5174`, пусни `docker compose up` и отвори http://localhost:5174. Портът 4173 е фиксиран. Ако той е зает, спри програмата, която го ползва.

### EACCES

**Какво се вижда:** `npm install` пада с `EACCES: permission denied` за `/app/node_modules`.

**Как се оправя:** volume-ът за `node_modules` е създаден от стар образ с грешни права. Изпълни `docker compose down -v`, после `docker compose up --build`.

### "installed for another platform"

**Какво се вижда:** грешка като `You installed esbuild for another platform` или `Cannot find module @rollup/rollup-linux-x64-gnu`.

**Как се оправя:** някой е пуснал `npm install` директно на Windows. Изтрий папката `node_modules` в проекта на Windows, после изпълни `docker compose down -v` и `docker compose up --build`. Пакети слагай само с `docker compose exec app npm install <име>`.

### CRLF

**Какво се вижда:** Git показва целия файл като променен, въпреки че си пипнал един ред. Друга възможност е скрипт да пада с `/bin/sh^M: bad interpreter`.

**Как се оправя:** `.gitattributes` и `.editorconfig` пазят файловете с LF. Настрой редактора да записва с LF. Във VS Code това е долу вдясно: `CRLF` → `LF`. За файлове, които вече са с CRLF, изпълни `git add --renormalize .`.
