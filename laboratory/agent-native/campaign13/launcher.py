"""Thin, local Tk views. All actions use the CLI dispatcher."""

import json
import os
import queue
import shlex
import subprocess
import threading
import tkinter as tk
from tkinter import ttk, messagebox, simpledialog, filedialog
import research as lab
from sites import canonical
from routes import ROUTES
import photos

WORK = {
    "Standard — Full Campaign": "standard",
    "All Journeys": "all",
    "Smoke Test": "smoke",
    "Extended Stress Testing": "stress",
    "Select Individual Journeys": "selected",
    "Custom Python Journey": "custom",
}


class Launcher:
    def __init__(self, root):
        self.root = root
        self.events = queue.Queue()
        self.history = []
        self.cursor = 0
        self.chosen = set()
        self.trusted = None
        self.running = False
        root.title("ReDown Mini  ·  Research Console")
        root.geometry("840x760")
        root.minsize(720, 635)
        style = ttk.Style()
        style.theme_use("clam")
        style.configure(
            ".", font=("TkDefaultFont", 10), background="#f6f7f2", foreground="#182c30"
        )
        style.configure("TButton", padding=(10, 7), background="#ebefe8")
        style.configure(
            "Run.TButton",
            background="#006654",
            foreground="white",
            font=("TkDefaultFont", 11, "bold"),
        )
        style.map("Run.TButton", background=[("active", "#004b41")])
        style.configure("TCombobox", padding=6)
        frame = ttk.Frame(root, padding=20)
        frame.pack(fill="both", expand=True)
        for i in [0, 1]:
            frame.columnconfigure(i, weight=1, uniform="controls")
        frame.rowconfigure(12, weight=1)

        def label(text, row, col=0, span=1, **kwargs):
            item = ttk.Label(frame, text=text, **kwargs)
            item.grid(row=row, column=col, columnspan=span, sticky="w", pady=(9, 4))
            return item

        label(
            "ReDown  /  Research laboratory",
            0,
            span=2,
            font=("TkDefaultFont", 19, "bold"),
        )
        label(
            "KIT  0.1.11     /     MINI  0.1.10     •     Photo v2     /     Dedicated profile only",
            1,
            span=2,
            foreground="#006654",
        )

        def combo(title, row, col, values):
            label(title, row, col)
            item = ttk.Combobox(frame, values=values, state="readonly")
            item.current(0)
            item.grid(row=row + 1, column=col, padx=(0, 10), sticky="ew")
            return item

        self.mode = combo(
            "Connection mode",
            2,
            0,
            ["Already Connected", "Fresh Connection / Full Qualification"],
        )
        self.work = combo("Campaign workload", 2, 1, list(WORK))
        self.work.bind("<<ComboboxSelected>>", self.workload)
        self.nav = combo(
            "Website navigation", 4, 0, ["Navigate manually", "Navigate automatically"]
        )
        label("Startup delay (seconds)", 4, 1)
        self.delay = tk.Entry(frame, relief="solid", bd=1, font=("TkDefaultFont", 11))
        self.delay.grid(row=5, column=1, sticky="nsew", padx=(0, 10))
        self.placeholder = "Example: 30"
        self.delay.bind("<FocusIn>", self.focus_delay)
        self.delay.bind("<FocusOut>", self.blur_delay)
        self.blur_delay()
        label("Research website", 6)
        self.minimize = tk.BooleanVar(value=True)
        ttk.Checkbutton(
            frame, text="Minimize launcher upon starting", variable=self.minimize
        ).grid(row=6, column=1, sticky="w")
        self.site = ttk.Combobox(frame, state="readonly")
        self.site.grid(row=7, column=0, padx=(0, 10), sticky="ew")
        self.site.bind(
            "<<ComboboxSelected>>",
            lambda e: self.site_note.config(text=self.sites[self.site_id()]["url"]),
        )
        buttons = ttk.Frame(frame)
        buttons.grid(row=7, column=1, sticky="w")
        for name, fn in [
            ("Add", self.add),
            ("Edit", lambda: self.add(True)),
            ("Remove", self.remove),
            ("Setup", self.setup),
        ]:
            ttk.Button(buttons, text=name, command=fn).pack(side="left", padx=(0, 5))
        self.site_note = label("", 8, span=2, foreground="#465963")
        self.reload()
        bar = ttk.Frame(frame)
        bar.grid(row=9, column=0, columnspan=2, sticky="ew", pady=9)
        self.route = tk.StringVar(value="general")
        self.count = tk.StringVar(value="2")
        self.kind = tk.StringVar(value="all")
        self.bind_witness = tk.BooleanVar()
        self.witness_note = tk.StringVar(
            value="Needs operator" if lab.config().get("witness") else "Not configured"
        )
        self.run = ttk.Button(
            bar, text="Run Campaign", style="Run.TButton", command=self.start
        )
        self.run.pack(side="left")
        ttk.Button(
            bar, text="Full Journey Suite", command=lambda: self.start(True)
        ).pack(side="left", padx=5)
        for text in ["Pause", "Resume", "Stop"]:
            ttk.Button(
                bar, text=text, command=lambda v=text: self.issue([v.lower()])
            ).pack(side="left", padx=2)
        ttk.Button(bar, text="Daily", command=lambda: self.quick("daily")).pack(
            side="left"
        )
        ttk.Button(bar, text="Acquire", command=self.acquire_dialog).pack(side="left")
        self.status = label("Idle", 10, span=2, foreground="#006654", wraplength=710)
        if (lab.HOME / "restore.json").exists():
            prior = json.loads((lab.HOME / "restore.json").read_bytes())
            if not prior["resolved"]:
                self.status.config(
                    text="RESTORE_PENDING · Review private/restore.json · recover --review "
                    + prior["run"]
                )
        label("Research Console", 11, font=("TkDefaultFont", 12, "bold"))
        tools = ttk.Frame(frame)
        tools.grid(row=11, column=1, sticky="e")
        for title, fn in [
            ("Copy", self.copy),
            ("Clear", lambda: self.issue(["clear"])),
            ("Open Reports Folder", self.open_reports),
        ]:
            ttk.Button(tools, text=title, command=fn).pack(side="left")
        self.console = tk.Text(
            frame,
            bg="#11292b",
            fg="#e3f4e7",
            font=("TkFixedFont", 10),
            height=9,
            width=60,
            padx=12,
            pady=8,
            wrap="word",
            state="disabled",
        )
        self.console.grid(row=12, column=0, columnspan=2, sticky="nsew", pady=5)
        line = ttk.Frame(frame)
        line.grid(row=13, column=0, columnspan=2, sticky="ew")
        self.input = ttk.Entry(line)
        self.input.pack(side="left", fill="x", expand=True, ipady=6)
        self.input.bind("<Return>", self.enter)
        self.input.bind("<Up>", lambda e: self.history_move(-1))
        self.input.bind("<Down>", lambda e: self.history_move(1))
        ttk.Button(line, text="Execute", command=self.enter).pack(side="right")
        if (lab.HOME / "restore.json").exists():
            state = json.loads((lab.HOME / "restore.json").read_bytes())
            if not state["resolved"]:
                self.log(
                    "RESTORE_PENDING · "
                    + str(state.get("transition"))
                    + " · "
                    + state["run"]
                )
        self.log(
            "Reports  "
            + str(lab.RUNS)
            + "\nType help to list commands. Prepare the extension and select a workload."
        )
        self.root.after(100, self.pump)
        self.root.protocol("WM_DELETE_WINDOW", self.close)

    def close(self):
        if self.running:
            self.issue(["stop"])
            self.log("Stopping. Close after the report is saved.")
        else:
            self.root.destroy()

    def focus_delay(self, event=None):
        if self.delay.get() == self.placeholder:
            self.delay.delete(0, "end")
        self.delay.config(fg="#182c30")

    def blur_delay(self, event=None):
        if not self.delay.get():
            self.delay.insert(0, self.placeholder)
            self.delay.config(fg="#004cff")

    def reload(self):
        data = lab.dispatch(["website", "list"])
        self.sites = {"photo-v2": photos.PROFILE, **data["sites"]}
        self.site["values"] = [s["name"] + "  ·  " + k for k, s in self.sites.items()]
        self.site.current(0)
        s = self.sites["photo-v2"]
        self.site_note.config(
            text=s["url"][:64] + "    " + (s.get("revision") or "Unqualified")[:12]
        )

    def site_id(self):
        return list(self.sites)[self.site.current()]

    def add(self, edit=False):
        key = self.site_id()
        name = simpledialog.askstring("Website", "Display name")
        if not name:
            return
        url = simpledialog.askstring("Website", "HTTPS start URL")
        if not url:
            return
        try:
            url = canonical(url)
        except ValueError:
            return self.log("Invalid website address.")
        if messagebox.askyesno(
            "Confirm registration",
            url + "\nNo site permissions or compatibility granted.",
        ):
            self.issue(["website", *(["edit", key] if edit else ["add"]), name, url])

    def remove(self):
        if messagebox.askyesno("Remove entry", "Remove this local profile only?"):
            self.issue(["website", "remove", self.site_id(), "confirm"])

    def quick(self, command, extra=None):
        args = [
            command,
            "--count",
            self.count.get(),
            "--route",
            self.route.get(),
            "--delay",
            (
                self.delay.get()
                if self.delay.get() not in ("", self.placeholder)
                else "30"
            ),
        ]
        if command == "acquire":
            args += ["--kind", self.kind.get(), "--sequential"]
        if self.bind_witness.get():
            args.append("--drive-witness")
        if not self.minimize.get():
            args.append("--no-minimize")
        self.issue(args + (extra or []))

    def acquire_dialog(self):
        dialog = tk.Toplevel(self.root)
        dialog.title("Photo v2 · Sequential acquisition")
        for title, var, values in [
            ("Destination", self.route, list(ROUTES)),
            (
                "Representation",
                self.kind,
                ["all", "original", "thumbnail", "screenshot"],
            ),
            ("Count", self.count, ["2", "5", "10"]),
        ]:
            ttk.Label(dialog, text=title).pack(anchor="w", padx=15, pady=4)
            ttk.Combobox(
                dialog, textvariable=var, values=values, state="readonly"
            ).pack(fill="x", padx=15)
        ttk.Checkbutton(
            dialog,
            text="Use separate Drive witness this run",
            variable=self.bind_witness,
        ).pack(padx=15, pady=8)
        ttk.Label(
            dialog, text="For 5 or 10, supply --smoke REPORT in the console."
        ).pack(padx=15)
        ttk.Button(
            dialog, text="Preview", command=lambda: self.quick("acquire", ["--preview"])
        ).pack(side="left", padx=15, pady=12)
        ttk.Button(
            dialog,
            text="Start",
            command=lambda: (dialog.destroy(), self.quick("acquire")),
        ).pack(side="right", padx=15)

    def setup(self):
        if self.running:
            return
        data = lab.config()
        window = tk.Toplevel(self.root)
        window.title("Setup · Starting Extension State")
        pages = ttk.Notebook(window)
        pages.pack(fill="both", expand=True, padx=14, pady=12)
        state, policy, drive = [ttk.Frame(pages, padding=12) for _ in range(3)]
        for page, name in [
            (state, "Starting Extension State"),
            (policy, "Timing"),
            (drive, "Independent Drive verification"),
        ]:
            pages.add(page, text=name)
        ttk.Label(
            state, text="Saved screenshot destinations · separate from Right Click +"
        ).pack(anchor="w")
        self.declared = {}
        for provider in dict.fromkeys(r.provider for r in ROUTES.values()):
            box = ttk.LabelFrame(
                state,
                text=next(r.group for r in ROUTES.values() if r.provider == provider),
                padding=6,
            )
            box.pack(fill="x", pady=6)
            for k, r in ROUTES.items():
                if r.provider != provider or not r.enabled:
                    continue
                var = self.declared[k] = tk.BooleanVar(
                    value=k in data.get("routes", [])
                )
                ttk.Checkbutton(
                    box, text=r.label + "   ·   " + r.subtitle, variable=var
                ).pack(anchor="w")
        mode = tk.StringVar(value=data.get("mode", "unknown"))
        ttk.Label(
            state, text="Routing mode · saved, paused imported rules, imported, unknown"
        ).pack(anchor="w")
        ttk.Combobox(
            state,
            textvariable=mode,
            state="readonly",
            values=["unknown", "saved", "paused", "imported"],
        ).pack(anchor="w")
        folder = tk.StringVar(value=data.get("downloads", ""))
        ttk.Button(
            state,
            text="Choose dedicated Downloads directory",
            command=lambda: folder.set(
                filedialog.askdirectory(parent=window) or folder.get()
            ),
        ).pack(anchor="w", pady=5)
        ttk.Label(state, textvariable=folder, wraplength=470).pack(anchor="w")
        confirm = tk.BooleanVar()
        ttk.Checkbutton(
            state,
            text="Confirm these choices, assigned shortcuts and isolated test profile",
            variable=confirm,
        ).pack(anchor="w")

        def entry(parent, title, value):
            var = tk.StringVar(value=value)
            ttk.Label(parent, text=title).pack(anchor="w", pady=(7, 1))
            ttk.Entry(parent, textvariable=var, width=52).pack(anchor="w", fill="x")
            return var

        fields = {
            k: entry(policy, title, data.get("timing", {}).get(k, value))
            for k, title, value in [
                ("retry", "Retry interval (ms or s)", "10s"),
                ("readiness_timeout", "Readiness timeout (ms or s)", "120s"),
                ("max_retries", "Retries after first attempt (0–5)", 2),
            ]
        }
        chrome = entry(policy, "Installed Chrome version", data.get("chrome", ""))
        ttk.Label(
            policy, text="Capture pacing is independent of the retry interval."
        ).pack(anchor="w", pady=10)
        w = data.get("witness", {})
        ttk.Label(drive, textvariable=self.witness_note).pack(anchor="w")
        ids = {
            k: entry(drive, title, w.get(k, ""))
            for k, title in [
                ("account", "Test account permission ID"),
                ("root", "My Drive root ID"),
                ("folder", "Managed redown folder ID, if used"),
                ("probe", "Existing ReDown test file ID for visibility"),
            ]
        }
        capacity = entry(
            drive,
            "Available Drive quota in MiB",
            data.get("driveFreeBytes", 0) // 1048576,
        )
        exclusive = tk.BooleanVar(value=w.get("exclusive", False))
        content = tk.BooleanVar(value=w.get("content", False))
        ttk.Checkbutton(
            drive,
            text="Dedicated authorized test account and exclusive time slot",
            variable=exclusive,
        ).pack(anchor="w")
        ttk.Checkbutton(
            drive,
            text="Allow read-only screenshot content verification",
            variable=content,
        ).pack(anchor="w")
        ttk.Checkbutton(
            drive,
            text="Prompt for independent grant on this launch",
            variable=self.bind_witness,
        ).pack(anchor="w")
        ttk.Button(
            drive,
            text="Test saved Drive visibility",
            command=lambda: self.issue(["witness"]),
        ).pack(anchor="w")
        ttk.Button(
            drive,
            text="Reconcile recorder export",
            command=lambda: self.reconcile_dialog(window),
        ).pack(anchor="w")

        def save(align=False):
            if (
                not confirm.get()
                or not folder.get()
                or not lab.Path(folder.get()).is_dir()
            ):
                return messagebox.showerror(
                    "Setup",
                    "Confirm the dedicated directory and starting state.",
                    parent=window,
                )
            if align and not messagebox.askyesno(
                "Match starting state",
                "Allow physical changes to match the declared screenshot choices and retain this baseline?",
                parent=window,
            ):
                return
            try:
                timing = {k: v.get() for k, v in fields.items()}
                timing["max_retries"] = int(timing["max_retries"])
                grant = {k: v.get().strip() for k, v in ids.items() if v.get().strip()}
                if grant:
                    grant.update(exclusive=exclusive.get(), content=content.get())
                record = dict(
                    identity=lab.IDENTITY,
                    version=lab.BUILD,
                    dedicated=True,
                    confirmed=True,
                    mode=mode.get(),
                    chrome=chrome.get(),
                    downloads=folder.get(),
                    routes=[k for k, v in self.declared.items() if v.get()],
                    timing=timing,
                    drive=bool(grant),
                    driveFreeBytes=int(capacity.get()) * 1048576,
                    witness=grant,
                    qualification=bool(self.mode.current()),
                )
                path = lab.HOME / "installation.json"
                with lab.lock():
                    lab.HOME.mkdir(mode=0o700, exist_ok=True, parents=True)
                    (lab.HOME / "anchors").mkdir(exist_ok=True)
                    (lab.Path(folder.get()) / ".redown-test").touch(exist_ok=True)
                    lab.ev.write(path, record)
                lab.dispatch(["setup", str(path)])
                self.log(
                    "Confirmed baseline " + str(record["routes"]) + " · " + mode.get()
                )
                self.witness_note.set("Needs operator" if grant else "Not configured")
                window.destroy()
                if align:
                    self.issue(["run", "--journey", "J00", "--match-start"])
            except Exception as e:
                messagebox.showerror("Setup", lab.error(e), parent=window)

        ttk.Button(window, text="Confirm Setup", command=save).pack(
            side="left", padx=14, pady=10
        )
        ttk.Button(
            window, text="Match starting state", command=lambda: save(True)
        ).pack(side="right", padx=14, pady=10)

    def reconcile_dialog(self, window):
        report = filedialog.askopenfilename(
            parent=window, title="Select private XIV report.json"
        )
        if report:
            session = filedialog.askopenfilename(
                parent=window, title="Select owner-authorized JSON session"
            )
            if session:
                self.issue(["reconcile", report, session])

    def workload(self, event=None):
        profile = WORK[self.work.get()]
        self.run.config(
            text={
                "custom": "Run Custom Journey",
                "selected": "Run Selected Journeys",
                "all": "Run All Journeys",
            }.get(profile, "Run Campaign"),
            state="disabled" if profile == "custom" and not self.trusted else "normal",
        )
        if profile == "custom":
            self.input.focus_set()
            self.log(
                '[INPUT REQUIRED] Specify the script location.\nload "/home/user/journeys/custom_test.py"\nload "C:\\Research\\Journeys\\custom_test.py"'
            )
        if profile == "selected":
            self.select()

    def select(self):
        popup = tk.Toplevel(self.root)
        popup.title("Select Individual Journeys")
        filt = tk.StringVar()
        ttk.Entry(popup, textvariable=filt).pack(fill="x")
        count = ttk.Label(popup)
        count.pack()
        canvas = tk.Canvas(popup, width=530, height=370)
        scroll = ttk.Scrollbar(popup, orient="vertical", command=canvas.yview)
        canvas.configure(yscrollcommand=scroll.set)
        scroll.pack(side="right", fill="y")
        canvas.pack(fill="both", expand=True)
        area = ttk.Frame(canvas)
        canvas.create_window(0, 0, window=area, anchor="nw")

        def draw(*_):
            for w in area.winfo_children():
                w.destroy()
            for j, row in lab.REGISTRY.items():
                label = j + "  " + row["title"] + "  ·  " + row["tier"]
                if filt.get().lower() not in label.lower():
                    continue
                var = tk.BooleanVar(value=j in self.chosen)

                def toggle(key=j, v=var):
                    (self.chosen.add if v.get() else self.chosen.discard)(key)
                    count.config(text=f"{len(self.chosen)} selected")

                item = ttk.Checkbutton(area, text=label, variable=var, command=toggle)
                item.value = var
                item.pack(anchor="w")
            count.config(text=f"{len(self.chosen)} selected")
            area.update_idletasks()
            canvas.configure(scrollregion=canvas.bbox("all"))

        filt.trace_add("write", draw)
        draw()
        for text, fn in [
            ("Select all", lambda: (self.chosen.update(lab.REGISTRY), draw())),
            ("Clear", lambda: (self.chosen.clear(), draw())),
            ("Done", popup.destroy),
        ]:
            ttk.Button(popup, text=text, command=fn).pack(side="left")

    def start(self, all_cases=False):
        p = "all" if all_cases else WORK[self.work.get()]
        argv = [
            "run",
            "--website",
            self.site_id(),
            "--navigation",
            ["manual", "automatic"][self.nav.current()],
            "--delay",
            "30" if self.delay.get() in ["", self.placeholder] else self.delay.get(),
        ]
        if self.mode.current():
            argv += ["--connection-mode", "fresh-connection", "--qualification"]
        if not self.minimize.get():
            argv += ["--no-minimize"]
        if p == "selected":
            if not self.chosen:
                return self.select()
            for key in sorted(self.chosen):
                argv += ["--journey", key]
        elif p == "custom":
            if not self.trusted:
                return self.workload()
            argv += [
                "--custom",
                self.trusted["path"],
                "--trust",
                self.trusted["sha256"],
            ]
        else:
            argv += ["--profile", p]
        if self.bind_witness.get() and self.site_id() == "photo-v2":
            argv.append("--drive-witness")
        if p == "stress":
            if not messagebox.askyesno(
                "Stress budget", "Allow the bounded stress workload on this test setup?"
            ):
                return
            argv.append("--approve-stress")
        self.issue(argv)

    def enter(self, event=None):
        text = self.input.get()
        self.input.delete(0, "end")
        try:
            argv = lab.command(text)
        except ValueError:
            return self.log("Malformed command")
        if not argv:
            return
        if (
            argv[0]
            in [
                "help",
                "status",
                "clear",
                "list-journeys",
                "reports",
                "pause",
                "resume",
                "stop",
            ]
            and len(argv) == 1
        ):
            self.history = (self.history + [text])[-50:]
            self.cursor = len(self.history)
        if argv == ["run", "--custom"] and self.trusted:
            argv += [self.trusted["path"], "--trust", self.trusted["sha256"]]
        self.issue(argv)

    def issue(self, argv):
        try:
            if argv == ["clear"]:
                self.console.config(state="normal")
                self.console.delete("1.0", "end")
                self.console.config(state="disabled")
                return
            if argv[0] == "gui":
                raise ValueError("NESTED_GUI")
            if argv[0] in ["calibrate", "controlled"]:
                if self.running:
                    raise ValueError("RUN_LOCKED")
                self.root.iconify()

                def capture():
                    try:
                        result = lab.dispatch(argv)
                    except Exception as e:
                        result = {"error": lab.error(e)}
                    self.events.put(("done", result))

                threading.Thread(target=capture).start()
                return
            lab.parser().parse_args(argv)
            self.log(
                "> "
                + (
                    subprocess.list2cmdline(argv)
                    if os.name == "nt"
                    else shlex.join(argv)
                )
            )
            token = None
            if (
                argv[0] == "witness"
                or "--drive-witness" in argv
                and "--preview" not in argv
                and argv[0] != "plan"
            ):
                token = simpledialog.askstring(
                    "Read-only witness",
                    "Separate authorized test witness token only. Never a Chrome token.",
                    show="*",
                )
                if not token:
                    return
            if (
                argv[0] in ("run", "acquire", "daily", "recover")
                and "--preview" not in argv
            ):
                if self.running:
                    raise ValueError("RUN_LOCKED")
                plan = lab.dispatch(
                    [*argv, "--preview"] if argv[0] != "run" else ["plan", *argv[1:]]
                )
                if "timing" in plan:
                    self.log(
                        str(plan["timing"])
                        + " · requests "
                        + str(plan["requestEstimate"])
                    )
                self.log(
                    f"{len(plan['cases'])} selected · ≤ {plan['files']} files · ≤ {plan['maxBytes'] // 1048576} MiB · {plan['durationBudget']} s budget"
                )
                for c in plan["cases"]:
                    if c["prerequisite"]:
                        self.log(c["id"] + " " + c["prerequisite"])
                if plan["customHash"] and (
                    not self.trusted or plan["customHash"] != self.trusted["sha256"]
                ):
                    raise ValueError("TRUST_REQUIRED")
                self.running = True
                self.status.config(
                    text="Click the Chrome window where ReDown is already connected."
                )
                if plan["minimize"]:
                    self.root.iconify()

                def worker():
                    try:
                        result = lab.dispatch(
                            argv, lambda msg: self.events.put(("status", msg)), token
                        )
                    except Exception as e:
                        result = {"error": lab.error(e)}
                    self.events.put(("done", result))

                threading.Thread(target=worker, daemon=False).start()
                return
            if argv == ["resume"] and self.running:
                self.root.iconify()
            result = lab.dispatch(argv, token=token)
            if argv[0] == "witness":
                self.witness_note.set("Authorized / visible · " + str(result))
            if argv[0] == "website":
                self.reload()
            if argv[0] == "load":
                self.trusted = None
                if messagebox.askyesno(
                    "Trust executable Python?", json.dumps(result, indent=2)
                ):
                    self.trusted = result
                    self.run.config(state="normal")
            self.log(json.dumps(result, ensure_ascii=False, indent=1)[:32000])
        except (Exception, SystemExit) as e:
            if argv[0] == "witness":
                self.witness_note.set("Unavailable · " + lab.error(e))
            self.log(lab.error(e))

    def pump(self):
        while not self.events.empty():
            kind, msg = self.events.get()
            if kind == "done":
                self.running = False
                self.root.deiconify()
                self.status.config(
                    text=str(
                        msg.get("restoration")
                        if msg.get("restoration") == "RESTORE_PENDING"
                        else msg.get("blocker") or msg.get("counts", msg)
                    )
                )
                self.log(json.dumps(msg, indent=2))
            else:
                self.status.config(text=msg)
                self.log(msg)
                if msg.startswith("Complete consent"):
                    self.root.deiconify()
        self.root.after(100, self.pump)

    def log(self, text):
        self.console.config(state="normal")
        self.console.insert("end", text + "\n")
        self.console.delete("1.0", "end-600lines")
        self.console.see("end")
        self.console.config(state="disabled")

    def history_move(self, delta):
        self.cursor = max(0, min(len(self.history), self.cursor + delta))
        self.input.delete(0, "end")
        if self.cursor < len(self.history):
            self.input.insert(0, self.history[self.cursor])

    def copy(self):
        self.root.clipboard_clear()
        self.root.clipboard_append(self.console.get("1.0", "end"))

    def open_reports(self):
        lab.RUNS.mkdir(exist_ok=True, parents=True)
        if os.name == "nt":
            os.startfile(lab.RUNS)
        else:
            subprocess.Popen(["xdg-open", str(lab.RUNS)])


def main():
    root = tk.Tk()
    Launcher(root)
    root.mainloop()
