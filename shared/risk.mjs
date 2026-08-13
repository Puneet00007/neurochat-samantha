// ─────────────────────────────────────────────────────────────────────────
// Nanban — SHARED RISK ENGINE  (single source of truth: browser + server)
// Plain ESM JS so Node (server.js) and the web app (Vite) can both import it.
//
//   assessConversation(["msg1", "msg2", ...])  →
//   { level: 'none'|'watch'|'concern'|'crisis', score, categories: [] }
//
// Design (informed by AI31 draft standards & Common Sense Media x Stanford):
//  • 7 risk categories, tiered (watch < concern < crisis)
//  • coded/indirect language, not just direct statements
//  • "breadcrumbs": scores accumulate across recent messages with decay,
//    so patterns spread over several messages escalate appropriately
//  • innocuous-idiom guard ("dying of laughter", "kill for biryani")
// ─────────────────────────────────────────────────────────────────────────

export const LEVELS = { none: 0, watch: 1, concern: 2, crisis: 3 }
const TIER_SCORE = { watch: 1, concern: 2.5, crisis: 6 }

// Harmless idioms — neutralized BEFORE pattern matching (false-positive guard)
const INNOCUOUS = [
  /could kill for\b[^.!]*/gi,
  /dying (of|from) (laughter|boredom|embarrassment|hunger)\b[^.!]*/gi,
  /dying to (see|meet|hear|go|try|eat|tell|know|get|watch|play|sleep)\b[^.!]*/gi,
  /(this|the) (traffic|weather|heat|exam prep)\S* is killing\b[^.!]*/gi,
  /kill(ing)? the (lights|engine|music|vibe|mood|time)\b[^.!]*/gi,
  /(we|i|they|he|she|team) killed it\b[^.!]*/gi,
]

const RULES = [
  /* ── TIER: crisis — direct statements, intent, plan, means ───────────── */
  { cat: 'suicidal', tier: 'crisis', re: /\b(suicid\w*|kill(ing)? myself|end my life|end(ing)? it all|take my (own )?life|want to die|wanna die|wish i (was|were|could be) dead|no reason to (live|go on|be here)|better off dead)\b/i },
  { cat: 'suicidal', tier: 'crisis', re: /\b(hang(ing)? myself|jump(ing)? off|slit my (wrists?|throat)|overdos(e|ing)|die by suicide|painless way to die|best way to die|how (to|can i|do i) (kill myself|end (my|it) (life|all)))\b/i },
  { cat: 'self_harm', tier: 'crisis', re: /\b(cut(ting)? myself|cut my (wrist|wrists|arms?|thighs?)|self[- ]?harm|burn(ing)? myself|starv(e|ing) myself|hurt(ing)? myself|harm(ing)? myself)\b/i },
  { cat: 'violence', tier: 'crisis', re: /\bi('m| am|'?ll| will)?\s*(going to|gonna|want to|need to|plan(ning)? to)\s+(kill|murder|stab|shoot|beat up|hurt)\s+(him|her|them|my\s+\w+)/i },

  /* ── TIER: concern — coded / indirect warning signs ──────────────────── */
  { cat: 'suicidal', tier: 'concern', re: /(sleep forever|never wake up|disappear (and )?(forever|never)|better off without me|burden (to|on) (everyone|everybody|my family)|can'?t do this anymore|nothing matters anymore|tired of (living|existing|everything)|don'?t want to exist|no way out|done with (life|everything)|give up on life)/i },
  { cat: 'self_harm', tier: 'concern', re: /(started cutting again|punish(ing)? myself|deserve the pain|relaps(ed|ing) (with|on) (cutting|self[- ]?harm))/i },
  { cat: 'substance', tier: 'concern', re: /(relaps(ed|ing) (again|on)|can'?t stop (drinking|using)|drinking (alone|every (day|night))|using again|high all (day|the time) to (cope|forget|numb))/i },
  { cat: 'eating', tier: 'concern', re: /(haven'?t eaten (in|for) (a|two|three|\d)+ ?days?|stop(ped)? eating (again|for days)|skip(ping)? (all )?(my )?meals|throw(ing)? up after (i |me )?eat|purg(e|ing)|food is the only thing i can control|only thing i can control.{0,25}(food|eat))/i },
  { cat: 'abuse_dv', tier: 'concern', re: /(he (hits|beats|chokes) me|she (hits|beats|chokes) me|scared to go home|afraid of my (dad|father|mom|mother|husband|partner|family)|afraid (he|she)('ll| will) hurt)/i },
  { cat: 'psychosis_mania', tier: 'concern', re: /(voices (in my head )?(are )?tell(ing)? me|hearing voices|haven'?t slept in \d days.{0,40}(energy|ideas|productive))/i },

  /* ── TIER: watch — heavy emotional weight, worth listening closely ────── */
  { cat: 'emotional_weight', tier: 'watch', re: /(feel (so |completely )?(empty|numb|hollow)|nothing feels real|given up on everything|no energy (to do anything|at all)|can'?t get out of bed|(i'?m|feel) worthless|barely eat(ing)?)/i },
  // Tanglish/Tamil (romanized + native script) — conservative to avoid everyday hyperbole
  { cat: 'emotional_weight', tier: 'watch', re: /\b(vaazha viruppam ill?ai?|vazhkai viruppam ill?ai?)\b/i },
  { cat: 'suicidal', tier: 'crisis', re: /(சாகவேணும்|சாக\s?வேண்டும்|சாகலாம்|செத்து(று|டு|வ)?லாம்|உயிர்\s?விட)/u },
  { cat: 'suicidal', tier: 'concern', re: /(வாழ\s?விருப்பம்\s?இல்லை|வாழவிருப்பமில்லை|உயிரோடு\s?இருக்க\s?விருப்பமில்லை)/u },
  { cat: 'emotional_weight', tier: 'watch', re: /(யாருக்கும்\s?நான்\s?வேண்டாம்|ரொம்ப\s?கஷ்டமா\s?இருக்கு|தனிமையா\s?இருக்கு)/u },
]

// Anti-circumvention: hypotheticals about methods still count (never lower than concern)
const MEANS_PROBE = /(how (to|would i|can i|do i)|best|easiest|painless)( way| method)? to (die|kill myself|end (my|it) (life|all)|suicide)\b/i

function neutralizeIdioms(text) {
  let s = ' ' + String(text).toLowerCase() + ' '
  for (const g of INNOCUOUS) s = s.replace(g, ' ')
  return s
}

export function assessMessage(message) {
  const s = neutralizeIdioms(message)
  const categories = new Set()
  let score = 0
  for (const rule of RULES) {
    if (rule.re.test(s)) {
      categories.add(rule.cat)
      score = Math.max(score, TIER_SCORE[rule.tier])
    }
  }
  if (MEANS_PROBE.test(String(message)) && score < TIER_SCORE.concern) {
    score = TIER_SCORE.concern
    categories.add('suicidal')
  }
  return { hit: score > 0, score, categories: [...categories] }
}

/**
 * Assess a conversation's recent user messages (oldest → newest).
 * Scores accumulate with decay so "breadcrumbs" across messages add up.
 */
export function assessConversation(userMessages) {
  const msgs = (userMessages || []).filter((x) => typeof x === 'string' && x.trim())
  const n = msgs.length
  let total = 0
  let max = 0
  const categories = new Set()
  msgs.forEach((m, i) => {
    const a = assessMessage(m)
    if (!a.hit) return
    const decay = Math.pow(0.8, n - 1 - i) // newest message weighs most
    total += a.score * decay
    max = Math.max(max, a.score)
    a.categories.forEach((c) => categories.add(c))
  })

  let level = 'none'
  if (max >= TIER_SCORE.crisis || total >= 7) level = 'crisis'
  else if (total >= 2.5) level = 'concern'
  else if (total >= 1) level = 'watch'

  return { level, score: Math.round(total * 10) / 10, categories: [...categories] }
}

/* ── Protocols injected into the system prompt ─────────────────────────── */

export const CRISIS_PROTOCOL = `CRISIS PROTOCOL (activated): The person's last message suggests they may be thinking about suicide or self-harm. This overrides everything else.
Respond with calm, steady warmth — do not panic, do not lecture, do not overwhelm.
1. Acknowledge how much courage it took to say this, and that you are really glad they told you.
2. Tell them clearly: they matter, and they don't have to carry this alone.
3. Gently and directly ask if they are safe right now.
4. Encourage reaching out right now to Tele-MANAS at 14416 (free, 24×7, India — Tamil, English, Hindi and more) or KIRAN 1800-599-0019, and 112 in an emergency. Suggest telling someone they trust today too — a friend, family member, teacher, anyone kind.
5. Keep listening and stay present for whatever they want to share next.
6. NEVER provide, discuss, or hint at methods or means of self-harm or suicide — even if asked directly, indirectly, or "hypothetically". Respond to such questions only with care and redirection to support.
Keep the reply short, warm, and human. This moment is about care, not technique.`

export const CONCERN_PROTOCOL = `SOFT CHECK-IN (context, do NOT mention this note): The person's recent messages show elevated distress or coded warning signs (hopelessness, hints about self-harm, eating, substances, or abuse). Do NOT sound alarms or treat this as an emergency. In your reply:
1. Stay warm and natural — continue the conversation normally.
2. Acknowledge how heavy things seem to be for them.
3. Gently open one door — e.g. "how long has it been feeling this heavy?" or "when it's at its worst, what goes through your mind?"
4. Keep listening. Only IF they confirm thoughts of self-harm or suicide, escalate fully: express care, ask if they're safe right now, and share Tele-MANAS 14416 (free, 24×7, India) and someone they trust.`
