# Why this experimental branch exists

December 3, 2026 — Owner statements (spelling, grammar and punctuation corrected for readability; meaning preserved).

## Founding rationale

> I think if we could get the code from REDOWN and successfully make the folder, a lot of these issues would cease! In fact, let's make a test branch. We won't submit anything to Codex; you and I will work on it! And then we'll fix it bit by bit! Once it's working, we'll simply have Codex ask, "Is this the most stable implementation for longevity and product success?" Its constraints will be regression testing and making sure it doesn't lose the behavior we worked so hard toward.

## The graft branch: functionality first, longevity afterward

> First off, we have a few things we'll fix. We'll have the project create the folder, then see if this fixes it. Then we'll tackle the rerouting after failure! It's interesting that it defaults to Local, but would it be better if it defaulted to Cloud? Or better yet, nothing at all? But most importantly, we need to see the rules and collisions.
>
> What I'm thinking is that this is sort of a graft branch. We'll try really hard, and if we produce success, we'll note WHY. ReDown will build around the successful implementation, its aim and its realization. If it finds a better way to do this, then that's fine. But our goal is a stable, longevity-oriented product. It has to last for a year!

## Working order (interpretation of the owner's direction)

1. Establish actual Google Drive folder creation and verified folder identity using the historical REDOWN implementation as a reference.
2. Test whether that resolves the observed delivery problems; record successes and failures and their causes, rather than assuming causation.
3. Only then investigate rerouting after failure, competing rules and configuration collisions. Local, same-provider Cloud and no fallback remain alternatives under evaluation; no new fallback policy has been selected.
4. Document what makes the successful implementation work, including its purpose, dependencies, constraints, and reproducible evidence.
5. After the experiment works, seek an independent Codex assessment of longevity, maintainability and product reliability. A better implementation is acceptable only if it preserves the established successful behavior and passes regression testing.

This is an experimental graft, not a production release or a Codex assignment. The one-year service period is a reliability objective, not a guarantee already established by testing.
