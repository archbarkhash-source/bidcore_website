# Contractor Match Intelligence (algorithm `cmi-1`)

Status: engine, website page and API, desktop endpoint and result explanations are built and tested. Not deployed, not in an installer yet.
Tender-document extraction (mode 3), embeddings, saved weights per company and the desktop match screen are **not** built (see the last section).

## What it is

A fixed, documented calculation that decides which contractors suit one project and why. No AI decides eligibility. The same input, weights and version always give the same order.

| Where | File | Entry |
|---|---|---|
| Website engine | `src/lib/contractor-match-core.ts` | `matchContractors(request, profiles)` |
| Desktop engine (twin) | `bidcoreai/backend/contractor_match.py` | `match_contractors(request, profiles)` |
| Shared word list | `src/lib/contractor-taxonomy.ts`, `backend/contractor_taxonomy.py` | generated from one source |
| Website data + API | `src/lib/contractor-match.ts`, `src/app/api/contractors/match/route.ts` | `GET /api/contractors/match?work=Electrical&state=Tamil+Nadu&value=5` |
| Website page | `src/app/(app)/contractors/match/page.tsx` | `/contractors/match` |
| Desktop API | `backend/public_tenders_routes.py` | `POST /api/india/contractor-network/match`; every work search also carries a `match` explanation per result |

Both engines are checked against one fixtures file and one frozen expected file (`scripts/contractor-match.fixtures.json`, `.expected.json`, copied to `backend/fixtures/`). A change to either engine that changes a number fails the other side's test.

## Sets

A requirement defines a set of contractors. A = trade/scope, B = place, C = experience, D = capacity, E = financial, F = licences, G = verification, I = availability.

- Intersection: a company is Fully Eligible when it is in every **Mandatory** set.
- Union: "any of these" (`mode: any`) is an alternative route; experience routes default to any.
- Complement: a confirmed failure of a Mandatory requirement, or a suspended / revoked verification, leaves the eligible group. Missing information never does that: it makes the company Potentially Eligible.
- Set difference: Required minus Confirmed = the `gaps` list shown with each company.
- Jaccard and symmetric difference are shown for the requested work. Ranking uses **Requirement Coverage** (|R ∩ C| / |R|), so doing more than was asked is never a penalty (tested).

## Scoring

`score = sum(weight x similarity)` over the criteria that apply, weights scaled to 100. Unknown counts as 0 and is never treated as a match. `evidence` is the share of the applied weight that rests on known information.

Default weights: trade 25, experience 20, geography 15, capacity 15, financial 10, verification 5, licences 5, availability 5. A request may override any weight. An Optional criterion counts for half its weight.

Similarity: 1.0 complete, 0.75 strong, 0.5 moderate, 0.25 limited, 0 confirmed none, unknown = no evidence.
Status of a criterion: met (>= 0.75), partial, unknown, failed (0 with evidence).

Trade evidence strength: listed trade 1.0, search keyword / product / service 0.75, profile text 0.5, related work family 0.25, none 0.
Experience: counts recorded projects that mention the requested work. The recorded projects are a sample, so "no similar project among them" is **unknown**, not failed.

Groups: Fully Eligible (all Mandatory met), Potentially Eligible (none failed, some not confirmed), Not Eligible (a Mandatory failed, or suspended). A high score never moves a company out of Not Eligible (tested).

Ranking inside a group: score, evidence coverage, number of relevant projects, newest `updated_at`, confirmed availability, then name and id so it is deterministic. Only the Fully Eligible group is labelled Best / Second best / Third best / Match n. Fewer than three eligible means fewer labels.

## Semantics

`TAXONOMY` has 33 concepts (PEB = Pre-Engineered Buildings, HT/LT Electrical = Electrical, RCC = Reinforced Cement Concrete, PMC, HVAC = Mechanical Ventilation, Earthwork = Excavation ...) and six work families. The dictionary is the only thing that establishes equivalence. A word not in it is matched literally and never guessed. Related-family matches are 0.25 and cannot make a company eligible.

## Data each side really has (so what is "unknown")

| Criterion | bidcore.in | Tender Connect |
|---|---|---|
| trade | trades, keywords, products, summary | trades, type, about / headline |
| experience | company projects (title, description) | none yet (unknown) |
| geography | city, state, service radius | city, state |
| capacity | largest typical project (company profile) | none (unknown) |
| financial | free text turnover, not parsed (unknown) | none (unknown) |
| verification | admin Verified badge | the badge copied from bidcore.in |
| licences | none on the website directory (unknown) | certifications in Company Intelligence |
| availability | none (unknown) | none (unknown) |

Until the companies fill these in, many criteria stay unknown and evidence coverage shows it. That is intended.

## Query strategy and performance

The database narrows first (website: a work word or any of its synonyms anywhere on the card when trade is Mandatory, the state when place is Mandatory, at most 5000 candidates), then only those are scored. Nothing is sent to an AI service. Measured here: 100,000 synthetic profiles scored and ranked in about 2.6 s (TypeScript) and 8.4 s (Python), the set measures being worked out only for the companies shown.
Not done: a database index on trade words (`directory_companies` has 63 rows today; add a GIN index on a normalised word column before the directory reaches tens of thousands).

## Tests

`scripts/contractor-match.test.ts` (11), `scripts/contractor-match-request.test.ts`, `scripts/company-seo.test.ts`, `backend/test_contractor_match.py` (4), network endpoint cases in `backend/test_public_tenders.py`. They cover complete, partial, unknown and failed requirements, alternative routes, custom weights, parity and the 100,000-profile run.

## Not built yet

1. Tender-based matching (reading requirements from an uploaded tender or BOQ, with a review step). Needs the AI extraction step and its cost decision.
2. Embedding similarity for shortlisted candidates.
3. A desktop match screen with the full form (the endpoint and the per-result "Why?" explanation exist).
4. Saved per-company weights and requirement templates.
5. Qualification gaps shown to the recommended company.
6. Parsing the turnover text, licences and availability into structured fields.
