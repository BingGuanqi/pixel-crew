const groups = ["scripts", "dependencies", "devDependencies"];

// The server keeps fingerprints. The offline viewer compares values in memory.
export function declarations(pkg, transform = (value) => value) {
  if (!pkg || typeof pkg !== "object" || Array.isArray(pkg)) throw Error();
  const fields = {};
  for (const key of groups) {
    const source = pkg[key] === undefined ? {} : pkg[key];
    if (!source || typeof source !== "object" || Array.isArray(source))
      throw Error();
    fields[key] = Object.entries(source).map(([name, value]) => {
      if (typeof value !== "string") throw Error();
      return [name, transform(value)];
    });
  }
  return fields;
}

export function compareFields(previous, current) {
  const changes = { added: [], changed: [], removed: [] };
  for (const key of groups) {
    const before = new Map(previous[key]);
    const after = new Map(current[key]);
    for (const [name, value] of after) {
      if (!before.has(name)) changes.added.push([key, name]);
      else if (before.get(name) !== value) changes.changed.push([key, name]);
    }
    for (const name of before.keys())
      if (!after.has(name)) changes.removed.push([key, name]);
  }
  return changes;
}
