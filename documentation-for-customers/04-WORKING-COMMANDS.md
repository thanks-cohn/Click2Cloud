# Working commands

[ReDown research manual](README.md) · [Real-user simulation](05-REAL-USER-SIMULATION.md)

From campaign13 with the virtual environment active, each line uses single-command syntax in Linux shell or Windows CMD. Use gui only from the shell. In the Research Console omit `python research.py` and use `help` instead of shell help flags. Choose **one** example at a time. Commands without preview can save files or change your configuration.

Of 110 examples, 63 carry **O** and 47 carry **P**. None are live acquisition claims.

**O** means the command was dispatched offline on Linux, including previews and read-only checks. **P** means the real parser accepted the arguments. Image execution plans were also checked with preview. Live inputs, file-dependent outcomes and Windows execution remain untested. Counts describe planned results.

Replace file and folder names with your own paths, quote spaces and preserve matching report directories. Replace example IDs, mirror URLs and desktop coordinates. The example.org addresses demonstrate registry syntax only. Built-in web sites can change or lack matching images. Use only authorized sites and destinations. See [Getting started](01-GETTING-STARTED.md) and [Reports and verification](08-REPORTS-AND-VERIFICATION.md).

## Check the installation and scope

**O** · Read the JSON overview.

```text
python research.py help
```

**O** · List ordinary argument-parser commands.

```text
python research.py --help
```

**O** · Read journey run help.

```text
python research.py run -h
```

**O** · Check desktop capability indicators.

```text
python research.py preflight
```

**O** · Look for an active journey.

```text
python research.py status
```

**O** · Resolve the nine site and provider pairs.

```text
python research.py campaigns list
```

**O** · Read all 42 definitions.

```text
python research.py list-journeys
```

**O** · Search the local knowledge index.

```text
python research.py lookup "J03"
```

**P** · Open the Tk window on a graphical desktop.

```text
python research.py gui
```

**P** · Focus the prepared photo catalog during the five-second delay.

```text
python research.py inspect --delay 5 --timeout 15s
```

**P** · Request separate controlled evidence. Check the returned status.

```text
python research.py controlled
```

**O** · Return an empty result in the shell.

```text
python research.py clear
```

## Select sites, destinations and actions

**O** · Check the Google switch for one catalog save.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --google --right-click --count 1 --preview
```

**O** · Inspect 36 cloud slots.

```text
python research.py run --all --preview
```

**O** · Inspect 18 slots.

```text
python research.py campaigns run all --count 1 --provider all --action all --preview
```

**O** · Inspect four catalog Google slots.

```text
python research.py campaigns run C01 --preview
```

**P** · Request one Commons save to Google.

```text
python research.py campaigns run C04 --count 1 --right-click
```

**O** · Check one Local target.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --route general --right-click --count 1 --preview
```

**P** · Request the first Local save.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --route general --right-click --count 1
```

**P** · Send one visible capture to My Drive.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --drive --route general-cloud --screenshot --count 1
```

**O** · Check four Google folder slots.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --google-drive --route redown-folder --right-click --screenshot --count 2 --preview
```

**P** · Request one Dropbox home save.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --dropbox --route dropbox-root --right-click --count 1
```

**P** · Request one managed OneDrive capture.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --onedrive --route onedrive-folder --screenshot --count 1
```

**O** · Check 16 slots across four lanes.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --url https://commons.wikimedia.org/wiki/Commons:Featured_pictures --dropbox --onedrive --action all --count 2 --preview
```

**O** · Include all four providers.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --all --local --right-click --count 1 --preview
```

**O** · Check the singular image selectors.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --provider google --action screenshot --count 1 --preview
```

**O** · Keep batch order and cap replacement work.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --local --format jpeg --sequential --right-click --max-attempts 8 --max-source-failures 3 --preview
```

**P** · Point near the image center and hold F9 when prompted.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --local --right-click --navigation manual --count 1 --readiness-timeout 60s
```

## Sequence work and adjust discovery

**O** · Check two folders and three slots.

```text
python research.py run --global --url https://redown-research-lab.pages.dev/ --right-click --count 2 --next --route general --next --route redown --screenshot --count 1 --preview
```

**O** · Two independent groups, six slots.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --dropbox --route dropbox-folder --next --url https://commons.wikimedia.org/wiki/Commons:Featured_pictures --route onedrive-root --count 1 --preview
```

**O** · Limit each group and the whole session.

```text
python research.py run --global --local --count 4 --max-seconds 90 --next --url https://redown-research-lab.pages.dev/ --next --url https://commons.wikimedia.org/wiki/Commons:Featured_pictures --count 1 --total-seconds 150 --preview
```

**P** · Request up to six saves within both budgets.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --local --count 6 --right-click --max-seconds 90 --total-seconds 120
```

**O** · Inspect page reuse and candidate tracking.

```text
python research.py run --global --url https://redown-research-lab.pages.dev/ --local --sequential --next --right-click --next --screenshot --continuous --exhaustive --preview
```

**O** · Look for more results after normal scrolling.

```text
python research.py run --url https://commons.wikimedia.org/wiki/Commons:Featured_pictures --local --format png --scroll-distance 420 --scroll-delay 500ms --continuation load-more --preview
```

**O** · Allow recognizable next-page controls.

```text
python research.py run --url https://commons.wikimedia.org/wiki/Commons:Featured_pictures --local --format webp --continuation next-page --preview
```

**O** · Try load-more then pagination within the time budget.

```text
python research.py run --url https://commons.wikimedia.org/wiki/Commons:Featured_pictures --local --continuation auto --exhaustive --count 5 --total-seconds 180 --preview
```

**O** · Inspect startup and navigation retry policy.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --local --delay 3 --timeout 20 --max-retries 1 --retry 2s --readiness-timeout 90 --shelf-timeout 6 --view-timeout 15 --preview
```

**O** · Tune desktop observation and settling separately.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --local --menu-settle 1s --menu-timeout 6 --submenu-settle 500ms --settings-settle 0.4 --screenshot-settle 0.6 --history-timeout 180 --output-timeout 35 --poll-interval 200ms --action-delay 0.3 --ui-settle 250ms --preview
```

## Pace individual interactions

**O** · Override the fixed action wait with zero.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --local --min-delay 0 --max-delay 0 --action-delay 2 --preview
```

**O** · Apply a constant sampled delay.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --local --min-delay 0.8 --max-delay 0.8 --preview
```

**O** · Fast fractional pacing.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --local --min-delay 0.1 --max-delay 0.4 --seed 13 --preview
```

**P** · Request the same four slots and collect timing evidence.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --local --min-delay 0.1 --max-delay 0.4 --seed 13
```

**O** · Slow pacing for Dropbox.

```text
python research.py campaigns run C02 --min-delay 2s --max-delay 4s --seed 42 --preview
```

**O** · Widen just the second upper bound.

```text
python research.py run --global --local --url https://redown-research-lab.pages.dev/ --min-delay 0.2 --max-delay 1 --seed 42 --next --right-click --next --screenshot --max-delay 5 --preview
```

**P** · Request fast then distracted behavior with a shared seed.

```text
python research.py run --global --local --url https://redown-research-lab.pages.dev/ --count 1 --seed 42 --next --right-click --min-delay 0.1 --max-delay 0.4 --next --screenshot --min-delay 2 --max-delay 5 --total-seconds 180
```

## Photograph visible regions

**O** · Two possible views and zero ordinary slots.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --local --viewport-screenshots --count 2 --min-delay 0.25 --max-delay 1.5 --seed 13 --preview
```

**P** · Capture toward 1800 pixels in Downloads/ReDown.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --viewport-screenshots --viewport-route redown --distance 1800 --scroll-distance 400 --total-seconds 120
```

**O** · Inspect bottom-seeking photography with a safety budget.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --local --viewport-screenshots --bottom-page --total-seconds 90 --preview
```

**O** · Two native slots then at most two Dropbox views.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --route general --viewport-after --viewport-route dropbox-folder --count 2 --preview
```

**P** · Request four image actions then a bounded series.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --route general --right-click --screenshot --viewport-after --distance 1200 --count 2 --export
```

**O** · Photograph selected targets and then the page.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --route general --screenshot --viewport-after --bottom-page --max-seconds 120 --preview
```

## Plan and run photo journeys

**O** · Inspect the default rotation and its implicit time budget.

```text
python research.py plan
```

**O** · Check a six-original workload.

```text
python research.py plan --provider local --route general --action original --count 3 --campaigns 2
```

**P** · Execute that two-pass workload.

```text
python research.py run --provider local --route general --action original --count 3 --campaigns 2
```

**O** · Inspect the full registry and unmet prerequisites.

```text
python research.py run --all-legacy --campaigns 1 --preview
```

**O** · Ask for every registered journey once.

```text
python research.py plan --all --count 1
```

**O** · Select the four smoke journeys.

```text
python research.py plan --profile smoke --campaigns 1
```

**O** · Review manual handoff.

```text
python research.py plan --profile standard --navigation manual --delay 15 --timeout 20 --no-minimize
```

**O** · Inspect stress prerequisites. Approval switches do not lift limits.

```text
python research.py plan --profile stress --approve-stress --approve-volume --campaigns 1
```

**O** · Estimate a bounded rounded workload.

```text
python research.py plan --profile rounded --count 4 --clean --max-files 40 --disk-mib 2048 --reserve-mib 256 --requests 200
```

**O** · Plan repeated focused passes for five active minutes.

```text
python research.py plan --profile rotation --provider dropbox --action right-click --max-seconds 300
```

**O** · Select journeys and both Local routes.

```text
python research.py plan --journey J07 --journey J03 --route general --route redown --count 1
```

**O** · Check separate prerequisites.

```text
python research.py plan --tag "separate qualification" --connection-mode fresh-connection --qualification
```

**O** · Plan the daily Local subset.

```text
python research.py plan --daily --route general
```

**O** · Check daily timing.

```text
python research.py daily --route general --retry 1s --readiness-timeout 90s --max-retries 1 --preview
```

**P** · Execute a small daily pass.

```text
python research.py daily --route general --count 1 --campaigns 1
```

**O** · Select two Local thumbnails.

```text
python research.py acquire --provider local --route general --kind thumbnail --format jpeg --sequential --count 2 --preview
```

**P** · Request one clean fixture capture.

```text
python research.py acquire --provider local --route general --kind screenshot --count 1 --clean --campaigns 1
```

**O** · Review witness mode without a grant.

```text
python research.py plan --provider google --action screenshot --drive-witness --count 1
```

**O** · Use History and plan external review.

```text
python research.py plan --provider onedrive --action thumbnail --retrospective --count 1
```

**O** · Compatibility check only. These switches do not cap the plan.

```text
python research.py plan --match-start --cap 4 --smoke sample.json --count 1
```

**P** · Replace Downloads with Chrome’s absolute folder.

```text
python research.py run --provider local --action thumbnail --downloads "Downloads" --count 1 --campaigns 1
```

**P** · Ask an active journey to pause.

```text
python research.py pause
```

**P** · Continue a paused journey.

```text
python research.py resume
```

**P** · Stop admission and wait for restoration.

```text
python research.py stop
```

## Set up sites and trusted journeys

**O** · Read selection and custom IDs.

```text
python research.py website list
```

**O** · Inspect built-in catalog metadata.

```text
python research.py website show photo-v2
```

**O** · Check local registry syntax.

```text
python research.py website validate canonical
```

**P** · Replace with your approved photo-v2 base. Save the returned ID.

```text
python research.py website add Mirror https://example.org/photos/
```

**P** · Replace ID and address. The edited mirror becomes selected.

```text
python research.py website edit site.123456789abc "Second mirror" https://example.org/photos2/
```

**P** · Switch back to the built-in catalog.

```text
python research.py website select photo-v2
```

**P** · Remove only your own obsolete entry after replacing the ID.

```text
python research.py website remove site.123456789abc confirm
```

**P** · Register a completed pinned legacy contract.

```text
python research.py website import approved-site.json
```

**P** · Verify the selected photo release online.

```text
python research.py pin
```

**P** · Save the prepared installation record.

```text
python research.py setup installation.json
```

**P** · Test Drive visibility from an interactive terminal.

```text
python research.py witness
```

**P** · Replace coordinates with a unique visible legacy anchor on the verified site.

```text
python research.py calibrate site 100 120 80 40 --delay 10 --website canonical
```

**O** · Read the bundled contract and digest without running it.

```text
python research.py load example.py
```

**O** · Review the bundled inspection journey.

```text
python research.py plan --website canonical --custom example.py
```

**P** · Only after reviewing both files, matching load output and preparing the pinned legacy site.

```text
python research.py run --website canonical --custom example.py --trust da84b354fff9153f29fc5d7dc691a750c8e4ea2bac12c637b8e5a6f2df4b172e
```

## Inspect evidence and recover

**O** · Read back the indexed image result. The offline check used a blocked run.

```text
python research.py campaigns export latest
```

**O** · List journey reports.

```text
python research.py reports
```

**P** · Export the latest retained journey.

```text
python research.py export
```

**P** · Create a private provider review with recorder evidence.

```text
python research.py export report.json --out review.json --targeted --session recording.json
```

**P** · Check the report and adjacent artifacts.

```text
python research.py validate report.json
```

**O** · Validate the bundled synthetic recorder example.

```text
python research.py session source-session.json
```

**P** · Correlate older streams and Drive observations.

```text
python research.py attach earlier-run recording.jsonl --drive readback.json
```

**P** · Inspect case changes and elapsed times.

```text
python research.py compare earlier/report.json later/report.json
```

**P** · Save receipt matches for a completed session.

```text
python research.py reconcile report.json recording.json
```

**P** · Prepare review records for passing originals.

```text
python research.py blind report.json
```

**P** · Compare observations by photo ID.

```text
python research.py score report.json observations.json
```

**P** · Write a reduced summary.

```text
python research.py sanitize report.json
```

**P** · Aggregate two sanitized summaries.

```text
python research.py merge first.json second.json
```

**P** · Check recorded scope and pins before reuse.

```text
python research.py plan --replay plan.json
```

**P** · Request a new pass after checking for duplicate writes.

```text
python research.py run --replay plan.json --campaigns 1
```

**P** · Inspect unattempted cases.

```text
python research.py run --remaining report.json --preview
```

**P** · Request the reviewed remaining cases once.

```text
python research.py run --remaining report.json --campaigns 1
```

**O** · Inspect restoration scope without checking a live marker.

```text
python research.py recover --review 20260101-120000-1234abcd --preview
```

**P** · Use the actual pending journey ID.

```text
python research.py recover --review 20260101-120000-1234abcd
```

**P** · Only after independently accounting for every ambiguous or pending operation.

```text
python research.py recover --review 20260101-120000-1234abcd --resolved
```
