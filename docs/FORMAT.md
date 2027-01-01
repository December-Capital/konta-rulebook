# konta-rulebook — format and rules for contributors

The technical notes that used to be the README.

Moldovan fiscal law as data: rates, thresholds, deadlines, chart of accounts, classifications and
form definitions, each stamped with the dates it applies to and a citation to the act it comes from.

**This repository is public on purpose.** [Konta](https://github.com/December-Capital/konta) is
built to replace 1C, and the fair question anyone should ask of a new accounting product is "how do
I know your tax maths is right?" The answer is: read it. Every rate here cites the act it comes
from, and if we get one wrong you can open an issue or a pull request.

> ⚠️ **Every rule set in this repository is currently `draft` and every value is marked
> `unverified`.** Values are corroborated by Ministry of Finance, SFS and CNAS publications, but
> nobody has yet read the cited articles in the Fiscal Code itself. Nothing here may be used to
> produce a real filing until a licensed accountant has read each cited act and approved the set.

## Why it is a separate repository

Three reasons, all practical:

1. **It ships on a different clock.** Code ships when code is ready; this ships when the law
   changes. Moldova rewrites fiscal policy every year, and amendments land mid-year with
   retroactive effect.
2. **Different authors.** The compliance owner is a licensed accountant, not a developer. This
   repository is small, plain JSON, and reviewable without a build.
3. **It can be public while the product is not.** The product contains the posting engine and
   migration tooling. The rulebook contains facts about published law, which nobody benefits from
   us hiding.

## Layout

```
schemas/ruleset.schema.json    the contract
data/2026/md-2026.json         the year's base set
data/2026/md-2026.2.json       a sparse amendment: only the keys that changed mid-year
data/2026/md-2026.3.json       from 11 December 2026: the VAT refund ceiling at 100%
data/2027/md-2027.json
data/2027/md-2027.2.json       from 1 April 2027: the gas limit for the 8% VAT rate
charts/md-pgcc-2020.json       Planul general de conturi contabile, in force from 1 January 2020
schemas/chart.schema.json      the contract for a chart of accounts
classifiers/sfs-efactura-2026.json  e-Factura's units of measure and VAT rate codes, from SFS's workbook
schemas/classifier.schema.json the contract for a classifier
forms/md-factura-fiscala-2026.json  the factură fiscală's layout (OMF 118/2017 as amended), what a print shows
forms/md-cash-*-2026.json      the cash orders and the cash book: forms the entity draws up (Law 287/2017 art. 11, 15)
schemas/form.schema.json       the contract for a document form
returns/md-tva12-2026.json     the VAT return TVA12 with TVA FACT and TVA LIVR: its boxes, what fills each, the instruction's sentence
schemas/return.schema.json     the contract for a fiscal return
vat/md-reverse-charge.json     the deliveries on which the buyer computes the VAT (Fiscal Code art. 101^7, 101^9): from when, for which goods
schemas/vat-reverse-charge.schema.json  the contract for them
calendar/md-holidays.json      the weekend, the Labour Code's public holidays, each year's transfers of rest days
calendar/md-deadlines.json     filing and payment deadlines, who they apply to, the rule for a non-working day
calendar/md-changes.json       changes in the law: from when, the value before and after, the act
schemas/calendar.schema.json   the contract for the three calendar files
tools/calendar.mjs             expands the calendar into dated items (npm run calendar -- --from --to)
tools/validate.mjs             the gate: schema plus the cross-file rules JSON Schema can't express
tools/watch-sources.mjs        reports changes in the official sources that nobody has read yet
sources/watch.json             the acts it watches, and what has already been read
fixtures/                      anonymised golden-test datasets (Phase 1)
```

## Use it

```bash
npm install
npm run validate
```

## How a rule set works

A set is an immutable slice of law with a date range, a publication date, citations and a flat map
of namespaced values:

```json
{
  "id": "md-2026",
  "effectiveFrom": "2026-01-01",
  "effectiveTo": "2026-12-31",
  "publishedOn": "2026-09-26",
  "status": "draft",
  "sources": [{ "act": "Codul fiscal nr. 1163/1997", "verified": false }],
  "values": {
    "tax.dividend.rate": {
      "number": "0.06",
      "unit": "ratio",
      "sourceIndex": 0,
      "confidence": "unverified"
    }
  }
}
```

Three design choices worth understanding before you add anything:

**`publishedOn` is not `effectiveFrom`.** Moldova amends the Fiscal Code in March with effect from
January. Reproducing what a filing looked like *when it was filed* needs both dates, so sets may
overlap and the later-published set wins for a date they both cover. That is the mechanism for
retroactive amendment, and it is why a correction is auditable rather than a silent restatement.

**Rates are decimal strings, not JSON numbers.** `"0.07"`, never `0.07`. These values feed money
arithmetic directly, and the validator rejects non-integer JSON numbers for exactly that reason.
Ratios are fractions: `0.12`, never `12`.

**Nothing enters without a citation.** `sourceIndex` points into the set's own `sources`, and the
validator checks it resolves. A value nobody can trace to a published act does not belong here.

**A value standing in for one not yet published says what replaces it.** `provisional` is that
sentence: a law adopted but not yet in Monitorul Oficial, next year's fund law, the Government's
December decision on the minimum wage. It is the exception to the rule above: the value cites what
exists today (the bill, the text Parliament adopted, last year's act). An approved set may hold
none, and `npm run validate` counts them in each set.

**A figure carried into the next year rests on the same act.** `sourceIndex` is a position, so when a
merge appends one branch's sources after another's, that branch's values can end up citing a
different act with every index still valid (it happened in October 2026 to 60 values). For two sets
that follow each other (one starts the day after the other ends), the validator requires a value
with the same figure in both to cite the same act. Where the act really changed (a law rewrote the
article and restated the figure), the later value says why in `citationChanged`. The check cannot see
a value that exists in one year only, or one that drifted the same way in both: when you merge sets,
also read each moved value's citation.

## The chart of accounts

`charts/` holds the *Planul general de conturi contabile* (OMF 119/2013) as published, one file per
version in force, with the same dates, citations and draft/approved status as a rule set. It is a
tree: 9 classes, their groups, synthetic accounts (gradul I, three digits) and subaccounts (gradul
II, four digits). Class 9 has no groups in the act, so its accounts sit directly under the class.

It is **transcribed, never reconstructed.** `md-pgcc-2020` was parsed from the Ministry of
Finance's consolidated PDF (its SHA-256 is in the first source) and checked against itself: every
code under its parent and in order, and every account's name compared with the heading chapter III
gives it. Four headings in chapter III were not restated in 2019 and differ; the nomenclature wins
and the account carries a `note`. One typo in the PDF is corrected, with a `note` saying so.

Each account carries what the ledger needs from the act:

- `nature`: `activ` (debit side) or `pasiv` (credit side), with `qualifier` `rectificativ` for a
  contra account, `calculație` or `colectare – repartizare` for class 8.
- `natureFrom`: whether the account's own sentence in chapter III says so (`account`), its class's
  opening does (`class`, for classes 6 and 7), or only chapter I's general rule (`general-rule`).
- `history`: the act's own amendment notes for the account.

And each class carries chapter I's rules: its general side (`nature`: activ for 1, 2, 7 and 8,
pasiv for 3 to 6, which is also the side of an account an entity adds there), whether its synthetic
accounts are mandatory (classes 1-7), what an entity may add to its own working chart (subaccounts
in 1-7; accounts and subaccounts in 8-9), and whether it is double-entry (all but class 9).

And the chart carries its year-end closing (`closing`), as chapters I and III state it: which
classes are income (6) and expenses (7), settled at the end of the reporting period into the result
account (351, which then has no balance), whose balance goes to the net result (333); and which
classes are management accounts (8), closed first by the entity's own calculation. Each of the four
movements (income, expenses, profit, loss) quotes chapter III's sentence word for word, with its
page in the ministry's PDF. The validator refuses a class on the wrong side, an account the chart
does not have, and a movement that does not go the way its kind does. The product reads only this:
no account number is written in its code. A non-commercial organisation's 336 is not encoded.

Every class, group, account and subaccount also carries its name in the act's Russian text
(`nameRu`), from the same two orders as published in Monitorul Oficial's Russian edition (OMF
100/2019's chapter II, OMF 171/2019's removal of 7143), never translated by us; `translations.ru`
names those sources. The table's text layer there is in a font with shifted Cyrillic code points,
so the names were decoded and checked against the rendered pages; misprints are kept as printed.
The validator refuses a chart where some nodes have a Russian name and others do not, and a name
whose capitals differ between the two languages (class and group names are in capitals in both),
which is how a name placed on the wrong level shows.

A later amendment is a new file with a later `effectiveFrom`, never an edit to an approved one.

## Classifiers

`classifiers/` holds lists of codes a state system prescribes, transcribed from the file the
authority publishes: `sfs-efactura-2026.json` has the two lists of SFS's e-Factura workbook
(`Classificators.xlsx`, received with the integration package on 2026-10-06, its SHA-256 in the
source): 74 units of measure, each the code an invoice line carries in `UnitOfMeasure` (`buc`,
`kg`, `m2`), and the VAT rate codes a line carries in `TVA` (`0`, `8`, `12`, `20`, `10` and `-`),
each with the ratio it stands for. Entries keep SFS's own ids and spelling (`Nuton` among them)
and the workbook's order; the workbook gives no names, and none are invented.

SFS does not date the workbook, so `effectiveFrom` is the day it reached us. Which rate applies to
a supply on a date is a rule set's value (`tax.vat.*`); the classifier says only how e-Factura
writes it. `npm run validate` refuses an id or a code twice, ids out of the source's order, a
list citing a source the file lacks, and a VAT code whose ratio is not its percentage.

When SFS sends a new workbook: a new file with a later `effectiveFrom`, never an edit of an
approved one.

## Document forms

`forms/` holds the layout of a primary document as its act prescribes it, so the product prints in
the act's own numbering and words and never in labels of its own (rule 1). `md-factura-fiscala-2026`
is the factură fiscală of OMF 118/2017, with every amendment found in Monitorul Oficial applied by
us and the ones that touch it listed, the earlier seven with each PDF's SHA-256: the title and every row and column a
sales invoice of goods or services fills, in Romanian and in Russian as the bilingual form (Anexa
nr. 1, read from the page image) prints them; who assigns the series and number (the State Tax
Service, Instrucțiunea pct. 7); the languages it may be printed in (Romanian always, Ordinul pct. 5
as OMF 66/2022 rewrote it); the zero rate's "0"; the reverse-charge mention (`reverseCharge`: its words and the column they
are written in, the columns left empty on such a line, the later acts that widened it with the day
each starts, and under `electronic` the sign SIA e-Factura shows instead of the rate and the VAT);
and the Instrucțiunea's sentence behind each, with its page. The transport rows and columns 10.10-10.12 are
not encoded. `tools/validate-forms.mjs` refuses a citation of a source the form does not list, an id
twice, columns out of the act's order, a total or the reverse-charge mention naming a column the form
lacks (the one it is written in, the ones it leaves empty), the mention written in a column it
leaves empty, and a required language it may not be printed in.

Some documents have no form in any act in force, only a list of what they must contain. The cash
orders (`md-cash-receipt-order-2026`, `md-cash-payment-order-2026`) and the cash book
(`md-cash-book-2026`) are such: the norms of HG 764/1992 that named them were abrogated by HG
326/2021 with nothing in their place, and the Ministry of Finance has approved no typified form for
them. Law 287/2017 lets an entity draw up its own primary documents (art. 11 alin. (4)) and
registers (art. 15 alin. (2)) as long as they carry the mandatory elements of art. 11 alin. (7) and
art. 15 alin. (3). Such a form says so in `layout`: `prescribedBy` is `entity`, `source` cites the
article that allows it, and `notice` is printed on the document so nobody takes it for a statutory
form. Each field still cites the sentence that makes it mandatory; a field the act does not require
(the accounts, the attachments) is `required: false` and cites art. 11 alin. (8). Without `layout`
the act prescribes the form, as for the factură fiscală. Columns are numbered as the form numbers
them: `10.1`-`10.9` there, plain `1`-`5` in the cash book.

A citation's `page` is the physical page of the PDF named in its source. A consolidated text read on
legis.md has no pages, so `page` is left out and the citation's `article` names the version read.

To read by hand: the Instrucțiune approved by HG 294/1998 (pct. 10 of OMF 118's Instrucțiune refers
to it for the mandatory indicators) and Codul fiscal art. 117; and the consolidated text on legis.md,
to confirm no amendment was missed by reading Monitorul Oficial's tables of contents.

## Fiscal returns

`returns/` holds a return filed with the state as its act lays it out, so a product fills and prints
it in the form's own numbering and words and computes nothing the form does not say (rule 1).
`md-tva12-2026` is the Declarația privind TVA: the blank SFS publishes as annex 1 approved by
Ordinul SFS 20/2023 (boxes 1 to 24 and 13.1, with the annexes TVA FACT and TVA LIVR), each box with
the sentence of the Modul de completare (annex 2 of Ordinul IFPS 1164/2012) in the text in force
from 1 January 2026, and its page. It governs fiscal periods from January 2026.

- `rows` are the blank's printed rows, top to bottom: a label with the box of the value without VAT
  (`value`), the box of the VAT (`vat`), or both. `boxes` are the boxes themselves, by their number.
- A box's `fill` says what fills it, exactly one of:
  - `from`: a figure a product reads from the books for the period, by a name the schema lists
    (`supplies.standard.value`, `purchases.domestic.vat`, ...). What each name means is in the
    return's `notes`; a product that does not keep a figure leaves the box empty and says so.
    With `plus`, the figures of reverse-charge deliveries the instruction puts in the same box,
    each named after a case of `vat/md-reverse-charge.json`
    (`purchases.reverseCharged.energy.vat`), and `plusSource` on the box, the instruction's
    sentence for them. A case no box names is placed nowhere, and a product says so.
  - `sum`, with `minus` and `notBelow`: a formula over other boxes of the same return. Box 21 is
    13 less 20 and never under zero; box 23 is 20 less 13 and 24, never under zero.
  - `previous`: boxes of the previous period's return added up (box 19 is last month's box 23).
  - `entered`: a figure only a person knows (an adjustment, the refund asked for).
- `formula` is what the blank prints under a box's number, `(1+3+5+6)`; the validator refuses a
  file whose `fill` computes anything else.
- `annexes` are lists of documents: their columns in the form's order, which of them the
  instruction refuses the return without (`required`, with `requiredSource`), and the columns
  totalled.
- The electronic file of SIA „Declarație electronică" is not described here. Its XSD is behind the
  taxpayer's sign-in, so where it holds each box is kept out of this public repository. The schema
  has the places for it (`element` on a box, a column or a total, and the `electronic` block with
  `verified` and `typeName`), empty in every file published.

`tools/validate-returns.mjs` refuses a citation of a source the return does not list, a box twice or
out of the form's order, a box on no row or on two, a formula naming a box the return lacks or
depending on itself, a printed formula that differs from the fill, reverse-charge figures without
the instruction's sentence or for a case the rulebook lacks, an element named twice, an annex
totalling a column it lacks, a deadline the calendar does not have, two returns governing one day,
and an approved return whose sources are unverified, or whose electronic layout, where it has one, no filed
return has confirmed.

To read by hand before approving: Ordinul SFS 20/2023 and Ordinul IFPS 1164/2012 with every
amendment on legis.md (it refuses automated requests); the three readings the notes name (a settled
advance taken back out of boxes 1 to 4, purchases without VAT left out of box 14, a later
cancellation shown in the boxes of supplies rather than as an adjustment); and one return as filed.

## VAT reverse charge

`vat/md-reverse-charge.json` lists the deliveries within the country on which the buyer computes
the VAT and declares it both as collected and as deductible, and the seller writes „Taxare inversă"
on the invoice with no VAT: `energy` (Fiscal Code art. 101^7, electricity and natural gas to a
trader, from 1 January 2026) and `cereals` (art. 101^9, the cereals and oilseeds at the tariff
positions the article lists, from 1 January 2027). Each case has the day it starts, who the parties
must be, the goods with the tariff positions the act names, what else the act asks of the buyer
(which a product cannot check and shows as a sentence), and the act's sentences for the seller, the
buyer and the lost deduction, each with its page in Monitorul Oficial.

Reverse charge is not a rate: the goods keep the rate of art. 96, so a product keeps the case
beside the line's rate. The mention's words and columns are in the factură fiscală's form; the
boxes of a return that take the figures are in `returns/`; the accounts for the VAT the buyer
computes are `ledger.purchases.reverse_charge.collected_account` and `.deductible_account` in the
rule sets. Not here, because the VAT is paid to the budget: art. 95 alin. (1) lit. e) and f),
imported services, energy bought from outside the country.

`tools/validate-vat.mjs` refuses a citation of a source the file does not list, a case or a tariff
position twice, positions without a citation, and an approved file with unverified sources.

To ask the compliance owner before approving: the box of TVA12 for the buyer of art. 101^9's goods
and for the seller of any of them (the instruction in force on 1 January 2027 has no sentence for
either); the entry for the computed VAT; an advance before such a delivery.

## Adding or changing a rule

1. Never edit an approved set in place — the numbers it produced are in filings that have been
   submitted. Add a new set, or an amendment with a later `publishedOn`.
2. Cite the act, with the Monitorul Oficial reference and a link.
3. Read the act. Then set `confidence: "verified"` and the source's `verified: true`.
4. Keep `status: "draft"` until the compliance owner approves it. The validator refuses to let an
   approved set contain unverified values.
5. `npm run validate` must pass. Golden tests in the product must still pass.

## Knowing when the law changes

`npm run watch` checks the official sources behind each act listed in `sources/watch.json` and
reports anything a person has not read yet:

- **Monitorul Oficial**, issue by issue (`monitorul.gov.md/ro/monitor/{id}`). An amending order
  has no force until it is published there, so this is the signal that matters. Every issue the
  watcher has not seen is read; an act matching the patterns and missing from `known` is new.
- **The Ministry of Finance's consolidated PDF**, by its SHA-256. The ministry updates it late
  (the copy online in 2026 stops at its 2019 amendments), so it is a second signal, never a source
  of truth on its own.
- **The ministry's legislation listings**, for new links about the act.
- **legis.md** holds the authoritative consolidated text but answers automated requests with a
  Cloudflare challenge. It is tried and the refusal reported; read it by hand.

Its state (the last gazette issue read, what was already reported) lives outside the repository,
in `~/.local/state/konta-rulebook/` or `KONTA_WATCH_STATE`. With `--mail --mail-env <konta .env>`
it mails the report through the konta.md mailboxes when there is something new, or when a source
has failed three runs in a row. On the VPS behind app.konta.md it runs from cron every morning,
mailing `mail@konta.md`, logging to `/var/log/konta-rulebook-watch.log`. It never changes `data/`: after reading a new act, change the data
and add the act to `known` in the same commit.

The fiscal calendar is watched in the gazette only, as one entry (`fiscal-calendar`) with its own
patterns: transfers of rest days and the Labour Code, anything fiscal, taxes and duties, returns
and forms, invoices and e-Factura, wages, social insurance and the social and health insurance
budgets, independent activity and entrepreneurs, employment and leave, accounting, financial
statements and statistics, and every act of SFS whatever its title (`matchUnder`, on the issue's
heading). It also follows every act the data cites (`followCited`): each `nr. N/YYYY` in the
sources of `calendar/`, `data/`, `returns/` and `forms/` is a pattern, because an amending order's
title often names nothing but the orders it amends. Entries the gazette adds to an issue late,
numbered with a letter (`1044a.`), are read like the rest. Opinions on bills, ratifications,
securities issues, Constitutional Court inadmissibility decisions, one project's tax reliefs,
real-estate valuation models and medical-service orders are excluded. Over the five months to
December 2026 it reports about seven acts a month, a third of them SFS's own orders.

Three acts it missed until 2026-12-24 are why it is this wide: Law 179/2026 and CNAS Order
189-A/2026 (the founders' choice of social insurance, in force 1 January 2027) and Ministry of
Finance Order 173/2026 (the IPC21 form). The first has a title with no word the patterns knew, the
second a letter in its number, the third a title of numbers only. A title that says nothing of tax
or work, such as Law 235/2026 on irrigation, which completes the Fiscal Code's art. 283, is still
out of its reach.

## The fiscal calendar

`calendar/` holds the dates an accountant works to, as data, never as text on a page: the days
that are not working days, the deadlines, and the changes in the law (layout above).
`tools/validate-calendar.mjs` is the calendar's half of `npm run validate`.

konta.md/calendar, its `.ics` feeds and the RSS of changes are generated from `tools/calendar.mjs`'s
output when the site is packaged, and the product's deadline calendar and payroll proration will read
the same files. One engine computes a date; nothing copies one.

**No deadline without a citation.** Every deadline's `sourceIndex` must resolve to a source with the
act, the article, and a Monitorul Oficial reference or a link; a source says where its words were
read (`readIn`: the act as published, the authority's own publication, or only a secondary text) and
carries the short citation printed next to the date (`cite`, in Romanian, Russian and English). The
validator fails a deadline that cites nothing, cites no article, or rests on a secondary text without
being marked `"confidence": "secondary"`. A secondary deadline is kept for the record and listed on
the site as "not shown yet", never dated.

**The moved deadline is the act's rule, not ours.** `shift` says what happens to a deadline falling
on a non-working day and cites the article that says so. Non-working days are the weekend, the
Labour Code's holidays (fixed dates, and Easter and Memorial Day counted from Orthodox Easter, which
`tools/calendar.mjs` computes), and each year's transfers by Government decision. A year missing
from `years` has not had its transfers read: the site shows its holidays with a warning.

**The authority's own dates are tests.** A deadline's `checks` are dates SFS (or another authority)
published for a given period; the validator recomputes each one and fails on any difference, so a
wrong holiday, transfer or shift rule shows up before it reaches a calendar.

**A change in the law agrees with the rule sets.** A change tied to a rule value (`key`) must say
what the rule sets say on its `effectiveFrom`, and what they said the day before. A change built on
a bill is `"state": "bill"` until the act is published.

**Adding a deadline:** read the article in the act, or in the authority's own text when the act is
out of reach, add the source with its quote, the deadline with its profiles and schedule, and a
check for every date the authority has published. `npm run validate`. The daily watcher
(`npm run watch`) reports gazette acts that may change the calendar under `fiscal-calendar`; after
reading one, change the data and add the act to `known` in `sources/watch.json` in the same commit.

**Where the 2026 data was read.** On 2026-10-15, in Monitorul Oficial wherever an amending law
quotes the article (`readIn: "act"`), otherwise in the authority's own words (`"authority"`): SFS's
monthly notices and its Q&A base, relayed word for word on monitorul.fisc.md because sfs.md refuses
automated requests; CNAS's notices on cnas.gov.md; BNS's forms pages. No Government decision
transferred rest days in 2024, 2025 or 2026 (the gazette searched month by month), and since Law
69/2020 such a decision binds only public institutions.

### To read by hand on legis.md before the calendar is approved

legis.md answers automated requests with a challenge, so these were not read in their consolidated
wording. Each is cited in the data with what was read instead.

1. Codul fiscal art. 129 pct. 8) (a deadline on a rest day moves to the next working day), and
   whether "zi de odihnă" is defined; Codul civil art. 389 says the same and was read.
2. Codul fiscal art. 115 alin. (1)-(2) (TVA12), art. 92 alin. (1)-(3) (IPC21, IALS21), art. 84
   alin. (1), (4), (6) (instalments; whether the SME exemption of alin. (6) was extended to 2026),
   art. 54^4 alin. (2)-(3) (IVAO), art. 87 alin. (1) (payment by the return's date).
3. Codul fiscal art. 281^1 and 282 as consolidated after Law 214/2024 (real estate tax).
4. Codul muncii art. 111 as consolidated (the list rebuilt from eight amending laws; lit. j)
   "consiliul local"), art. 102 (shorter day before a holiday), art. 107 (weekly rest days).
5. Legea 287/2017 art. 33 alin. (3): which law brought the 150 days for entities not of public
   interest (BNS's page says so; the 2018 text says 120 days for all).
6. Legea 1593/2002 art. 20 alin. (1), art. 22, art. 23 and annex 2 (CNAM premiums), and art. 26
   alin. (1) (the employer's monthly return); Legea 489/1999 annex 1 as in force on 1 January and
   1 July 2026.
7. Ordinul MF nr. 126/2017 annex 6 pct. 5 as consolidated (who files CAS18-AN in 2026).
8. Any 2026 Government decision on rest days, again in late November and December 2026 for 2027.

## Open questions

Recorded rather than guessed at. Resolving them is Phase 0 work.

### Resolved on 2026-09-26

| Question | Answer |
| --- | --- |
| Does an employee CNAS contribution apply in 2026? | **No.** Since 1 Jan 2021 contributions are paid entirely by the employer, 24% in the private sector. The 6% in circulation applies only to specific categories on daily remuneration. |
| Is the VAT registration threshold still MDL 1.2m? | **No — it moved twice in 2026.** MDL 1.5m from 1 Jan, MDL 1.7m from 1 Mar. Modelled as `md-2026` plus the sparse amendment `md-2026.2`. |
| Is art. 118¹ invoice registration still in force? | **No, abrogated.** Do not implement the MDL 100,000 invoice register. |
| Does a paper invoice from a list-obligated supplier still cost the buyer its VAT deduction? | **No.** Art. 102(18) is abrogated from 1 Jan 2026, which *removes* that restriction. |

### Resolved on 2026-10-15

| Question | Answer |
| --- | --- |
| Is the 12% VAT rate for HoReCa services in force in 2026? | **No, 8%.** Law 212/2023 art. II pct. 22 replaced 12% by 8% for accommodation and HoReCa food (art. 96 lit. b), dashes eight and nine) from 10 August 2023, read in Monitorul Oficial nr. 297-301/2023. The Government's 2027 bill (NU-599) rewrites art. 96 with a 12% band again, for HoReCa, accommodation and some farm produce and fruit: in `md-2027` as `tax.vat.higher_reduced_rate`, from Law 247/2026 as published (Monitorul Oficial nr. 543-544 of 31 October 2026). |

### Still open

| Question | Why it matters |
| --- | --- |
| Is a universal B2B e-Factura mandate coming, and when? | No Moldovan legal act found for the widely reported 1 October 2026 date. The obligation today reaches only B2G, supplies to agents without fiscal relations with the budget system, and a risk-based list of roughly 69 entities. |
| Is the VAT refund ceiling really 70% for e-Factura and MEV users? | Reported by secondary sources, absent from the Ministry of Finance summary of the 2026 changes. It is the strongest positive incentive to adopt e-Factura. |
| Final 2027 figures | Law nr. 247 of 22 October 2026 (bill nr. 326) was promulgated on 30 October and published in Monitorul Oficial nr. 543-544 of 31 October 2026, art. 588; `md-2027` and `md-2027.2` were read against it on 2026-12-01 and cite it for the personal (40,020), major (46,680) and dependant (11,040) exemptions, the VAT rates and the gas limit from 1 April 2027, 8% on dividends from 2027 profits, the undistributed-profit regime for 2027-2029, 18% for financial and insurance activities in 2027 (section L of CAEM Rev. 2.1, as Law 328/2026 words it), the 12-lei parcel fee and CNAS 24% for all employees. Every figure matched the text adopted on 22 October; none of them is `provisional` any more. |
| How does SIA e-Factura round VAT per line? | `tax.vat.line_rounding` says half away from zero; konta-efactura rounds half to even. They must agree with the platform; confirm on the first test round trip. |
| The 2027 values that came from acts published late | `md-2027` carries every key the product requires, so documents and payroll dated 2027 are not refused. It changes only what the law changes; the rest is carried over from `md-2026` with a note saying why. The last values were read on 2027-01-01 in Monitorul Oficial nr. 675-678 of 28 December 2026: the CNAM premium, 9.0% (Law 308/2026 art. 4), no longer `provisional`, and the founder's fixed amounts (`founder.*`): CNAS 25,395 lei or, for every benefit, 34,372 lei (Law 309/2026 art. 3; the second is `founder.cnas.fixed_annual_all_benefits`, which the product does not read yet), CNAM 12,636 lei or 3,160 lei within the term. The minimum wage is 7,000 lei since HG 704/2026. Law 328/2026 (Monitorul Oficial nr. 695-697 of 30 December 2026) amended Law 247/2026 before it took effect, without changing a figure. `npm run validate` counts what is `provisional`: nothing now. |
| Does the real sector's minimum wage bind every private employer? | Collective convention (national level) nr. 3 of 7 October 2026, between the employers' and the trade unions' confederations, sets 7,600 lei a month for units in the real sector from 1 January 2027 (Monitorul Oficial nr. 508-511 of 13 October 2026, art. 857a). `payroll.minimum_wage.monthly` is the national minimum, 7,000 lei. If the convention binds employers outside the confederations, the product's minimum for a private company is 7,600 and wants a key of its own. For the compliance owner. |

## Licence

Data in `data/` is [CC BY 4.0](../LICENSE) — use it, including commercially, with attribution.
Schemas and tooling are MIT. We would rather the whole Moldovan market computed tax correctly than
keep a list of published rates to ourselves.
