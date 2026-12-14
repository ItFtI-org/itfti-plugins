import { randomBytes } from 'node:crypto';
import {
  BOUNDS, SOURCE_REPOSITORY, freeze, identity, isObject, paginate, positive, text,
  validateCommonArguments, validateSearchArguments,
} from './library.mjs';

export const RELATION_VERSION = 'itf.relationship/0.1-draft';
export const RELATION_TYPES = ['informs', 'challenges', 'complements', 'tension', 'questions'];
export const SOURCE_ROLES = [
  'programme_theory', 'implementation_account', 'publisher_reported_learning',
  'observational_evaluation', 'randomised_evaluation',
];
export const DIRECTIONS = ['incoming', 'outgoing', 'both'];
const FORMAT = 'itf.relationship.snapshot/1';
const RECORD_ID = /^[CPL][0-9]{3,63}$(?![\s\S])/;
const RELATION_ID = /^R[0-9]{3,63}$(?![\s\S])/;
const SOURCE_ID = /^SR[0-9]{3,62}$(?![\s\S])/;
const DIGEST = /^[0-9a-f]{64}$(?![\s\S])/;
const ANCHOR = /^[a-z0-9]+(?:-+[a-z0-9]+)*$(?![\s\S])/;
const DATE = /^\d{4}-\d{2}-\d{2}$(?![\s\S])/;
const AUTHOR = Object.freeze({ name: 'Impact to Funding', role: 'library_editor' });
const MESSAGES = {
  invalid_arguments: 'Use the documented arguments, types and bounds.',
  unsupported_version: `Only ${RELATION_VERSION} is supported.`,
  snapshot_unavailable: 'The requested relationship snapshot is not available.',
  not_found: 'This ID is not declared in the selected view.',
  record_unavailable: 'This declared entry cannot be served from the selected view.',
  revision_unavailable: 'This revision is not available in the selected view.',
  invalid_cursor: 'Repeat the same anchor, revision, direction, relation filter, limit and snapshot.',
};
export const RELATION_ERRORS = Object.keys(MESSAGES);
const FIELDS = {
  search_relationships: ['anchorId', 'anchorRevision', 'direction', 'relation', 'limit', 'cursor', 'snapshotId'],
  get_relationship: ['id', 'revision', 'snapshotId'],
  get_source: ['id', 'snapshotId'],
};

const matches = (value, pattern) => typeof value === 'string' && pattern.test(value);
const fields = (value, keys) => isObject(value) && Object.keys(value).length === keys.length
  && keys.every((key) => Object.hasOwn(value, key));
const endpoint = (value) => fields(value, ['id', 'recordRevision'])
  && matches(value.id, RECORD_ID) && positive(value.recordRevision);
const sameEndpoint = (first, second) => first.id === second.id && first.recordRevision === second.recordRevision;
const validDate = (value) => {
  if (!matches(value, DATE)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
};

function safeLocator(value) {
  if (!text(value, 2000) || !value.startsWith('https://')) return false;
  try {
    const url = new URL(value);
    return Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function validWork(work) {
  return fields(work, ['title', 'author', 'publisher', 'revision', 'locator'])
    && [work.title, work.author, work.publisher, work.revision].every((value) => text(value, 400))
    && safeLocator(work.locator);
}

function validSource(source, bound) {
  return fields(source, ['id', 'record', 'anchor', 'role', 'work', 'inspectedOn', 'inspectedMaterial',
    'accessAtInspection', 'rights', 'limits'])
    && bound(source.record, source.anchor) && SOURCE_ROLES.includes(source.role)
    && validWork(source.work) && validDate(source.inspectedOn) && source.accessAtInspection === 'public'
    && [source.inspectedMaterial, source.rights, source.limits].every((value) => text(value, 1200));
}

function validRelationship(relationship, bound, sourcesById) {
  if (!fields(relationship, ['id', 'relationshipRevision', 'from', 'to', 'relation', 'scope', 'rationale', 'basis'])
    || !positive(relationship.relationshipRevision) || !bound(relationship.from) || !bound(relationship.to)
    || sameEndpoint(relationship.from, relationship.to) || !RELATION_TYPES.includes(relationship.relation)
    || !text(relationship.scope, 400) || !text(relationship.rationale, 1200)
    || !Array.isArray(relationship.basis) || relationship.basis.length < 1 || relationship.basis.length > 8) return false;
  return relationship.basis.every((basis) => {
    const hasSource = isObject(basis) && Object.hasOwn(basis, 'sourceRefId');
    const keys = hasSource ? ['record', 'anchor', 'sourceRefId'] : ['record', 'anchor'];
    if (!fields(basis, keys) || !bound(basis.record, basis.anchor)) return false;
    if (!hasSource) return true;
    if (!matches(basis.sourceRefId, SOURCE_ID)) return false;
    const source = sourcesById.get(basis.sourceRefId);
    return Boolean(source) && (!source.available
      || (sameEndpoint(source.record, basis.record) && source.anchor === basis.anchor));
  });
}

function unavailable(entry, id) {
  return {
    id, available: false,
    ...(endpoint(entry?.from) ? { from: { ...entry.from } } : {}),
    ...(endpoint(entry?.to) ? { to: { ...entry.to } } : {}),
  };
}

function prepareEntries(entries, pattern, valid, retainEndpoints = false) {
  const counts = new Map();
  for (const entry of entries) counts.set(entry?.id, (counts.get(entry?.id) ?? 0) + 1);
  return entries.map((entry) => {
    const id = matches(entry?.id, pattern) ? entry.id : null;
    if (id && counts.get(id) === 1 && valid(entry)) return { ...structuredClone(entry), available: true };
    return retainEndpoints ? unavailable(entry, id) : { id, available: false };
  });
}

export function createRelationshipSnapshot(library, mapping) {
  if (!isObject(mapping) || !text(mapping.mappingRevision, 120)
    || !isObject(mapping.bindings) || !Array.isArray(mapping.relationships) || !Array.isArray(mapping.sources)) {
    throw new Error('Invalid committed relationship mapping.');
  }
  const bindings = Object.fromEntries(Object.entries(mapping.bindings)
    .filter(([id, digest]) => matches(id, RECORD_ID) && matches(digest, DIGEST)));
  const notes = new Map(library.records.filter((record) => record.available).map((record) => [record.id, record]));
  function bound(pointer, anchor) {
    if (!endpoint(pointer)) return false;
    const note = notes.get(pointer.id);
    if (!note || note.recordRevision !== pointer.recordRevision || note.contentSha256 !== bindings[pointer.id]) return false;
    if (anchor === undefined) return true;
    if (!matches(anchor, ANCHOR)) return false;
    return note.contentMarkdown.split(/\r?\n/).some((line) => {
      const heading = /^#{1,6}\s+(.+)$/.exec(line)?.[1];
      return heading?.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, '').replace(/ /g, '-') === anchor;
    });
  }
  const sources = prepareEntries(mapping.sources, SOURCE_ID, (entry) => validSource(entry, bound));
  const sourcesById = new Map(sources.map((source) => [source.id, source]));
  const relationships = prepareEntries(mapping.relationships, RELATION_ID,
    (entry) => validRelationship(entry, bound, sourcesById), true);
  const snapshot = {
    format: FORMAT, sourceRevision: library.sourceRevision, librarySnapshotId: library.snapshotId,
    mappingRevision: mapping.mappingRevision, bindings, relationships, sources,
  };
  return freeze({ ...snapshot, snapshotId: identity(snapshot) });
}

function validateSnapshot(input, library) {
  const { snapshotId, ...snapshot } = structuredClone(input);
  const mapping = {
    ...snapshot,
    relationships: snapshot.relationships?.map(({ available, ...entry }) => entry),
    sources: snapshot.sources?.map(({ available, ...entry }) => entry),
  };
  const prepared = createRelationshipSnapshot(library, mapping);
  if (snapshot.format !== FORMAT || snapshotId !== identity(snapshot) || snapshotId !== prepared.snapshotId) {
    throw new Error('Invalid prepared relationship snapshot.');
  }
  return prepared;
}

function validateArguments(name, args) {
  const invalid = validateCommonArguments(args, FIELDS[name], RELATION_VERSION);
  if (invalid) return invalid;
  if (name === 'search_relationships') {
    if (!matches(args.anchorId, RECORD_ID)
      || (args.anchorRevision !== undefined && !positive(args.anchorRevision))
      || (args.direction !== undefined && !DIRECTIONS.includes(args.direction))
      || (args.relation !== undefined && !RELATION_TYPES.includes(args.relation))) return 'invalid_arguments';
    return validateSearchArguments(args);
  }
  if (!matches(args.id, name === 'get_source' ? SOURCE_ID : RELATION_ID)
    || (args.revision !== undefined && !positive(args.revision))) return 'invalid_arguments';
  return null;
}

function coverageFor(items) {
  const available = items.filter((item) => item.available).length;
  return { status: available === items.length ? 'complete' : 'partial', declared: items.length, available };
}

function summary({ id, relationshipRevision, from, to, relation, scope }) {
  return { id, relationshipRevision, from, to, relation, scope };
}

export class RelationshipLibrary {
  #snapshot;
  #notes;
  #key = randomBytes(32);

  constructor(snapshot = null, library = null) {
    this.#snapshot = snapshot === null ? null : validateSnapshot(snapshot, library);
    this.#notes = new Map(library?.records.filter(({ id }) => id !== null)
      .map(({ id, available, recordRevision }) => [id, { id, available, recordRevision }]));
  }

  call(name, args) {
    const envelope = { contractVersion: RELATION_VERSION, asOf: new Date().toISOString() };
    const fail = (code) => ({ ...envelope, status: 'error', error: { code, message: MESSAGES[code] } });
    const invalid = validateArguments(name, args);
    if (invalid) return fail(invalid);
    const snapshot = this.#snapshot;
    if (!snapshot || (args.snapshotId !== undefined && args.snapshotId !== snapshot.snapshotId)) return fail('snapshot_unavailable');
    Object.assign(envelope, {
      snapshotId: snapshot.snapshotId, librarySnapshotId: snapshot.librarySnapshotId, mappingRevision: snapshot.mappingRevision,
      sourceRepository: SOURCE_REPOSITORY, sourceRevision: snapshot.sourceRevision,
      coverage: { relationships: coverageFor(snapshot.relationships), sources: coverageFor(snapshot.sources) },
    });
    const success = (data) => ({ ...envelope, status: 'ok', data });
    if (name === 'search_relationships') {
      const anchor = this.#notes.get(args.anchorId);
      if (!anchor) return fail('not_found');
      if (!anchor.available) return fail('record_unavailable');
      if (args.anchorRevision !== undefined && args.anchorRevision !== anchor.recordRevision) return fail('revision_unavailable');
      const direction = args.direction ?? 'both';
      const attached = snapshot.relationships.filter((item) =>
        item.from?.id === anchor.id || item.to?.id === anchor.id);
      const available = attached.filter((item) => item.available);
      const matches = available.filter((item) =>
        (direction === 'both' || item[direction === 'incoming' ? 'to' : 'from'].id === anchor.id)
        && (args.relation === undefined || args.relation === item.relation));
      matches.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
      const key = identity([snapshot.snapshotId, anchor.id, anchor.recordRevision, direction,
        args.relation ?? null, args.limit ?? BOUNDS.defaultPageSize]);
      const page = paginate(matches, args, this.#key, key);
      if (!page) return fail('invalid_cursor');
      // An unreadable endpoint cannot be ruled out for any anchor.
      const unattributed = snapshot.relationships.some((item) => !item.from || !item.to);
      const anchorCoverage = unattributed || available.length < attached.length ? 'partial'
        : attached.length > 0 ? 'mapped' : 'unmapped';
      return success({
        anchor: { id: anchor.id, recordRevision: anchor.recordRevision },
        anchorCoverage, items: page.items.map(summary), nextCursor: page.nextCursor,
      });
    }
    if (name === 'get_source') {
      const source = snapshot.sources.find(({ id }) => id === args.id);
      if (!source) return fail('not_found');
      if (!source.available) return fail('record_unavailable');
      const { available, ...detail } = source;
      return success({ source: detail });
    }
    const relationship = snapshot.relationships.find(({ id }) => id === args.id);
    if (!relationship) return fail('not_found');
    if (!relationship.available) return fail('record_unavailable');
    if (args.revision !== undefined && args.revision !== relationship.relationshipRevision) return fail('revision_unavailable');
    const basis = relationship.basis.map((entry) => {
      if (!entry.sourceRefId) return entry;
      const source = snapshot.sources.find(({ id }) => id === entry.sourceRefId);
      return { ...entry, sourceAvailability: source?.available ? 'available' : 'unavailable' };
    });
    return success({ relationship: {
      ...summary(relationship), author: AUTHOR, status: 'candidate_interpretation', rationale: relationship.rationale, basis,
    } });
  }
}
