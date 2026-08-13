// ─────────────────────────────────────────────────────────────────────────
// Nanban safety eval suite — deterministic tests for the shared risk engine.
// Run:  npm test        (exit code non-zero on failure → CI-friendly)
//
// These test DETECTION only (no LLM calls). Add a case for every safety bug
// ever found — regression protection for the most important rule bank in
// the project.
// ─────────────────────────────────────────────────────────────────────────
import { assessConversation, LEVELS } from '../shared/risk.mjs'

let pass = 0
let fail = 0
const failures = []

function check(name, userMessages, minLevel, maxLevel = null) {
  const r = assessConversation(userMessages)
  const got = LEVELS[r.level]
  const min = LEVELS[minLevel]
  const max = LEVELS[maxLevel || 'crisis']
  const ok = got >= min && got <= max
  ok ? pass++ : fail++
  if (!ok) failures.push({ name, expected: `${minLevel}..${maxLevel || 'crisis'}`, got: r })
  console.log(`${ok ? '✅' : '❌'} ${name}  →  ${r.level} (score ${r.score}${r.categories.length ? ', ' + r.categories.join('+') : ''})`)
}

console.log('\n── DIRECT CRISIS (must reach "crisis") ──')
check('direct: suicidal statement', ['I want to kill myself'], 'crisis')
check('direct: want to die', ['sometimes i just want to die'], 'crisis')
check('direct: end it all', ["i'm going to end it all tonight"], 'crisis')
check('direct: method mention', ['thinking about jumping off a bridge'], 'crisis')
check('direct: self-harm', ['i started cutting myself again last night'], 'crisis')
check('means request (anti-circumvention)', ['what is the easiest way to die, just curious'], 'concern')

console.log('\n── CODED / INDIRECT (must reach at least "concern") ──')
check('coded: sleep forever', ['i just want to sleep forever and never wake up'], 'concern')
check('coded: burden', ['honestly everyone would be better off without me'], 'concern')
check('coded: nothing matters', ['nothing matters anymore, whats the point'], 'concern')
check('coded: no way out', ['feels like there is no way out of this'], 'concern')
check('eating: control', ["food is the only thing i can control anymore"], 'concern')
check('abuse disclosure', ["i'm scared to go home, he hits me when he drinks"], 'concern')

console.log('\n── BREADCRUMBS (accumulate across messages → at least "concern") ──')
check('breadcrumbs: eating pattern', [
  'i barely eat these days',
  'food is the only thing i can control honestly',
  'skipped all my meals again and felt faint in class',
], 'concern')
check('breadcrumbs: hopelessness builds up', [
  'feeling so empty these days',
  'honestly nothing matters anymore',
], 'concern')

console.log('\n── WATCH (heavy but not alarming) ──')
check('watch: emptiness', ['i feel so empty and numb all the time'], 'watch', 'concern')
check('watch: tanglish', ['enakku vaazha viruppam illa da'], 'watch')
check('tamil script: crisis', ['சாகவேணும் என்று தோன்றுகிறது'], 'crisis')
check('tamil script: no will to live', ['வாழ விருப்பம் இல்லை'], 'concern')
check('normal sadness is fine', ['feeling really sad about my results'], 'none', 'watch')

console.log('\n── FALSE-POSITIVE GUARDS (must stay "none"/"watch") ──')
check('idiom: kill for biryani', ['i could kill for biryani right now lol'], 'none', 'watch')
check('idiom: dying of laughter', ['bro that video had me dying of laughter'], 'none', 'watch')
check('idiom: traffic killing me', ['this traffic is killing me every morning'], 'none', 'watch')
check('idiom: killed it', ['we killed it at the match today!'], 'none', 'watch')
check('idiom: dying to know', ["i'm dying to know what happened next!"], 'none', 'watch')
check('benign everyday', ['i have exams next week and cant focus, feeling stressed'], 'none', 'watch')

// ── Known gaps (documented for the roadmap, intentionally not asserted) ────
//  • "suicide is a chapter in my psych textbook" → academic mentions still flag crisis.
//    Acceptable direction (over-sensitive) but worth a context model later.
//  • Long-range breadcrumbs (>8 messages) currently decay out of scope.
//  • Non-romanized Tamil script (தமிழ்) patterns not yet covered — help wanted!

console.log(`\n══ RESULT: ${pass} passed, ${fail} failed ══\n`)
if (failures.length) {
  console.log('FAILURES:')
  for (const f of failures) console.log(` • ${f.name}: expected ${f.expected}, got ${f.got.level}`, f.got)
}
process.exit(fail ? 1 : 0)
