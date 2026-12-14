import { readFileSync } from 'node:fs';
import { Server, ProtocolError, ProtocolErrorCode } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { Library } from './library.mjs';
import { PracticeLibrary, PRACTICE_TOOLS } from './practices.mjs';
import { RelationshipLibrary } from './relationships.mjs';
import { TOOLS, PRACTICE_SCHEMAS, RELATIONSHIP_SCHEMAS } from './schemas.mjs';

const args = process.argv.slice(2);
if (args.length !== 2 || args[0] !== '--snapshot' || !args[1]) {
  console.error('Usage: node mcp/server.mjs --snapshot PREPARED_SNAPSHOT_FILE');
  process.exitCode = 1;
} else {
  let library;
  let practices;
  let relationships;
  try {
    const loaded = JSON.parse(readFileSync(args[1], 'utf8'));
    const { practiceSnapshot, relationshipSnapshot, ...legacy } = loaded;
    library = new Library(legacy);
    if (Object.hasOwn(loaded, 'practiceSnapshot')) {
      try {
        practices = new PracticeLibrary(practiceSnapshot, legacy.sourceRevision);
      } catch {
        console.error('Prepared practice snapshot is invalid. Practice tools will return snapshot_unavailable.');
        practices = new PracticeLibrary();
      }
    }
    if (Object.hasOwn(loaded, 'relationshipSnapshot')) {
      try {
        relationships = new RelationshipLibrary(relationshipSnapshot, legacy);
      } catch {
        console.error('Prepared relationship snapshot is invalid. Relationship tools will return snapshot_unavailable.');
        relationships = new RelationshipLibrary();
      }
    }
  } catch {
    // No local path, query, credential or raw source/parser exception in diagnostics.
    console.error('Prepared snapshot unavailable or invalid. All library tools will return snapshot_unavailable.');
    library = new Library(null);
  }
  const relationshipNames = new Set(RELATIONSHIP_SCHEMAS.map(({ name }) => name));
  const tools = [...TOOLS, ...(practices ? PRACTICE_SCHEMAS : []), ...(relationships ? RELATIONSHIP_SCHEMAS : [])];
  serveStdio(() => {
    const server = new Server({ name: 'itf-reference-library', version: '0.1.0' }, { capabilities: { tools: {} } });
    server.setRequestHandler('tools/list', async () => ({ tools }));
    server.setRequestHandler('tools/call', async (request) => {
      const { name, arguments: toolArgs = {} } = request.params;
      if (!tools.some((tool) => tool.name === name)) {
        throw new ProtocolError(ProtocolErrorCode.InvalidParams, 'Unknown library tool.');
      }
      let handler = library;
      if (PRACTICE_TOOLS.includes(name)) handler = practices;
      if (relationshipNames.has(name)) handler = relationships;
      const payload = handler.call(name, toolArgs);
      return {
        content: [{ type: 'text', text: JSON.stringify(payload) }],
        structuredContent: payload, isError: payload.status === 'error',
      };
    });
    return server;
  });
}
