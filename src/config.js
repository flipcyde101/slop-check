// Reads the optional .slopcheckrc.json and decides which files and rules are used.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RULES } from './rules.js';

const CONFIG_FILE = '.slopcheckrc.json';

const KNOWN_KEYS = ['rules', 'ignore', 'maxScore'];
// Allowed so a config can point at a JSON schema if the project adds one later.
const ALLOWED_KEYS = ['$schema'];

export const DEFAULT_IGNORE = [
  '**/node_modules/**',
  '**/vendor/**',
  '**/dist/**',
  '**/build/**',
  '**/out/**',
  '**/coverage/**',
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  '*.lock',
  '*.min.js',
  '*.map',
  '*.snap',
  '*.gen.*',
  '*.generated.*',
  // Generated and committed by the toolchain, so their lines are not a change anyone wrote (#40).
  '*.pb.go',
  '*_pb2.py',
  '*_pb2_grpc.py',
  '*.g.dart',
  '*.freezed.dart',
  '*.pb.dart',
  '*.pbenum.dart',
  '*.pbgrpc.dart',
  '*.pbjson.dart',
];

function globToRegExp(pattern) {
  let source = '';
  let i = 0;
  while (i < pattern.length) {
    if (pattern.startsWith('**/', i)) {
      source += '(?:.*/)?';
      i += 3;
    } else if (pattern.startsWith('**', i)) {
      source += '.*';
      i += 2;
    } else if (pattern[i] === '*') {
      source += '[^/]*';
      i += 1;
    } else if (pattern[i] === '?') {
      source += '[^/]';
      i += 1;
    } else {
      source += pattern[i].replace(/[.+^${}()|[\]\\]/g, '\\$&');
      i += 1;
    }
  }
  return new RegExp(`^${source}$`);
}

export function matchGlob(pattern, path) {
  let normalizedPattern = pattern.replace(/^\.?\//, '');

  // A trailing slash means the entire folder should be ignored.
  if (normalizedPattern.endsWith('/')) {
    normalizedPattern += '**';
  }

  // A plain name should match both files and folders at any depth.
  if (!normalizedPattern.includes('/')) {
    const filePattern = `**/${normalizedPattern}`;
    const matchesFile = globToRegExp(filePattern).test(path);

    const isPlainName = !/[*?]/.test(normalizedPattern);
    const matchesFolder = isPlainName
      && globToRegExp(`${filePattern}/**`).test(path);

    return matchesFile || matchesFolder;
  }

  return globToRegExp(normalizedPattern).test(path);
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Number of single-character edits between two short strings.
function editDistance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }
  return previous[b.length];
}

// The known key a mistyped key most likely meant, or null if none is close.
function suggestKey(key) {
  const lower = key.toLowerCase();
  let best = null;
  let bestDistance = 3;
  for (const known of KNOWN_KEYS) {
    const distance = editDistance(lower, known.toLowerCase());
    if (distance < bestDistance) {
      best = known;
      bestDistance = distance;
    }
  }
  return best;
}

export function loadConfig(rootDir) {
  const config = { rules: {}, ignore: [], maxScore: null, warnings: [], errors: [] };
  const path = join(rootDir, CONFIG_FILE);
  if (!existsSync(path)) {
    return config;
  }

  let raw;
  try {
    const content = readFileSync(path, 'utf8');
    raw = JSON.parse(content.replace(/^\uFEFF/, ''));
  } catch (error) {
    config.errors.push(`could not read ${CONFIG_FILE}: ${error.message}`);
    return config;
  }

  if (!isPlainObject(raw)) {
    config.errors.push(`${CONFIG_FILE} must hold a JSON object`);
    return config;
  }
  for (const key of Object.keys(raw)) {
    if (!KNOWN_KEYS.includes(key) && !ALLOWED_KEYS.includes(key)) {
      const suggestion = suggestKey(key);
      const hint = suggestion ? `. Did you mean "${suggestion}"?` : '';
      config.warnings.push(`unknown key "${key}" in ${CONFIG_FILE}${hint}`);
    }
  }
  if (raw.rules !== undefined && !isPlainObject(raw.rules)) {
    config.warnings.push(`"rules" in ${CONFIG_FILE} must be an object such as { "em-dash": "on" }`);
    raw.rules = {};
  }

  const knownIds = RULES.map((rule) => rule.id);
  for (const [id, value] of Object.entries(raw.rules || {})) {
    if (!knownIds.includes(id)) {
      config.warnings.push(`unknown rule "${id}" in ${CONFIG_FILE}`);
    } else if (value !== 'on' && value !== 'off') {
      config.warnings.push(`rule "${id}" in ${CONFIG_FILE} must be "on" or "off"`);
    } else {
      config.rules[id] = value;
    }
  }

  if (raw.ignore !== undefined) {
    const isList = Array.isArray(raw.ignore) && raw.ignore.every((item) => typeof item === 'string');
    if (isList) {
      config.ignore = raw.ignore;
    } else {
      config.warnings.push(`"ignore" in ${CONFIG_FILE} must be a list of patterns`);
    }
  }

  if (raw.maxScore !== undefined) {
    if (Number.isInteger(raw.maxScore) && raw.maxScore >= 0 && raw.maxScore <= 100) {
      config.maxScore = raw.maxScore;
    } else {
      config.errors.push(`"maxScore" in ${CONFIG_FILE} must be a whole number from 0 to 100`);
    }
  }

  return config;
}

export function enabledRules(config) {
  const enabled = new Set();
  for (const rule of RULES) {
    const setting = config.rules[rule.id];
    if (setting === 'on' || (setting === undefined && rule.defaultOn)) {
      enabled.add(rule.id);
    }
  }
  return enabled;
}

export function isIgnored(path, config) {
  for (const pattern of [...DEFAULT_IGNORE, ...config.ignore]) {
    if (matchGlob(pattern, path)) {
      return true;
    }
  }
  return false;
}
