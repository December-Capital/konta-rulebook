/**
 * Validates every fiscal return in returns/ against schemas/return.schema.json, then what a JSON
 * Schema cannot say: every citation's source exists, a box code appears once and the boxes are in
 * the form's order, every printed row names boxes the return has and every box is on a row, a
 * formula names boxes the return has and nothing depends on itself, the formula the form prints
 * under a box says what its fill computes, a box that adds reverse-charge figures cites the
 * instruction's sentence for them and names a case vat/md-reverse-charge.json has, no two boxes
 * share an element of the electronic file,
 * an annex totals columns it has, its deadline is in the calendar, and an approved return carries
 * nothing unverified. Called from tools/validate.mjs.
 */

import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";

// A box's code is its number on the form: 13 comes before 13.1, which comes before 14.
const order = (code) => code.split(".").map(Number);
const before = (a, b) => {
  const [x, y] = [order(a), order(b)];
  return x[0] < y[0] || (x[0] === y[0] && (x[1] ?? -1) < (y[1] ?? -1));
};

// "(20-13-24)" as the form prints it: what is added and what is taken away.
function printed(formula) {
  const terms = [...formula.replace(/[()\s]/g, "").matchAll(/([+-]?)([0-9]+(?:\.[0-9]+)?)/g)];
  return {
    sum: terms.filter((t) => t[1] !== "-").map((t) => t[2]).sort(),
    minus: terms.filter((t) => t[1] === "-").map((t) => t[2]).sort(),
  };
}

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

export async function validateReturns({ root, ajv, fail, warn, cases = [] }) {
  const dir = join(root, "returns");
  const schema = JSON.parse(await readFile(join(root, "schemas", "return.schema.json"), "utf8"));
  delete schema.$schema;
  const validate = ajv.compile(schema);

  let names = [];
  try {
    names = (await readdir(dir)).filter((n) => n.endsWith(".json")).sort();
  } catch {
    return [];
  }

  let deadlines = [];
  try {
    deadlines = JSON.parse(await readFile(join(root, "calendar", "md-deadlines.json"), "utf8")).deadlines.map((d) => d.id);
  } catch {
    deadlines = [];
  }

  const summary = [];
  const seen = [];

  for (const name of names) {
    const file = join(dir, name);
    const shown = relative(root, file);
    let parsed;

    try {
      parsed = JSON.parse(await readFile(file, "utf8"));
    } catch (error) {
      fail(shown, `not valid JSON: ${error.message}`);
      continue;
    }

    const { $schema, ...form } = parsed;

    if (!validate(form)) {
      for (const error of validate.errors ?? []) fail(shown, `${error.instancePath || "/"} ${error.message}`);
      continue;
    }

    if (`${form.id}.json` !== name) fail(shown, `is named for another id than ${form.id}.`);

    const { sources, status, boxes } = form;
    const citations = [
      form.period.source,
      form.amounts.source,
      form.electronic?.source,
      ...form.header.map((h) => h.source),
      ...boxes.map((b) => b.source),
      ...boxes.map((b) => b.plusSource),
      ...form.annexes.flatMap((a) => [a.source, a.requiredSource]),
    ].filter(Boolean);

    for (const cite of citations) {
      if (!sources[cite.sourceIndex]) fail(shown, `cites source ${cite.sourceIndex}, which the return does not list.`);
    }

    const codes = boxes.map((b) => b.code);
    const twice = codes.find((code, i) => codes.indexOf(code) !== i);
    if (twice) fail(shown, `box ${twice} appears twice.`);
    if (!codes.every((code, i) => i === 0 || before(codes[i - 1], code))) fail(shown, "boxes are not in the form's order.");

    const headers = form.header.map((h) => h.id);
    const headerTwice = headers.find((id, i) => headers.indexOf(id) !== i);
    if (headerTwice) fail(shown, `header field ${headerTwice} appears twice.`);

    // Every box is printed once, and a row prints only boxes the return has.
    const onRows = form.rows.flatMap((r) => [r.value, r.vat].filter(Boolean));
    for (const code of onRows) if (!codes.includes(code)) fail(shown, `a row prints box ${code}, which the return does not have.`);
    for (const code of codes) {
      const times = onRows.filter((c) => c === code).length;
      if (times !== 1) fail(shown, `box ${code} is printed on ${times} rows, not one.`);
    }

    // Formulas: boxes that exist, and nothing that needs itself.
    const needs = new Map(boxes.map((b) => [b.code, [...(b.fill.sum ?? []), ...(b.fill.minus ?? [])]]));
    for (const box of boxes) {
      for (const code of [...needs.get(box.code), ...(box.fill.previous ?? [])]) {
        if (!codes.includes(code)) fail(shown, `box ${box.code} is filled from box ${code}, which the return does not have.`);
      }

      if (box.formula) {
        if (!box.fill.sum) {
          fail(shown, `box ${box.code} prints a formula ${box.formula} and is not filled by one.`);
        } else {
          const want = printed(box.formula);
          const has = { sum: [...box.fill.sum].sort(), minus: [...(box.fill.minus ?? [])].sort() };
          if (!same(want.sum, has.sum) || !same(want.minus, has.minus)) {
            fail(shown, `box ${box.code} prints ${box.formula} and its fill computes something else.`);
          }
        }
      }
    }

    // Reverse-charge figures: a sentence of the instruction behind them, a case the rulebook has,
    // and no case placed in a return whose periods end before the case starts.
    for (const box of boxes) {
      const plus = box.fill.plus ?? [];
      if (plus.length > 0 && !box.plusSource) fail(shown, `box ${box.code} adds reverse-charge figures and cites nothing for them.`);
      if (plus.length === 0 && box.plusSource) fail(shown, `box ${box.code} cites a sentence for figures it does not add.`);
      for (const figure of plus) {
        const id = figure.split(".")[2];
        const found = cases.find((c) => c.id === id);
        if (!found) {
          fail(shown, `box ${box.code} adds ${figure}, a case vat/md-reverse-charge.json does not have.`);
        } else if (form.effectiveTo && found.effectiveFrom > form.effectiveTo) {
          fail(shown, `box ${box.code} adds ${figure}, a case that starts after the return's last period.`);
        }
      }
    }

    // A cycle through several boxes: walk each box's needs and refuse coming back to it.
    for (const start of codes) {
      const stack = [...(needs.get(start) ?? [])];
      const visited = new Set();
      while (stack.length > 0) {
        const code = stack.pop();
        if (code === start) {
          fail(shown, `box ${start} depends on itself through other boxes.`);
          break;
        }
        if (visited.has(code)) continue;
        visited.add(code);
        stack.push(...(needs.get(code) ?? []));
      }
    }

    const elements = [...boxes.map((b) => b.element), ...(form.electronic?.unmapped ?? [])].filter(Boolean);
    const elementTwice = elements.find((e, i) => elements.indexOf(e) !== i);
    if (elementTwice) fail(shown, `element ${elementTwice} is named twice.`);

    const annexIds = form.annexes.map((a) => a.id);
    const annexTwice = annexIds.find((id, i) => annexIds.indexOf(id) !== i);
    if (annexTwice) fail(shown, `annex ${annexTwice} appears twice.`);

    for (const annex of form.annexes) {
      const columns = annex.columns.map((c) => c.code);
      if (!columns.every((code, i) => i === 0 || Number(columns[i - 1]) < Number(code))) fail(shown, `annex ${annex.code}: columns are not in the form's order.`);
      const ids = annex.columns.map((c) => c.id);
      const idTwice = ids.find((id, i) => ids.indexOf(id) !== i);
      if (idTwice) fail(shown, `annex ${annex.code}: column ${idTwice} appears twice.`);
      for (const total of annex.totals) {
        if (!columns.includes(total.column)) fail(shown, `annex ${annex.code} totals column ${total.column}, which it does not have.`);
      }
      if (annex.columns.some((c) => c.required) && !annex.requiredSource) fail(shown, `annex ${annex.code} requires columns and cites nothing for it.`);
    }

    if (form.deadline && deadlines.length > 0 && !deadlines.includes(form.deadline)) {
      fail(shown, `its deadline '${form.deadline}' is not in calendar/md-deadlines.json.`);
    }

    if (form.effectiveTo && form.effectiveTo < form.effectiveFrom) fail(shown, "effectiveTo precedes effectiveFrom.");

    // Two files of one return must not both govern a day, unless one is superseded.
    for (const other of seen) {
      if (other.return !== form.return || other.status === "superseded" || status === "superseded") continue;
      const overlap = (other.effectiveTo ?? "9999-12-31") >= form.effectiveFrom && (form.effectiveTo ?? "9999-12-31") >= other.effectiveFrom;
      if (overlap) fail(shown, `governs days ${other.id} governs too.`);
    }
    seen.push(form);

    if (status === "approved") {
      if (!sources.every((s) => s.verified === true)) fail(shown, "approved return has sources not marked verified.");
      if (form.electronic && form.electronic.verified !== true) fail(shown, "approved return has an electronic layout no filed return has confirmed.");
      if (!form.approvedBy || !form.approvedOn) fail(shown, "approved return does not say who approved it and when.");
    }
    if (status === "draft") warn(shown, "status is draft — this return has not been checked against the act by a licensed accountant, nor against a return as filed.");

    const placed = [...new Set(boxes.flatMap((b) => b.fill.plus ?? []).map((f) => f.split(".")[2]))];
    const read = boxes.filter((b) => b.fill.from).length;
    const computed = boxes.filter((b) => b.fill.sum).length;
    summary.push(`ok    return ${form.id}: ${boxes.length} boxes (${read} read from the books, ${computed} computed), ${form.annexes.length} annexes, ${citations.length} citations validated${placed.length > 0 ? `; reverse charge placed: ${placed.join(", ")}` : ""}.`);
  }

  return summary;
}
