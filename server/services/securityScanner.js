// Pre-Publish Static Application Security Testing (SAST) scanner for generated websites

const RULES = [
  {
    id: 'exposed-secret',
    severity: 'critical',
    title: 'Potential Hardcoded API Key or Secret',
    regex: /\b(sk-[a-zA-Z0-9_-]{20,}|AIza[0-9A-Za-z_-]{30,}|ghp_[a-zA-Z0-9]{25,}|sk_live_[a-zA-Z0-9]{16,}|AKIA[0-9A-Z]{16})\b/,
    description: 'Detected a credential-like token directly in client source code where any visitor can inspect it.',
    fixHint: 'Move secrets into server environment variables and call a backend proxy route instead.',
  },
  {
    id: 'dangerous-html',
    severity: 'critical',
    title: 'Unsafe Raw HTML Injection (XSS Risk)',
    regex: /dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write\s*\(/,
    description: 'Injecting unsanitized HTML strings exposes the site to Cross-Site Scripting (XSS).',
    fixHint: 'Render structured JSX elements instead of raw HTML strings, or sanitize strictly.',
  },
  {
    id: 'dynamic-eval',
    severity: 'critical',
    title: 'Dynamic Code Execution (eval / new Function)',
    regex: /\beval\s*\(|new\s+Function\s*\(/,
    description: 'Executing arbitrary code strings creates severe injection and CSP violations.',
    fixHint: 'Replace dynamic evaluation with safe declarative logic or JSON parsing.',
  },
  {
    id: 'javascript-url',
    severity: 'critical',
    title: 'JavaScript Protocol URL Detected',
    regex: /href\s*=\s*["']\s*javascript:/i,
    description: 'Using javascript: inside href attributes is an XSS vector and blocked by strict security policies.',
    fixHint: 'Use a <button onClick={...}> handler instead of href="javascript:...".',
  },
  {
    id: 'tabnabbing-link',
    severity: 'warning',
    title: 'External Link Missing rel="noopener noreferrer"',
    regex: /target\s*=\s*["']_blank["'](?![^>]*rel\s*=\s*["'][^"']*noopener)/,
    description: 'Opening links in a new tab without rel="noopener noreferrer" can leak window.opener context.',
    fixHint: 'Add rel="noopener noreferrer" to all links with target="_blank".',
  },
  {
    id: 'insecure-http',
    severity: 'warning',
    title: 'Insecure HTTP Resource URL',
    regex: /["']http:\/\/(?!localhost|127\.0\.0\.1)[^"']+["']/,
    description: 'Loading external assets or links over unencrypted http:// triggers mixed-content warnings on HTTPS sites.',
    fixHint: 'Upgrade external URLs to https://.',
  },
  {
    id: 'sensitive-localstorage',
    severity: 'warning',
    title: 'Sensitive Data in localStorage',
    regex: /localStorage\.setItem\s*\(\s*["'][^"']*(password|secret|private|credit|card)[^"']*["']/i,
    description: 'Storing sensitive values in localStorage exposes them to any client-side script.',
    fixHint: 'Keep sensitive data server-side in encrypted storage or httpOnly cookies.',
  },
  {
    id: 'debug-console',
    severity: 'info',
    title: 'Console Debug Statement Left in Code',
    regex: /\bconsole\.(log|debug|trace)\s*\(/,
    description: 'Debug console logs can expose internal state in production.',
    fixHint: 'Remove leftover console.log statements before publishing.',
  },
  {
    id: 'missing-img-alt',
    severity: 'info',
    title: 'Image Element Missing alt Attribute',
    regex: /<img(?![^>]*\balt\s*=)[^>]*>/,
    description: 'Images without alt text hurt accessibility and SEO scores.',
    fixHint: 'Add descriptive alt="..." attributes to every <img> tag.',
  },
];

export function scanProjectSecurity(files = {}) {
  const findings = [];

  for (const [filePath, rawCode] of Object.entries(files || {})) {
    if (typeof rawCode !== 'string') continue;
    const lines = rawCode.split('\n');

    lines.forEach((lineText, idx) => {
      for (const rule of RULES) {
        if (rule.regex.test(lineText)) {
          findings.push({
            id: `${rule.id}-${filePath}-${idx + 1}`,
            ruleId: rule.id,
            severity: rule.severity,
            title: rule.title,
            description: rule.description,
            fixHint: rule.fixHint,
            filePath,
            line: idx + 1,
            snippet: lineText.trim().slice(0, 120),
          });
        }
      }
    });
  }

  const criticalCount = findings.filter((f) => f.severity === 'critical').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const infoCount = findings.filter((f) => f.severity === 'info').length;

  const score = Math.max(
    0,
    100 - criticalCount * 28 - warningCount * 10 - infoCount * 3
  );

  let status = 'pass';
  if (criticalCount > 0) status = 'critical';
  else if (warningCount > 0) status = 'warning';

  return {
    score,
    status,
    summary: {
      total: findings.length,
      critical: criticalCount,
      warning: warningCount,
      info: infoCount,
      filesScanned: Object.keys(files || {}).length,
    },
    findings,
    scannedAt: new Date().toISOString(),
  };
}
