/**
 * Validates vat/md-reverse-charge.json against schemas/vat-reverse-charge.schema.json, then what a
 * JSON Schema cannot say: every citation's source exists, a case's id appears once, a tariff
 * position appears once in a case and only with a citation for the list, a case does not end
 * before it starts, and an approved file carries nothing unverified. Called from
 * tools/validate.mjs, which hands the cases to the returns' validator: a return may place only a
 * case this file has.
 */

import { readFile } from "node:fs/promises";
import { join, relative } from "node:path";

export async function validateVat({ root, ajv, fail, warn }) {
  const file = join(root, "vat", "md-reverse-charge.json");
  const shown = relative(root, file);
  const schema = JSON.parse(await readFile(join(root, "schemas", "vat-reverse-charge.schema.json"), "utf8"));
  delete schema.$schema;
  // Its citations are the document forms' schema, which validate.mjs has already compiled into ajv.
  const validate = ajv.compile(schema);

  let parsed;
  try {
    parsed = JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return { summary: [], cases: [] };
    fail(shown, `not valid JSON: ${error.message}`);
    return { summary: [], cases: [] };
  }

  const { $schema, ...document } = parsed;

  if (!validate(document)) {
    for (const error of validate.errors ?? []) fail(shown, `${error.instancePath || "/"} ${error.message}`);
    return { summary: [], cases: [] };
  }

  const { sources, status, cases } = document;

  const ids = cases.map((c) => c.id);
  const twice = ids.find((id, i) => ids.indexOf(id) !== i);
  if (twice) fail(shown, `case ${twice} appears twice.`);

  let citations = 0;

  for (const one of cases) {
    const cited = [one.seller, one.buyer, one.goodsSource, one.buyerCondition?.source, one.warning?.source].filter(Boolean);
    citations += cited.length;
    for (const cite of cited) {
      if (!sources[cite.sourceIndex]) fail(shown, `case ${one.id} cites source ${cite.sourceIndex}, which the file does not list.`);
    }

    if (one.effectiveTo && one.effectiveTo < one.effectiveFrom) fail(shown, `case ${one.id}: effectiveTo precedes effectiveFrom.`);

    const positions = one.goods.map((g) => g.tariffPosition).filter(Boolean);
    const positionTwice = positions.find((p, i) => positions.indexOf(p) !== i);
    if (positionTwice) fail(shown, `case ${one.id}: tariff position ${positionTwice} appears twice.`);
    if (positions.length > 0 && !one.goodsSource) fail(shown, `case ${one.id} lists tariff positions and cites nothing for them.`);
  }

  if (status === "approved") {
    if (!sources.every((s) => s.verified === true)) fail(shown, "approved file has sources not marked verified.");
    if (!document.approvedBy || !document.approvedOn) fail(shown, "approved file does not say who approved it and when.");
  }
  if (status === "draft") warn(shown, "status is draft — these cases have not been checked against the act by a licensed accountant.");

  return {
    summary: [`ok    vat ${document.id}: ${cases.length} reverse-charge cases, ${citations} citations validated.`],
    cases,
  };
}
