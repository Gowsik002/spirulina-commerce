#!/usr/bin/env python3
"""Generate docs/Sprint_Tracker.xlsx from docs/sprints/tasks.json.

The JSON file is the source of truth. Run this script (or commit; the
pre-commit hook runs it) to regenerate the spreadsheet. Summary values are
computed here rather than stored as formulas so the workbook is correct in
any reader without a recalculation engine.
"""

from __future__ import annotations

import json
from collections import Counter
from datetime import date
from pathlib import Path

from openpyxl import Workbook
from openpyxl.formatting.rule import CellIsRule, DataBarRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs" / "sprints" / "tasks.json"
OUTPUT = ROOT / "docs" / "Sprint_Tracker.xlsx"

FONT = "Arial"
PRIMARY = "174D38"
PRIMARY_DARK = "103A2B"
CREAM = "F7F5EC"
BORDER = "E2E7DF"
HEADER_TEXT = "FFFFFF"

STATUSES = ["Pending", "In Progress", "In Review", "Blocked", "Done"]
STATUS_STYLE = {
    "Done": ("C6EFCE", "006100"),
    "In Progress": ("FFEB9C", "9C6500"),
    "In Review": ("DDEBF7", "1F4E78"),
    "Blocked": ("FFC7CE", "9C0006"),
    "Pending": ("EDEDED", "595959"),
}
PRIORITY_STYLE = {"High": ("B33A32", "FFFFFF"), "Medium": ("B78A4A", "FFFFFF"), "Low": ("66736A", "FFFFFF")}

THIN = Side(style="thin", color=BORDER)
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

COLUMNS = [
    ("ID", 13),
    ("Sprint", 11),
    ("Track", 15),
    ("Task", 48),
    ("Owner", 18),
    ("Priority", 10),
    ("Status", 14),
    ("Progress", 11),
    ("Updated", 12),
    ("Notes", 44),
]
COL = {name: index + 1 for index, (name, _) in enumerate(COLUMNS)}
LAST_COL = len(COLUMNS)
HEADER_ROW = 3
DATA_ROW = 4


def load_tasks() -> dict:
    if not SOURCE.exists():
        raise SystemExit(f"Task source not found: {SOURCE}")
    with SOURCE.open(encoding="utf-8") as handle:
        data = json.load(handle)
    tasks = data.get("tasks")
    if not isinstance(tasks, list) or not tasks:
        raise SystemExit("Task source has no tasks")
    return data


def style_header(cell) -> None:
    cell.font = Font(name=FONT, bold=True, color=HEADER_TEXT, size=10)
    cell.fill = PatternFill("solid", fgColor=PRIMARY)
    cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
    cell.border = BOX


def build_tracker(wb: Workbook, data: dict) -> None:
    ws = wb.active
    ws.title = "Sprint Tracker"
    ws.sheet_properties.tabColor = PRIMARY

    meta = data.get("meta", {})
    title = f"{meta.get('project', 'Project')} — Sprint Tracker"
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=LAST_COL)
    title_cell = ws.cell(row=1, column=1, value=title)
    title_cell.font = Font(name=FONT, bold=True, size=16, color=PRIMARY_DARK)
    title_cell.fill = PatternFill("solid", fgColor=CREAM)
    title_cell.alignment = Alignment(vertical="center")
    ws.row_dimensions[1].height = 30

    subtitle = (
        f"Updated {meta.get('updated', date.today().isoformat())}  ·  "
        f"Source: {meta.get('source', '')}  ·  "
        "Edit docs/sprints/tasks.json, then run `pnpm sprint:sync`."
    )
    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=LAST_COL)
    sub_cell = ws.cell(row=2, column=1, value=subtitle)
    sub_cell.font = Font(name=FONT, size=9, italic=True, color="66736A")
    sub_cell.fill = PatternFill("solid", fgColor=CREAM)
    sub_cell.alignment = Alignment(vertical="center")
    ws.row_dimensions[2].height = 18

    for name, width in COLUMNS:
        ws.column_dimensions[get_column_letter(COL[name])].width = width
        style_header(ws.cell(row=HEADER_ROW, column=COL[name], value=name))
    ws.row_dimensions[HEADER_ROW].height = 22

    row = DATA_ROW
    for task in data["tasks"]:
        values = {
            "ID": task.get("id", ""),
            "Sprint": task.get("sprint", ""),
            "Track": task.get("track", ""),
            "Task": task.get("task", ""),
            "Owner": task.get("owner", ""),
            "Priority": task.get("priority", "Medium"),
            "Status": task.get("status", "Pending"),
            "Progress": int(task.get("progress", 0)),
            "Updated": task.get("updated", meta.get("updated", "")),
            "Notes": task.get("notes", ""),
        }

        for name, _ in COLUMNS:
            cell = ws.cell(row=row, column=COL[name], value=values[name])
            cell.font = Font(name=FONT, size=10, color="202923")
            cell.border = BOX
            cell.alignment = Alignment(
                vertical="top",
                wrap_text=name in {"Task", "Notes"},
                horizontal="center" if name in {"Sprint", "Priority", "Status", "Progress"} else "left",
            )

        ws.cell(row=row, column=COL["ID"]).font = Font(name=FONT, size=9, color="66736A")

        priority = values["Priority"]
        if priority in PRIORITY_STYLE:
            fill, text = PRIORITY_STYLE[priority]
            pcell = ws.cell(row=row, column=COL["Priority"])
            pcell.fill = PatternFill("solid", fgColor=fill)
            pcell.font = Font(name=FONT, size=9, bold=True, color=text)

        progress_cell = ws.cell(row=row, column=COL["Progress"])
        progress_cell.number_format = '0"%"'
        progress_cell.value = max(0, min(100, values["Progress"]))

        row += 1

    last_row = row - 1
    ws.auto_filter.ref = f"A{HEADER_ROW}:{get_column_letter(LAST_COL)}{last_row}"
    ws.freeze_panes = f"A{DATA_ROW}"

    status_letter = get_column_letter(COL["Status"])
    status_range = f"{status_letter}{DATA_ROW}:{status_letter}{last_row}"

    dv = DataValidation(
        type="list",
        formula1='"' + ",".join(STATUSES) + '"',
        allow_blank=False,
        showDropDown=False,
    )
    dv.error = "Use one of: " + ", ".join(STATUSES)
    dv.errorTitle = "Invalid status"
    ws.add_data_validation(dv)
    dv.add(status_range)

    for status, (fill, text) in STATUS_STYLE.items():
        ws.conditional_formatting.add(
            status_range,
            CellIsRule(
                operator="equal",
                formula=[f'"{status}"'],
                fill=PatternFill("solid", bgColor=fill),
                font=Font(name=FONT, size=10, bold=True, color=text),
            ),
        )

    progress_letter = get_column_letter(COL["Progress"])
    ws.conditional_formatting.add(
        f"{progress_letter}{DATA_ROW}:{progress_letter}{last_row}",
        DataBarRule(start_type="num", start_value=0, end_type="num", end_value=100, color=PRIMARY),
    )


def build_summary(wb: Workbook, data: dict) -> None:
    tasks = data["tasks"]
    ws = wb.create_sheet("Summary")
    ws.sheet_properties.tabColor = PRIMARY_DARK

    for column, width in {"A": 18, "B": 12, "C": 12, "D": 12, "E": 12, "F": 12, "G": 12}.items():
        ws.column_dimensions[column].width = width

    ws.merge_cells("A1:G1")
    head = ws["A1"]
    head.value = "Sprint Summary"
    head.font = Font(name=FONT, bold=True, size=16, color=PRIMARY_DARK)
    head.fill = PatternFill("solid", fgColor=CREAM)
    head.alignment = Alignment(vertical="center")
    ws.row_dimensions[1].height = 30

    status_counts = Counter(task.get("status", "Pending") for task in tasks)
    total = len(tasks)
    done = status_counts.get("Done", 0)
    avg_progress = sum(int(task.get("progress", 0)) for task in tasks) / total if total else 0

    ws["A3"] = "Overall"
    ws["A3"].font = Font(name=FONT, bold=True, size=12, color=PRIMARY)
    ws.merge_cells("A3:B3")

    metrics = [
        ("Total tasks", total),
        ("Done", done),
        ("Completion", done / total if total else 0),
        ("Average progress", avg_progress / 100),
    ]
    row = 4
    for label, value in metrics:
        ws.cell(row=row, column=1, value=label).font = Font(name=FONT, size=10, color="202923")
        cell = ws.cell(row=row, column=2, value=value)
        cell.font = Font(name=FONT, size=10, bold=True, color="202923")
        cell.alignment = Alignment(horizontal="left")
        if isinstance(value, float) and value <= 1:
            cell.number_format = "0.0%"
        row += 1

    ws["A9"] = "By status"
    ws["A9"].font = Font(name=FONT, bold=True, size=12, color=PRIMARY)
    ws.merge_cells("A9:B9")

    row = 10
    for status in STATUSES:
        ws.cell(row=row, column=1, value=status).font = Font(name=FONT, size=10, color="202923")
        count_cell = ws.cell(row=row, column=2, value=status_counts.get(status, 0))
        count_cell.font = Font(name=FONT, size=10, bold=True)
        fill, text = STATUS_STYLE[status]
        count_cell.fill = PatternFill("solid", fgColor=fill)
        count_cell.font = Font(name=FONT, size=10, bold=True, color=text)
        row += 1

    sprint_header_row = 17
    headers = ["Sprint", "Total", "Done", "In Progress", "In Review", "Blocked", "Pending"]
    for index, header in enumerate(headers, start=1):
        cell = ws.cell(row=sprint_header_row, column=index, value=header)
        style_header(cell)

    sprints: list[str] = []
    for task in tasks:
        sprint = task.get("sprint", "Unassigned")
        if sprint not in sprints:
            sprints.append(sprint)
    sprints.sort(key=lambda value: int(value.split()[-1]) if value.split()[-1].isdigit() else 999)

    row = sprint_header_row + 1
    for sprint in sprints:
        sprint_tasks = [task for task in tasks if task.get("sprint", "Unassigned") == sprint]
        counts = Counter(task.get("status", "Pending") for task in sprint_tasks)
        ws.cell(row=row, column=1, value=sprint).font = Font(name=FONT, size=10, bold=True)
        for index, status in enumerate(STATUSES, start=2):
            cell = ws.cell(row=row, column=index, value=counts.get(status, 0))
            cell.font = Font(name=FONT, size=10)
            cell.alignment = Alignment(horizontal="center")
        row += 1

    for column in range(1, 8):
        for cell_row in range(sprint_header_row, row):
            ws.cell(row=cell_row, column=column).border = BOX

    ws["A26"] = "Legend"
    ws["A26"].font = Font(name=FONT, bold=True, size=11, color=PRIMARY)
    ws["A27"] = (
        "The spreadsheet is generated from docs/sprints/tasks.json. "
        "Update the JSON, then run `pnpm sprint:sync` or commit (the pre-commit hook regenerates it)."
    )
    ws.merge_cells("A27:G27")
    ws["A27"].alignment = Alignment(wrap_text=True, vertical="top")
    ws["A27"].font = Font(name=FONT, size=9, italic=True, color="66736A")
    ws.row_dimensions[27].height = 30


def main() -> None:
    data = load_tasks()
    wb = Workbook()
    build_tracker(wb, data)
    build_summary(wb, data)

    wb.properties.title = "Spirulina Commerce — Sprint Tracker"
    wb.properties.creator = "scripts/generate_sprint_tracker.py"
    wb.properties.description = "Generated from docs/sprints/tasks.json"

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    wb.save(OUTPUT)

    tasks = data["tasks"]
    counts = Counter(task.get("status", "Pending") for task in tasks)
    print(f"Wrote {OUTPUT.relative_to(ROOT)} ({len(tasks)} tasks)")
    for status in STATUSES:
        print(f"  {status:12} {counts.get(status, 0)}")


if __name__ == "__main__":
    main()
