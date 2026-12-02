export {
  AdminGateConfigError,
  loadAdminGateConfig,
  resolveTrustProxyHops,
  type AdminGateConfig,
  type EnvRecord,
} from './config';
export { createCsrfToken, csrfTokensMatch } from './csrf';
export { createAdminGate, type AdminGate, type AdminGateContext } from './middleware';
export { escapeHtml, renderGatePage } from './page';
export {
  classifyApiRequest,
  DEFAULT_NEXT_PATH,
  isAdminPagePath,
  isGatePagePath,
  normalizeRequestPath,
  sanitizeNextPath,
  type ApiClassification,
  type NormalizeResult,
  type NormalizedPath,
} from './paths';
export {
  createScryptHash,
  createScryptHashSync,
  parseScryptHash,
  verifyGateCode,
  type ScryptHash,
  type ScryptParameters,
} from './password';
export { GATE_TOKEN_VERSION, signGateToken, verifyGateToken } from './token';
