# Getting started

[ReDown research manual](README.md) · [Complete CLI reference](02-COMPLETE-CLI-REFERENCE.md)

## Install the matching pair

Use the checkout containing this manual and the matching unpacked Mini 0.1.17 distribution. If supplied with archives, compare their SHA-256 hashes with the publisher's checksums before extracting into separate folders. Keep the entire repository or matching kit layout intact for build verification. A previously packaged kit carrying the same version may predate pacing. Try the paced preview in chapter 5 before relying on it.

Install Python 3.10 or newer with pip, venv and Tk, plus desktop Google Chrome 116 or newer. Use an English, unlocked, awake desktop on the primary monitor. Windows needs UI Automation and Win32. Linux needs X11 with XTEST, desktop accessibility, AT-SPI2, session D-Bus, working screen grabs and xclip or xsel. On Debian-family systems typical packages include `python3-venv`, `python3-tk`, `at-spi2-core`, `libxtst6`, `scrot` and `xclip`. A headless browser cannot perform the desktop gestures.

Start in the repository root. The next blocks are platform setup templates. Browser startup and Windows commands were not run during documentation checks. Adjust Chrome and Downloads paths. Use a new, non-default profile folder. Keep these variables in the same terminal. Use a private lab path outside source control.

### Linux shell

```sh
cd laboratory/agent-native/campaign13
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
export REDOWN_LAB="$HOME/ReDown-private"
export REDOWN_USER_DATA_DIR="$HOME/ReDown-test-Chrome"
export REDOWN_DOWNLOADS="$HOME/Downloads"
google-chrome --user-data-dir="$REDOWN_USER_DATA_DIR" --remote-debugging-port=0 --force-renderer-accessibility &
```

### Windows Command Prompt

```cmd
cd /d laboratory\agent-native\campaign13
py -3 -m venv .venv
call .venv\Scripts\activate.bat
python -m pip install -r requirements.txt
set "REDOWN_LAB=%USERPROFILE%\ReDown-private"
set "REDOWN_USER_DATA_DIR=%LOCALAPPDATA%\ReDown-test-Chrome"
set "REDOWN_DOWNLOADS=%USERPROFILE%\Downloads"
start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --user-data-dir="%REDOWN_USER_DATA_DIR%" --remote-debugging-port=0 --force-renderer-accessibility
```

The requirements include jsonschema ≥4.18, Pillow ≥10, psutil ≥5.9, PyAutoGUI ≥0.9.54, Playwright **1.62.0**, pyperclip ≥1.8 and python-xlib ≥0.33 on Linux or comtypes ≥1.4 on Windows. Use a package index carrying the pinned release. Playwright attaches to your running Chrome. Optional OpenCV and NumPy help suggest images, with DOM discovery available if vision fails.

From here onward use `python research.py` in this directory on either system. For a packaged kit you can instead replace that prefix with `sh launch.sh` or `call launch.cmd` from the directory containing the launcher. With no arguments the wrappers open Tk. They check kit hashes when present, choose `REDOWN_PYTHON` (interpreter path), the activated environment or local .venv, and attempt to install missing modules. Relative paths then start at the launcher. Direct invocation defaults to `private` beside research.py, wrappers to `private` beside themselves. Keep `REDOWN_LAB` consistent. Reopen a terminal by returning to this directory, activating the environment and restoring the variables.

## Prepare Chrome once per test profile

1. Close other test windows. Check `chrome://version` for the expected profile path and command line. Keep the debugging socket local. Other programs with access can control the profile. Close this Chrome after settlement.
2. In `chrome://extensions` enable Developer mode, select **Load unpacked** and choose the Mini folder containing manifest.json. Check version 0.1.17 and ID `ajppphdiamdobknpamcheohmdbdbeoal`. Keep Regular in a different profile. Review site permissions including redirects and header access. Pin Mini and confirm Alt+Q in `chrome://extensions/shortcuts`. Keep the Shelf shortcut assigned (normally Ctrl+Shift+8).
3. Set Chrome's Downloads folder to an existing writable dedicated folder matching the variable above. Disable per-file prompts. Open Mini's Shelf and check Settings → Right Click + and Screenshots. Select General Downloads for a Local check, use saved choices and clear pending previews. Allow space for a Recording Session under Debug Mode.
4. For Google Drive, Dropbox or OneDrive, open **Providers**, choose Connect for each desired service, complete its consent flow in Chrome, then check the displayed account, write access, available space and root or managed folder. Leave unavailable providers out of your first test. An optional read-only Drive witness is separate from login. Never put credentials in a command.
5. Run `python research.py preflight`. Check the platform, desktop input, capture, clipboard, package indicators and disk space. This cannot confirm a Chrome connection. For rotation open `python research.py gui` → Setup → Downloads, choose Chrome's actual folder and Save. Close the launcher before running another operator.

## First save

Run these individually from campaign13. First check that the preview shows `execute: false`, one lane, `general`, `right-click` and one planned slot. The second line requests a real save.

```text
python research.py run --url https://redown-research-lab.pages.dev/ --route general --right-click --count 1 --preview
python research.py run --url https://redown-research-lab.pages.dev/ --route general --right-click --count 1
```

Leave Chrome in front and the pointer away from corners. Hold F8 to stop and wait for cleanup. Check `verified` equals 1, no blocker, restored settings, Mini History and the matching file. For a cloud trial replace `general` with one ready route from chapter 2. Review the object in that account before expanding.

For upgrades, finish recovery, export and privately back up your lab and unpacked files. Update Mini in place and Reload in the same profile. Keep the original lab path for the same machine, use a new one for unrelated testing and retain the matching kit to read older reports. Roll back only after settling outstanding work.
