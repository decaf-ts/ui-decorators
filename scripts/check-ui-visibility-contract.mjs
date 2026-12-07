#!/usr/bin/env node
/**
 * ui-decorators side of the UI visibility contract guardrail.
 *
 * Fails when:
 *   - the shipped fixture SHA-256 does not match UI_VISIBILITY_CONTRACT_FIXTURE_HASH;
 *   - `fixture.contractVersion` does not match UI_VISIBILITY_CONTRACT_VERSION;
 *   - the contract-v2 resolution API is missing from the build;
 *   - (consumer mode) the consumer's declared `@decaf-ts/ui-decorators` range
 *     does not accept the package version being released, i.e. the fixture /
 *     contract bump was not paired with a consumer range update.
 *
 * Usage:
 *   node scripts/check-ui-visibility-contract.mjs
 *   node scripts/check-ui-visibility-contract.mjs --consumer ../for-angular
 *   node scripts/check-ui-visibility-contract.mjs --consumer-url \
 *     https://raw.githubusercontent.com/decaf-ts/for-angular/master/package.json \
 *     --require-consumer
 */
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = resolve(HERE, '..');
const CONTRACT_FIXTURE_PATH = 'tests/contract/ui-visibility.contract.json';

function fail(message) {
  console.error(`[ui-contract] ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const args = {
    packageRoot: process.env.UI_DECORATORS_DIR || PACKAGE_ROOT,
    consumer: process.env.UI_CONTRACT_CONSUMER || '',
    consumerUrl: process.env.UI_CONTRACT_CONSUMER_URL || '',
    requireConsumer: false,
    expectedVersion: process.env.UI_VISIBILITY_CONTRACT_EXPECTED_VERSION || '',
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--package-root') args.packageRoot = argv[++i];
    else if (arg === '--consumer') args.consumer = argv[++i];
    else if (arg === '--consumer-url') args.consumerUrl = argv[++i];
    else if (arg === '--require-consumer') args.requireConsumer = true;
    else if (arg === '--expected-version') args.expectedVersion = argv[++i];
    else fail(`unknown argument: ${arg}`);
  }
  args.packageRoot = resolve(args.packageRoot);
  return args;
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function satisfies(version, range) {
  try {
    return require('semver').satisfies(version, range);
  } catch {
    return version === range;
  }
}

async function loadConsumerPackage(args) {
  if (args.consumer) {
    const path = args.consumer.endsWith('.json')
      ? resolve(args.consumer)
      : join(resolve(args.consumer), 'package.json');
    if (!existsSync(path)) fail(`consumer package not found at ${path}`);
    return { source: path, pkg: readJson(path) };
  }
  if (args.consumerUrl) {
    const response = await fetch(args.consumerUrl, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) {
      fail(`could not fetch consumer package (${response.status}) from ${args.consumerUrl}`);
    }
    return { source: args.consumerUrl, pkg: await response.json() };
  }
  const sibling = resolve(args.packageRoot, '..', 'for-angular', 'package.json');
  if (existsSync(sibling)) return { source: sibling, pkg: readJson(sibling) };
  if (args.requireConsumer) {
    fail('consumer check required but no --consumer/--consumer-url and no sibling for-angular was found');
  }
  return null;
}

const args = parseArgs(process.argv.slice(2));
const pkg = readJson(join(args.packageRoot, 'package.json'));
if (pkg.name !== '@decaf-ts/ui-decorators') {
  fail(`${args.packageRoot} is not @decaf-ts/ui-decorators (found ${pkg.name})`);
}
const expectedVersion = args.expectedVersion || pkg.version;
if (pkg.version !== expectedVersion) {
  fail(`package version ${pkg.version} does not match expected ${expectedVersion}`);
}

const indexEntry = join(args.packageRoot, 'lib', 'cjs', 'index.cjs');
const contractEntry = join(args.packageRoot, 'lib', 'cjs', 'ui', 'visibility-contract.cjs');
const buildEntry = existsSync(indexEntry) ? indexEntry : contractEntry;
if (!existsSync(buildEntry)) {
  fail(`missing built contract at ${indexEntry}; run \`npm run build\` first`);
}
const contract = require(buildEntry);

if (contract.UI_VISIBILITY_CONTRACT_VERSION !== 2) {
  fail(`UI_VISIBILITY_CONTRACT_VERSION=${String(contract.UI_VISIBILITY_CONTRACT_VERSION)}, expected 2`);
}
if (contract.UI_VISIBILITY_CONTRACT_FIXTURE_PATH !== CONTRACT_FIXTURE_PATH) {
  fail(
    `UI_VISIBILITY_CONTRACT_FIXTURE_PATH="${String(
      contract.UI_VISIBILITY_CONTRACT_FIXTURE_PATH
    )}", expected "${CONTRACT_FIXTURE_PATH}"`
  );
}
const fixturePath = join(args.packageRoot, CONTRACT_FIXTURE_PATH);
if (!existsSync(fixturePath)) fail(`missing contract fixture at ${fixturePath}`);
const fixtureBytes = readFileSync(fixturePath);
const fixtureHash = createHash('sha256').update(fixtureBytes).digest('hex');
if (fixtureHash !== contract.UI_VISIBILITY_CONTRACT_FIXTURE_HASH) {
  fail(
    `fixture drift: ${fixturePath} hashes to ${fixtureHash}, but the build declares ` +
      `${contract.UI_VISIBILITY_CONTRACT_FIXTURE_HASH}. Bump UI_VISIBILITY_CONTRACT_VERSION ` +
      `and the consumer dependency range together with the fixture.`
  );
}
const fixture = JSON.parse(fixtureBytes.toString('utf8'));
if (fixture.contractVersion !== contract.UI_VISIBILITY_CONTRACT_VERSION) {
  fail(
    `fixture.contractVersion=${fixture.contractVersion} != ` +
      `UI_VISIBILITY_CONTRACT_VERSION=${contract.UI_VISIBILITY_CONTRACT_VERSION}`
  );
}
for (const fn of ['resolveAuthoredHidden', 'resolveVisibilityProps', 'resolveVisibility']) {
  if (typeof contract[fn] !== 'function') fail(`build is missing contract-v2 API ${fn}()`);
}
const shipped = (pkg.files || []).some(
  (entry) => entry === 'tests/contract' || entry === 'tests' || entry.startsWith('tests/')
);
if (!shipped) {
  fail(`package.json "files" must ship "${CONTRACT_FIXTURE_PATH}" so consumers can verify the hash`);
}
console.log(
  `[ui-contract] contract v2 fixture hash/version match (@decaf-ts/ui-decorators@${pkg.version})`
);

const consumer = await loadConsumerPackage(args);
if (!consumer) {
  console.log('[ui-contract] no consumer package available; skipped range check');
} else {
  const range =
    (consumer.pkg.dependencies || {})['@decaf-ts/ui-decorators'] ||
    (consumer.pkg.peerDependencies || {})['@decaf-ts/ui-decorators'];
  if (!range) {
    fail(`${consumer.source} does not declare a @decaf-ts/ui-decorators dependency range`);
  }
  if (!satisfies(pkg.version, range)) {
    fail(
      `${consumer.source} declares "${range}", which does not accept ` +
        `@decaf-ts/ui-decorators@${pkg.version}. Update the consumer range before releasing ` +
        `this contract version.`
    );
  }
  console.log(
    `[ui-contract] consumer ${consumer.pkg.name}@${consumer.pkg.version} range "${range}" accepts ${pkg.version}`
  );
}
