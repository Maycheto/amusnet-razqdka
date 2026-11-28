FROM node:24-bookworm-slim

WORKDIR /app

# Кодът не се копира в образа - идва от bind mount.
# node_modules се създава предварително и /app става собственост на node,
# защото празен named volume наследява собственика на тази папка от образа.
# Без това npm install като node дава EACCES.
RUN mkdir -p /app/node_modules && chown -R node:node /app

USER node

EXPOSE 5173 4173

CMD ["sh", "-c", "npm install && npm run dev"]
