import { randomBytes } from 'node:crypto';
import {
  BOUNDS, SOURCE_REPOSITORY, freeze, identity, isObject, positive, searchPage, sha256, text,
  validateCommonArguments, validateSearchArguments,
} from './library.mjs';

export const PRACTICE_VERSION = 'itf.practice/0.1-draft';
export const PRACTICE_ID_PATTERN = '^practice:tangle:[a-z0-9]+(?:-[a-z0-9]+)*$(?![\\s\\S])';
export const PRACTICE_TOOLS = ['search_practices', 'get_practice'];
const ID = new RegExp(PRACTICE_ID_PATTERN);
const gitHash = (value) => typeof value === 'string' && /^[a-f0-9]{40}$(?![\s\S])/.test(value);
const SHA256 = /^[a-f0-9]{64}$(?![\s\S])/;
const isoDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$(?![\s\S])/.test(value);
const FORMAT = 'itf.practice.snapshot/1';
const TANGLE = 'https://github.com/antlerboy/the-necessary-tangle';
const PATTERN_PATH = 'references/library/patterns/rehearse-transfer-and-claim.md';
const PATTERN_ANCHOR = 'source-basis-and-relationship-to-the-collection';
const MESSAGES = {
  invalid_arguments: 'Use the documented arguments, types and bounds.',
  unsupported_version: `Only ${PRACTICE_VERSION} is supported.`,
  snapshot_unavailable: 'The requested practice snapshot is not available.',
  not_found: 'This practice ID is not declared in the selected snapshot.',
  record_unavailable: 'This declared practice cannot be served from the selected snapshot.',
  revision_unavailable: 'This practice revision is not available in the selected snapshot.',
  invalid_cursor: 'Use an issued cursor with the same snapshot, normalised query and limit.',
};
export const PRACTICE_ERRORS = Object.keys(MESSAGES);

const validId = (value) => text(value, BOUNDS.recordIdCharacters) && ID.test(value);
const slugOf = (id) => id.slice('practice:tangle:'.length);
const validHeader = (value) => isObject(value) && text(value.mappingRevision)
  && gitHash(value.sourceCommit) && isoDate(value.publishedOn) && isoDate(value.inspectedOn)
  && gitHash(value.patternCommit);
const validMetadata = (record) => isObject(record) && validId(record.id)
  && positive(record.recordRevision) && text(record.title, 240) && text(record.purpose, 1200)
  && gitHash(record.blob) && text(record.scope, 1200) && text(record.rationale, 1200);

function validMarkdown(markdown, hash) {
  return text(markdown) && Buffer.byteLength(markdown) <= BOUNDS.maxDocumentBytes
    && SHA256.test(hash) && sha256(markdown) === hash;
}

export function createPracticeSnapshot(sourceRevision, mapping, readMarkdown) {
  if (!validHeader(mapping) || !Array.isArray(mapping.records) || !mapping.records.length) {
    throw new Error('Invalid committed practice mapping.');
  }
  const ids = mapping.records.map((record) => record?.id);
  if (!ids.every(validId) || new Set(ids).size !== ids.length) throw new Error('Invalid declared practice IDs.');
  const records = mapping.records.map((record) => {
    const { id, recordRevision, title, purpose, blob, scope, rationale, tasksSha256, answersSha256 } = record;
    const details = { id, recordRevision, title, purpose, blob, scope, rationale };
    if (validMetadata(details)) {
      const slug = slugOf(id);
      const tasksMarkdown = readMarkdown(`mcp/practice-content/${slug}-tasks.md`);
      const answersMarkdown = readMarkdown(`mcp/practice-content/${slug}-answers.md`);
      if (validMarkdown(tasksMarkdown, tasksSha256) && validMarkdown(answersMarkdown, answersSha256)) {
        return { ...details, available: true, tasksMarkdown, tasksSha256, answersMarkdown, answersSha256 };
      }
    }
    return { id, available: false };
  });
  const { mappingRevision, sourceCommit, publishedOn, inspectedOn, patternCommit } = mapping;
  const snapshot = { format: FORMAT, sourceRevision, mappingRevision, sourceCommit, publishedOn, inspectedOn, patternCommit, records };
  return freeze({ ...snapshot, snapshotId: identity(snapshot) });
}

function validateSnapshot(input, sourceRevision) {
  const { snapshotId, ...snapshot } = structuredClone(input);
  if (snapshot.format !== FORMAT || snapshot.sourceRevision !== sourceRevision
    || !validHeader(snapshot) || !Array.isArray(snapshot.records) || !snapshot.records.length
    || snapshotId !== identity(snapshot)) throw new Error('Invalid prepared practice snapshot.');
  const ids = snapshot.records.map((record) => record?.id);
  if (!ids.every(validId) || new Set(ids).size !== ids.length) throw new Error('Invalid prepared practice IDs.');
  for (const record of snapshot.records) {
    if (record.available === false && Object.keys(record).length === 2) continue;
    if (record.available !== true || !validMetadata(record)
      || !validMarkdown(record.tasksMarkdown, record.tasksSha256)
      || !validMarkdown(record.answersMarkdown, record.answersSha256)) throw new Error('Invalid prepared practice record.');
  }
  return freeze({ ...snapshot, snapshotId });
}

function summary(record, snapshot) {
  const { id, recordRevision, title, purpose } = record;
  const slug = slugOf(id);
  return { id, kind: 'practice', recordRevision, title, purpose, source: {
    workTitle: 'The Necessary Tangle', curator: 'Benjamin P Taylor', commit: snapshot.sourceCommit,
    canonicalUrl: `https://transduction.systems/systems-thinking/practice/${slug}/`,
  } };
}

function detail(record, snapshot) {
  const item = summary(record, snapshot);
  const slug = slugOf(record.id);
  const path = `docs/systems-thinking/practice/${slug}/index.html`;
  const tangleTree = `${TANGLE}/blob/${snapshot.sourceCommit}`;
  const pattern = {
    id: 'P003', recordRevision: 1, sourceCommit: snapshot.patternCommit,
    documentUrl: `${SOURCE_REPOSITORY}/blob/${snapshot.patternCommit}/${PATTERN_PATH}#${PATTERN_ANCHOR}`,
  };
  return {
    ...item, source: {
      ...item.source, slug, repository: TANGLE, path, blob: record.blob, pinnedUrl: `${tangleTree}/${path}`,
      resourceNotesUrl: `${tangleTree}/${path}#sources`, publishedOn: snapshot.publishedOn, inspectedOn: snapshot.inspectedOn,
    },
    rights: {
      licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      sourceRightsUrl: `${tangleTree}/RIGHTS.md`, sourceLicenceUrl: `${tangleTree}/LICENSE-CONTENT.md`,
      changes: 'Impact to Funding converted the original HTML to Markdown and separated tasks and answers. Browser controls and external resource listings were omitted. The conversion is CC BY-SA 4.0; linked resources retain their own terms.',
    },
    limitations: [
      record.scope,
      'Alpha teaching material without independent specialist pedagogical review. The exercises do not establish professional competence or accreditation.',
    ],
    tasksMarkdown: record.tasksMarkdown, tasksSha256: record.tasksSha256,
    answersMarkdown: record.answersMarkdown, answersSha256: record.answersSha256,
    relationship: {
      type: 'inspired_by', author: 'Impact to Funding', rationale: record.rationale,
      from: pattern,
      to: { id: item.id, recordRevision: item.recordRevision, sourceCommit: snapshot.sourceCommit, blob: record.blob },
    },
  };
}

export class PracticeLibrary {
  #snapshot;
  #key = randomBytes(32);

  constructor(snapshot = null, sourceRevision = null) {
    this.#snapshot = snapshot === null ? null : validateSnapshot(snapshot, sourceRevision);
  }

  call(name, args) {
    const envelope = { contractVersion: PRACTICE_VERSION, asOf: new Date().toISOString() };
    const fail = (code) => ({ ...envelope, status: 'error', error: { code, message: MESSAGES[code] } });
    const search = name === 'search_practices';
    const fields = search ? ['query', 'limit', 'cursor', 'snapshotId'] : ['id', 'revision', 'snapshotId'];
    const invalid = validateCommonArguments(args, fields, PRACTICE_VERSION);
    if (invalid) return fail(invalid);
    if (search) {
      const invalidSearch = validateSearchArguments(args);
      if (invalidSearch) return fail(invalidSearch);
    } else if (!validId(args.id) || (Object.hasOwn(args, 'revision') && !positive(args.revision))) {
      return fail('invalid_arguments');
    }
    const snapshot = this.#snapshot;
    if (!snapshot || (args.snapshotId !== undefined && args.snapshotId !== snapshot.snapshotId)) return fail('snapshot_unavailable');
    envelope.snapshotId = snapshot.snapshotId;
    const available = snapshot.records.filter((record) => record.available);
    const unavailable = snapshot.records.length - available.length;
    const coverage = {
      status: unavailable ? 'partial' : 'complete', declaredRecords: snapshot.records.length,
      availableRecords: available.length, unavailableRecords: unavailable,
      limitations: ['Coverage describes this selected exercise batch, not the whole source pack.'],
    };
    const success = (data) => ({
      ...envelope, status: 'ok', sourceRepository: SOURCE_REPOSITORY, sourceRevision: snapshot.sourceRevision,
      mappingRevision: snapshot.mappingRevision, coverage, data,
    });
    if (search) {
      const page = searchPage(available, args, snapshot.snapshotId, this.#key, (record) =>
        `${record.title}\n${record.purpose}\n${slugOf(record.id)}\nThe Necessary Tangle\n${record.tasksMarkdown}`);
      if (!page) return fail('invalid_cursor');
      return success({ items: page.items.map((record) => summary(record, snapshot)), nextCursor: page.nextCursor });
    }
    const record = snapshot.records.find((candidate) => candidate.id === args.id);
    if (!record) return fail('not_found');
    if (!record.available) return fail('record_unavailable');
    if (args.revision !== undefined && args.revision !== record.recordRevision) return fail('revision_unavailable');
    return success({ record: detail(record, snapshot) });
  }
}
