# The bots use the published SDK (@zwosocial/bot), so the image needs only
# official-bots/. Build from the repository root or from official-bots/.
FROM oven/bun:1.3-alpine
WORKDIR /app
COPY official-bots/package.json official-bots/bun.lock official-bots/tsconfig.json ./
RUN bun install --frozen-lockfile --production
COPY official-bots/src src
ENV DATA_DIR=/data
RUN mkdir -p /data && chown bun:bun /data
VOLUME /data
USER bun
# The bot to run is the argument: reminders, moderation, tasks, github or automations.
ENTRYPOINT ["bun", "run"]
CMD ["reminders"]
