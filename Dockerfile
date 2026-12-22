# Starts the stdio MCP server so that MCP directories can build it and list its tools.
# Asking Gemini needs your own logged-in Chrome, so for real use install it on your PC (see README).
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY src ./src
CMD ["node", "src/agy-mcp.mjs"]
