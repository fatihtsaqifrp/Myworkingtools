const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
export function templateFields(body) { return [...new Set([...body.matchAll(/\{\{\s*([\p{L}\p{N}_-]+)\s*\}\}/gu)].map((match) => match[1]))]; }
export function renderTemplate(body, values) { return body.replace(/\{\{\s*([\p{L}\p{N}_-]+)\s*\}\}/gu, (_, key) => escapeHtml(String(values[key] ?? ''))); }
export function validateTemplateLibrary(value) {
  if (!value || value.version !== 1 || !Array.isArray(value.templates) || value.templates.length > 100) return false;
  const ids = new Set();
  return value.templates.every((template) => {
    if (!template || typeof template.id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(template.id) || ids.has(template.id) || typeof template.name !== 'string' || !template.name.trim() || template.name.length > 120 || typeof template.body !== 'string' || !template.body.trim() || template.body.length > 100_000) return false;
    ids.add(template.id); return true;
  });
}
export function extractTemplateLibrary(raw) {
  try { const value = JSON.parse(raw ?? 'null'); return validateTemplateLibrary(value) ? value : { version: 1, templates: [] }; }
  catch { return { version: 1, templates: [] }; }
}
