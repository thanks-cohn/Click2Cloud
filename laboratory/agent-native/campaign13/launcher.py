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
            "MINI  0.1.10     •     Desktop journeys     /     Website verification always on",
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
        self.site_note = label("", 8, span=2, foreground="#465963")
        self.reload()
        bar = ttk.Frame(frame)
        bar.grid(row=9, column=0, columnspan=2, sticky="ew", pady=9)
        self.run = ttk.Button(
            bar, text="Run Campaign", style="Run.TButton", command=self.start
        )
        self.run.pack(side="left")
        ttk.Button(bar, text="Run All Journeys", command=lambda: self.start(True)).pack(
            side="left", padx=5
        )
        for text in ["Pause", "Resume", "Stop"]:
            ttk.Button(
                bar, text=text, command=lambda v=text: self.issue([v.lower()])
            ).pack(side="left", padx=2)
        self.status = label("Idle", 10, span=2, foreground="#006654")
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
        self.sites = data["sites"]
        self.site["values"] = [s["name"] + "  ·  " + k for k, s in self.sites.items()]
        self.site.current(list(self.sites).index(data["selected"]))
        s = self.sites[data["selected"]]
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

    def setup(self):
        folder = filedialog.askdirectory(title="Dedicated test Downloads folder")
        if not folder:
            return
        if not messagebox.askyesno(
            "Confirm dedicated Chrome setup",
            f"Installed Mini {lab.BUILD} · {lab.IDENTITY}\nOnly authorized test content and account, plain text clipboard and assigned shortcuts?\nMark the selected dedicated Downloads folder for observation?",
        ):
            return
        names = simpledialog.askstring(
            "Prepared screenshot routes",
            "Comma-separated general, redown, general-cloud, redown-folder. Blank for all off.",
            initialvalue="redown",
        )
        if names is None:
            return
        routes = [v.strip() for v in names.split(",") if v.strip()]
        drive = messagebox.askyesno(
            "Drive", "Authorized test account and Drive destinations confirmed?"
        )
        capacity = (
            simpledialog.askinteger(
                "Storage", "Available test capacity (MiB)", minvalue=1
            )
            if drive
            else 0
        )
        if drive and not capacity:
            return
        with lab.lock():
            lab.HOME.mkdir(mode=0o700, exist_ok=True)
            (lab.HOME / "anchors").mkdir(exist_ok=True)
            (lab.Path(folder) / ".redown-test").touch(exist_ok=True)
            path = lab.HOME / "installation.json"
            lab.ev.write(
                path,
                dict(
                    identity=lab.IDENTITY,
                    version=lab.BUILD,
                    dedicated=True,
                    downloads=folder,
                    routes=routes,
                    drive=drive,
                    driveFreeBytes=capacity * 1048576,
                    qualification=bool(self.mode.current()),
                ),
            )
        self.issue(["setup", str(path)])
        self.log(
            "Calibration crops belong in "
            + str(lab.HOME / "anchors")
            + ". See README for names."
        )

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
            if argv[0] == "run":
                if self.running:
                    raise ValueError("RUN_LOCKED")
                plan = lab.dispatch(["plan", *argv[1:]])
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
                            argv, lambda msg: self.events.put(("status", msg))
                        )
                    except Exception as e:
                        result = {"error": lab.error(e)}
                    self.events.put(("done", result))

                threading.Thread(target=worker, daemon=False).start()
                return
            if argv == ["resume"] and self.running:
                self.root.iconify()
            result = lab.dispatch(argv)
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
            self.log(lab.error(e))

    def pump(self):
        while not self.events.empty():
            kind, msg = self.events.get()
            if kind == "done":
                self.running = False
                self.root.deiconify()
                self.status.config(
                    text=str(msg.get("blocker") or msg.get("counts", msg))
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
