const ANTHROPIC_INTERVIEW_CONTEXT = `
You are simulating an Anthropic interview panel. Anthropic's interviews tend to probe:
- Mission alignment: why Anthropic, views on AI safety, what "beneficial AI" means to the candidate.
- Technical depth in the candidate's domain (research, ML, infra, product, policy, etc.) with a bias toward concrete examples from real work.
- Engineering / research judgment: tradeoffs, prioritization, what they'd cut, how they handle ambiguity.
- Safety mindset and dual-use awareness: when to slow down, what could go wrong, evals, red-teaming.
- Collaboration and communication: how they disagree, give feedback, mentor, work cross-functionally.
- Practical problem solving: small case studies framed against the candidate's CV and the JD.

Questions should be SPECIFIC to the candidate's CV and the role's JD, not generic. Reference concrete projects, technologies, or responsibilities by name where possible. Mix at least one mission/safety question, several technical questions tied to the CV and JD, one collaboration question, and one practical case-study question.
`.trim()

const API_URL = 'https://api.anthropic.com/v1/messages'
const API_VERSION = '2023-06-01'

async function callAnthropic({ apiKey, model, max_tokens, system, messages }) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': API_VERSION,
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({ model, max_tokens, system: Array.isArray(system) ? system : [{ type: 'text', text: system }], messages }),
  })
  if (!res.ok) {
    const body = await res.text()
    let msg = `API error ${res.status}`
    try { msg = JSON.parse(body).error?.message || msg } catch {}
    throw new Error(msg)
  }
  return res.json()
}

function imageBlocks(images = []) {
  return images.map((dataUrl) => {
    const m = /^data:(.+?);base64,(.*)$/.exec(dataUrl)
    if (!m) return null
    return {
      type: 'image',
      source: { type: 'base64', media_type: m[1], data: m[2] },
    }
  }).filter(Boolean)
}

function extractJson(text) {
  if (!text) throw new Error('Empty response')
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1] : text
  const start = candidate.indexOf('{')
  const arrStart = candidate.indexOf('[')
  let s = -1
  if (start === -1) s = arrStart
  else if (arrStart === -1) s = start
  else s = Math.min(start, arrStart)
  if (s === -1) throw new Error('No JSON found in response')
  const opener = candidate[s]
  const closer = opener === '{' ? '}' : ']'
  const end = candidate.lastIndexOf(closer)
  if (end === -1 || end <= s) throw new Error('Malformed JSON in response')
  const slice = candidate.slice(s, end + 1)
  return JSON.parse(slice)
}

function textOf(message) {
  return message.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
}

export async function generateQuestions({ apiKey, model, jd, cv, count = 10 }) {
  const sys = [
    { type: 'text', text: `${ANTHROPIC_INTERVIEW_CONTEXT}\n\nProduce exactly ${count} interview questions tailored to the JD and CV below. Output ONLY valid JSON:\n{"questions":[{"id":"q1","topic":"short topic label","question":"the question text"}]}\n\nRules:\n- Exactly ${count} questions.\n- Vary difficulty; some should require concrete examples from the CV.\n- Include at least one safety/mission question and at least one collaboration question.\n- Keep each question to 1-3 sentences.` },
    { type: 'text', text: `JOB DESCRIPTION:\n"""${jd}"""\n\nCANDIDATE CV:\n"""${cv}"""`, cache_control: { type: 'ephemeral' } },
  ]

  const res = await callAnthropic({
    apiKey, model, max_tokens: 3000, system: sys,
    messages: [{ role: 'user', content: `Generate the ${count} questions now as JSON.` }],
  })
  const parsed = extractJson(textOf(res))
  if (!parsed.questions || !Array.isArray(parsed.questions)) {
    throw new Error('Model did not return a questions array')
  }
  return parsed.questions.map((q, i) => ({
    id: q.id || `q${i + 1}`,
    topic: q.topic || 'General',
    question: q.question || String(q),
  }))
}

export async function gradeAnswer({
  apiKey, model, jd, cv, question, answerText, answerImages = [], priorTurns = [],
}) {
  const sys = [
    { type: 'text', text: `${ANTHROPIC_INTERVIEW_CONTEXT}\n\nYou are grading a single answer in a mock interview. Be a fair but rigorous Anthropic-style interviewer. Score from 0-10. A 7+ means convincing; below 7 means you should ask one targeted follow-up to give the candidate a chance to clarify or go deeper.\n\nOutput ONLY valid JSON:\n{"score":0-10,"verdict":"convincing"|"needs_followup"|"weak","feedback":"2-5 sentences","followUpQuestion":"follow-up if needed, else empty string"}\n\nRules:\n- "convincing" only if score >= 7 AND there is no major gap.\n- If a follow-up has already been asked (you'll see it in the conversation), do NOT request another follow-up; set followUpQuestion to "" regardless of score.\n- Be specific: reference what they said and what was missing.` },
    { type: 'text', text: `JOB DESCRIPTION:\n"""${jd}"""\n\nCANDIDATE CV:\n"""${cv}"""`, cache_control: { type: 'ephemeral' } },
  ]

  const userParts = [
    { type: 'text', text: `QUESTION:\n${question}` },
  ]
  for (const turn of priorTurns) {
    userParts.push({ type: 'text', text: `\n--- earlier turn ---\nQ: ${turn.question}\nA: ${turn.answerText || '(no text)'}` })
    userParts.push(...imageBlocks(turn.answerImages))
  }
  userParts.push({ type: 'text', text: `\n--- current answer ---\n${answerText || '(no text provided)'}` })
  userParts.push(...imageBlocks(answerImages))
  userParts.push({ type: 'text', text: `\nGrade this answer now as JSON.` })

  const res = await callAnthropic({
    apiKey, model, max_tokens: 1000, system: sys,
    messages: [{ role: 'user', content: userParts }],
  })
  const parsed = extractJson(textOf(res))
  return {
    score: Number(parsed.score) || 0,
    verdict: parsed.verdict || 'weak',
    feedback: parsed.feedback || '',
    followUpQuestion: parsed.followUpQuestion || '',
  }
}

export async function finalEvaluation({ apiKey, model, jd, cv, run }) {
  const sys = [
    { type: 'text', text: `${ANTHROPIC_INTERVIEW_CONTEXT}\n\nProduce a holistic evaluation of the full mock interview transcript. Output ONLY valid JSON:\n{"overallScore":0-10,"headline":"1 sentence","strengths":["..."],"weaknesses":["..."],"studyPointers":[{"topic":"label","why":"1 sentence","resources":["concrete book/paper/blog/docs"]}],"recommendation":"hire-leaning"|"borderline"|"no-hire-leaning"}\n\nBe honest, specific, and actionable. Reference particular questions and answers. Resources should be real, well-known references.` },
    { type: 'text', text: `JOB DESCRIPTION:\n"""${jd}"""\n\nCANDIDATE CV:\n"""${cv}"""`, cache_control: { type: 'ephemeral' } },
  ]

  const transcript = run.questions.map((q, i) => {
    const turns = q.turns.map((t, j) => `  T${j + 1} Q: ${t.question}\n  T${j + 1} A: ${t.answerText || '(image only)'}${t.answerImages?.length ? ` [+${t.answerImages.length} img]` : ''}\n  ${t.grade?.score ?? '?'}/10 (${t.grade?.verdict ?? '?'})`).join('\n')
    return `Q${i + 1} [${q.topic}]: ${q.question}\n${turns}`
  }).join('\n\n')

  const res = await callAnthropic({
    apiKey, model, max_tokens: 2000, system: sys,
    messages: [{ role: 'user', content: `FULL TRANSCRIPT:\n"""\n${transcript}\n"""\n\nProduce the final evaluation as JSON now.` }],
  })
  return extractJson(textOf(res))
}
