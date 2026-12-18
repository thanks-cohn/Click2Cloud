"""Thin, local Tk views. All actions use the CLI dispatcher."""

import json
import os
import queue
import shlex
import subprocess
import threading
import tkinter as tk
from tkinter import ttk, messagebox, simpledialog, filedialog
import campaigns
import research as lab
from sites import canonical
from routes import ROUTES
import daily14, acquire, uuid, plan14

WORK = {
    "Research rotation": "rotation",
    "Rounded Campaign": "rounded",
    "Local A14": "a14",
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
        self.running = self.busy = self.attempted = False
        self.ticket = self.current = self.expected = None
        root.title("ReDown Mini  ·  Research Console")
        root.geometry(f"900x{min(760, root.winfo_screenheight()-80)}")
        root.minsize(720, 560)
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
        frame = ttk.Frame(root, padding=13)
        frame.pack(fill="both", expand=True)
        for i in [0, 1]:
            frame.columnconfigure(i, weight=1, uniform="controls")
        frame.rowconfigure(13, weight=1)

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
            f"KIT  {plan14.KIT}     /     MINI  {plan14.BUILD}     /     Photo v2     /     Hold F8 to stop, even when minimized",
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
            ["Already Connected", "Fresh Connection"],
        )
        self.work = combo("Campaign workload", 2, 1, list(WORK))
        self.work.bind("<<ComboboxSelected>>", self.workload)
        self.nav = combo(
            "Website navigation", 4, 0, ["Navigate automatically", "Navigate manually"]
        )
        label("Startup delay (seconds)", 4, 1)
        self.delay = tk.Entry(frame, relief="solid", bd=1, font=("TkDefaultFont", 11))
        self.delay.grid(row=5, column=1, sticky="nsew", padx=(0, 10))
        self.placeholder = "10"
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
            lambda e: self.issue(["website", "select", self.site_id()]),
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
        self.site_note = ttk.Label(frame)
        self.site_note.grid(row=6, column=0, sticky="e")
        settings = ttk.Frame(frame)
        settings.grid(row=8, column=0, columnspan=2, sticky="ew", pady=(9, 0))
        limits = ttk.Frame(settings)
        limits.pack(anchor="w")
        self.count = tk.StringVar(value="5")
        self.campaigns = tk.StringVar(value="")
        self.seconds = tk.StringVar(value="7200")
        self.timeout = tk.StringVar(value="10")
        for text, var in [
            ("Images", self.count),
            ("Passes", self.campaigns),
            ("Active seconds", self.seconds),
            ("Handoff s", self.timeout),
        ]:
            ttk.Label(limits, text=text).pack(side="left")
            ttk.Entry(limits, width=6, textvariable=var).pack(side="left", padx=(3, 6))
        ttk.Button(limits, text="Inspect", command=self.inspect).pack(side="left")
        ttk.Button(limits, text="Export Latest", command=self.export).pack(
            side="left", padx=5
        )
        limits = ttk.Frame(settings)
        limits.pack(anchor="w", pady=(5, 0))
        self.scroll_distance = tk.StringVar(value="")
        self.scroll_delay = tk.StringVar(value="")
        for text, var in [
            ("Scroll px", self.scroll_distance),
            ("Scroll delay", self.scroll_delay),
        ]:
            ttk.Label(limits, text=text).pack(side="left", padx=(6, 0))
            ttk.Entry(limits, width=5, textvariable=var).pack(side="left", padx=(3, 4))
        ttk.Label(limits, text="Continuation").pack(side="left", padx=(6, 0))
        self.continuation = ttk.Combobox(
            limits, values=["none", "load-more", "next-page", "auto"], state="readonly", width=10
        )
        self.continuation.current(0)
        self.continuation.pack(side="left", padx=(3, 4))
        timing = ttk.Frame(settings)
        timing.pack(anchor="w", pady=(5, 0))
        ttk.Label(timing, text="Image campaign console").pack(side="left")
        self.min_delay = tk.StringVar()
        self.max_delay = tk.StringVar()
        self.seed = tk.StringVar(value=str(campaigns.DEFAULTS["seed"]))
        for title, value in (("Min delay (s)", self.min_delay),
                             ("Max delay (s)", self.max_delay), ("Seed", self.seed)):
            ttk.Label(timing, text=title).pack(side="left", padx=(10, 3))
            ttk.Entry(timing, width=10, textvariable=value).pack(side="left")
        filters = ttk.Frame(frame)
        filters.grid(row=9, column=0, columnspan=2, sticky="ew", pady=(6, 0))
        for field, choices in [
            ("Provider", plan14.PROVIDERS),
            ("Action", plan14.LABELS),
        ]:
            ttk.Label(filters, text=field).pack(side="left")
            box = ttk.Combobox(
                filters, values=list(choices), state="readonly", width=20
            )
            box.current(0)
            box.pack(side="left", padx=(5, 16))
            setattr(self, field.lower(), box)
        self.reload()
        bar = ttk.Frame(frame)
        bar.grid(row=10, column=0, columnspan=2, sticky="ew", pady=9)
        self.route = tk.StringVar(value="general")
        self.kind = tk.StringVar(value="all")
        self.bind_witness = tk.BooleanVar()
        self.witness_note = tk.StringVar(
            value="Needs operator" if lab.config().get("witness") else "Not configured"
        )
        self.run = ttk.Button(
            bar, text="Start", style="Run.TButton", command=self.start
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
        self.status = label(
            "F8 Stop · F9 Pause / resume · Manual recorder defaults to 4 h, 8 reports, 20,000 events",
            11,
            span=2,
            foreground="#006654",
            wraplength=710,
        )
        if (lab.HOME / "restore.json").exists():
            try:
                prior = json.loads((lab.HOME / "restore.json").read_bytes())
                if type(prior["resolved"]) is not bool:
                    raise ValueError()
            except Exception:
                prior = dict(resolved=False, run="unreadable marker")
            prior.setdefault("run", "unknown")
            if not prior["resolved"]:
                self.status.config(
                    text="RESTORE_PENDING · Review private/restore.json · recover --review "
                    + prior["run"]
                )
        label("Research Console", 12, font=("TkDefaultFont", 12, "bold"))
        tools = ttk.Frame(frame)
        tools.grid(row=12, column=1, sticky="e")
        for title, fn in [
            ("Copy", self.copy),
            ("Clear", lambda: self.issue(["clear"])),
            ("Choose Run", lambda: self.export(True)),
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
        self.console.grid(row=13, column=0, columnspan=2, sticky="nsew", pady=5)
        line = ttk.Frame(frame)
        line.grid(row=14, column=0, columnspan=2, sticky="ew")
        self.input = ttk.Entry(line)
        self.input.pack(side="left", fill="x", expand=True, ipady=6)
        self.input.bind("<Return>", self.enter)
        self.input.bind("<Up>", lambda e: self.history_move(-1))
        self.input.bind("<Down>", lambda e: self.history_move(1))
        ttk.Button(line, text="Execute", command=self.enter).pack(side="right")
        if (lab.HOME / "restore.json").exists():
            state = prior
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
        if self.busy:
            return self.log("Wait for the export or cancel the chooser.")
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
        self.sites = data["sites"]
        self.site["values"] = [s["name"] + "  ·  " + k for k, s in self.sites.items()]
        self.site.current(list(self.sites).index(data["selected"]))
        s = self.sites[self.site_id()]
        self.site_note.config(text=s["url"][:39])

    def site_id(self):
        return list(self.sites)[self.site.current()]

    def add(self, edit=False):
        if self.running or self.busy:
            return self.log("Wait for completion.")
        key = self.site_id()
        site = self.sites[key]
        name = simpledialog.askstring(
            "Website", "Display name", initialvalue=site["name"] if edit else ""
        )
        edit = edit and key.startswith("site.")
        if not name:
            return
        url = simpledialog.askstring(
            "Website", "HTTPS start URL", initialvalue=site["url"] if edit else ""
        )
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
        if self.running or self.busy:
            return self.log("Wait for completion.")
        if messagebox.askyesno("Remove entry", "Remove this local profile only?"):
            self.issue(["website", "remove", self.site_id(), "confirm"])

    def filters(self):
        return [
            "--provider",
            plan14.PROVIDERS[self.provider.get()],
            "--action",
            plan14.LABELS[self.action.get()],
        ]

    def quick(self, command, extra=None):
        if self.running or self.busy:
            return self.log("Wait for completion.")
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
                else "10"
            ),
        ]
        args += self.limits()
        if command == "acquire":
            args += ["--kind", self.kind.get(), "--sequential"]
        if self.bind_witness.get():
            args.append("--drive-witness")
        if not self.minimize.get():
            args.append("--no-minimize")
        self.issue(
            args + self.filters() + ["--website", self.site_id()] + (extra or [])
        )

    def acquire_dialog(self):
        if self.running or self.busy:
            return self.log("Wait for completion.")
        dialog = tk.Toplevel(self.root)
        dialog.title("Photo v2 · Sequential acquisition")
        for title, var, values in [
            ("Destination", self.route, list(ROUTES)),
            (
                "Representation",
                self.kind,
                ["all", "original", "thumbnail", "screenshot"],
            ),
            ("Count", self.count, []),
        ]:
            ttk.Label(dialog, text=title).pack(anchor="w", padx=15, pady=4)
            ttk.Combobox(
                dialog,
                textvariable=var,
                values=values,
                state="readonly" if values else "normal",
            ).pack(fill="x", padx=15)
        ttk.Checkbutton(
            dialog,
            text="Use separate Drive witness this run",
            variable=self.bind_witness,
        ).pack(padx=15, pady=8)
        ttk.Label(
            dialog,
            text="All + All uses Shelf screenshots. Filters isolate individual destinations.",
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
        if self.running or self.busy:
            return
        data = lab.config()
        window = tk.Toplevel(self.root)
        window.title("Setup · Research")
        pages = ttk.Notebook(window)
        pages.pack(fill="both", expand=True, padx=14, pady=12)
        state, policy, drive = [ttk.Frame(pages, padding=12) for _ in range(3)]
        for page, name in [
            (state, "Downloads"),
            (policy, "Timing"),
            (drive, "Independent Drive verification"),
        ]:
            pages.add(page, text=name)
        from acquire import downloads

        ttk.Label(
            state,
            text="Use Chrome’s actual download folder. The lab reads routes from the Shelf.",
        ).pack(anchor="w")
        folder = tk.StringVar(value=data.get("downloads", str(downloads())))
        ttk.Button(
            state,
            text="Choose dedicated Downloads directory",
            command=lambda: folder.set(
                filedialog.askdirectory(parent=window) or folder.get()
            ),
        ).pack(anchor="w", pady=5)
        ttk.Label(state, textvariable=folder, wraplength=470).pack(anchor="w")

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
                ("max_retries", "Retries after a confirmed failed setting change", 2),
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

        def save():
            if self.running or self.busy:
                return
            if not folder.get() or not lab.Path(folder.get()).is_dir():
                return messagebox.showerror(
                    "Setup", "Choose your Chrome download folder.", parent=window
                )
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
                    mode="unknown",
                    chrome=chrome.get(),
                    downloads=folder.get(),
                    routes=[],
                    timing=timing,
                    drive=bool(grant),
                    witness=grant,
                )
                path = lab.HOME / "installation.json"
                with lab.lock():
                    lab.HOME.mkdir(mode=0o700, exist_ok=True, parents=True)
                    (lab.HOME / "anchors").mkdir(exist_ok=True)

                    lab.ev.write(path, record)
                lab.dispatch(["setup", str(path)])
                self.log("Saved download folder and optional preferences")
                self.witness_note.set("Needs operator" if grant else "Not configured")
                window.destroy()
            except Exception as e:
                messagebox.showerror("Setup", lab.error(e), parent=window)

        ttk.Button(window, text="Save", command=save).pack(
            side="left", padx=14, pady=10
        )

    def limits(self):
        flags = ["--timeout", self.timeout.get()]
        if self.campaigns.get().strip():
            flags += ["--campaigns", self.campaigns.get()]
        if self.seconds.get().strip():
            flags += ["--max-seconds", self.seconds.get()]
        if self.scroll_distance.get().strip():
            flags += ["--scroll-distance", self.scroll_distance.get().strip()]
        if self.scroll_delay.get().strip():
            flags += ["--scroll-delay", self.scroll_delay.get().strip()]
        if self.continuation.get() != "none":
            flags += ["--continuation", self.continuation.get()]
        return flags

    def inspect(self):
        self.issue(
            [
                "inspect",
                "--delay",
                self.delay.get() or "10",
                "--timeout",
                self.timeout.get(),
            ]
        )

    def job(self, kind, work):
        if self.busy or self.running or lab.state().get("run"):
            return self.log("Wait for the current job to finish.")
        self.busy = True

        def worker():
            try:
                value = work()
            except Exception as exc:
                self.events.put(("export-error", lab.error(exc)))
            else:
                self.events.put((kind, value))

        threading.Thread(target=worker, daemon=False).start()

    def export(self, previous=False):
        if previous:
            return self.job("history", lambda: daily14.history(lab))

        def read():
            path = self.current if self.attempted else daily14.latest(lab)
            row = daily14.snapshot(path, self.expected)
            if path.name == "report.json":
                lab.dispatch(["validate", str(path)])
            return dict(path=path, run=row["run"], time=row["start"]["utc"])

        self.job("save", read)

    def choose(self, rows):
        if not rows:
            self.busy = False
            return self.log("No saved runs in " + str(lab.RUNS))
        win = tk.Toplevel(self.root)
        win.title("Choose a retained run")
        table = ttk.Treeview(
            win,
            columns=("run", "UTC", "status", "passes"),
            show="headings",
            selectmode="browse",
        )
        for key, width in zip(table["columns"], [210, 225, 270, 65]):
            table.column(key, width=width)
            table.heading(key, text=key.title())
        for i, r in enumerate(rows):
            table.insert(
                "",
                "end",
                iid=str(i),
                values=(r["run"], r["time"], r["status"], r["campaigns"]),
            )
        scroll = ttk.Scrollbar(win, command=table.yview)
        table.configure(yscrollcommand=scroll.set)
        scroll.pack(side="right", fill="y")
        table.pack(fill="both", expand=True)

        def close():
            self.busy = False
            win.destroy()

        def save():
            if not table.selection():
                return
            row = rows[int(table.selection()[0])]
            if not row["path"]:
                return self.log("Report unavailable · " + row["run"])
            win.destroy()
            self.save_as(row)

        ttk.Button(win, text="Export selected", command=save).pack(side="left")
        ttk.Button(win, text="Cancel", command=close).pack(side="right")
        win.protocol("WM_DELETE_WINDOW", close)
        win.grab_set()

    def save_as(self, row):
        path = row["path"]
        label = "research" if path.name == "report.json" else "partial"
        try:
            dest = filedialog.asksaveasfilename(
                title=f"Export {label} · {row['run']} · {row['time']}",
                initialfile=f"{row['run']}-{label}-{uuid.uuid4().hex[:8]}.json",
                defaultextension=".json",
            )
        finally:
            self.busy = False
        if dest:
            self.job(
                "export", lambda: lab.dispatch(["export", str(path), "--out", dest])
            )

    def reconcile_dialog(self, window):
        if self.running or self.busy:
            return self.log("Wait for completion.")
        report = filedialog.askopenfilename(
            parent=window, title="Select private report.json"
        )
        if report:
            session = filedialog.askopenfilename(
                parent=window, title="Select owner-authorized JSON session"
            )
            if session:
                self.issue(["reconcile", report, session])

    def workload(self, event=None):
        if self.running or self.busy:
            return self.log("Wait for completion.")
        profile = WORK[self.work.get()]
        self.run.config(
            text={
                "custom": "Run Custom Journey",
                "selected": "Run Selected Journeys",
                "all": "Run All Journeys",
            }.get(profile, "Start"),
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
        if self.running or self.busy:
            return self.log("Wait for completion.")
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
        if self.running or self.busy:
            return self.log("Wait for completion.")
        p = "all" if all_cases else WORK[self.work.get()]
        argv = [
            "run",
            "--website",
            self.site_id(),
            "--navigation",
            ["automatic", "manual"][self.nav.current()],
            "--delay",
            "10" if self.delay.get() in ["", self.placeholder] else self.delay.get(),
        ]
        if p in ("rounded", "a14"):
            if p == "a14":
                argv[0] = "acquire"
                argv += ["--kind", "all"]
        if argv[2] not in ("canonical", "local") and p != "custom":
            argv += ["--count", self.count.get()]
        argv += self.limits()
        if self.mode.current():
            argv += ["--connection-mode", "fresh-connection"]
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
        elif p != "a14":
            argv += ["--profile", p]
        if self.bind_witness.get() and self.provider.get() in ("All", "Google Drive") and self.site_id() not in ("local", "canonical"):
            argv.append("--drive-witness")
        self.issue(argv + self.filters())

    def campaign_args(self, argv):
        # Only image commands use this planner. Explicit command values win.
        if not (
            argv[:2] == ["campaigns", "run"]
            or argv[:1] == ["run"] and campaigns.selected(argv)
        ):
            return argv
        seed = self.seed.get().strip()
        fields = {
            "--min-delay": self.min_delay.get().strip(),
            "--max-delay": self.max_delay.get().strip(),
            "--seed": seed if seed != str(campaigns.DEFAULTS["seed"]) else "",
        }
        if not any(fields.values()):
            return argv
        result = []
        start = 0
        for end in [i for i, arg in enumerate(argv) if arg == "--next"] + [len(argv)]:
            block = argv[start:end]
            result.extend(block)
            flags = {arg.partition("=")[0] for arg in block}
            if flags == {"--next"}:
                return argv  # Preserve the parser’s empty-group error.
            for flag, value in fields.items():
                if value and flag not in flags:
                    result.append(f"{flag}={value}")
            if "--global" in flags:
                return result + argv[end:]
            start = end
        return result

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
        self.issue(self.campaign_args(argv))

    def issue(self, argv):
        if argv == ["stop"] and self.ticket:
            self.ticket.stop.set()
            self.status.config(text="Stopping · waiting for cleanup and report")
            return
        if (
            self.busy
            or self.running
            and argv[0] not in ("stop", "pause", "resume", "status")
        ):
            return self.log("Wait for completion.")
        if argv[0] in ("export", "validate", "reconcile", "session"):
            return self.job("export", lambda: lab.dispatch(argv))
        try:
            if argv == ["clear"]:
                self.console.config(state="normal")
                self.console.delete("1.0", "end")
                self.console.config(state="disabled")
                return
            if argv[0] == "gui":
                raise ValueError("NESTED_GUI")
            if argv[0] in ["inspect", "calibrate", "controlled"]:
                if self.running:
                    raise ValueError("RUN_LOCKED")
                self.running = True
                self.root.iconify()

                def capture():
                    try:
                        result = lab.dispatch(argv)
                    except Exception as e:
                        result = {"error": lab.error(e)}
                    self.events.put(("done", result))

                threading.Thread(target=capture).start()
                return
            parsed = lab.parser().parse_args(argv)
            if parsed.command == "campaigns":
                if parsed.suite.get("execute"):
                    if self.running:
                        raise ValueError("RUN_LOCKED")
                    self.ticket = acquire.Start()
                    self.running = True
                    self.root.iconify()

                    def smoke():
                        try:
                            result = lab.dispatch(argv, lambda msg: self.events.put(("status",msg)), accepted=self.ticket)
                        except Exception as ex:
                            result = {"error": lab.error(ex)}
                        self.events.put(("done",result))

                    threading.Thread(target=smoke).start()
                    return
                self.log(json.dumps(lab.dispatch(argv),indent=2))
                return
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
                    f"{len(plan['cases'])} selected · estimate {plan['files']} files / {plan['maxBytes'] // 1048576} MiB · per {plan.get('estimateScope', 'session')} · {plan['durationBudget'] or 'no'} s limit"
                )
                for c in plan["cases"]:
                    if c["prerequisite"]:
                        self.log(c["id"] + " " + c["prerequisite"])
                if plan["customHash"] and (
                    not self.trusted or plan["customHash"] != self.trusted["sha256"]
                ):
                    raise ValueError("TRUST_REQUIRED")
                self.running = self.attempted = True
                self.current = None
                self.ticket = acquire.Start(plan) if "kit" in plan else None
                self.expected = self.ticket.run if self.ticket else None
                self.status.config(
                    text="Preparing Chrome and Bungle · hold F8 to stop · F9 pauses or resumes"
                )
                if plan["minimize"]:
                    self.root.iconify()

                def worker():
                    try:
                        result = lab.dispatch(
                            argv,
                            lambda msg: self.events.put(("status", msg)),
                            token,
                            self.ticket,
                        )
                    except Exception as e:
                        result = {"error": lab.error(e)}
                    try:
                        path = lab.Path(result["report"])
                        row = daily14.snapshot(path, self.expected)
                        if path.parent.parent != lab.RUNS or row["run"] != result.get(
                            "run", row["run"]
                        ):
                            raise ValueError("RUN_MISMATCH")
                        if path.name == "report.json":
                            lab.dispatch(["validate", str(path)])
                        result.update(
                            selected=str(path),
                            selectedTime=row["start"]["utc"],
                            passes=len(row.get("campaigns", [])),
                        )
                    except Exception as exc:
                        result["unavailable"] = lab.error(exc)
                    self.events.put(("run-done", result))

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
            self.log(json.dumps(result, ensure_ascii=False, indent=1))
        except (Exception, SystemExit) as e:
            if argv[0] == "witness":
                self.witness_note.set("Unavailable · " + lab.error(e))
            self.log(lab.error(e))

    def pump(self):
        while not self.events.empty():
            kind, msg = self.events.get()
            if kind in ("export", "export-error"):
                self.busy = False
                self.log("Export or validation · " + str(msg))
                continue
            if kind == "history":
                self.choose(msg)
                continue
            if kind == "save":
                self.save_as(msg)
                continue
            if kind in ("done", "run-done"):
                self.ticket = None
                if kind == "run-done":
                    if msg.get("selected"):
                        self.current = lab.Path(msg["selected"])
                        self.log(
                            f"Export Latest · {self.current.parent.name} · {msg['selectedTime']} · {msg['passes']} passes · {self.current.name}"
                        )
                    else:
                        self.log(
                            "Current report unavailable. Choose Run for earlier reports."
                        )
                self.running = False
                self.root.deiconify()
                self.status.config(
                    text=(
                        "Inspection complete"
                        if "shelf" in msg
                        else str(
                            msg.get("restoration")
                            if msg.get("restoration") == "RESTORE_PENDING"
                            else msg.get("blocker") or msg.get("counts", msg)
                        )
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
        if self.running or self.busy:
            return self.log("Wait for completion.")
        lab.RUNS.mkdir(exist_ok=True, parents=True)
        if os.name == "nt":
            os.startfile(lab.RUNS)
        else:
            subprocess.Popen(["xdg-open", str(lab.RUNS)])


def main():
    root = tk.Tk()
    Launcher(root)
    root.mainloop()
