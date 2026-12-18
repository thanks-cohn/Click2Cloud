# Screenshots and downloads

[ReDown research manual](README.md) · [GUI operation](07-GUI-OPERATION.md)

## Choose the evidence you need

| Goal | Image mode | Expected output |
|---|---|---|
| Keep the displayed resource | `--right-click` | Mini's native menu fetches the displayed source. A thumbnail can remain a thumbnail. |
| Show an image in context | `--screenshot` | Alt+Q captures the visible tab around the located image, including other visible content. |
| Keep both | Both switches or neither in ordinary mode | Native slots first, then captures using the target list from the beginning. Replacements can break one-to-one correspondence. |
| Document a page without picking images | `--viewport-screenshots` | Separate visible captures starting at the top. |
| Document where acquisition reached | `--viewport-after` | A series after each lane, even if some acquisition slots failed. |

To request known **originals** or **thumbnails** explicitly, use photo-v2 journeys with `--kind` or `--action`. A generic URL has no catalog guarantee. The screenshot flag never requests cropped source bytes. Verify the resulting pixels if page content matters.

## Choose a source

The ordinary scan looks for loaded, visible HTTP(S) images intersecting the viewport, at least 72 × 60 displayed pixels, excluding hidden nodes and common advertising, logo, avatar and tracking labels. Frame access, overlays, scrolling and lazy loading affect discovery. Optional local vision suggests additional positions. Candidates still need fresh hit checks. CSS backgrounds, canvas drawings and links to larger files are unreliable targets. JPEG, WebP and PNG filters look at the path suffix, so extensionless URLs may need `all`.

Automatic discovery shuffles batches unless sequential and can prioritize visual matches. It scrolls the window or a nested region. After two stagnant scrolls, continuation can try a visible enabled load-more or next control. These are real clicks based on labels or next links. Check the page before enabling them. Exhaustive tracking records pending, excluded, repeated and unresolved sources but cannot ensure complete coverage of a changing site.

Manual image navigation still opens the requested page. At each prompt release F9, point within 48 pixels of the image center by combined horizontal and vertical distance, hold F9 and release after recognition. Use a distinct visible image each time. F9 has a different role during journey runs.

## Choose a destination

Use the route table in chapter 2. For a native save the runner can enable a missing ready leaf while retaining other choices. For captures it isolates a single destination. Avoid competing edits, imported screenshot rules and uncommitted settings. Keep Alt+Q assigned. Check both settings groups after cleanup.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --route general --viewport-after --viewport-route dropbox-folder --count 2 --preview
```

This plans two native Local results followed by at most two Dropbox views. Confirm Dropbox is connected too. In standalone mode the viewport route can replace the entire provider list. In after mode several acquisition lanes can photograph the same page repeatedly into one folder.

## Control coverage

- Standalone with no distance or bottom request defaults to two views. With distance or bottom and no explicit count, there is no count stop. After mode defaults to the furthest acquisition extent unless distance or bottom is specified.
- An explicit count, including an inherited one, also caps viewport **attempts**. Count, reaching the requested bottom edge in pixels, lack of forward movement or a time limit can end the series. A distance can stop a bottom request early. Set a time budget on infinite pages.
- Use a step smaller than the visible height for overlap. Large steps can leave gaps. The runner does not stitch files or follow pagination during photography. Inspect `top`, `height`, `reached`, `verifiedExtent`, `possibleGaps` and `contentHeightChanged`. Two stationary scrolls can end as exhausted at the bottom or stagnant elsewhere. Continuous mode tries to restore the earlier position before continuing.

For paired discovery across destinations, setting `REDOWN_PAIR_IMAGES` to `1` before launch shares target ordering for matching group, URL and seed when continuous mode is off. A later destination can report `PAIRED_TARGET_UNAVAILABLE`. Leave the variable unset for ordinary independent discovery.
