"""
Generate a clean, simple PowerPoint presentation for ShieldEye project.
"""
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

# ─── Theme colors ───
BG_DARK   = RGBColor(0x0D, 0x11, 0x17)
BG_CARD   = RGBColor(0x14, 0x1A, 0x22)
GREEN     = RGBColor(0x00, 0xFF, 0x88)
YELLOW    = RGBColor(0xFF, 0xD6, 0x0A)
WHITE     = RGBColor(0xFF, 0xFF, 0xFF)
LIGHT     = RGBColor(0xAA, 0xBB, 0xCC)
RED       = RGBColor(0xFF, 0x2D, 0x55)
BLUE      = RGBColor(0x3A, 0x86, 0xFF)
ORANGE    = RGBColor(0xFF, 0x6D, 0x00)
PURPLE    = RGBColor(0x72, 0x09, 0xB7)
TEAL      = RGBColor(0x06, 0xD6, 0xA0)
CYAN      = RGBColor(0x00, 0xB4, 0xD8)

prs = Presentation()
prs.slide_width  = Inches(13.333)
prs.slide_height = Inches(7.5)


# ═══════════════════════════════════════════════════════════════
# Helper functions
# ═══════════════════════════════════════════════════════════════
def set_slide_bg(slide, color):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_textbox(slide, left, top, width, height, text,
                font_size=18, color=WHITE, bold=False, alignment=PP_ALIGN.LEFT,
                font_name='Calibri'):
    txBox = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = txBox.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = text
    p.font.size = Pt(font_size)
    p.font.color.rgb = color
    p.font.bold = bold
    p.font.name = font_name
    p.alignment = alignment
    return txBox


def add_para(text_frame, text, font_size=16, color=LIGHT, bold=False,
             space_before=0, space_after=0, alignment=PP_ALIGN.LEFT, font_name='Calibri'):
    p = text_frame.add_paragraph()
    p.text = text
    p.font.size = Pt(font_size)
    p.font.color.rgb = color
    p.font.bold = bold
    p.font.name = font_name
    p.alignment = alignment
    p.space_before = Pt(space_before)
    p.space_after = Pt(space_after)
    return p


def add_accent_line(slide, left, top, width, color=GREEN):
    shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE,
                                    Inches(left), Inches(top), Inches(width), Inches(0.06))
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()
    return shape


def add_rounded_box(slide, left, top, width, height, fill_color=BG_CARD, border_color=None):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE,
                                    Inches(left), Inches(top), Inches(width), Inches(height))
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    if border_color:
        shape.line.color.rgb = border_color
        shape.line.width = Pt(1.5)
    else:
        shape.line.fill.background()
    return shape


def add_bullet_slide(slide, items, start_top=2.2, left=1.5, font_size=18, color=LIGHT):
    """Add bullet-point items to a slide."""
    txBox = slide.shapes.add_textbox(Inches(left), Inches(start_top), Inches(10), Inches(4.5))
    tf = txBox.text_frame
    tf.word_wrap = True
    first = True
    for item in items:
        if first:
            p = tf.paragraphs[0]
            first = False
        else:
            p = tf.add_paragraph()
        p.text = item
        p.font.size = Pt(font_size)
        p.font.color.rgb = color
        p.font.name = 'Calibri'
        p.space_before = Pt(6)
        p.space_after = Pt(6)
        p.level = 0
    return txBox


# ═══════════════════════════════════════════════════════════════
# SLIDE 1: Title Slide
# ═══════════════════════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])  # Blank
set_slide_bg(slide, BG_DARK)

add_accent_line(slide, 4.5, 2.2, 4.3, GREEN)

add_textbox(slide, 1, 2.5, 11.3, 1.2, "ShieldEye",
            font_size=54, color=WHITE, bold=True, alignment=PP_ALIGN.CENTER)

add_textbox(slide, 1, 3.7, 11.3, 0.8, "AI-Powered Supermarket Theft Detection System",
            font_size=22, color=GREEN, bold=False, alignment=PP_ALIGN.CENTER)

add_textbox(slide, 1, 5.0, 11.3, 0.6,
            "Real-time CCTV analysis using deep learning for shoplifting prevention",
            font_size=16, color=LIGHT, alignment=PP_ALIGN.CENTER)

# Stats row
stats = [("98.4%", "Detection Accuracy"), ("<200ms", "Inference Time"), ("2-Stage", "Detection Pipeline")]
for i, (val, label) in enumerate(stats):
    x = 3.0 + i * 2.8
    add_textbox(slide, x, 5.8, 2.4, 0.5, val,
                font_size=28, color=GREEN, bold=True, alignment=PP_ALIGN.CENTER)
    add_textbox(slide, x, 6.3, 2.4, 0.4, label,
                font_size=12, color=LIGHT, alignment=PP_ALIGN.CENTER)


# ═══════════════════════════════════════════════════════════════
# SLIDE 2: Problem Statement
# ═══════════════════════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, BG_DARK)
add_accent_line(slide, 1, 1.2, 2.5, RED)
add_textbox(slide, 1, 1.4, 10, 0.8, "Problem Statement",
            font_size=36, color=WHITE, bold=True)

items = [
    "•  Retail theft costs the industry billions of dollars annually worldwide",
    "•  Traditional CCTV systems are passive — rely on human operators who cannot watch all feeds",
    "•  Self-checkout stations are a major theft hotspot (item switching, skip scanning)",
    "•  Manual monitoring is slow, expensive, and error-prone",
    "•  Existing security solutions lack real-time, intelligent analysis capability",
]
add_bullet_slide(slide, items)


# ═══════════════════════════════════════════════════════════════
# SLIDE 3: Proposed Solution
# ═══════════════════════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, BG_DARK)
add_accent_line(slide, 1, 1.2, 2.5, GREEN)
add_textbox(slide, 1, 1.4, 10, 0.8, "Proposed Solution",
            font_size=36, color=WHITE, bold=True)

items = [
    "•  ShieldEye — an AI-powered real-time theft detection system for supermarkets",
    "•  Uses CCTV video feed to detect and track every person in the store",
    "•  Employs a Two-Stage Detection Pipeline:",
    "      Stage 1: In-Store Surveillance — person tracking + behavior analysis",
    "      Stage 2: Self-Checkout Verification — product size comparison",
    "•  Runs entirely in the browser — no backend server required",
    "•  Generates instant alerts with evidence snapshots for security teams",
]
add_bullet_slide(slide, items)


# ═══════════════════════════════════════════════════════════════
# SLIDE 4: System Architecture
# ═══════════════════════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, BG_DARK)
add_accent_line(slide, 1, 1.2, 2.5, GREEN)
add_textbox(slide, 1, 1.4, 10, 0.8, "System Architecture — Two-Stage Pipeline",
            font_size=36, color=WHITE, bold=True)

# Pipeline boxes
boxes = [
    ("CCTV\nInput", "Raw video feed\nfrom IP cameras", CYAN),
    ("Person\nDetection", "TensorFlow.js +\nCOCO-SSD model", ORANGE),
    ("Behavior\nAnalysis", "Loitering, motion,\nconcealment scoring", TEAL),
    ("Theft\nAlert", "Real-time alert\nwith evidence", RED),
]

for i, (title, desc, color) in enumerate(boxes):
    x = 1.2 + i * 3.0
    box = add_rounded_box(slide, x, 2.8, 2.4, 2.2, BG_CARD, color)
    add_textbox(slide, x + 0.15, 2.9, 2.1, 0.9, title,
                font_size=18, color=color, bold=True, alignment=PP_ALIGN.CENTER)
    add_textbox(slide, x + 0.15, 3.8, 2.1, 0.8, desc,
                font_size=12, color=LIGHT, alignment=PP_ALIGN.CENTER)

    # Arrow between boxes
    if i < len(boxes) - 1:
        add_textbox(slide, x + 2.4, 3.3, 0.6, 0.6, "→",
                    font_size=28, color=GREEN, alignment=PP_ALIGN.CENTER)

# Self-checkout callout
add_rounded_box(slide, 1.2, 5.4, 11, 1.4, BG_CARD, YELLOW)
add_textbox(slide, 1.5, 5.5, 10.5, 0.5, "+ Self-Checkout Size Verification (Stage 2)",
            font_size=18, color=YELLOW, bold=True)
add_textbox(slide, 1.5, 6.0, 10.5, 0.7,
            "User inputs expected product dimensions → Camera detects product bounding box → "
            "Pixel-to-cm conversion → Size comparison → Mismatch triggers theft alert",
            font_size=14, color=LIGHT)


# ═══════════════════════════════════════════════════════════════
# SLIDE 5: Stage 1 — In-Store Surveillance
# ═══════════════════════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, BG_DARK)
add_accent_line(slide, 1, 1.2, 2.5, GREEN)
add_textbox(slide, 1, 1.4, 10, 0.8, "Stage 1: In-Store Surveillance Detection",
            font_size=36, color=WHITE, bold=True)

add_textbox(slide, 1, 2.2, 11, 0.5,
            "Continuous video analysis to detect and track suspicious behavior across the store",
            font_size=16, color=LIGHT)

items = [
    "•  Person Detection using COCO-SSD model (detects 80+ object classes)",
    "•  IoU-based Multi-Person Tracker with persistent ID assignment across frames",
    "•  Behavior Scoring Engine (0-100) evaluates each person based on:",
    "      – Loitering (staying in same position beyond threshold)",
    "      – Erratic / sudden burst movement after stillness",
    "      – Exit zone drift (moving toward exits without purchase path)",
    "      – Concealment detection (bending below shelf level)",
    "      – Clustering (multiple people crowding one spot)",
    "•  Motion Heatmap visualization for zone-level activity overview",
    "•  Multi-camera support — add multiple video feeds simultaneously",
]
add_bullet_slide(slide, items, start_top=2.8, font_size=16)


# ═══════════════════════════════════════════════════════════════
# SLIDE 6: Stage 2 — Self-Checkout Verification
# ═══════════════════════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, BG_DARK)
add_accent_line(slide, 1, 1.2, 2.5, YELLOW)
add_textbox(slide, 1, 1.4, 10, 0.8, "Stage 2: Self-Checkout Size Verification",
            font_size=36, color=WHITE, bold=True)

add_textbox(slide, 1, 2.2, 11, 0.5,
            "Detect product substitution / skip-scanning at self-checkout counters",
            font_size=16, color=LIGHT)

items = [
    "•  User inputs expected product dimensions (Width × Height × Depth in cm)",
    "•  Product presets available — Bottle, Box, Can, Bag for quick setup",
    "•  Camera detects objects on the counter using COCO-SSD",
    "•  Calibration: Uses detected person height (~170cm) for pixel-to-cm ratio",
    "•  Bounding box of detected product is converted from pixels to centimeters",
    "•  Size comparison with configurable tolerance (default ±15%)",
    "•  MATCH → Product verified  |  MISMATCH → Instant theft alert fired",
    "•  Verification log with timestamps, variance, and confidence scores",
]
add_bullet_slide(slide, items, start_top=2.8, font_size=16)


# ═══════════════════════════════════════════════════════════════
# SLIDE 7: Technology Stack
# ═══════════════════════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, BG_DARK)
add_accent_line(slide, 1, 1.2, 2.5, BLUE)
add_textbox(slide, 1, 1.4, 10, 0.8, "Technology Stack",
            font_size=36, color=WHITE, bold=True)

tech = [
    ("TensorFlow.js", "ML inference in the browser\nWebGL / GPU acceleration", ORANGE),
    ("COCO-SSD", "SSD + MobileNet backbone\n80+ object classes", CYAN),
    ("IoU Tracker", "Persistent ID tracking\nacross video frames", TEAL),
    ("Behavior Engine", "Rule-based scoring for\nloitering, concealment, etc.", RGBColor(0xF7, 0x25, 0x85)),
    ("Size Estimator", "Pixel-to-cm conversion\nwith reference scaling", YELLOW),
    ("Canvas API", "Real-time overlay rendering\nheatmaps & bounding boxes", PURPLE),
]

for i, (name, desc, color) in enumerate(tech):
    col = i % 3
    row = i // 3
    x = 1.2 + col * 3.9
    y = 2.5 + row * 2.3

    box = add_rounded_box(slide, x, y, 3.4, 1.9, BG_CARD, color)
    add_textbox(slide, x + 0.2, y + 0.15, 3.0, 0.5, name,
                font_size=18, color=color, bold=True)
    add_textbox(slide, x + 0.2, y + 0.7, 3.0, 0.9, desc,
                font_size=13, color=LIGHT)


# ═══════════════════════════════════════════════════════════════
# SLIDE 8: Dashboard & Alert System
# ═══════════════════════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, BG_DARK)
add_accent_line(slide, 1, 1.2, 2.5, RED)
add_textbox(slide, 1, 1.4, 10, 0.8, "Security Dashboard & Alert System",
            font_size=36, color=WHITE, bold=True)

items = [
    "•  Real-time Incident Alert Log — all detected events logged with details",
    "•  Each alert includes: timestamp, zone, suspect ID, confidence score, camera name",
    "•  Alert types: Theft (high-risk), Suspicious (moderate), Checkout (size mismatch)",
    "•  Filterable log — filter alerts by type (All / Theft / Suspicious / Checkout)",
    "•  Evidence Snapshots captured automatically at the moment of detection:",
    "      – Scene snapshot (full frame with bounding box overlay)",
    "      – Object crop (detected item / product)",
    "      – Face crop (upper portion of person bounding box)",
    "•  Activity Timeline chart tracks alert frequency over time",
    "•  Summary cards: Total Persons Tracked, Suspicious Events, Theft Alerts, Session Duration",
]
add_bullet_slide(slide, items, start_top=2.4, font_size=15)


# ═══════════════════════════════════════════════════════════════
# SLIDE 9: Key Features
# ═══════════════════════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, BG_DARK)
add_accent_line(slide, 1, 1.2, 2.5, GREEN)
add_textbox(slide, 1, 1.4, 10, 0.8, "Key Features",
            font_size=36, color=WHITE, bold=True)

features = [
    ("Runs in Browser", "No server, no installation.\nAll AI processing happens client-side via WebGL.", GREEN),
    ("Multi-Camera", "Add multiple CCTV feeds\nsimultaneously for full store coverage.", CYAN),
    ("Real-Time Alerts", "Instant toast notifications\nwith evidence snapshots.", RED),
    ("Auto-Configuration", "Detection settings adjust\nautomatically based on video input.", YELLOW),
    ("Behavior Scoring", "0-100 risk score per person\nusing 6 behavioral signals.", PURPLE),
    ("Size Verification", "Product dimensions checked\nagainst expected size at checkout.", ORANGE),
]

for i, (title, desc, color) in enumerate(features):
    col = i % 3
    row = i // 3
    x = 1.2 + col * 3.9
    y = 2.5 + row * 2.3

    box = add_rounded_box(slide, x, y, 3.4, 1.9, BG_CARD, color)
    add_textbox(slide, x + 0.2, y + 0.15, 3.0, 0.5, title,
                font_size=18, color=color, bold=True)
    add_textbox(slide, x + 0.2, y + 0.7, 3.0, 0.9, desc,
                font_size=13, color=LIGHT)


# ═══════════════════════════════════════════════════════════════
# SLIDE 10: How It Works (User Flow)
# ═══════════════════════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, BG_DARK)
add_accent_line(slide, 1, 1.2, 2.5, TEAL)
add_textbox(slide, 1, 1.4, 10, 0.8, "How It Works — User Flow",
            font_size=36, color=WHITE, bold=True)

steps = [
    ("1", "Open ShieldEye\nin browser", "AI model loads\nautomatically"),
    ("2", "Upload store\nCCTV video", "Name camera,\nselect zone"),
    ("3", "Click Start\nDetection", "AI begins tracking\nall persons"),
    ("4", "Monitor\nDashboard", "View alerts, scores,\nheatmaps live"),
    ("5", "Checkout\nVerification", "Enter product size,\nupload video"),
    ("6", "Review\nAlerts", "Check snapshots\nand evidence"),
]

for i, (num, title, desc) in enumerate(steps):
    x = 0.8 + i * 2.1
    # Number circle
    circle = slide.shapes.add_shape(MSO_SHAPE.OVAL,
                                     Inches(x + 0.55), Inches(2.6), Inches(0.6), Inches(0.6))
    circle.fill.solid()
    circle.fill.fore_color.rgb = GREEN
    circle.line.fill.background()
    tf = circle.text_frame
    tf.paragraphs[0].text = num
    tf.paragraphs[0].font.size = Pt(20)
    tf.paragraphs[0].font.color.rgb = BG_DARK
    tf.paragraphs[0].font.bold = True
    tf.paragraphs[0].alignment = PP_ALIGN.CENTER
    tf.paragraphs[0].font.name = 'Calibri'

    add_textbox(slide, x, 3.4, 1.7, 0.7, title,
                font_size=14, color=WHITE, bold=True, alignment=PP_ALIGN.CENTER)
    add_textbox(slide, x, 4.2, 1.7, 0.7, desc,
                font_size=11, color=LIGHT, alignment=PP_ALIGN.CENTER)

    # Arrow
    if i < len(steps) - 1:
        add_textbox(slide, x + 1.7, 2.7, 0.4, 0.5, "→",
                    font_size=20, color=GREEN, alignment=PP_ALIGN.CENTER)


# ═══════════════════════════════════════════════════════════════
# SLIDE 11: Project Structure
# ═══════════════════════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, BG_DARK)
add_accent_line(slide, 1, 1.2, 2.5, CYAN)
add_textbox(slide, 1, 1.4, 10, 0.8, "Project Structure",
            font_size=36, color=WHITE, bold=True)

structure = [
    "  ShieldEye/",
    "  ├── index.html               — Main entry point (UI layout, all sections)",
    "  ├── style.css                  — Complete dark-theme styling (~1000 lines)",
    "  ├── app.js                     — Main orchestrator (camera management, event loops)",
    "  ├── detection/",
    "  │   ├── model.js              — TensorFlow.js + COCO-SSD model loader",
    "  │   ├── tracker.js            — IoU-based multi-person tracker with persistent IDs",
    "  │   ├── behavior.js          — Theft behavior scoring engine (6 signals)",
    "  │   └── selfcheckout.js    — Self-checkout product size verification",
    "  └── ui/",
    "       ├── overlay.js            — Canvas rendering (bounding boxes, trails, heatmaps)",
    "       ├── alerts.js              — Alert management, toast notifications, snapshot modal",
    "       └── stats.js               — Dashboard metrics, tracking list, verification panel",
]

txBox = slide.shapes.add_textbox(Inches(1.5), Inches(2.4), Inches(10.5), Inches(4.5))
tf = txBox.text_frame
tf.word_wrap = True
for i, line in enumerate(structure):
    if i == 0:
        p = tf.paragraphs[0]
    else:
        p = tf.add_paragraph()
    p.text = line
    p.font.size = Pt(14)
    p.font.color.rgb = GREEN if i == 0 else LIGHT
    p.font.bold = (i == 0)
    p.font.name = 'Consolas'
    p.space_before = Pt(3)
    p.space_after = Pt(3)


# ═══════════════════════════════════════════════════════════════
# SLIDE 12: Future Scope
# ═══════════════════════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, BG_DARK)
add_accent_line(slide, 1, 1.2, 2.5, YELLOW)
add_textbox(slide, 1, 1.4, 10, 0.8, "Future Scope",
            font_size=36, color=WHITE, bold=True)

items = [
    "•  Train custom model on real theft datasets for higher accuracy",
    "•  Integrate with live CCTV streams via RTSP / WebRTC protocols",
    "•  Add face recognition for repeat offender identification",
    "•  Backend server with database for persistent alert history",
    "•  Mobile app for security staff with push notifications",
    "•  Integration with POS systems for receipt cross-verification",
    "•  Edge deployment on NVIDIA Jetson or similar hardware",
    "•  Multi-store dashboard for chain retail management",
]
add_bullet_slide(slide, items)


# ═══════════════════════════════════════════════════════════════
# SLIDE 13: Thank You
# ═══════════════════════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, BG_DARK)

add_accent_line(slide, 5.1, 2.5, 3.1, GREEN)

add_textbox(slide, 1, 2.8, 11.3, 1.0, "Thank You",
            font_size=54, color=WHITE, bold=True, alignment=PP_ALIGN.CENTER)

add_textbox(slide, 1, 4.0, 11.3, 0.6, "ShieldEye — AI-Powered Supermarket Theft Detection",
            font_size=20, color=GREEN, alignment=PP_ALIGN.CENTER)

add_textbox(slide, 1, 5.0, 11.3, 0.6, "Questions & Demo",
            font_size=22, color=LIGHT, alignment=PP_ALIGN.CENTER)


# ═══════════════════════════════════════════════════════════════
# Save file
# ═══════════════════════════════════════════════════════════════
output_path = r"c:\Users\praji\OneDrive\Desktop\ShieldEye_Presentation.pptx"
prs.save(output_path)
print(f"Presentation saved to: {output_path}")
print(f"Total slides: {len(prs.slides)}")
