#!/usr/bin/env python3
"""Regenerate Indrajith-Bandara-CV.pdf (one page, text-based, no dependencies).
Run: python3 assets/cv/generate-cv.py
Content updated 2027-01-02: 172 films, The Dead Internet live + KDP Select
(2026-12-31, no ASIN/buy link yet), DEV Community 27, Hashnode 27.
"""
import textwrap, pathlib

OUT = pathlib.Path(__file__).with_name("Indrajith-Bandara-CV.pdf")
# (text, font, size, leading, space-before)  F1=Helvetica-Bold F2=Helvetica F3=Courier
LINES = [
    ("$ whoami", "F3", 9, 12, 0),
    ("INDRAJITH BANDARA", "F1", 22, 26, 2),
    ("Cisco Instructor Trainer | Academy Support Center Manager", "F1", 11, 15, 0),
    ("Sri Lanka - me@indrajithbandara.is-a.dev", "F2", 10, 14, 0),
    ("indrajithbandara.is-a.dev - github.com/indrajithbandara - linkedin.com/in/indrajithbandara", "F2", 9.5, 13, 0),
]
def section(cmd, title, body):
    LINES.append((cmd, "F3", 9, 11, 8))
    LINES.append((title, "F1", 11.5, 14, 0))
    for para in body:
        for w in textwrap.wrap(para, 96):
            LINES.append((w, "F2", 9.8, 12.5, 0))
section("$ cat summary.txt", "PROFESSIONAL SUMMARY",
    ["Technology educator and Cisco Instructor Trainer with experience in networking education and systems administration. Focus areas include cybersecurity, cloud computing, Linux, artificial intelligence and open-source technologies. Courses have reached over 7,000 students since December 2023 (self-reported)."])
section("$ git log --experience", "PROFESSIONAL EXPERIENCE", [
    "Cisco Instructor Trainer - May 2024 - Present. Training and supporting Cisco Networking Academy instructors.",
    "Cisco Networking Academy Instructor - December 2022 - Present. Instruction in IT Essentials, CCNA, CyberOps, DevNet and Network Security.",
    "Ceylon Electricity Board - 2019 - 2020. Data Entry Clerk, subsequently Junior System Administrator."])
section("$ /scan --skills", "TECHNICAL FOCUS",
    ["Computer Networking - Cybersecurity - Cloud Computing - Linux - Artificial Intelligence - Open Source - Technical Education"])
section("$ ls ./honours", "HONOURS & RECOGNITION", [
    "2025 | Instructor Excellence, Expert Level - Cisco Networking Academy (self-reported; evidence link to be added)",
    "2025 | Instructor Excellence, Advanced Level - Cisco Networking Academy (self-reported; evidence link to be added)"])
section("$ ls ./writing ./films ./books", "WRITING, FILMS & BOOKS", [
    "172 finished Sinhala history films for the channel menna mehema (@mennamehema) as of 2 January 2027.",
    "27 articles on DEV Community and 27 on Hashnode (as of 2 January 2027).",
    "Author of technology books on Amazon KDP, including The Dead Internet - live in the Kindle Store and enrolled in KDP Select since 31 December 2026 (paperback ISBN 9798156620982)."])
section("$ cat education.log", "EDUCATION & QUALIFICATIONS",
    ["NVQ Level 4 - Computer Network Technician. Assessment: 2 Oct 2020, Technical College, Bandarawela."])
section("$ ls ./research", "RESEARCH",
    ["The Forgotten Networks - a study of failed and defunct telecommunications networks, 1980-2026. Preliminary research release v1.1-rc2, published on Zenodo, 9 December 2026 (not peer reviewed)."])
section("$ ./teach --impact", "TEACHING IMPACT & CREDENTIALS", [
    "7,000+ students since 21 Dec 2023 (self-reported) - 280 credential records (Credly transcript, as of 22 Nov 2026; course badges are evidence of learning, not certification exams) - teaching with Cisco Networking Academy since 2022."])
LINES.append(("indrajithbandara.is-a.dev - Updated 2 January 2027", "F2", 9, 12, 14))

def esc(s): return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
stream, y = [], 812
for text, font, size, leading, before in LINES:
    y -= before + leading
    stream.append(f"BT /{font} {size} Tf 48 {y:.1f} Td ({esc(text)}) Tj ET")
assert y > 36, f"overflow: y={y}"
content = "\n".join(stream).encode("latin-1")
objs = [
    b"<< /Type /Catalog /Pages 2 0 R >>",
    b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R >>",
    b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    b"<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",
    b"<< /Length %d >>\nstream\n%s\nendstream" % (len(content), content),
    b"<< /Title (Indrajith Bandara - CV) /Author (Indrajith Bandara) /Subject (Cisco Instructor Trainer | Academy Support Center Manager) /CreationDate (D:20270102000000+05'30') /ModDate (D:20270102000000+05'30') >>",
]
pdf, offsets = bytearray(b"%PDF-1.4\n"), []
for i, o in enumerate(objs, 1):
    offsets.append(len(pdf)); pdf += b"%d 0 obj\n%s\nendobj\n" % (i, o)
xref = len(pdf)
pdf += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1)
for off in offsets: pdf += b"%010d 00000 n \n" % off
pdf += b"trailer\n<< /Size %d /Root 1 0 R /Info 8 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objs) + 1, xref)
OUT.write_bytes(pdf); print(f"wrote {OUT} ({len(pdf)} bytes, last y={y:.0f})")
