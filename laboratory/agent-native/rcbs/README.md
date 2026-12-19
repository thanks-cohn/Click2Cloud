# ReDown Canonical Behavioral Standard

[Current Version](../CURRENT-VERSION.md) · [ReDown Regular and ReDown-Mini](../campaign11/README.md) · [XI source-grounded proposals](../campaign11/rules.jsonl) · [Instruments](../Script_belongs_here.md)

The owner’s v0.1 workbook and exact archive are admitted as immutable review input. The [verification receipt](../evidence/rcbs-v0.1/verification.json) records archive and workbook SHA-256, pinned input authorities, and row conservation. The XLSX still holds the original formatting, formulas and Start Here sheet. Git-readable review values are exact byte copies from the attachment.

| Owner review table | Rows | Intake state |
| --- | ---: | --- |
| [Rule Review](v0.1/rule-review.jsonl) | 132 | Owner Pending · Qualification Not run |
| [Priority and Collisions](v0.1/priority-collisions.jsonl) | 18 | Owner Pending · Qualification Not run |
| [Coverage Gaps](v0.1/coverage-gaps.jsonl) | 20 | Partial under the inherited IX definitions |

[Internal archive manifest](v0.1/import-manifest.json) · [Exact archive](../evidence/rcbs-v0.1/RCBS_v0.1_Canonical_Review_Import.zip) · [Pinned prior integration work order](https://github.com/thanks-cohn/Click2Cloud/blob/f8058fde97e02ffcfffafb12a6889a589dfb3c7a/laboratory/CODEX_RCBS_V0.1_INTEGRATION.md)

## Use the review records

The workbook records conditions, expectations, suggested tests and source references. The [VIII logic](../campaign8/logic.jsonl), [IX contracts](../campaign9/contracts.jsonl) and [IX scope](../campaign9/scope.tsv) remain the original mechanism and behavior authorities. Each import row keeps its exact ID and values. The lookup joins 40 exact Regular rule and collision anchors, all 20 scope IDs, applicable Campaign X records and directly related XI proposals. A relationship is a review locator; approval and profile qualification have their own fields.

```sh
python3 -B laboratory/agent-native/rcbs/import_review.py validate
python3 -B laboratory/agent-native/rcbs/import_review.py get PR-012
python3 -B laboratory/agent-native/rcbs/import_review.py get IX-SCOPE-RECOVERY
python3 -B laboratory/agent-native/rcbs/import_review.py related VIII-SS-MATCH
python3 -B laboratory/agent-native/rcbs/import_review.py queue
python3 -B laboratory/agent-native/rcbs/import_review.py workbook owner-review-working-copy.xlsx
node --test laboratory/agent-native/rcbs/routing.test.mjs
```

The queue orders collision rows first, proposals and corrections second, and other rule rows third. Review draft settlement and Apply/Undo first where an unsettled effect can invalidate a preimage. Then review route selection, matching, deduplication, native authority and ownership. Unsupported Mini scope, qualified Original behavior and safe deliberate corrections each require a separate owner disposition. The working workbook copy can be edited outside the repository and returned for versioned review. It is created only at a new path.

The routing instrument checks 108 independent input partitions using VIII's existing vectors and both actual evaluators. It also checks dedup and contribution order, retired Automatic, page admission, and Regular's serialized Local restore. Regular's one-off routing is a separate capability and remains pending in Mini. These observations are controlled evidence associated with the referenced mechanisms. All workbook qualification cells remain at their imported values.

The Windows CRLF repair has a separate [XI rule and qualification](../campaign11/rules.jsonl). The candidate evidence and the comparison linkages are [versioned here](../evidence/campaign-xi/qualification.json).
