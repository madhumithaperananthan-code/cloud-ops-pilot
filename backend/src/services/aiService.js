const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const SYSTEM = 'You are an SRE assistant. Write a concise, plain-language incident summary for engineers and managers. Use short paragraphs: What happened, Likely cause, Impact, Next steps. Do not invent facts beyond the data given.';

function buildPrompt(incident, analysis) {
  return JSON.stringify({
    title: incident.title,
    severity: incident.severity,
    status: incident.status,
    description: incident.description,
    service: incident.service?.name,
    resolution: incident.resolution?.rootCause ? incident.resolution : undefined,
    ruleBasedAnalysis: {
      risk: analysis.risk,
      likelyCauses: analysis.likelyCauses,
      affectedServices: analysis.affectedServices.map((s) => s.name),
      steps: analysis.troubleshootingSteps.slice(0, 5),
    },
    recentTimeline: incident.timeline.slice(-8).map((t) => `${t.type}: ${t.message}`),
  }, null, 2);
}

async function generateIncidentSummary(incident, analysis) {
  if (!env.llmBridgeUrl || !env.bridgeSecret) {
    throw new ApiError(503, 'AI_UNAVAILABLE', 'AI summaries are not configured in this environment. The rule-based analysis still works.');
  }
  let response;
  try {
    response = await fetch(env.llmBridgeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-bridge-secret': env.bridgeSecret },
      body: JSON.stringify({ system: SYSTEM, prompt: `Summarise this incident:\n${buildPrompt(incident, analysis)}`, sessionId: `incident-${incident._id}-${Date.now()}` }),
      signal: AbortSignal.timeout(80000),
    });
  } catch {
    throw new ApiError(503, 'AI_UNAVAILABLE', 'AI service could not be reached. The rule-based analysis still works.');
  }
  if (!response.ok) throw new ApiError(502, 'AI_FAILED', 'AI service returned an error. Please try again later.');
  const { text } = await response.json();
  return text;
}

module.exports = { generateIncidentSummary };
