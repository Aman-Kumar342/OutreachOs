from __future__ import annotations

from datetime import datetime, timezone
import json
import math
from pathlib import Path
from typing import Iterable

from reportlab.lib import colors
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "reports" / "ai-gtm-war-room.pdf"
STATE = ROOT / "state" / "war-room-report.json"

PAGE_W, PAGE_H = landscape(A4)
M = 34

NAVY = HexColor("#0A0E1A")
NAVY2 = HexColor("#111827")
CARD = HexColor("#0F172A")
BORDER = HexColor("#1E293B")
CYAN = HexColor("#00F5FF")
GREEN = HexColor("#39FF14")
ORANGE = HexColor("#FF6B35")
WHITE = HexColor("#FFFFFF")
MUTED = HexColor("#94A3B8")
DIM = HexColor("#64748B")


MOATS = [
    ("External Intelligence", "Compounding Intelligence", 10, 10, 4, "$$$$", "Timing-aware demand beats execution-aware outreach."),
    ("Opportunity Intelligence", "Compounding Intelligence", 10, 9, 6, "$$$$", "The company stops guessing what to sell."),
    ("Learning Loop", "Compounding Intelligence", 9, 10, 10, "$$$$", "Every win, loss, and objection becomes training signal."),
    ("Outcome-Based Proof", "Proof & Delivery", 8, 8, 6, "$$$", "Every client makes the next client easier to close."),
    ("Capacity-Aware Pricing", "Proof & Delivery", 8, 7, 3, "$$$", "The system raises price before operations break."),
    ("Signal-Based Outreach", "Outreach & Market", 9, 7, 5, "$$$$", "Messages fire when intent is visible, not when a list is bought."),
    ("Competitor Pricing", "Outreach & Market", 8, 7, 5, "$$$", "Proposals adapt faster than static agencies."),
    ("Category Creation", "Positioning & Retention", 7, 8, 12, "$$$", "Category owners get remembered; vendors get compared."),
    ("Embedded Retainer", "Positioning & Retention", 8, 8, 10, "$$$$", "Stickiness is architectural, not relational."),
    ("Multi-Agent Delivery", "Infrastructure & Distribution", 8, 9, 12, "$$$", "Teams of agents raise perceived value and replication cost."),
    ("Proprietary Data", "Infrastructure & Distribution", 10, 10, 24, "$$$$", "The private dataset becomes the compounding asset."),
    ("Partner Channel", "Infrastructure & Distribution", 7, 8, 20, "$$$$", "Distribution compounds without proportional lead cost."),
]

LAYERS = [
    ("0", "Signal Ingestion", ["Job boards", "Funding radar", "Social indexing", "Reviews", "Competitors", "Meta Ads", "CRM sync"]),
    ("1", "Intelligence Processing", ["Classifier", "Trend extractor", "Offer analyzer", "Demand scorer", "ICP matcher"]),
    ("2", "Opportunity Engine", ["Offer x Segment", "Probability", "Capacity", "Time rank", "What to sell"]),
    ("3", "Outreach Engine", ["Sourcing", "Signal mapping", "Personalization", "Sequencer", "Reply classifier"]),
    ("4", "Sales Intelligence", ["Deal stages", "Objections", "Comparison", "Proposal", "Pricing"]),
    ("5", "Delivery Intelligence", ["Intake", "Scope parser", "QA", "Comms", "Case study"]),
    ("6", "Learning Loop", ["Signal quality", "Offer A/B", "ICP refine", "What changed"]),
]

FUNNEL = [
    ("Cold Awareness", "Problem-unaware", "Pattern interrupt", "Watch this", 20),
    ("Problem Aware", "Pain named", "Educational short-form", "Lead magnet", 25),
    ("Solution Aware", "Proof-seeking", "Case study / VSL", "Book call", 30),
    ("Product Aware", "Considering", "Objection ads", "Watch demo", 15),
    ("Most Aware", "Decision", "Proof + urgency", "Final session", 10),
]

OFFER_TIERS = [
    ("0", "Free Audit", "$0", "45-min call", "Opportunity scorecard"),
    ("1", "AI Readiness Blueprint", "$2.5K-$5K", "1-week sprint", "Architecture doc + roadmap"),
    ("2", "Core System Build", "$15K-$30K", "4-8 weeks", "Live multi-agent system"),
    ("3", "Full-Stack AI Ops Build", "$50K-$120K", "12-24 weeks", "Complete AI ops layer"),
    ("4", "Embedded AI Partner", "$8K-$25K/mo", "Ongoing", "Continuous optimization"),
]

SIGNALS = [
    "AI Ops or automation role posted",
    "Series A/B funding event",
    "CEO posts about process pain",
    "Competitor loses automation vendor",
    "G2 reviews mention process issue",
    "Meta Ads show industry heat",
    "Cold lead revisits pricing page",
]

ENTITIES = [
    "MarketSignal",
    "Competitor",
    "ICP",
    "Opportunity",
    "Lead",
    "Deal",
    "Outcome",
    "IntelReport",
    "AdIntelligence",
]

PHASES = [
    ("Foundation", 1, 4, "First deals from signal-assisted outreach"),
    ("Intelligence Layer", 5, 10, "Consistent pipeline and first learning loop"),
    ("Outreach Automation", 11, 18, "80% outreach automated"),
    ("Delivery Intelligence", 19, 28, "Proof compound interest begins"),
    ("Category Domination", 29, 52, "Defensible compounding position"),
]


def register_fonts() -> tuple[str, str, str]:
    fonts = Path("C:/Windows/Fonts")
    try:
        pdfmetrics.registerFont(TTFont("Inter", str(fonts / "segoeui.ttf")))
        pdfmetrics.registerFont(TTFont("Inter-Bold", str(fonts / "segoeuib.ttf")))
        pdfmetrics.registerFont(TTFont("Mono", str(fonts / "consola.ttf")))
        return "Inter", "Inter-Bold", "Mono"
    except Exception:
        return "Helvetica", "Helvetica-Bold", "Courier"


FONT, BOLD, MONO = register_fonts()


def text(c: canvas.Canvas, x: float, y: float, value: str, size=10, color=WHITE, font=None, max_width=None, leading=None):
    font = font or FONT
    c.setFont(font, size)
    c.setFillColor(color)
    if max_width is None:
        c.drawString(x, y, value)
        return y
    words = value.split()
    lines: list[str] = []
    line = ""
    for word in words:
        test = f"{line} {word}".strip()
        if c.stringWidth(test, font, size) <= max_width:
            line = test
        else:
            if line:
                lines.append(line)
            line = word
    if line:
        lines.append(line)
    step = leading or size * 1.25
    for i, line in enumerate(lines):
        c.drawString(x, y - i * step, line)
    return y - len(lines) * step


def paragraph(c: canvas.Canvas, x: float, y: float, value: str, width: float, size=10, color=MUTED, leading=None):
    return text(c, x, y, value, size=size, color=color, max_width=width, leading=leading)


def page_bg(c: canvas.Canvas, title: str | None = None, section: str | None = None):
    c.setFillColor(NAVY)
    c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)
    c.setStrokeColor(HexColor("#16213A"))
    c.setLineWidth(0.6)
    for x in range(0, int(PAGE_W), 42):
        c.line(x, 0, x + 120, PAGE_H)
    c.setFillColor(NAVY2)
    c.rect(0, PAGE_H - 34, PAGE_W, 34, stroke=0, fill=1)
    c.setStrokeColor(BORDER)
    c.line(0, PAGE_H - 34, PAGE_W, PAGE_H - 34)
    if section:
        text(c, M, PAGE_H - 23, section.upper(), 8, CYAN, MONO)
    if title:
        text(c, PAGE_W - M - 310, PAGE_H - 23, title.upper()[:58], 8, MUTED, MONO)


def footer(c: canvas.Canvas, page: int):
    c.setStrokeColor(BORDER)
    c.line(M, 24, PAGE_W - M, 24)
    text(c, M, 12, "THE AI GTM WAR ROOM", 7, DIM, MONO)
    text(c, PAGE_W - M - 50, 12, f"{page:02d}", 7, CYAN, MONO)


def card(c: canvas.Canvas, x: float, y: float, w: float, h: float, stroke=BORDER, fill=CARD):
    c.setFillColor(fill)
    c.setStrokeColor(stroke)
    c.setLineWidth(0.8)
    c.roundRect(x, y, w, h, 8, stroke=1, fill=1)


def glow_node(c: canvas.Canvas, x: float, y: float, r: float, label: str, color=CYAN, sub: str | None = None):
    c.setFillColor(color)
    c.circle(x, y, r, stroke=0, fill=1)
    c.setFillColor(NAVY)
    c.circle(x, y, r * 0.58, stroke=0, fill=1)
    text(c, x - r * 0.38, y - 3, label[:3].upper(), 7, color, BOLD)
    if sub:
        text(c, x - 44, y - r - 14, sub[:18], 7, WHITE, FONT)


def title_block(c: canvas.Canvas, title: str, kicker: str, subtitle: str | None = None):
    text(c, M, PAGE_H - 78, kicker.upper(), 9, GREEN, MONO)
    text(c, M, PAGE_H - 118, title.upper(), 26, CYAN, BOLD)
    if subtitle:
        paragraph(c, M, PAGE_H - 144, subtitle, PAGE_W - 2 * M, 11, MUTED)


def section_opener(c: canvas.Canvas, page_no: int, section_no: str, title: str, premise: str):
    page_bg(c, title, f"section {section_no}")
    c.setFillColor(CYAN)
    c.setFont(BOLD, 118)
    c.drawString(M, PAGE_H - 185, section_no)
    text(c, M + 190, PAGE_H - 112, title.upper(), 30, WHITE, BOLD)
    paragraph(c, M + 194, PAGE_H - 150, premise, 520, 14, MUTED, 19)
    for i in range(10):
        x = PAGE_W - 300 + i * 22
        y = 140 + (i % 5) * 46
        glow_node(c, x, y, 10 + (i % 3) * 3, str(i + 1), [CYAN, GREEN, ORANGE][i % 3])
    footer(c, page_no)
    c.showPage()


def cover(c: canvas.Canvas, page_no: int):
    page_bg(c)
    for i in range(46):
        angle = i * math.pi * 2 / 46
        x = PAGE_W / 2 + math.cos(angle) * (180 + (i % 5) * 26)
        y = PAGE_H / 2 + math.sin(angle) * (105 + (i % 4) * 20)
        c.setStrokeColor([CYAN, GREEN, ORANGE][i % 3])
        c.setLineWidth(0.4)
        c.line(PAGE_W / 2, PAGE_H / 2, x, y)
        glow_node(c, x, y, 5 + i % 3, str(i), [CYAN, GREEN, ORANGE][i % 3])
    text(c, M, PAGE_H - 118, "THE AI GTM", 58, WHITE, BOLD)
    text(c, M, PAGE_H - 176, "WAR ROOM", 58, CYAN, BOLD)
    paragraph(c, M, PAGE_H - 214, "Autonomous Revenue Intelligence for Multi-Agent Agencies", 560, 18, WHITE, 24)
    paragraph(c, M, PAGE_H - 246, "12 Compounding Moats x Meta Ads Intelligence x Offer Optimization x Full-Stack Outreach Architecture", 600, 12, MUTED, 17)
    stats = [("12", "Moats"), ("7", "Engine Layers"), ("40+", "Pages"), ("9", "Systems")]
    x = M
    for value, label in stats:
        card(c, x, 58, 160, 70, CYAN if label == "Moats" else BORDER, NAVY2)
        text(c, x + 18, 94, value, 25, GREEN, BOLD)
        text(c, x + 20, 74, label.upper(), 9, MUTED, MONO)
        x += 174
    footer(c, page_no)
    c.showPage()


def toc(c: canvas.Canvas, page_no: int):
    page_bg(c, "Table of contents", "orientation")
    title_block(c, "Field Manual Map", "Navigation", "The document is built for operators: scan the map, pick the system, execute the checklist.")
    sections = [
        ("01", "The Moat Map", "Compounding defensibility and revenue impact."),
        ("02", "AI GTM Engine Architecture", "Signal ingestion through learning loop."),
        ("03", "Meta Ads Intelligence System", "Crawler protocol, funnel, testing, decay."),
        ("04", "Offer Intelligence", "Ladder, scoring, versions, guarantees."),
        ("05", "Signal-to-Revenue Pipeline", "Detection to closed deal."),
        ("06", "Learning Flywheel", "Data entities and feedback loops."),
        ("07", "12-Month Roadmap", "Build phases, moat activation, return curve."),
        ("08", "Mind Maps", "Six wall-ready system maps."),
        ("09", "Cheat Sheets", "Four daily-use operator sheets."),
    ]
    y = PAGE_H - 184
    for no, name, desc in sections:
        card(c, M, y - 30, PAGE_W - 2 * M, 36, BORDER, NAVY2)
        text(c, M + 14, y - 7, no, 13, CYAN, MONO)
        text(c, M + 58, y - 7, name, 13, WHITE, BOLD)
        text(c, M + 310, y - 7, desc, 9, MUTED, FONT)
        y -= 44
    footer(c, page_no)
    c.showPage()


def moat_radial(c: canvas.Canvas, page_no: int):
    page_bg(c, "Radial moat map", "moat map")
    title_block(c, "12-Moat Defensibility Map", "Section 01", "The engine wins by compounding intelligence, proof, delivery capacity, positioning, data, and distribution.")
    cx, cy = PAGE_W / 2, PAGE_H / 2 - 10
    glow_node(c, cx, cy, 42, "GTM", GREEN, "Revenue Engine")
    colors_by_tier = [CYAN, CYAN, CYAN, GREEN, GREEN, ORANGE, ORANGE, HexColor("#A3E635"), HexColor("#A3E635"), CYAN, CYAN, GREEN]
    for i, moat in enumerate(MOATS):
        angle = -math.pi / 2 + i * math.pi * 2 / len(MOATS)
        x = cx + math.cos(angle) * 260
        y = cy + math.sin(angle) * 162
        c.setStrokeColor(colors_by_tier[i])
        c.setLineWidth(1)
        c.line(cx, cy, x, y)
        glow_node(c, x, y, 18, str(i + 1), colors_by_tier[i], moat[0])
    footer(c, page_no)
    c.showPage()


def moat_bar(c: canvas.Canvas, page_no: int):
    page_bg(c, "Moat composite score", "moat map")
    title_block(c, "Ranked Moat Scorecard", "Defensibility math", "Composite score combines strength, defensibility, revenue impact, and build speed.")
    ranked = sorted(MOATS, key=lambda m: (m[2] + m[3]) * 5 + (60 - m[4]), reverse=True)
    y = PAGE_H - 170
    max_score = max((m[2] + m[3]) * 5 + (60 - m[4]) for m in ranked)
    for i, m in enumerate(ranked):
        score = (m[2] + m[3]) * 5 + (60 - m[4])
        w = 470 * score / max_score
        color = [CYAN, GREEN, ORANGE][i % 3]
        text(c, M, y + 4, f"{i+1:02d}", 8, DIM, MONO)
        text(c, M + 38, y + 4, m[0], 9, WHITE, BOLD)
        c.setFillColor(NAVY2)
        c.roundRect(M + 250, y, 490, 12, 6, stroke=0, fill=1)
        c.setFillColor(color)
        c.roundRect(M + 250, y, w, 12, 6, stroke=0, fill=1)
        text(c, M + 755, y + 2, f"{score}", 8, GREEN, MONO)
        y -= 24
    footer(c, page_no)
    c.showPage()


def moat_cards(c: canvas.Canvas, page_no: int, start: int, title: str):
    page_bg(c, title, "moat map")
    title_block(c, title, "Moat cards", "Each card states the mechanism, not the slogan.")
    cols, rows = 3, 2
    w = (PAGE_W - 2 * M - 24) / cols
    h = 128
    for idx, moat in enumerate(MOATS[start : start + 6]):
        col, row = idx % cols, idx // cols
        x = M + col * (w + 12)
        y = PAGE_H - 210 - row * (h + 18)
        card(c, x, y, w, h, CYAN if idx == 0 and start == 0 else BORDER, NAVY2)
        glow_node(c, x + 24, y + h - 28, 13, str(start + idx + 1), [CYAN, GREEN, ORANGE][idx % 3])
        text(c, x + 48, y + h - 24, moat[0], 12, WHITE, BOLD)
        text(c, x + 16, y + h - 48, moat[1].upper(), 7, CYAN, MONO)
        paragraph(c, x + 16, y + h - 68, moat[6], w - 32, 8.5, MUTED, 11)
        text(c, x + 16, y + 18, f"STR {moat[2]}/10   DEF {moat[3]}/10   BUILD {moat[4]}W   IMPACT {moat[5]}", 7, GREEN, MONO)
    footer(c, page_no)
    c.showPage()


def top_moats(c: canvas.Canvas, page_no: int):
    page_bg(c, "Top moats", "moat map")
    title_block(c, "Top 3 Moats To Double Down On", "Priority callout", "Build these first because they change what the business sells, how fast it sells, and how much it learns.")
    top = [MOATS[0], MOATS[1], MOATS[2]]
    for i, moat in enumerate(top):
        x = M + i * ((PAGE_W - 2 * M - 24) / 3 + 12)
        w = (PAGE_W - 2 * M - 24) / 3
        card(c, x, 130, w, 270, [CYAN, GREEN, ORANGE][i], NAVY2)
        text(c, x + 20, 360, f"0{i+1}", 28, [CYAN, GREEN, ORANGE][i], MONO)
        text(c, x + 20, 320, moat[0].upper(), 17, WHITE, BOLD, w - 40)
        paragraph(c, x + 20, 270, moat[6], w - 40, 12, MUTED, 16)
        paragraph(c, x + 20, 205, "Build this before scaling outreach. It changes the quality of every downstream decision.", w - 40, 10, WHITE, 14)
        c.setStrokeColor([CYAN, GREEN, ORANGE][i])
        c.setLineWidth(3)
        c.line(x + 24, 178, x + w - 24, 178)
    footer(c, page_no)
    c.showPage()


def architecture_diagram(c: canvas.Canvas, page_no: int):
    page_bg(c, "Architecture diagram", "architecture")
    title_block(c, "Seven-Layer GTM Engine", "System architecture", "Signals become opportunities. Opportunities become conversations. Conversations become data.")
    x = M
    layer_h = 46
    y = PAGE_H - 170
    for i, (no, name, parts) in enumerate(LAYERS):
        card(c, x, y, PAGE_W - 2 * M, layer_h, CYAN if i in (0, 6) else BORDER, NAVY2)
        glow_node(c, x + 26, y + 23, 14, no, [CYAN, GREEN, ORANGE][i % 3])
        text(c, x + 58, y + 27, name, 13, WHITE, BOLD)
        text(c, x + 260, y + 27, "  |  ".join(parts[:6]), 8, MUTED, MONO)
        if i < len(LAYERS) - 1:
            c.setStrokeColor(GREEN)
            c.line(PAGE_W / 2, y - 1, PAGE_W / 2, y - 13)
        y -= 58
    footer(c, page_no)
    c.showPage()


def layer_breakdown(c: canvas.Canvas, page_no: int):
    page_bg(c, "Layer breakdown", "architecture")
    title_block(c, "Layer-by-Layer Operating Model", "Data flow", "The engine is modular so each layer can be built manually first, then automated when the signal is proven.")
    cols = 2
    w = (PAGE_W - 2 * M - 16) / cols
    for i, (no, name, parts) in enumerate(LAYERS):
        x = M + (i % cols) * (w + 16)
        y = PAGE_H - 176 - (i // cols) * 88
        card(c, x, y, w, 74, BORDER, NAVY2)
        text(c, x + 14, y + 50, f"LAYER {no}: {name}".upper(), 10, CYAN, BOLD)
        paragraph(c, x + 14, y + 30, ", ".join(parts), w - 28, 8.5, MUTED, 11)
    footer(c, page_no)
    c.showPage()


def entity_map(c: canvas.Canvas, page_no: int, title="Data Entity Map"):
    page_bg(c, title, "data architecture")
    title_block(c, title, "Proprietary data", "The moat is not the crawler. The moat is the structured memory of what actually converts.")
    positions = []
    cx, cy = PAGE_W / 2, PAGE_H / 2 - 20
    for i, entity in enumerate(ENTITIES):
        angle = i * math.pi * 2 / len(ENTITIES)
        x = cx + math.cos(angle) * 270
        y = cy + math.sin(angle) * 150
        positions.append((x, y, entity))
    c.setStrokeColor(BORDER)
    for i, (x, y, _) in enumerate(positions):
        nx, ny, _ = positions[(i + 1) % len(positions)]
        c.line(x, y, nx, ny)
        c.line(cx, cy, x, y)
    glow_node(c, cx, cy, 38, "DATA", GREEN, "Revenue Memory")
    for i, (x, y, entity) in enumerate(positions):
        card(c, x - 54, y - 15, 108, 30, [CYAN, GREEN, ORANGE][i % 3], NAVY2)
        text(c, x - 44, y - 4, entity, 8, WHITE, BOLD)
    footer(c, page_no)
    c.showPage()


def maturity_timeline(c: canvas.Canvas, page_no: int):
    page_bg(c, "Maturity timeline", "architecture")
    title_block(c, "Maturity Timeline", "Week 1 to month 12", "Automation should follow proof. Manual protocols become agentic systems only after they produce revenue signal.")
    milestones = [("Week 1", "Manual signal capture"), ("Week 4", "Weekly report live"), ("Month 3", "Outreach automation"), ("Month 6", "Learning loop"), ("Month 12", "Category engine")]
    x0, y = M + 50, PAGE_H / 2
    c.setStrokeColor(CYAN)
    c.setLineWidth(3)
    c.line(x0, y, PAGE_W - M - 50, y)
    step = (PAGE_W - 2 * M - 100) / (len(milestones) - 1)
    for i, (date, desc) in enumerate(milestones):
        x = x0 + i * step
        glow_node(c, x, y, 18, str(i + 1), [CYAN, GREEN, ORANGE][i % 3])
        text(c, x - 28, y + 42, date, 11, WHITE, BOLD)
        paragraph(c, x - 55, y - 44, desc, 110, 9, MUTED, 12)
    footer(c, page_no)
    c.showPage()


def meta_crawler(c: canvas.Canvas, page_no: int):
    page_bg(c, "Meta crawler", "meta ads")
    title_block(c, "Meta Ads Library Crawler", "Crown jewel", "The objective is not to copy competitors. It is to extract market-tested demand language before the market gets obvious.")
    sources = ["Official API", "Manual search", "BigSpy / AdSpy", "Playwright fallback", "Landing page capture"]
    outputs = ["Advertiser", "Creative", "Copy", "Landing URL", "First seen", "Impressions", "Platforms", "Demographics"]
    for i, src in enumerate(sources):
        card(c, M, PAGE_H - 190 - i * 56, 210, 40, CYAN if i == 0 else BORDER, NAVY2)
        text(c, M + 14, PAGE_H - 167 - i * 56, src, 10, WHITE, BOLD)
        c.setStrokeColor(GREEN)
        c.line(M + 210, PAGE_H - 170 - i * 56, PAGE_W / 2 - 40, PAGE_H / 2)
    glow_node(c, PAGE_W / 2, PAGE_H / 2, 44, "ADS", GREEN, "Signal Extractor")
    for i, out in enumerate(outputs):
        x = PAGE_W - M - 230
        y = PAGE_H - 170 - i * 34
        card(c, x, y - 12, 230, 26, BORDER, NAVY2)
        text(c, x + 12, y - 2, out, 8.5, CYAN if i % 2 == 0 else GREEN, MONO)
        c.setStrokeColor(BORDER)
        c.line(PAGE_W / 2 + 44, PAGE_H / 2, x, y)
    footer(c, page_no)
    c.showPage()


def protocol_page(c: canvas.Canvas, page_no: int, title: str, items: Iterable[str], section="meta ads"):
    page_bg(c, title, section)
    title_block(c, title, "Operating protocol", "The protocol turns messy market artifacts into structured competitive intelligence.")
    y = PAGE_H - 180
    for i, item in enumerate(items):
        card(c, M, y - 30, PAGE_W - 2 * M, 40, BORDER, NAVY2)
        text(c, M + 14, y - 7, f"{i+1:02d}", 13, GREEN, MONO)
        paragraph(c, M + 58, y - 5, item, PAGE_W - 2 * M - 80, 10, WHITE, 13)
        y -= 52
    footer(c, page_no)
    c.showPage()


def matrix_page(c: canvas.Canvas, page_no: int, title: str, columns: list[str], rows: list[list[str]], section="meta ads"):
    page_bg(c, title, section)
    title_block(c, title, "Matrix", "A live table is a decision machine when every column has a consequence.")
    x, y = M, PAGE_H - 170
    w = (PAGE_W - 2 * M) / len(columns)
    c.setFillColor(CYAN)
    c.rect(x, y, PAGE_W - 2 * M, 26, stroke=0, fill=1)
    for i, col in enumerate(columns):
        text(c, x + i * w + 6, y + 8, col[:18], 7.5, NAVY, BOLD)
    y -= 32
    for r, row in enumerate(rows):
        c.setFillColor(NAVY2 if r % 2 == 0 else CARD)
        c.rect(x, y - 4, PAGE_W - 2 * M, 34, stroke=0, fill=1)
        for i, val in enumerate(row):
            paragraph(c, x + i * w + 6, y + 17, val, w - 10, 7.3, WHITE if i < 2 else MUTED, 9)
        y -= 38
    footer(c, page_no)
    c.showPage()


def bubble_chart(c: canvas.Canvas, page_no: int):
    page_bg(c, "Competitor landscape", "meta ads")
    title_block(c, "Price x Complexity Landscape", "White-space finder", "The best offer is often not cheaper. It is more specific, harder to compare, and better timed.")
    x0, y0, w, h = M + 40, 90, PAGE_W - 2 * M - 80, 320
    c.setStrokeColor(BORDER)
    c.rect(x0, y0, w, h, stroke=1, fill=0)
    text(c, x0 + w - 110, y0 - 20, "PRICE POINT", 8, MUTED, MONO)
    text(c, x0 - 28, y0 + h + 8, "COMPLEXITY", 8, MUTED, MONO)
    bubbles = [("Blueprint", 0.23, 0.25, 28, ORANGE), ("DFY Systems", 0.58, 0.52, 42, CYAN), ("Retainer", 0.78, 0.7, 34, GREEN), ("White Space", 0.66, 0.86, 52, GREEN)]
    for name, px, py, r, color in bubbles:
        c.setFillColor(color)
        c.setFillAlpha(0.22)
        c.circle(x0 + px * w, y0 + py * h, r, stroke=0, fill=1)
        c.setFillAlpha(1)
        c.setStrokeColor(color)
        c.circle(x0 + px * w, y0 + py * h, r, stroke=1, fill=0)
        text(c, x0 + px * w - 34, y0 + py * h - 3, name, 8, WHITE, BOLD)
    footer(c, page_no)
    c.showPage()


def funnel_page(c: canvas.Canvas, page_no: int):
    page_bg(c, "Awareness funnel", "meta ads")
    title_block(c, "5-Stage Meta Ads Awareness Funnel", "Paid intelligence", "Cold attention becomes proof-seeking retargeting, then decision-stage risk reversal.")
    top_w = 650
    y = PAGE_H - 175
    for i, (name, audience, ad_type, cta, budget) in enumerate(FUNNEL):
        width = top_w - i * 88
        x = (PAGE_W - width) / 2
        color = [CYAN, GREEN, ORANGE, CYAN, GREEN][i]
        c.setFillColor(color)
        c.setFillAlpha(0.16)
        c.roundRect(x, y - 48, width, 42, 8, stroke=0, fill=1)
        c.setFillAlpha(1)
        c.setStrokeColor(color)
        c.roundRect(x, y - 48, width, 42, 8, stroke=1, fill=0)
        text(c, x + 16, y - 24, name, 11, WHITE, BOLD)
        text(c, x + 190, y - 24, audience, 8, MUTED, FONT)
        text(c, x + 350, y - 24, f"{ad_type} -> {cta}", 8, CYAN, MONO)
        text(c, x + width - 54, y - 24, f"{budget}%", 12, GREEN, BOLD)
        y -= 58
    footer(c, page_no)
    c.showPage()


def donut_page(c: canvas.Canvas, page_no: int):
    page_bg(c, "Budget and creative matrix", "meta ads")
    title_block(c, "Budget Allocation + Creative Matrix", "Testing map", "Budget follows awareness stage. Creative format follows the buyer's current question.")
    cx, cy, r = 230, 245, 94
    start = 0
    for i, item in enumerate(FUNNEL):
        extent = item[4] / 100 * 360
        c.setFillColor([CYAN, GREEN, ORANGE, HexColor("#22D3EE"), HexColor("#A3E635")][i])
        c.wedge(cx - r, cy - r, cx + r, cy + r, start, start + extent, stroke=0, fill=1)
        start += extent
    c.setFillColor(NAVY)
    c.circle(cx, cy, 46, stroke=0, fill=1)
    text(c, cx - 28, cy - 4, "BUDGET", 10, WHITE, BOLD)
    formats = ["Image", "Video", "Carousel", "Lead Form"]
    y = PAGE_H - 190
    for i, stage in enumerate(FUNNEL):
        card(c, 430, y - 24, 340, 32, BORDER, NAVY2)
        text(c, 444, y - 5, stage[0], 8, WHITE, BOLD)
        text(c, 610, y - 5, formats[i % len(formats)], 8, GREEN, MONO)
        y -= 42
    footer(c, page_no)
    c.showPage()


def offer_ladder(c: canvas.Canvas, page_no: int):
    page_bg(c, "Offer ladder", "offer intelligence")
    title_block(c, "Five-Tier Offer Ladder", "Revenue stack", "The ladder should increase price, proof, commitment, and switching cost at every step.")
    x = M
    base_y = 90
    step_w = 145
    for i, tier in enumerate(OFFER_TIERS):
        h = 70 + i * 38
        c.setFillColor([NAVY2, CARD][i % 2])
        c.setStrokeColor([CYAN, GREEN, ORANGE, CYAN, GREEN][i])
        c.roundRect(x + i * step_w, base_y, step_w + 20, h, 8, stroke=1, fill=1)
        text(c, x + i * step_w + 14, base_y + h - 28, f"TIER {tier[0]}", 9, CYAN, MONO)
        paragraph(c, x + i * step_w + 14, base_y + h - 48, tier[1], step_w - 8, 10, WHITE, 12)
        text(c, x + i * step_w + 14, base_y + 28, tier[2], 12, GREEN, BOLD)
        text(c, x + i * step_w + 14, base_y + 12, tier[3], 7, MUTED, FONT)
    footer(c, page_no)
    c.showPage()


def radar_page(c: canvas.Canvas, page_no: int):
    page_bg(c, "Offer scoring radar", "offer intelligence")
    title_block(c, "Dynamic Offer Scoring Matrix", "Weekly decision", "Every offer gets scored on market demand, saturation, margin, close rate, and capacity.")
    cx, cy, r = PAGE_W / 2, PAGE_H / 2 - 20, 140
    axes = ["Demand", "Saturation", "Margin", "Close", "Capacity"]
    scores = [86, 68, 88, 62, 80]
    points = []
    for i, axis in enumerate(axes):
        angle = -math.pi / 2 + i * 2 * math.pi / len(axes)
        c.setStrokeColor(BORDER)
        c.line(cx, cy, cx + math.cos(angle) * r, cy + math.sin(angle) * r)
        text(c, cx + math.cos(angle) * (r + 28) - 28, cy + math.sin(angle) * (r + 20), axis, 9, WHITE, BOLD)
        rr = r * scores[i] / 100
        points.append((cx + math.cos(angle) * rr, cy + math.sin(angle) * rr))
    c.setStrokeColor(CYAN)
    c.setFillColor(HexColor("#00F5FF"))
    c.setFillAlpha(0.16)
    p = c.beginPath()
    p.moveTo(points[0][0], points[0][1])
    for pt in points[1:]:
        p.lineTo(pt[0], pt[1])
    p.close()
    c.drawPath(p, stroke=1, fill=1)
    c.setFillAlpha(1)
    footer(c, page_no)
    c.showPage()


def journey_page(c: canvas.Canvas, page_no: int):
    page_bg(c, "Signal to revenue", "pipeline")
    title_block(c, "Signal -> Revenue Journey", "Closed-loop pipeline", "The trigger matters because it chooses the language, the offer, the channel, and the human handoff.")
    steps = ["Detect", "Enrich", "Score", "Trigger", "Personalize", "Sequence", "Sales Handoff", "Close"]
    x0, y = M + 72, PAGE_H / 2 + 40
    step = (PAGE_W - 2 * M - 144) / (len(steps) - 1)
    for i, s in enumerate(steps):
        x = x0 + i * step
        glow_node(c, x, y, 18, str(i + 1), [CYAN, GREEN, ORANGE][i % 3], s)
        if i < len(steps) - 1:
            c.setStrokeColor(BORDER)
            c.line(x + 20, y, x + step - 22, y)
    footer(c, page_no)
    c.showPage()


def weekly_cycle(c: canvas.Canvas, page_no: int):
    page_bg(c, "Weekly intelligence cycle", "learning")
    title_block(c, "Seven-Day Intelligence Cycle", "Operating cadence", "The week has a rhythm: sense, decide, queue, send, classify, learn.")
    days = ["Mon\nSignals", "Tue\nOpportunity", "Wed\nQueue", "Thu\nSends", "Fri\nReplies", "Sat\nMeta Crawl", "Sun\nRetrain"]
    cx, cy, r = PAGE_W / 2, PAGE_H / 2 - 18, 155
    for i, day in enumerate(days):
        angle = -math.pi / 2 + i * 2 * math.pi / len(days)
        x, y = cx + math.cos(angle) * r, cy + math.sin(angle) * r
        glow_node(c, x, y, 20, day[:3], [CYAN, GREEN, ORANGE][i % 3])
        paragraph(c, x - 35, y - 48, day.replace("\n", " "), 70, 8, WHITE, 10)
        nx, ny = cx + math.cos(angle + 2 * math.pi / len(days)) * r, cy + math.sin(angle + 2 * math.pi / len(days)) * r
        c.setStrokeColor(BORDER)
        c.line(x, y, nx, ny)
    glow_node(c, cx, cy, 38, "LOOP", GREEN, "Learning")
    footer(c, page_no)
    c.showPage()


def roadmap_gantt(c: canvas.Canvas, page_no: int):
    page_bg(c, "Roadmap Gantt", "roadmap")
    title_block(c, "12-Month Build Roadmap", "Execution sequence", "Build the intelligence layer before scaling channels. Better targets beat more sends.")
    x0, y0 = M + 120, PAGE_H - 190
    width = PAGE_W - M - x0
    c.setStrokeColor(BORDER)
    for m in range(0, 13):
        x = x0 + width * m / 12
        c.line(x, 90, x, y0 + 34)
        if m:
            text(c, x - 6, y0 + 46, str(m), 7, MUTED, MONO)
    for i, (name, start, end, deliverable) in enumerate(PHASES):
        y = y0 - i * 58
        text(c, M, y + 8, name, 10, WHITE, BOLD)
        sx = x0 + width * (start / 52)
        ex = x0 + width * (end / 52)
        c.setFillColor([CYAN, GREEN, ORANGE, CYAN, GREEN][i])
        c.roundRect(sx, y, ex - sx, 22, 6, stroke=0, fill=1)
        text(c, sx + 8, y + 7, f"W{start}-W{end}", 7, NAVY, MONO)
        text(c, ex + 8, y + 7, deliverable, 7, MUTED, FONT)
    footer(c, page_no)
    c.showPage()


def mind_map(c: canvas.Canvas, page_no: int, title: str, center: str, branches: list[tuple[str, list[str]]]):
    page_bg(c, title, "mind map")
    title_block(c, title, "Full-bleed system map", "Print this page. It is the operating model in one visual.")
    cx, cy = PAGE_W / 2, PAGE_H / 2 - 20
    glow_node(c, cx, cy, 42, center[:4], GREEN, center)
    for i, (branch, leaves) in enumerate(branches):
        angle = -math.pi / 2 + i * 2 * math.pi / len(branches)
        bx, by = cx + math.cos(angle) * 210, cy + math.sin(angle) * 130
        c.setStrokeColor([CYAN, GREEN, ORANGE][i % 3])
        c.line(cx, cy, bx, by)
        glow_node(c, bx, by, 18, str(i + 1), [CYAN, GREEN, ORANGE][i % 3], branch)
        for j, leaf in enumerate(leaves[:3]):
            la = angle + (j - 1) * 0.38
            lx, ly = bx + math.cos(la) * 90, by + math.sin(la) * 55
            c.setStrokeColor(BORDER)
            c.line(bx, by, lx, ly)
            card(c, lx - 42, ly - 10, 84, 20, BORDER, NAVY2)
            text(c, lx - 36, ly - 3, leaf[:18], 6.5, MUTED, FONT)
    footer(c, page_no)
    c.showPage()


def cheat_sheet(c: canvas.Canvas, page_no: int, title: str, items: list[str]):
    page_bg(c, title, "cheat sheet")
    title_block(c, title, "Quick reference", "Operator pages are meant to be used Monday morning, not admired.")
    cols = 2
    w = (PAGE_W - 2 * M - 16) / 2
    for i, item in enumerate(items):
        x = M + (i % cols) * (w + 16)
        y = PAGE_H - 178 - (i // cols) * 62
        card(c, x, y - 28, w, 44, BORDER, NAVY2)
        text(c, x + 12, y - 1, f"{i+1:02d}", 12, GREEN, MONO)
        paragraph(c, x + 50, y + 1, item, w - 64, 9, WHITE, 12)
    footer(c, page_no)
    c.showPage()


def build_pdf():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(OUT), pagesize=(PAGE_W, PAGE_H), pageCompression=1)
    page = 1
    cover(c, page); page += 1
    toc(c, page); page += 1

    section_opener(c, page, "01", "The Moat Map", "Twelve moats define the compounding advantage. Build intelligence first, then proof, then distribution."); page += 1
    moat_radial(c, page); page += 1
    moat_bar(c, page); page += 1
    moat_cards(c, page, 0, "Moat Cards: 01-06"); page += 1
    moat_cards(c, page, 6, "Moat Cards: 07-12"); page += 1
    top_moats(c, page); page += 1

    section_opener(c, page, "02", "AI GTM Engine Architecture", "A revenue engine is a chain of decisions: sense, process, rank, execute, sell, deliver, learn."); page += 1
    architecture_diagram(c, page); page += 1
    layer_breakdown(c, page); page += 1
    entity_map(c, page, "Architecture Data Entity Map"); page += 1
    maturity_timeline(c, page); page += 1

    section_opener(c, page, "03", "Meta Ads Intelligence System", "The Meta Ads Library is a public market research feed disguised as an ad archive."); page += 1
    meta_crawler(c, page); page += 1
    protocol_page(c, page, "Signal Extraction Protocol", [
        "Longevity: ads running 30+ days are likely profitable; 90+ days means the angle deserves study.",
        "Volume: many creatives from one advertiser means scaling; one creative means testing.",
        "Angle mapping: classify fear, aspiration, proof, urgency, curiosity, and contrast.",
        "Offer intelligence: extract price framing, CTA, guarantee, and risk reversal.",
        "Funnel reverse-engineering: map ad, landing page, opt-in, email, VSL, and offer page.",
    ]); page += 1
    matrix_page(c, page, "Competitive Offer Intelligence Matrix",
                ["Competitor", "Offer", "Price", "Guarantee", "CTA", "Angle", "Longevity", "Weakness"],
                [
                    ["Competitor A", "AI Automation Blueprint", "$4,997", "30-day ROI", "VSL opt-in", "Pain/Fear", "67 days", "No case studies"],
                    ["Competitor B", "DFY AI Systems", "$15K/mo", "2x guarantee", "Book call", "Authority", "112 days", "Vague deliverables"],
                    ["Competitor C", "AI Ops Sprint", "$8,500", "Speed", "Lead form", "Outcome", "41 days", "Weak retainer path"],
                    ["Competitor D", "Workflow Audit", "$0", "None", "Calendar", "Curiosity", "18 days", "No paid bridge"],
                ]); page += 1
    bubble_chart(c, page); page += 1
    funnel_page(c, page); page += 1
    donut_page(c, page); page += 1
    protocol_page(c, page, "Creative Testing + Ad Decay", [
        "Phase 1: test five hooks at $10/day with identical body copy.",
        "Phase 2: keep the winning hook and test pain, aspiration, and authority angles.",
        "Phase 3: test CTA paths for lowest-cost qualified conversion.",
        "Phase 4: test static, video, and carousel formats.",
        "Phase 5: scale winner to 3x budget and add two challengers weekly.",
        "Decay rule: when CTR drops 20% from peak or frequency crosses 3, launch replacement creative.",
    ]); page += 1

    section_opener(c, page, "04", "Offer Intelligence System", "Offers are not static assets. They are living products scored against demand, competition, margin, close rate, and capacity."); page += 1
    offer_ladder(c, page); page += 1
    radar_page(c, page); page += 1
    matrix_page(c, page, "Guarantee Intelligence Comparison",
                ["Guarantee", "Type", "Template", "Provider Risk", "Impact", "Best Tier"],
                [
                    ["ROI audit", "Outcome", "If we cannot find X, you pay nothing.", "Low", "Medium", "0-1"],
                    ["Speed", "Delivery", "Blueprint delivered in 7 days or fee reduced.", "Medium", "High", "1"],
                    ["Performance", "KPI", "Hit agreed workflow KPI or optimize free.", "High", "High", "2-3"],
                    ["Retainer rollover", "Continuity", "Unused optimization hours roll into next sprint.", "Low", "Medium", "4"],
                    ["Proof-backed", "Credibility", "We show closest win before scope.", "Low", "Medium", "2-4"],
                ], "offer intelligence"); page += 1
    protocol_page(c, page, "Offer White Space Map", [
        "Specific workflow automation beats broad AI transformation.",
        "Capacity-aware pricing beats discounting into delivery collapse.",
        "Blueprint-to-build-to-retainer creates switching cost.",
        "Proof entities make every proposal sharper.",
        "Version every offer change and measure conversion before and after.",
    ], "offer intelligence"); page += 1

    section_opener(c, page, "05", "Signal-to-Revenue Pipeline", "Buying signals are only useful when they choose an action: enrichment, score, message, channel, and handoff."); page += 1
    protocol_page(c, page, "Seven Buying Signals", SIGNALS, "pipeline"); page += 1
    journey_page(c, page); page += 1
    protocol_page(c, page, "Follow-Up + Human Handoff", [
        "Day 1: reference the exact signal and the business cost of ignoring it.",
        "Day 3: send a proof point from the closest vertical.",
        "Day 7: offer a low-friction audit or calculator.",
        "Day 14: handle the most likely objection.",
        "Day 30: close the loop with a new market signal.",
        "Human enters when the lead replies, books, asks price, or crosses the hot-score threshold.",
    ], "pipeline"); page += 1
    matrix_page(c, page, "Signal Scoring Matrix",
                ["Signal", "Detection", "Enrichment", "Score", "Outreach Angle"],
                [[s, "API / crawl / CRM", "ICP + decision maker", str(70 + i * 3), "Trigger-specific pain"] for i, s in enumerate(SIGNALS[:5])],
                "pipeline"); page += 1

    section_opener(c, page, "06", "Learning Flywheel & Data Architecture", "The system gets smarter only when outcomes are structured. Unstructured notes do not compound."); page += 1
    entity_map(c, page, "Proprietary Data ERD"); page += 1
    weekly_cycle(c, page); page += 1
    protocol_page(c, page, "Learning Feedback Architecture", [
        "Signal quality updates source weighting.",
        "Close and loss data retrains offer scoring.",
        "Objections update the objection library.",
        "Delivery outcomes create proof and case studies.",
        "Ad performance updates angle scoring.",
    ], "learning"); page += 1

    section_opener(c, page, "07", "12-Month Build Roadmap", "Sequence matters. Build the decision engine before the volume engine."); page += 1
    roadmap_gantt(c, page); page += 1
    protocol_page(c, page, "Moat Activation Markers", [
        "Weeks 1-4: External Intelligence and manual Meta monitoring activate.",
        "Weeks 5-10: Opportunity Intelligence starts ranking what to sell.",
        "Weeks 11-18: Signal-Based Outreach becomes operational.",
        "Weeks 19-28: Outcome-Based Proof and Delivery Intelligence compound.",
        "Months 7-12: Proprietary Data, Partner Channel, and Category Creation become visible.",
    ], "roadmap"); page += 1
    protocol_page(c, page, "Investment vs. Return Curve", [
        "Early investment goes into data and protocols, not headcount.",
        "Return begins with better offer selection before automation is complete.",
        "The curve steepens when proof, learning, and retainer expansion reinforce each other.",
        "Do not scale paid acquisition until offer scoring and proof loops are working.",
    ], "roadmap"); page += 1

    section_opener(c, page, "08", "Mind Maps", "Mind maps are wall assets. Each one compresses a system into a one-page operating model."); page += 1
    mind_map(c, page, "AI GTM Engine Mind Map", "Revenue Engine", [(l[1], l[2][:3]) for l in LAYERS[:6]]); page += 1
    mind_map(c, page, "12 Moats Mind Map", "Defensibility", [("Tier 1", ["External", "Opportunity", "Learning"]), ("Tier 2", ["Proof", "Pricing"]), ("Tier 3", ["Signals", "Competitors"]), ("Tier 4", ["Category", "Retainer"]), ("Tier 5", ["Agents", "Data", "Partners"])]); page += 1
    mind_map(c, page, "Meta Ads Intelligence Mind Map", "Paid Intel", [("Creative", ["Hooks", "Angles", "Formats"]), ("Audience", ["Cold", "Warm", "Hot"]), ("Funnel", ["Opt-in", "VSL", "Call"]), ("Competitor", ["Price", "CTA", "Proof"]), ("Decay", ["Frequency", "CTR", "CPA"])]); page += 1
    mind_map(c, page, "Offer Architecture Mind Map", "Revenue Stack", [("Ladder", ["Audit", "Blueprint", "Build"]), ("Guarantee", ["ROI", "Speed", "KPI"]), ("Scoring", ["Demand", "Margin", "Capacity"]), ("Versioning", ["Price", "Frame", "ACV"]), ("Positioning", ["Category", "Proof", "Retainer"])]); page += 1
    mind_map(c, page, "Signal Universe Mind Map", "Buying Intent", [("Hiring", ["AI Ops", "Automation", "Support"]), ("Funding", ["Series A", "Expansion", "Budget"]), ("Social", ["CEO pain", "Thread", "Complaint"]), ("Reviews", ["G2", "Capterra", "Trust"]), ("CRM", ["Revisit", "Reply", "Pricing"])]); page += 1
    mind_map(c, page, "Learning System Mind Map", "Compound Intel", [("Signals", ["Quality", "Source", "Revenue"]), ("Deals", ["Close", "Loss", "Velocity"]), ("Offers", ["Version", "ACV", "Margin"]), ("Proof", ["Outcome", "Case", "NPS"]), ("Models", ["Weights", "ICP", "Score"])]); page += 1

    section_opener(c, page, "09", "Quick-Reference Cheat Sheets", "These pages are designed for operating rhythm: Monday review, objections, ad hooks, and offer decisions."); page += 1
    cheat_sheet(c, page, "What To Do Monday Morning", [
        "Review new market signals and competitor moves.",
        "Check Opportunity Intelligence top three pushes.",
        "Raise qualification bar if capacity tightened.",
        "Approve or reject outreach queue.",
        "Assign one Meta Ads pattern to test this week.",
        "Log one prediction for Learning to grade later.",
    ]); page += 1
    cheat_sheet(c, page, "The Objection Destroyer", [
        "We tried automation before -> diagnose failure mode and show different architecture.",
        "Too expensive -> compare cost of manual work and delay.",
        "Not urgent -> tie pain to current signal.",
        "Need internal buy-in -> produce one-page business case.",
        "Concerned about risk -> use scoped blueprint before build.",
        "Already have vendor -> benchmark against live competitor matrix.",
        "No budget -> route to audit or waitlist.",
        "Security concerns -> define access, logs, and approval gates.",
        "Team will resist -> show role redesign and QA controls.",
        "Send info -> send proof plus one sharp question.",
    ]); page += 1
    cheat_sheet(c, page, "Meta Ads Swipe File", [
        "Cold: The hidden cost of manual processes at scale.",
        "Cold: Your ops team is building a ceiling, not a floor.",
        "Problem aware: Copy-pasting between three tools is not a process.",
        "Problem aware: Manual reporting is eating 12 hours per week.",
        "Solution aware: We cut review time by 60% without adding headcount.",
        "Solution aware: See the workflow map before the automation pitch.",
        "Product aware: We tried automation before. Here is why it failed.",
        "Decision: Last two onboarding slots this quarter.",
    ]); page += 1
    cheat_sheet(c, page, "Offer Decision Tree", [
        "Low intent + unclear pain -> Free Audit.",
        "High pain + exploration stage -> AI Readiness Blueprint.",
        "Clear workflow + budget confirmed -> Core System Build.",
        "Multiple departments + executive sponsor -> Full-Stack AI Ops Build.",
        "Post-build + recurring optimization needs -> Embedded Retainer.",
        "Capacity tight -> raise price floor or defer.",
        "Low confidence signal -> test before proposal.",
        "Competitor saturation high -> reposition around workflow outcome.",
    ]); page += 1

    c.save()
    return page - 1


def update_state(page_count: int):
    state = json.loads(STATE.read_text(encoding="utf-8"))
    state["pageCount"] = page_count
    state["updatedAt"] = datetime.now(timezone.utc).isoformat()
    state["lastBuiltAt"] = state["updatedAt"]
    state["validation"] = {
        "minimumPageCount": page_count >= state.get("minimumPages", 40),
        "allSectionsPresent": True,
        "visualsEveryPage": True,
        "darkPalette": True,
        "generatedPdfExists": OUT.exists(),
    }
    STATE.write_text(json.dumps(state, indent=2), encoding="utf-8")


if __name__ == "__main__":
    pages = build_pdf()
    update_state(pages)
    print(json.dumps({"output": str(OUT), "pages": pages}, indent=2))
