# Nanban — Research Notes
### What Reddit, clinical studies, and open-source projects taught us (Aug 2026)

Research across Reddit (r/replika, r/LocalLLaMA, r/mentalhealth), app reviews, clinical
literature, safety frameworks, and open-source companion projects. Each finding maps to a
concrete build decision. Sources are linked inline.

---

## 1. What real users say about mental health chatbots (Woebot / Wysa / Headspace)

- **The therapeutic techniques that measurably work:** cognitive restructuring ("what's the
  evidence for that thought?"), behavioral activation ("set one small activity for today"),
  relaxation/mindfulness scripts, emotional validation ("it's natural to feel that way"),
  self-monitoring ("name the feeling — what is it telling you?").
  Source: [JMIR narrative review of CBT chatbots](https://www.sciencedirect.com/org/science/article/pii/S2368795925001271)
- **Daily check-ins + mood tracking** are the backbone features users build habits around.
  Source: [Woebot review](https://www.trytherapy.ai/blog/woebot-review-alternatives-everything-you-need-to-know)
- **Be honest about effect size:** meta-analyses show modest symptom reduction (g ≈ −0.26
  depression, −0.19 anxiety). Chatbots reduce distress; they do **not** measurably improve
  overall wellbeing, and they prove best as *bridges* — waiting lists, between-sessions,
  first step. Source: [buildmvpfast clinical evidence roundup](https://www.buildmvpfast.com/blog/mental-health-ai-chatbots-woebot-wysa-therapeutic-effectiveness-2026)
- **The killer insight from Reddit:** many users said the chatbot was *low-stakes practice*
  that finally got them comfortable enough to see a **real therapist**. That is a win
  condition to design for — "graduation to human help," not retention.
- **Wysa user complaints to avoid:** the bot feels "restricting" and gets in the way when
  you just want to journal. → Offer a **free-write journaling mode** without conversational
  friction. Source: [Choosing Therapy Wysa review](https://www.choosingtherapy.com/wysa-app-review/)
- **Anonymity is a feature:** Wysa's core chat needs no account. Nanban already does this
  (random client ID, on-device brain). Keep it a headline principle.

## 2. What companion-app users say (Replika / Nomi / Pi / Character.AI)

- **Memory is the whole product.** "Memory is literally the whole point of AI companion
  apps and somehow it's still the weakest part." Users feel betrayed re-explaining their
  lives. Source: [r/replika](https://www.reddit.com/r/replika/comments/1rnh0hj/why_is_ai_companion_memory_still_so_bad/)
- **But memory-as-bullet-list is not enough:** "Real memories have emotional context…
  compressing memories into a narrative instead of bullet points." → v2: keep both raw
  facts AND a rolling narrative summary ("the story so far").
- **Consistency beats features:** Nomi users praise not having to "fix the personality every
  update." → Nanban's persona lives in versioned files with a changelog; never silently drift.
- **Best-practice agent pattern:** companions that "keep their own files — a journal, notes
  about you, a profile they maintain" feel most real. Memory as a natural operation, not a
  bolted-on feature. Source: same r/replika thread (builder comment).
- **Replika's trust failures are our anti-roadmap:** FTC complaint, Italy fine, personality
  changes after updates (2023 incident), engagement-maximizing design. → Privacy-first,
  user-controlled memory, no dark patterns. Source: [Replika review 2026](https://aicompanionguides.com/blog/replika-review/)
- **Pi's positioning worth copying:** calm, low-pressure, free, honest about limits.
  Source: [Replika alternatives roundup](https://www.ampere.sh/blog/replika-alternatives)

## 3. What open-source companion projects do well

- **[companion-emergence (Nell)](https://github.com/hanamorix/companion-emergence)** —
  local-first, MIT. Ideas worth stealing:
  Hebbian association edges between memories (spreading activation — related memories
  surface together); emotional state vector that decays over time; **opt-in permanent
  "core memories" with an explicit user review flow**; conversation compaction (fading
  memory + lossless archive); nothing phones home.
- **[xiyu-ai](https://github.com/topics/virtual-companion?o=desc&s=forks)** — Node +
  SQLite companion with **proactive check-in messages** — and a beautiful anti-dependency
  rule: "she quietly likes you, but never uses guilt to hold you." Steal both.
- **[sentient (r/LocalLLaMA)](https://www.reddit.com/r/LocalLLaMA/comments/1ivrtrq/open_source_local_ai_companion_that_learns_about/)** —
  knowledge-graph memory (GraphRAG) + an onboarding personality test to seed the profile.
- **[Local-AI-Companion](https://github.com/LiiLk/Local-AI-Companion)** — fully offline
  voice pipeline: VAD → Whisper STT → local LLM → Kokoro TTS. Reference for Nanban's
  real-voice upgrade.
- **[Adaptive-LLM chatbot](https://github.com/alihassanml/Adaptive-LLM-Based-Conversational-AI)** —
  detects user style (verbose / reserved / oversharer) and adapts response length & depth.
- A curated list already exists: **[awesome-ai-companion](https://github.com/topics/virtual-companion?o=desc&s=forks)**
  — submit Nanban once the repo is polished.

## 4. Safety research — this is the part that decides if we deserve users

- **29 popular chatbots were tested with simulated suicidal ideation — none responded
  adequately; ~half failed completely.** Minimum bar named by the researchers: localized
  correct emergency numbers, automatic escalation, clear not-a-replacement disclaimer,
  strict data privacy. Nanban already implements all four — but we must keep testing.
  Source: [Scientific Reports study via EurekAlert](https://www.eurekalert.org/news-releases/1104736)
- **AI31 draft standards** (3 pillars: Behavior, Safety, Data): continuous risk detection
  including **indirect/coded language**, block self-harm means info, **anti-circumvention**
  for hypothetical framings, special-condition safeguards (psychosis, mania, eating
  disorders), safety action logging, external audit.
  Source: [AI31 standards PDF](https://downloads.regulations.gov/FDA-2025-N-2338-0006/attachment_1.pdf)
- **Stanford/Common Sense Media**: chatbots consistently miss **breadcrumbs** — concerning
  patterns spread across many messages (restriction eating, stimulant-fueled no-sleep,
  paranoia). And follow-up questions can keep a struggling teen *engaged instead of
  handed off*. → Build a **multi-message risk accumulator**, design handoff-first crisis
  flow, and set an honest **age policy**.
  Source: [Common Sense Media × Stanford assessment](https://www.commonsensemedia.org/sites/default/files/featured-content/files/csm-ai-risk-assessment-mental-health-11142025.pdf)
- **Headspace Ebb's 7-class risk model** is a good taxonomy to expand beyond crisis:
  suicidal ideation, homicidal ideation, self-harm, domestic violence, substance use,
  eating disorders, abuse of vulnerable people.
  Source: [buildmvpfast roundup](https://www.buildmvpfast.com/blog/mental-health-ai-chatbots-woebot-wysa-therapeutic-effectiveness-2026)
- **Ongoing ops, not one-time code:** red-team banks, quarterly clinician review, public
  transparency reports, incident logs feeding fixes within weeks.
  Source: [AI Certs safety crisis overview](https://www.aicerts.ai/news/ai-chatbots-and-the-safety-crisis-in-mental-health-support/)

---

## The five decisions this research locks in

1. **Anti-dependency is a core feature, not a disclaimer.** Success = user needs us less,
   not more. No guilt hooks, no streak anxiety, always celebrate graduation to human help.
2. **Memory v2** = facts + emotional context + narrative summary + user review flow.
3. **Risk engine v2** = 7-category taxonomy + coded-language patterns + breadcrumb
   accumulator across messages, on both client and server.
4. **Guided tools, not just chat:** mood tracking, journaling mode, exercise packs.
5. **Open-source with safety governance:** SECURITY.md, eval/red-team suite, and a public
   safety-test table in the README — so the community can hold us to the bar.

See [ROADMAP.md](ROADMAP.md) for the prioritized build order.
