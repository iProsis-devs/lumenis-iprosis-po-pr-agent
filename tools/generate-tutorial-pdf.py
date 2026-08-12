#!/usr/bin/env python3
"""Regenerate iProsis_SAP_AI_Core_PO_PR_Agent_Tutorial.pdf (design doc, no code)."""

from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import (
    HRFlowable,
    ListFlowable,
    ListItem,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "iProsis_SAP_AI_Core_PO_PR_Agent_Tutorial.pdf"


def bullet(text, style):
    return ListItem(Paragraph(text, style), leftIndent=12)


def bullets(items, style):
    return ListFlowable(
        [bullet(item, style) for item in items],
        bulletType="bullet",
        start="•",
        leftIndent=18,
    )


def table(rows, col_widths):
    t = Table(rows, colWidths=col_widths, hAlign="LEFT")
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EEF2F6")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#1D2939")),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#D9DDE3")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    return t


def build_pdf():
    doc = SimpleDocTemplate(
        str(OUTPUT),
        pagesize=A4,
        leftMargin=2 * cm,
        rightMargin=2 * cm,
        topMargin=2 * cm,
        bottomMargin=2 * cm,
        title="iProsis SAP AI Core PO/PR Agent Tutorial",
        author="iProsis",
    )

    styles = getSampleStyleSheet()
    title = ParagraphStyle(
        "DocTitle",
        parent=styles["Title"],
        fontSize=22,
        leading=26,
        spaceAfter=8,
        textColor=colors.HexColor("#0A6ED1"),
    )
    subtitle = ParagraphStyle(
        "DocSubtitle",
        parent=styles["Normal"],
        fontSize=11,
        leading=15,
        spaceAfter=14,
        textColor=colors.HexColor("#667085"),
    )
    h1 = ParagraphStyle(
        "H1",
        parent=styles["Heading1"],
        fontSize=15,
        leading=18,
        spaceBefore=16,
        spaceAfter=8,
        textColor=colors.HexColor("#1D2939"),
    )
    h2 = ParagraphStyle(
        "H2",
        parent=styles["Heading2"],
        fontSize=12,
        leading=15,
        spaceBefore=12,
        spaceAfter=6,
        textColor=colors.HexColor("#344054"),
    )
    body = ParagraphStyle(
        "Body",
        parent=styles["Normal"],
        fontSize=10,
        leading=14,
        spaceAfter=8,
        alignment=TA_LEFT,
    )
    small = ParagraphStyle(
        "Small",
        parent=body,
        fontSize=9,
        textColor=colors.HexColor("#667085"),
    )
    mono = ParagraphStyle(
        "Mono",
        parent=body,
        fontName="Courier",
        fontSize=9,
        backColor=colors.HexColor("#F2F4F7"),
        borderPadding=4,
    )

    story = []

    # Cover
    story.append(Paragraph("SAP AI Core PO/PR Agent", title))
    story.append(
        Paragraph(
            "Architecture and implementation guide for a procurement copilot on SAP BTP "
            "with SAP AI Core, on-premise OData access, and natural-language chat.",
            subtitle,
        )
    )
    story.append(
        table(
            [
                ["Architecture", "Chat UI → backend → AI Core + SAP on-premise (no CPI in V1)"],
                ["Current spike", "Read-only PR queries via Express on Cloud Foundry"],
                ["Target stack", "UI5 → AppRouter → CAP → AI Core + Destination/Connectivity"],
                ["Security (now)", "HTTP Basic Auth on a public CF route"],
                ["Security (target)", "XSUAA roles, Cloud Connector, optional principal propagation"],
                ["Languages", "English and Hebrew (UI + AI responses)"],
                ["Document date", "12 August 2026"],
            ],
            [4.2 * cm, 12.3 * cm],
        )
    )
    story.append(Spacer(1, 12))
    story.append(
        Paragraph(
            "<b>Design rule:</b> the browser never receives SAP AI Core credentials. "
            "The UI calls a backend service; the backend calls AI Core and SAP. "
            "This preserves a clean security boundary while meeting the “no CPI” requirement.",
            body,
        )
    )
    story.append(PageBreak())

    # 1
    story.append(Paragraph("1. What You Are Building", h1))
    story.append(
        Paragraph(
            "This project delivers a procurement assistant: users ask questions in natural language "
            "and receive answers grounded in live SAP purchase requisition data. SAP AI Core handles "
            "language understanding and narration; a deterministic backend builds OData queries and "
            "enforces guardrails.",
            body,
        )
    )
    story.append(Paragraph("Target runtime flow (full system)", h2))
    story.append(
        bullets(
            [
                "<b>Read:</b> UI → backend → on-premise OData → backend → AI Core → UI.",
                "<b>Draft:</b> UI → backend → AI intent extraction → validated draft → UI.",
                "<b>Write:</b> UI confirmation → backend authorization/validation → on-premise SAP.",
                "<b>No CPI:</b> SAP Integration Suite is intentionally not in the V1 path.",
            ],
            body,
        )
    )
    story.append(Paragraph("What is implemented today (spike)", h2))
    story.append(
        bullets(
            [
                "Read purchase requisitions by number or list by plant.",
                "Plain Express backend deployed to Cloud Foundry (<i>iprosis-pr-agent</i>).",
                "Custom OData service <i>Z_AI_CORE_PUR_SRV</i> via destination <i>ECD_HTTPS</i>.",
                "Chat UI with English/Hebrew switcher and RTL layout for Hebrew.",
                "Graceful degradation when AI Core is unavailable (regex intent + raw JSON table).",
                "Field-name probe endpoint to align guesses with real $metadata.",
            ],
            body,
        )
    )
    story.append(
        Paragraph(
            "Not yet built: PR creation, PO read/write, CAP, UI5, AppRouter, MTA, XSUAA role model.",
            body,
        )
    )

    # 2
    story.append(Paragraph("2. Reference Architecture", h1))
    story.append(
        Paragraph(
            "The backend sits between the chat UI, SAP AI Core, and SAP on-premise. "
            "Destination and Connectivity services resolve the on-premise endpoint; Cloud Connector "
            "provides the reverse-invoke tunnel.",
            body,
        )
    )
    story.append(
        table(
            [
                ["Layer", "Responsibility"],
                ["Chat UI", "Presentation, language selection, user messages only"],
                ["Backend (Express now / CAP target)", "Auth gate, orchestration, OData construction, audit-friendly logs"],
                ["SAP AI Core", "Intent extraction and business-friendly explanation — no SAP write credentials"],
                ["Destination + Connectivity", "Externalized SAP endpoint and authentication"],
                ["Cloud Connector", "Reverse-invoke tunnel and fine-grained exposed paths"],
                ["SAP on-premise", "Authoritative PR/PO data and transactional writes"],
            ],
            [4.5 * cm, 12 * cm],
        )
    )
    story.append(Spacer(1, 8))
    story.append(Paragraph("Why the backend is mandatory", h2))
    story.append(
        Paragraph(
            "Direct browser-to-AI-Core calls would expose privileged credentials and let the model "
            "influence transactions without deterministic validation. The backend keeps secrets "
            "server-side, controls which SAP data reaches the model, and ensures writes require "
            "explicit confirmation and authorization.",
            body,
        )
    )

    # 3
    story.append(Paragraph("3. Prerequisites and BTP Setup", h1))
    story.append(Paragraph("3.1 BTP entitlements and runtime", h2))
    story.append(
        bullets(
            [
                "Cloud Foundry environment and space in the target subaccount.",
                "SAP AI Core Extended plan for Generative AI Hub access.",
                "Destination service and Connectivity service.",
                "XSUAA for production authentication (Basic Auth is a spike stopgap).",
                "SAP Cloud Connector connected to the same subaccount.",
            ],
            body,
        )
    )
    story.append(Paragraph("3.2 Cloud Connector", h2))
    story.append(
        Paragraph(
            "Map a virtual host/port to the internal SAP host and expose only the required OData "
            "paths under /sap/opu/odata/.... Do not expose the entire ABAP host unless justified.",
            body,
        )
    )
    story.append(Paragraph("3.3 Destination (deployed spike)", h2))
    story.append(
        Paragraph(
            "The deployed spike uses destination <b>ECD_HTTPS</b> with ProxyType OnPremise, "
            "BasicAuthentication, and a Cloud Connector virtual host (e.g. sapdev:443). "
            "Because ProxyType is OnPremise, SAP calls work only inside Cloud Foundry — not from a laptop.",
            body,
        )
    )
    story.append(Paragraph("3.4 Activate SAP APIs", h2))
    story.append(
        Paragraph(
            "The spike reads <b>Z_AI_CORE_PUR_SRV / PurchaseRequisitionSet</b>. Activate the service "
            "in /IWFND/MAINT_SERVICE and authorize the destination technical user. "
            "The full tutorial target uses standard S/4HANA services "
            "API_PURCHASEREQ_PROCESS_SRV and API_PURCHASEORDER_PROCESS_SRV.",
            body,
        )
    )

    # 4
    story.append(Paragraph("4. Project Layout (conceptual)", h1))
    story.append(
        table(
            [
                ["Module", "Role"],
                ["server.js", "HTTP entry point, auth gate, /api/status, /api/probe, /api/ask"],
                ["lib/sap-client.js", "Only module that talks to SAP — URL shapes, escaping, transport modes"],
                ["lib/ai-client.js", "AI Core understand() and explain() with deterministic fallbacks"],
                ["lib/fields.js", "Logical field names mapped to real Z-service properties"],
                ["lib/i18n.js", "English and Hebrew UI and server messages"],
                ["lib/probe.js", "Reads $metadata and sample row to validate field guesses"],
                ["public/index.html", "Chat UI — no UI5 framework in the spike"],
                ["manifest.yml", "Cloud Foundry deploy target and service bindings"],
            ],
            [4.5 * cm, 12 * cm],
        )
    )

    # 5
    story.append(Paragraph("5. Agent Design Principles", h1))
    story.append(Paragraph("Intent contract", h2))
    story.append(
        Paragraph(
            "The model extracts parameters only: intent (READ_PR, LIST_PR, GENERAL), optional "
            "purchase requisition number, and optional plant. It never constructs OData URLs or "
            "filter expressions. The backend owns all query shapes.",
            body,
        )
    )
    story.append(Paragraph("Guardrails", h2))
    story.append(
        bullets(
            [
                "Treat model output as untrusted input; parse into a strict JSON contract.",
                "Never let the model choose destination names, HTTP methods, or arbitrary SAP paths.",
                "Double single quotes in OData literals to prevent filter injection.",
                "Report empty SAP results in code — do not let the model narrate absences as findings.",
                "Require explicit user confirmation before any write in the full system.",
            ],
            body,
        )
    )
    story.append(Paragraph("Degradation strategy", h2))
    story.append(
        Paragraph(
            "If AI Core is unavailable, intent falls back to regex (including Hebrew keywords such as "
            "הצג, מפעל, רשימה) and answers show raw SAP JSON. This lets you verify SAP connectivity "
            "and AI Core independently — they fail separately in practice.",
            body,
        )
    )

    # 6
    story.append(Paragraph("6. SAP On-Premise Integration", h1))
    story.append(
        Paragraph(
            "In destination mode the SAP Cloud SDK resolves ECD_HTTPS, routes through the "
            "Connectivity proxy, and reaches SAP via Cloud Connector. Two read query shapes are "
            "supported: fetch by PR number, and list recent PRs with optional plant filter.",
            body,
        )
    )
    story.append(Paragraph("Transport modes", h2))
    story.append(
        table(
            [
                ["Mode", "Use"],
                ["mock", "Local demo with canned rows — default for npm start"],
                ["destination", "Production path via BTP destination — CF only"],
                ["direct", "Direct gateway URL with basic auth — not for OnPremise virtual hosts"],
            ],
            [3 * cm, 13.5 * cm],
        )
    )
    story.append(Spacer(1, 8))
    story.append(Paragraph("Field mapping and probe", h2))
    story.append(
        Paragraph(
            "Custom Z-services use customer-specific property names. The spike ships educated guesses "
            "in lib/fields.js. After deployment, call /api/probe to compare guesses against $metadata "
            "and a sample row, then correct the mapping or set F_* environment overrides.",
            body,
        )
    )

    # 7
    story.append(Paragraph("7. SAP AI Core Integration", h1))
    story.append(
        Paragraph(
            "The SAP AI SDK discovers the aicore service binding automatically in Cloud Foundry. "
            "Two orchestration calls power the spike:",
            body,
        )
    )
    story.append(
        bullets(
            [
                "<b>understand(message):</b> extract intent and parameters as JSON.",
                "<b>explain(question, rows):</b> narrate SAP rows in the user's language.",
            ],
            body,
        )
    )
    story.append(
        Paragraph(
            "Prompts instruct the model to reply in Hebrew when the user writes in Hebrew. "
            "Model JSON responses are cleaned (strip markdown fences) before parsing. "
            "SAP __metadata fields are stripped before data is sent to the model.",
            body,
        )
    )

    # 8
    story.append(Paragraph("8. Security and Access", h1))
    story.append(Paragraph("Current spike access", h2))
    story.append(
        Paragraph(
            "The app is deployed to Cloud Foundry with a public route protected by HTTP Basic Auth "
            "(APP_USER + APP_PASSWORD). SSH tunneling is not available in all orgs; the route is the "
            "primary access path for demos.",
            body,
        )
    )
    story.append(Paragraph("Target production model", h2))
    story.append(
        table(
            [
                ["Role", "Capability"],
                ["ProcurementUser", "Read PR/PO, draft requisitions, chat"],
                ["ProcurementWriter", "Confirm and create PR after validation"],
            ],
            [4.5 * cm, 12 * cm],
        )
    )
    story.append(Spacer(1, 8))
    story.append(
        Paragraph(
            "AppRouter forwards the XSUAA JWT to CAP. Prefer principal propagation when SAP "
            "authorization must reflect the business user. Do not log JWTs, destination passwords, "
            "or full sensitive prompts.",
            body,
        )
    )

    # 9
    story.append(Paragraph("9. Deployment", h1))
    story.append(
        Paragraph(
            "Target org: <b>lumaicore</b>, space: <b>aispace</b>. The manifest binds three services:",
            body,
        )
    )
    story.append(
        table(
            [
                ["Service", "Purpose"],
                ["ai-dest", "Resolves ECD_HTTPS destination"],
                ["ai-conn", "On-premise Connectivity proxy (mandatory for ProxyType=OnPremise)"],
                ["ai-core", "SAP AI Core — discovered by SAP AI SDK"],
            ],
            [3.5 * cm, 13 * cm],
        )
    )
    story.append(Spacer(1, 8))
    story.append(Paragraph("Deploy steps", h2))
    story.append(
        bullets(
            [
                "Set APP_USER and APP_PASSWORD in the CF environment.",
                "Run cf push (reads manifest.yml).",
                "Open the route URL — browser prompts for Basic Auth credentials.",
                "Run /api/probe first to validate OData field names.",
                "Check /api/status to see SAP mode and whether AI Core degraded.",
            ],
            body,
        )
    )
    story.append(
        Paragraph(
            "Route: iprosis-pr-agent.cfapps.eu10-004.hana.ondemand.com",
            mono,
        )
    )

    # 10
    story.append(Paragraph("10. Internationalization (Hebrew)", h1))
    story.append(
        Paragraph(
            "The chat UI includes an English / עברית switcher. Hebrew selection enables RTL layout "
            "and sends the language preference with each API call. Server messages (help text, empty "
            "results, auth errors) are localized. AI prompts request Hebrew replies when appropriate.",
            body,
        )
    )
    story.append(
        Paragraph(
            "Example queries: show PR 10003745 · list recent PRs for plant 1000 · "
            "הצג בקשת רכש 10003745 · רשימת בקשות רכש אחרונות למפעל 1000",
            body,
        )
    )

    # 11
    story.append(Paragraph("11. Test Scenarios", h1))
    story.append(
        table(
            [
                ["Scenario", "User message", "Expected behavior"],
                ["Read PR", "Show PR 10003745", "Fetch PR from SAP; AI summarizes returned rows"],
                ["List by plant", "List recent PRs for plant 1000", "Top-N list filtered by plant"],
                ["Hebrew read", "הצג בקשת רכש 10003745", "Same as Read PR with Hebrew UI and reply"],
                ["No data", "Unknown PR number", "Code reports no data — model does not invent rows"],
                ["AI offline", "Any query when AI Core down", "Regex intent + raw JSON table fallback"],
                ["Draft (future)", "Create PR for 20 laptops", "AI extracts draft; backend validates"],
                ["Write (future)", "User confirms create", "ProcurementWriter + validation + SAP POST"],
            ],
            [2.8 * cm, 4.5 * cm, 9.2 * cm],
        )
    )

    # 12
    story.append(Paragraph("12. Production Hardening", h1))
    story.append(
        bullets(
            [
                "Replace Basic Auth with XSUAA + AppRouter.",
                "Separate read/draft permissions from write permissions.",
                "Restrict Cloud Connector paths to required OData resources only.",
                "Minimize SAP data sent to the model; apply orchestration filtering where required.",
                "Pin and test model behavior; availability schedules change over time.",
                "Require explicit confirmation for every business write.",
                "Capture correlation IDs, user ID, action, document number, and result status.",
            ],
            body,
        )
    )

    # 13
    story.append(Paragraph("13. Troubleshooting", h1))
    story.append(
        table(
            [
                ["Symptom", "Likely cause", "Check"],
                ["401 on open", "Basic Auth not supplied", "APP_USER / APP_PASSWORD env vars"],
                ["Destination not found", "ai-dest not bound", "cf services, cf push"],
                ["502 / timeout on SAP", "Cloud Connector or mapping", "Connector status, virtual host ACL"],
                ["403 from SAP", "Technical user not authorized", "Z_AI_CORE_PUR_SRV authorization"],
                ["404 on entity set", "Service not activated", "/IWFND/MAINT_SERVICE"],
                ["400 on filter property", "Wrong field guess", "/api/probe → lib/fields.js"],
                ["Raw JSON answers", "AI Core unreachable", "/api/status → aiDegraded"],
            ],
            [3.2 * cm, 4.5 * cm, 8.8 * cm],
        )
    )

    # 14
    story.append(Paragraph("14. Roadmap and Extensions", h1))
    story.append(Paragraph("Next implementation slices", h2))
    story.append(
        bullets(
            [
                "Wrap existing lib modules in CAP service handlers.",
                "Add UI5 + AppRouter + xs-security.json role model.",
                "Implement PR draft and create with ProcurementWriter gate.",
                "Add PO read via API_PURCHASEORDER_PROCESS_SRV.",
                "Optional: RAG for procurement policies (keep transactional data from SAP APIs).",
                "Optional: CPI adapter behind sap-client.js without changing the UI contract.",
            ],
            body,
        )
    )
    story.append(Paragraph("Migration path to CAP", h2))
    story.append(
        Paragraph(
            "The spike deliberately keeps SAP and AI logic in framework-agnostic modules. Moving to CAP "
            "means wrapping them in service actions (ask, executeDraft) — not rewriting integrations.",
            body,
        )
    )

    # 15
    story.append(Paragraph("15. Official SAP References", h1))
    refs = [
        "SAP Cloud SDK for AI — Getting Started: https://sap.github.io/ai-sdk/docs/js/getting-started",
        "SAP Cloud SDK for AI — Connecting to AI Core: https://sap.github.io/ai-sdk/docs/js/connecting-to-ai-core",
        "SAP Cloud SDK for AI — Orchestration Chat Completion: https://sap.github.io/ai-sdk/docs/js/orchestration/chat-completion",
        "SAP Cloud SDK — HTTP Client: https://sap.github.io/cloud-sdk/docs/js/features/connectivity/http-client",
        "SAP Cloud SDK — Destinations: https://sap.github.io/cloud-sdk/docs/js/features/connectivity/destinations",
        "SAP Cloud SDK — Cloud Connector: https://sap.github.io/cloud-sdk/docs/js/features/connectivity/cloud-connector",
    ]
    story.append(bullets(refs, small))

    # 16
    story.append(Paragraph("16. Implementation Checklist", h1))
    story.append(
        bullets(
            [
                "Cloud Connector mapped and OData paths exposed",
                "Destination ECD_HTTPS (or S4_ONPREM) configured with correct auth",
                "Z_AI_CORE_PUR_SRV activated and authorized",
                "ai-dest, ai-conn, ai-core bound in Cloud Foundry",
                "APP_USER / APP_PASSWORD set for spike route access",
                "/api/probe run — field mapping corrected",
                "/api/status shows destination mode and AI Core healthy",
                "English and Hebrew chat scenarios verified",
                "XSUAA roles planned for production cutover",
            ],
            body,
        )
    )

    story.append(Spacer(1, 16))
    story.append(HRFlowable(width="100%", color=colors.HexColor("#D9DDE3")))
    story.append(Spacer(1, 6))
    story.append(Paragraph("iProsis | SAP BTP + SAP AI Core", small))

    doc.build(story)
    print(f"Wrote {OUTPUT} ({OUTPUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    build_pdf()
