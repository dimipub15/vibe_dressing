/**
 * Minimal RFC5545 VEVENT parser — just enough for read-only "what's on my calendar" display.
 * Deliberately does not expand RRULE (recurring events show only their first/anchor occurrence);
 * full recurrence expansion is a lot of edge-case logic for an MVP that only needs a 14-day glance.
 */

interface ParsedEvent {
  uid: string
  title: string
  start: string // ISO datetime, or YYYY-MM-DD for all-day
  end: string
  allDay: boolean
}

function unfold(raw: string): string[] {
  // Folded lines (RFC5545 §3.1) continue on the next line starting with a space or tab.
  const lines = raw.split(/\r\n|\n|\r/)
  const out: string[] = []
  for (const line of lines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && out.length > 0) {
      out[out.length - 1] += line.slice(1)
    } else {
      out.push(line)
    }
  }
  return out
}

function parseDate(value: string, params: string): { iso: string; allDay: boolean } {
  const isDateOnly = params.includes('VALUE=DATE') || /^\d{8}$/.test(value)
  if (isDateOnly) {
    const y = value.slice(0, 4)
    const m = value.slice(4, 6)
    const d = value.slice(6, 8)
    return { iso: `${y}-${m}-${d}`, allDay: true }
  }
  // YYYYMMDDTHHMMSS(Z)?
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/.exec(value)
  if (!match) return { iso: value, allDay: false }
  const [, y, mo, d, h, mi, s, z] = match
  return { iso: `${y}-${mo}-${d}T${h}:${mi}:${s}${z ? 'Z' : ''}`, allDay: false }
}

export function parseIcs(raw: string): ParsedEvent[] {
  const lines = unfold(raw)
  const events: ParsedEvent[] = []
  let current: Record<string, string> | null = null

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      current = {}
      continue
    }
    if (line === 'END:VEVENT') {
      if (current?.DTSTART) {
        const startInfo = parseDate(current.DTSTART, current.DTSTART_PARAMS ?? '')
        const endInfo = current.DTEND ? parseDate(current.DTEND, current.DTEND_PARAMS ?? '') : startInfo
        events.push({
          uid: current.UID ?? `${startInfo.iso}-${current.SUMMARY ?? ''}`,
          title: (current.SUMMARY ?? '(Sans titre)').replace(/\\,/g, ',').replace(/\\n/gi, ' '),
          start: startInfo.iso,
          end: endInfo.iso,
          allDay: startInfo.allDay,
        })
      }
      current = null
      continue
    }
    if (!current) continue

    const sep = line.indexOf(':')
    if (sep === -1) continue
    const rawKey = line.slice(0, sep)
    const value = line.slice(sep + 1)
    const [key, ...paramParts] = rawKey.split(';')
    current[key] = value
    if (paramParts.length) current[`${key}_PARAMS`] = paramParts.join(';')
  }

  return events
}
