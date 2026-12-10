// Finds the comment part of one line of code, without understanding the language.
// A marker counts only outside quotes and at the line start or after whitespace,
// so "https://x.io" and color: "#fff" are not comments.

const MARKERS = { slash: '//', hash: '#', dash: '--' };

// A line inside a /* ... */ block starts with `*` and then a space, another `*`, the `/`
// that closes it, or nothing. A `*` glued to a name or a paren is code: a pointer write
// such as `*out = 0` (#34).
export const BLOCK_LINE_STAR = /^\*(?:[\s*/]|$)/;
const QUOTES = ['"', "'", '`'];
const REGEX_PREFIX_KEYWORDS = new Set([
  'return',
  'throw',
  'case',
  'typeof',
  'void',
  'delete',
  'yield',
  'await',
  'instanceof',
  'in',
  'of',
]);

function cleanBlockComment(text) {
  return text.replace(/^\/\*+/, '').replace(/^\*+/, '').replace(/\*\/\s*$/, '').trim();
}

function isRegexStart(text, index) {
  let previous = index - 1;

  while (previous >= 0 && /\s/.test(text[previous])) {
    previous -= 1;
  }

  if (previous < 0) {
    return true;
  }

  const previousTwo = text.slice(
    Math.max(0, previous - 1),
    previous + 1
  );

  if (['&&', '||', '=>'].includes(previousTwo)) {
    return true;
  }

  if (['=', '(', ',', ':', '[', '!', '?', ';', '{'].includes(text[previous])) {
    return true;
  }

  const previousWord = text
    .slice(0, previous + 1)
    .match(/[A-Za-z_$][\w$]*$/)?.[0];

  if (!REGEX_PREFIX_KEYWORDS.has(previousWord)) {
    return false;
  }

  const beforeWord = previous - previousWord.length;

  return beforeWord < 0 || !/[\w$.]/.test(text[beforeWord]);
}

function skipRegexLiteral(text, start) {
  let inCharacterClass = false;

  for (let i = start + 1; i < text.length; i += 1) {
    const char = text[i];

    if (char === '\\') {
      i += 1;
      continue;
    }

    if (char === '[') {
      inCharacterClass = true;
      continue;
    }

    if (char === ']') {
      inCharacterClass = false;
      continue;
    }

    if (char === '/' && !inCharacterClass) {
      return i;
    }
  }

  return -1;
}

// A Rust lifetime such as 'a or 'static has no closing quote, so it is not
// the start of a character literal. A character literal such as 'a' or '/'
// does close, and still hides any marker inside it.
function isRustLifetime(text, index) {
  const match = /^'[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(index));
  return match !== null && text[index + match[0].length] !== "'";
}

function findInlineMarker(text, marker, extension = '') {
  let quote = null;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (quote) {
      if (char === '\\') {
        i += 1;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }

    if (QUOTES.includes(char)) {
      if (char === "'" && extension === 'rs' && isRustLifetime(text, i)) {
        continue;
      }
      quote = char;
      continue;
    }

    const startsHere = text.startsWith(marker, i);
    const afterSpace = i === 0 || text[i - 1] === ' ' || text[i - 1] === '\t';

    if (startsHere && afterSpace) {
      return i;
    }

    if (marker === '//' && char === '/' && isRegexStart(text, i)) {
      const regexEnd = skipRegexLiteral(text, i);

      if (regexEnd !== -1) {
        i = regexEnd;
      }
    }
  }

  return -1;
}

export function getComment(text, style, extension = '') {
  const trimmed = text.trimStart();

  if (style === 'slash') {
    const endTrimmed = trimmed.trimEnd();
    if (endTrimmed.startsWith('{/*') && endTrimmed.endsWith('*/}')) {
      return cleanBlockComment(endTrimmed.slice(1, -1).trim());
    }
    if (trimmed.startsWith('/*') || BLOCK_LINE_STAR.test(trimmed)) {
      return cleanBlockComment(trimmed);
    }
  }
  if (style === 'hash' && trimmed.startsWith('#!')) {
    return null;
  }

  const marker = MARKERS[style];
  const index = findInlineMarker(trimmed, marker, extension);
  if (index === -1) {
    return null;
  }
  return trimmed.slice(index + marker.length).replace(/^[/#-]+/, '').trim();
}
