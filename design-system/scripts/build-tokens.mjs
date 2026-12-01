// Generates styles/tokens.css from tokens/tokens.json (single source of truth).
// Usage: npm run build:tokens
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = JSON.parse(readFileSync(join(root, 'tokens/tokens.json'), 'utf8'));

const vars = [];
const typeStyles = [];

function flatten(node, path) {
  for (const [key, value] of Object.entries(node)) {
    const name = [...path, key];
    if (value !== null && typeof value === 'object') {
      if (path[0] === 'type' && 'size' in value) {
        typeStyles.push(name.slice(1).join('-'));
        for (const prop of ['size', 'line', 'weight', 'tracking']) {
          vars.push([`--type-${name.slice(1).join('-')}-${prop}`, value[prop]]);
        }
      } else {
        flatten(value, name);
      }
    } else {
      vars.push([`--${name.join('-')}`, String(value)]);
    }
  }
}
flatten(tokens, []);

const rootBlock = vars.map(([k, v]) => `  ${k}: ${v};`).join('\n');

const typeClasses = typeStyles
  .map((s) => `.ds-type-${s} {
  font-size: var(--type-${s}-size);
  line-height: var(--type-${s}-line);
  font-weight: var(--type-${s}-weight);
  letter-spacing: var(--type-${s}-tracking);
}`)
  .join('\n\n');

const css = `/* ==========================================================================
   Tallo Design System — Tokens
   GENERATED FROM tokens/tokens.json by scripts/build-tokens.mjs. Do not edit by hand.
   ========================================================================== */

:root {
${rootBlock}
}

/* Typography styles (apply with class="ds-type-<name>") */
${typeClasses}

/* Tabular numerals for all financial figures */
.ds-tabular {
  font-variant-numeric: tabular-nums lining-nums;
  font-feature-settings: var(--type-features-numeric);
}
`;

writeFileSync(join(root, 'styles/tokens.css'), css);
console.log(`tokens.css written: ${vars.length} variables, ${typeStyles.length} type styles`);
