/**
 * @description Versioned UI visibility contract shared by Decaf UI packages.
 * @summary Contract v2 replaces the ambiguous `props.hidden` union on the
 * consumer path with one authoritative boolean at `props.visibility.hidden`,
 * resolved once by the rendering engine. `props.hidden` and `props.hideSatisfied`
 * remain only as deprecated authored metadata / transitional mirrors and are
 * never read by a UI consumer. See the package changelog for the deprecation
 * path and contract v3 removal.
 * @module ui/visibility-contract
 * @memberOf module:ui-decorators
 */

/**
 * @description Version of the UI visibility contract emitted by this package.
 * @summary Bumped whenever the shape or semantics of `props.visibility`
 * change. `for-angular` imports this value and fails its contract parity check
 * on a mismatch.
 * @type {number}
 * @const UI_VISIBILITY_CONTRACT_VERSION
 * @memberOf module:ui-decorators
 */
export const UI_VISIBILITY_CONTRACT_VERSION = 2;

/**
 * @description Repository-relative path of the shared visibility contract
 * fixture consumed by every UI package's contract test.
 * @summary The fixture is the single source of expected `visibility.hidden`
 * and `renderSatisfied` outcomes per scenario and render context. Consumers
 * must verify the loaded fixture's hash against
 * {@link UI_VISIBILITY_CONTRACT_FIXTURE_HASH}.
 * @type {string}
 * @const UI_VISIBILITY_CONTRACT_FIXTURE_PATH
 * @memberOf module:ui-decorators
 */
export const UI_VISIBILITY_CONTRACT_FIXTURE_PATH =
  "tests/contract/ui-visibility.contract.json";

/**
 * @description SHA-256 hash of the shared visibility contract fixture file.
 * @summary The drift gate: changing the fixture without updating this hash (and
 * bumping {@link UI_VISIBILITY_CONTRACT_VERSION} when semantics change) fails
 * the contract test in both packages. Compute with
 * `sha256sum tests/contract/ui-visibility.contract.json`.
 * @type {string}
 * @const UI_VISIBILITY_CONTRACT_FIXTURE_HASH
 * @memberOf module:ui-decorators
 */
export const UI_VISIBILITY_CONTRACT_FIXTURE_HASH =
  "bef0e841da35458304d10e079337d0846874ef480c5bc6e7a9d0290fdc10b806";
