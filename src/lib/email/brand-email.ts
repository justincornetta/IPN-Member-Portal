// Shared IPN member email layout (Brand v1): a plum header with the IPN logo,
// one white card, a details panel, one primary button and quieter links.
// Table-based with inline styles so it holds up in Gmail, Apple Mail and
// Outlook. Poppins and Work Sans load where the client allows web fonts and
// fall back to system sans-serif everywhere else.

export type BrandEmailDetail = {
  label: string
  value: string
  href?: string | null
  /** "code" renders the value as a copyable-looking member code ticket. */
  emphasis?: "code"
}

export type BrandEmailLink = {
  label: string
  href: string
}

export type BrandEmailCallout = {
  title: string
  body: string
  link: BrandEmailLink
}

export type BrandEmailPerson = {
  name: string
  context?: string | null
}

export type BrandEmail = {
  preview: string
  eyebrow?: string | null
  headline?: string | null
  greeting: string
  body: string[]
  image?: { src: string; alt: string } | null
  person?: BrandEmailPerson | null
  details?: BrandEmailDetail[]
  afterDetails?: string[]
  primary: BrandEmailLink
  secondary?: BrandEmailLink[]
  /**
   * Add-to-calendar links. They render as a highlighted panel of buttons right
   * after the opening paragraphs, so saving the date is the first thing to do.
   */
  calendar?: BrandEmailLink[]
  /** A short list of prompts, e.g. feedback questions, shown after the opening paragraphs. */
  prompts?: { title: string; items: string[] } | null
  callout?: BrandEmailCallout | null
  closing?: string[]
  signoff?: boolean
  receiptReason: string
  /** Where the logo and footer point. Defaults to the member portal; guests get a public page. */
  home?: BrandEmailLink
  /** Extra footer links, such as "Unsubscribe" or "View or cancel your RSVP". */
  footerLinks?: BrandEmailLink[]
}

const COLOR = {
  page: "#F6F1FB",
  plum: "#2B1A40",
  ink: "#38313F",
  muted: "#716679",
  violet: "#6F469F",
  violetLight: "#F3ECFA",
  rule: "#E2D6EE",
  panel: "#FAF7FD",
  sun: "#FFD23F",
  sunDark: "#F2C21B",
  sunPanel: "#FFFAEA",
  green: "#17633A",
  greenPanel: "#EEF9F2",
  greenRule: "#CBEBD7",
}

const BODY_FONT =
  "'Work Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
const DISPLAY_FONT =
  "Poppins,'Work Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
const MONO_FONT = "'SFMono-Regular',Menlo,Consolas,'Liberation Mono',monospace"

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

/** Email clients need absolute https image URLs; anything else is dropped. */
export function absoluteImageUrl(src: string | null | undefined, siteUrl: string) {
  const value = src?.trim()
  if (!value) return null
  if (/^https?:\/\//i.test(value)) return value
  if (value.startsWith("/")) return `${siteUrl.replace(/\/$/, "")}${value}`
  return null
}

export function initialsFor(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0]?.slice(0, 2) ?? "?"
  return letters.toUpperCase()
}

function paragraph(text: string, margin = "0 0 16px") {
  return `<p style="margin:${margin};font-family:${BODY_FONT};font-size:16px;line-height:1.6;color:${COLOR.ink};">${escapeHtml(text)}</p>`
}

function link(item: BrandEmailLink, color: string = COLOR.violet) {
  return `<a href="${escapeHtml(item.href)}" style="color:${color};font-weight:600;text-decoration:underline;text-underline-offset:2px;">${escapeHtml(item.label)}</a>`
}

function primaryButton(item: BrandEmailLink) {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 0;">
  <tr>
    <td bgcolor="${COLOR.violet}" style="border-radius:10px;background:${COLOR.violet};">
      <a href="${escapeHtml(item.href)}" style="display:inline-block;padding:14px 26px;font-family:${BODY_FONT};font-size:16px;font-weight:600;line-height:1.2;color:#ffffff;text-decoration:none;border-radius:10px;">${escapeHtml(item.label)}</a>
    </td>
  </tr>
</table>`
}

function calendarPanel(items: BrandEmailLink[]) {
  const cells = items
    .map(
      (item, index) => `<td class="ipn-cal-cell" valign="top" width="${Math.floor(100 / items.length)}%" style="padding:0 ${index < items.length - 1 ? "8px" : "0"} 0 0;">
        <a href="${escapeHtml(item.href)}" style="display:block;padding:13px 8px;background:#ffffff;border:2px solid ${COLOR.violet};border-radius:10px;font-family:${BODY_FONT};font-size:15px;font-weight:600;line-height:1.2;color:${COLOR.violet};text-align:center;text-decoration:none;">${escapeHtml(item.label)}</a>
      </td>`,
    )
    .join("")
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:4px 0 20px;background:${COLOR.sunPanel};border:1px solid ${COLOR.sunDark};border-radius:12px;border-collapse:separate;">
  <tr>
    <td style="padding:18px 18px 18px;">
      <div style="font-family:${DISPLAY_FONT};font-size:17px;font-weight:700;line-height:1.3;color:${COLOR.plum};">Add it to your calendar</div>
      <div style="margin:4px 0 14px;font-family:${BODY_FONT};font-size:14px;line-height:1.5;color:${COLOR.ink};">One tap saves the date and time, and your calendar will remind you before it starts.</div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout:fixed;">
        <tr>
      ${cells}
        </tr>
      </table>
    </td>
  </tr>
</table>`
}

function promptsPanel(prompts: { title: string; items: string[] }) {
  const items = prompts.items
    .map((item) => `<tr>
        <td width="18" valign="top" style="padding:4px 0 4px;font-family:${BODY_FONT};font-size:15px;line-height:1.5;color:${COLOR.violet};font-weight:700;">&bull;</td>
        <td valign="top" style="padding:4px 0 4px;font-family:${BODY_FONT};font-size:15px;line-height:1.5;color:${COLOR.ink};">${escapeHtml(item)}</td>
      </tr>`)
    .join("")
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:4px 0 20px;background:${COLOR.violetLight};border:1px solid ${COLOR.rule};border-radius:12px;border-collapse:separate;">
  <tr>
    <td style="padding:16px 18px 12px;">
      <div style="margin:0 0 6px;font-family:${DISPLAY_FONT};font-size:16px;font-weight:700;line-height:1.3;color:${COLOR.plum};">${escapeHtml(prompts.title)}</div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${items}</table>
    </td>
  </tr>
</table>`
}

function detailsPanel(details: BrandEmailDetail[]) {
  if (!details.length) return ""
  const rows = details
    .map((detail, index) => {
      const value = detail.href
        ? `<a href="${escapeHtml(detail.href)}" style="color:${COLOR.violet};text-decoration:underline;word-break:break-word;">${escapeHtml(detail.value)}</a>`
        : escapeHtml(detail.value)
      const border = index < details.length - 1 ? `border-bottom:1px solid ${COLOR.rule};` : ""
      return `<tr>
      <td style="padding:12px 18px;${border}">
        <div style="font-family:${BODY_FONT};font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:${COLOR.violet};">${escapeHtml(detail.label)}</div>
        <div style="margin-top:3px;font-family:${BODY_FONT};font-size:15px;font-weight:600;line-height:1.45;color:${COLOR.plum};">${value}</div>
      </td>
    </tr>`
    })
    .join("")
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 20px;background:${COLOR.panel};border:1px solid ${COLOR.rule};border-radius:12px;border-collapse:separate;">${rows}</table>`
}

function codeTicket(detail: BrandEmailDetail) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px;background:${COLOR.sunPanel};border:2px dashed ${COLOR.sunDark};border-radius:12px;border-collapse:separate;">
  <tr>
    <td align="center" style="padding:16px 18px;">
      <div style="font-family:${BODY_FONT};font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#6B5200;">${escapeHtml(detail.label)}</div>
      <div style="margin-top:4px;font-family:${MONO_FONT};font-size:24px;font-weight:700;letter-spacing:0.08em;color:${COLOR.plum};">${escapeHtml(detail.value)}</div>
    </td>
  </tr>
</table>`
}

function personCard(person: BrandEmailPerson) {
  const context = person.context
    ? `<div style="margin-top:2px;font-family:${BODY_FONT};font-size:14px;line-height:1.45;color:${COLOR.muted};">${escapeHtml(person.context)}</div>`
    : ""
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:4px 0 20px;background:${COLOR.panel};border:1px solid ${COLOR.rule};border-radius:12px;border-collapse:separate;">
  <tr>
    <td width="52" valign="middle" style="padding:16px 0 16px 18px;">
      <div style="width:52px;height:52px;border-radius:26px;background:${COLOR.violet};color:#ffffff;font-family:${DISPLAY_FONT};font-size:18px;font-weight:700;line-height:52px;text-align:center;">${escapeHtml(initialsFor(person.name))}</div>
    </td>
    <td valign="middle" style="padding:16px 18px 16px 14px;">
      <div style="font-family:${DISPLAY_FONT};font-size:17px;font-weight:600;line-height:1.3;color:${COLOR.plum};">${escapeHtml(person.name)}</div>
      ${context}
    </td>
  </tr>
</table>`
}

function calloutPanel(callout: BrandEmailCallout) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0 0;background:${COLOR.greenPanel};border:1px solid ${COLOR.greenRule};border-radius:12px;border-collapse:separate;">
  <tr>
    <td style="padding:16px 18px;">
      <div style="font-family:${BODY_FONT};font-size:15px;font-weight:600;color:${COLOR.green};">${escapeHtml(callout.title)}</div>
      <div style="margin-top:4px;font-family:${BODY_FONT};font-size:14px;line-height:1.5;color:${COLOR.ink};">${escapeHtml(callout.body)}</div>
      <div style="margin-top:10px;font-family:${BODY_FONT};font-size:15px;">${link({ ...callout.link, label: `${callout.link.label} →` }, COLOR.green)}</div>
    </td>
  </tr>
</table>`
}

export function renderBrandEmail(email: BrandEmail, siteUrl: string) {
  const base = siteUrl.replace(/\/$/, "")
  const logo = `${base}/brand/ipn-logo-white.png`
  const home = email.home ?? { label: "Member portal", href: `${base}/dashboard` }
  const footerLinks = [home, ...(email.footerLinks ?? [])]
    .map((item) => `<a href="${escapeHtml(item.href)}" style="color:${COLOR.muted};text-decoration:underline;">${escapeHtml(item.label)}</a>`)
    .join(" &middot; ")
  const details = email.details ?? []
  const codes = details.filter((detail) => detail.emphasis === "code")
  const plainDetails = details.filter((detail) => detail.emphasis !== "code")
  const eyebrow = email.eyebrow
    ? `<p style="margin:0 0 8px;font-family:${BODY_FONT};font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${COLOR.violet};">${escapeHtml(email.eyebrow)}</p>`
    : ""
  const headline = email.headline
    ? `<h1 style="margin:0 0 20px;font-family:${DISPLAY_FONT};font-size:26px;font-weight:700;line-height:1.25;letter-spacing:-0.01em;color:${COLOR.plum};">${escapeHtml(email.headline)}</h1>`
    : ""
  const image = email.image
    ? `<tr><td style="padding:0;line-height:0;font-size:0;"><img src="${escapeHtml(email.image.src)}" alt="${escapeHtml(email.image.alt)}" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;background:${COLOR.violetLight};" /></td></tr>`
    : ""
  const secondary = email.secondary?.length
    ? `<p style="margin:14px 0 0;font-family:${BODY_FONT};font-size:14px;line-height:1.6;color:${COLOR.muted};">${email.secondary.map((item) => link(item)).join(" &nbsp;·&nbsp; ")}</p>`
    : ""
  const calendar = email.calendar?.length ? calendarPanel(email.calendar) : ""
  const signoff = email.signoff
    ? `${paragraph("Sincerely,", "24px 0 2px")}${paragraph("The IPN Team", "0")}`
    : ""

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>${escapeHtml(email.headline ?? email.preview)}</title>
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@600;700&amp;family=Work+Sans:wght@400;600&amp;display=swap" rel="stylesheet" />
    <style>
      @media (max-width: 620px) {
        .ipn-pad { padding-left: 22px !important; padding-right: 22px !important; }
        .ipn-outer { padding: 16px 8px !important; }
        .ipn-cal-cell { display: block !important; width: 100% !important; padding: 0 0 8px 0 !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:${COLOR.page};-webkit-text-size-adjust:100%;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(email.preview)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${COLOR.page};">
      <tr>
        <td class="ipn-outer" align="center" style="padding:28px 12px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background:#ffffff;border:1px solid ${COLOR.rule};border-radius:16px;border-collapse:separate;overflow:hidden;">
            <tr>
              <td class="ipn-pad" bgcolor="${COLOR.plum}" style="background:${COLOR.plum};padding:18px 36px;border-radius:15px 15px 0 0;">
                <a href="${escapeHtml(home.href)}" style="text-decoration:none;"><img src="${escapeHtml(logo)}" alt="IPN" width="136" height="57" style="display:block;width:136px;height:57px;border:0;color:#ffffff;font-family:${DISPLAY_FONT};font-size:20px;font-weight:700;" /></a>
              </td>
            </tr>
            <tr><td style="height:3px;line-height:3px;font-size:0;background:${COLOR.sun};">&nbsp;</td></tr>
            ${image}
            <tr>
              <td class="ipn-pad" style="padding:32px 36px 36px;">
                ${eyebrow}
                ${headline}
                ${paragraph(email.greeting)}
                ${email.body.map((text) => paragraph(text)).join("")}
                ${calendar}
                ${email.prompts?.items.length ? promptsPanel(email.prompts) : ""}
                ${email.person ? personCard(email.person) : ""}
                ${detailsPanel(plainDetails)}
                ${codes.map(codeTicket).join("")}
                ${(email.afterDetails ?? []).map((text) => paragraph(text)).join("")}
                ${primaryButton(email.primary)}
                ${secondary}
                ${email.callout ? calloutPanel(email.callout) : ""}
                ${(email.closing ?? []).length ? `<div style="margin-top:24px;">${(email.closing ?? []).map((text) => paragraph(text)).join("")}</div>` : ""}
                ${signoff}
              </td>
            </tr>
          </table>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;">
            <tr>
              <td class="ipn-pad" style="padding:20px 36px 8px;font-family:${BODY_FONT};font-size:12px;line-height:1.6;color:${COLOR.muted};">
                ${escapeHtml(email.receiptReason)}<br />
                Intercollegiate Psychedelics Network &middot; ${footerLinks}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

/** Plain-text twin of renderBrandEmail, for clients that do not show HTML. */
export function renderBrandText(email: BrandEmail) {
  const details = email.details ?? []
  return [
    ...(email.headline ? [email.headline, ""] : []),
    email.greeting,
    "",
    ...email.body.flatMap((text) => [text, ""]),
    ...(email.calendar?.length ? ["Add it to your calendar:", ...email.calendar.map((item) => `- ${item.label}: ${item.href}`), ""] : []),
    ...(email.prompts?.items.length ? [email.prompts.title, ...email.prompts.items.map((item) => `- ${item}`), ""] : []),
    ...(email.person ? [email.person.name, ...(email.person.context ? [email.person.context] : []), ""] : []),
    ...details.map((detail) => `${detail.label}: ${detail.href && detail.href !== detail.value ? `${detail.value} (${detail.href})` : detail.value}`),
    ...(details.length ? [""] : []),
    ...(email.afterDetails ?? []).flatMap((text) => [text, ""]),
    `${email.primary.label}: ${email.primary.href}`,
    ...(email.secondary ?? []).map((item) => `${item.label}: ${item.href}`),
    ...(email.callout ? ["", email.callout.title, email.callout.body, `${email.callout.link.label}: ${email.callout.link.href}`] : []),
    "",
    ...(email.closing ?? []).flatMap((text) => [text, ""]),
    ...(email.signoff ? ["Sincerely,", "The IPN Team", ""] : []),
    email.receiptReason,
    ...(email.footerLinks ?? []).map((item) => `${item.label}: ${item.href}`),
  ].join("\n")
}
