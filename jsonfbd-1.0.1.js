/*!
  * JSONFBD v1.0.1 (https://jsonfbd.com/)
  * Copyright 2026-2036 Imagene Technologies Pvt. Ltd.
  * Licensed under MIT

*/

/* JSONFBD codec. Use JSONFBD in a browser or require('./jsonfbd-1.0.1.js') in Node.js. */
(function (root, createCodec) {
  'use strict';

  const codec = createCodec();
  if (typeof module === 'object' && module.exports) {
    module.exports = codec;
  }
  else {
    root.JSONFBD = codec;
    if (typeof window !== 'undefined') {
      window.parseJSONFBD = codec.parseJSONFBD;
      window.stringifyJSONFBD = codec.stringifyJSONFBD;
    }
    else {
      root.parseJSONFBD = codec.parseJSONFBD;
      root.stringifyJSONFBD = codec.stringifyJSONFBD;
    }
    
  }
})(globalThis, function () {
  'use strict';

  function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  // Decode the JSONFBD envelope into ordinary JavaScript objects and arrays.
  function parseJSONFBD(source) {
    const document = JSON.parse(source.replace(/^\uFEFF/, ''));
    if (!isObject(document) || document.JSONFBD !== 'root' ||
        !Array.isArray(document.Def) || !Array.isArray(document.Data)) {
      throw new SyntaxError('Expected JSONFBD: "root", a Def array, and a Data array.');
    }

    const aliasPattern = /^k[0-9]+$/;
    const globalNames = new Map();

    function readDefinition(definition, parent) {
      const nameKey = parent === null ? 'jsonfbd-root' : 'jsonfbd-def';
      if (!isObject(definition) || typeof definition[nameKey] !== 'string' ||
          definition['parent-def'] !== parent || !isObject(definition.ks)) {
        throw new SyntaxError(`Invalid definition under ${parent ?? 'Def'}.`);
      }
      const name = definition[nameKey];
      const aliases = new Map();
      const children = new Map();

      for (const [field, entry] of Object.entries(definition.ks)) {
        if (field === 'jsonfbd-tree' && typeof entry !== 'string') {
          for (const child of Array.isArray(entry) ? entry : [entry]) {
            const schema = readDefinition(child, name);
            if (children.has(schema.name)) {
              throw new SyntaxError(`Duplicate child definition ${schema.name} under ${name}.`);
            }
            children.set(schema.name, schema);
          }
          continue;
        }
        if (typeof entry !== 'string' || !aliasPattern.test(entry) || aliases.has(entry)) {
          throw new SyntaxError(`Invalid or duplicate alias for ${name}.${field}.`);
        }
        aliases.set(entry, field);
        if (!globalNames.has(entry)) globalNames.set(entry, new Set());
        globalNames.get(entry).add(field);
      }
      return {name, aliases, children};
    }

    const root = {aliases: new Map(), children: new Map()};
    for (const definition of document.Def) {
      const schema = readDefinition(definition, null);
      if (root.children.has(schema.name)) {
        throw new SyntaxError(`Duplicate root definition ${schema.name}.`);
      }
      root.children.set(schema.name, schema);
    }

    function decode(value, schema, path) {
      if (Array.isArray(value)) {
        return value.map((item, index) => decode(item, schema, `${path}[${index}]`));
      }
      if (!isObject(value)) return value;

      const fields = new Map();
      for (const [key, item] of Object.entries(value)) {
        let name = key;
        if (schema?.aliases.has(key)) {
          name = schema.aliases.get(key);
        }
        else if (!schema?.children.has(key) && aliasPattern.test(key)) {
          // Some records reuse an alias declared in a different definition.
          const candidates = globalNames.get(key);
          if (candidates?.size !== 1) {
            const reason = candidates ? 'Ambiguous' : 'Unknown';
            throw new SyntaxError(`${reason} alias ${key} at ${path}.`);
          }
          name = candidates.values().next().value;
        }

        if (fields.has(name)) {
          throw new SyntaxError(`Multiple keys resolve to ${name} at ${path}.`);
        }
        fields.set(name, decode(item, schema?.children.get(name), `${path}.${name}`));
      }
      return Object.fromEntries(fields);
    }

    const records = decode(document.Data, root, 'Data');
    return records.length === 1 ? records[0] : records;
  }

  // Convert ordinary JSON text into a compact JSONFBD document.
  function stringifyJSONFBD(source) {
    const value = JSON.parse(source.replace(/^\uFEFF/, ''), (_key, item, context) => {
      if (typeof item !== 'number') return item;
      if (context?.source && typeof JSON.rawJSON === 'function') {
        return JSON.rawJSON(context.source);
      }
      if (!Number.isFinite(item) || (Number.isInteger(item) && !Number.isSafeInteger(item))) {
        throw new RangeError('This browser cannot export this number without losing precision.');
      }
      return item;
    });

    let nextAlias = 1;
    const roots = new Map();
    const makeSchema = () => ({aliases: new Map(), children: new Map()});
    const isRecord = item => isObject(item) && !JSON.isRawJSON?.(item);
    const isContainer = item => Array.isArray(item) || isRecord(item);

    function schemaFor(schemas, key) {
      if (!schemas.has(key)) schemas.set(key, makeSchema());
      return schemas.get(key);
    }

    function encode(item, schema) {
      if (Array.isArray(item)) return item.map(entry => encode(entry, schema));
      if (!isRecord(item)) return item;

      return Object.fromEntries(Object.entries(item).map(([key, field]) => {
        let alias = key;
        // This field name also serves as the child-definition marker in ks.
        if (key !== 'jsonfbd-tree') {
          if (!schema.aliases.has(key)) schema.aliases.set(key, `k${nextAlias++}`);
          alias = schema.aliases.get(key);
        }
        const encoded = isContainer(field) ? encode(field, schemaFor(schema.children, key)) : field;
        return [alias, encoded];
      }));
    }

    function definition(name, schema, parent = null) {
      const ks = Object.fromEntries(schema.aliases);
      const children = [...schema.children].map(([key, child]) => definition(key, child, name));
      if (children.length) ks['jsonfbd-tree'] = children.length === 1 ? children[0] : children;
      return {
        [parent === null ? 'jsonfbd-root' : 'jsonfbd-def']: name,
        'parent-def': parent,
        ks
      };
    }

    let data = value;
    if (isRecord(value)) {
      data = Object.fromEntries(Object.entries(value).map(([key, field]) => {
        if (isContainer(field) || /^k[0-9]+$/.test(key)) {
          return [key, encode(field, schemaFor(roots, key))];
        }
        return [key, field];
      }));
    }
    else if (Array.isArray(value)) {
      // A single Data entry preserves the array as the original top-level value.
      // Its unique aliases can be resolved from Def without a named data field.
      data = encode(value, schemaFor(roots, '$'));
    }

    return JSON.stringify({
      JSONFBD: 'root',
      Def: [...roots].map(([name, schema]) => definition(name, schema)),
      Data: [data]
    });
  }

  return {parseJSONFBD, stringifyJSONFBD};
});
