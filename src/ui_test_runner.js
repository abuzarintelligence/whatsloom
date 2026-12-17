import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Tool schema to expose in whatsapp-workspace-mcp tools/list.
 */
export const UI_TEST_RUN_TOOL = {
  name: 'ui_test_run',
  description:
    'Run a pre-written UI selector-chain test script in a single browser session (batch execution, not step-by-step). Accepts either a structured `steps` array or a concise line-based `script` string derived from the codebase selectors. Returns per-step pass/fail, timing, console/page errors, failed network requests, and optional screenshots.',
  inputSchema: {
    type: 'object',
    properties: {
      baseUrl: {
        type: 'string',
        description: 'Optional base URL prepended to relative goto paths (e.g. http://localhost:3000).',
      },
      steps: {
        type: 'array',
        description:
          'Ordered list of UI steps: { action, selector?, value?, url?, key?, expected?, mode?, state?, ms?, path?, fullPage?, expression?, timeout? }. Supported actions: goto, click, fill, type, select, check, uncheck, press, hover, waitFor, assertVisible, assertHidden, assertText, assertValue, assertUrl, assertCount, screenshot, evaluate.',
        items: { type: 'object' },
      },
      script: {
        type: 'string',
        description:
          'Alternative line-based selector-chain script (one command per line, # comments allowed). Example:\ngoto /login\nfill input[name="email"] "admin@example.com"\nfill input[name="password"] "secret"\nclick button[type="submit"]\nassertVisible .dashboard\nassertText h1 "Welcome"',
      },
      headless: { type: 'boolean', default: true },
      stopOnError: { type: 'boolean', default: true },
      defaultTimeoutMs: { type: 'number', default: 10000 },
      screenshotDir: {
        type: 'string',
        description: 'Optional directory to save screenshots (including automatic failure screenshot).',
      },
      viewport: {
        type: 'object',
        properties: {
          width: { type: 'number', default: 1280 },
          height: { type: 'number', default: 720 },
        },
      },
    },
  },
};

/**
 * Splits a single DSL line into tokens.
 * Whole-token quotes ("hello world") are stripped, while quotes embedded inside
 * CSS attribute selectors (e.g. input[name="email"]) are preserved verbatim.
 */
function tokenizeLine(line) {
  const tokens = [];
  let cur = '';
  let inWholeQuote = null;
  let inEmbedQuote = null;
  let escape = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (escape) {
      cur += ch;
      escape = false;
      continue;
    }
    if (ch === '\\' && (inWholeQuote || inEmbedQuote)) {
      if (inEmbedQuote) cur += ch;
      escape = true;
      continue;
    }
    if (inWholeQuote) {
      if (ch === inWholeQuote) {
        inWholeQuote = null;
        tokens.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
      continue;
    }
    if (inEmbedQuote) {
      cur += ch;
      if (ch === inEmbedQuote) inEmbedQuote = null;
      continue;
    }
    if ((ch === '"' || ch === "'") && cur.length === 0) {
      inWholeQuote = ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inEmbedQuote = ch;
      cur += ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (cur.length) {
        tokens.push(cur);
        cur = '';
      }
      continue;
    }
    cur += ch;
  }
  if (cur.length) tokens.push(cur);
  return tokens;
}

/**
 * Parses a concise line-based UI selector-chain script into structured step objects.
 */
export function parseUiScript(script) {
  if (!script || typeof script !== 'string') return [];
  const steps = [];
  const lines = script.split(/\r?\n/);

  for (let idx = 0; idx < lines.length; idx++) {
    const raw = lines[idx].trim();
    if (!raw || raw.startsWith('#') || raw.startsWith('//')) continue;

    const tokens = tokenizeLine(raw);
    const action = tokens[0];
    const lineNum = idx + 1;

    switch (action) {
      case 'goto':
        steps.push({ action, url: tokens[1], _line: lineNum });
        break;
      case 'click':
      case 'check':
      case 'uncheck':
      case 'hover':
      case 'assertVisible':
      case 'assertHidden':
        steps.push({ action, selector: tokens[1], _line: lineNum });
        break;
      case 'fill':
      case 'select':
        steps.push({ action, selector: tokens[1], value: tokens.slice(2).join(' '), _line: lineNum });
        break;
      case 'type':
        steps.push({ action, selector: tokens[1], text: tokens.slice(2).join(' '), _line: lineNum });
        break;
      case 'press':
        if (tokens.length >= 3) {
          steps.push({ action, selector: tokens[1], key: tokens[2], _line: lineNum });
        } else {
          steps.push({ action, key: tokens[1], _line: lineNum });
        }
        break;
      case 'waitFor':
        if (/^\d+$/.test(tokens[1] || '')) {
          steps.push({ action, ms: Number(tokens[1]), _line: lineNum });
        } else {
          steps.push({ action, selector: tokens[1], state: tokens[2] || 'visible', _line: lineNum });
        }
        break;
      case 'assertText':
      case 'assertValue':
        steps.push({
          action,
          selector: tokens[1],
          expected: tokens[2] ?? '',
          mode: tokens[3] || 'contains',
          _line: lineNum,
        });
        break;
      case 'assertUrl':
        steps.push({
          action,
          expected: tokens[1] ?? '',
          mode: tokens[2] || 'contains',
          _line: lineNum,
        });
        break;
      case 'assertCount':
        steps.push({
          action,
          selector: tokens[1],
          expected: Number(tokens[2]),
          _line: lineNum,
        });
        break;
      case 'screenshot':
        steps.push({ action, path: tokens[1], _line: lineNum });
        break;
      case 'evaluate':
        steps.push({ action, expression: tokens.slice(1).join(' '), _line: lineNum });
        break;
      default:
        throw new Error(`Unknown action "${action}" on line ${lineNum}`);
    }
  }
  return steps;
}

function matchValue(actual, expected, mode = 'contains') {
  const act = String(actual ?? '');
  const exp = String(expected ?? '');
  if (mode === 'exact') return act === exp;
  if (mode === 'regex') return new RegExp(exp).test(act);
  return act.includes(exp);
}

function resolveUrl(url, baseUrl) {
  if (!url) throw new Error('goto requires a url');
  if (/^https?:\/\//i.test(url) || !baseUrl) return url;
  return new URL(url, baseUrl).toString();
}

async function defaultBrowserFactory({ headless = true } = {}) {
  let pw;
  try {
    pw = await import('playwright');
  } catch {
    throw new Error(
      'Playwright is not installed. Run `npm install playwright && npx playwright install chromium`.'
    );
  }
  const chromium = pw.chromium || pw.default?.chromium;
  if (!chromium) throw new Error('Playwright chromium launcher not found');
  return chromium.launch({ headless });
}

/**
 * Runs a pre-written UI selector-chain test in one browser session.
 */
export async function runUiTestScript(input = {}, { browserFactory = defaultBrowserFactory } = {}) {
  const steps = Array.isArray(input.steps) && input.steps.length > 0
    ? input.steps
    : parseUiScript(input.script);

  if (!steps.length) {
    throw new Error('Provide either a non-empty `steps` array or a `script` string.');
  }

  const baseUrl = input.baseUrl || '';
  const stopOnError = input.stopOnError !== false;
  const defaultTimeout = input.defaultTimeoutMs ?? 10_000;
  const screenshotDir = input.screenshotDir || null;
  const viewport = input.viewport || { width: 1280, height: 720 };

  const startedAt = Date.now();
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  const results = [];
  let browser;
  let failureScreenshot = null;

  try {
    browser = await browserFactory({ headless: input.headless !== false });
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    page.setDefaultTimeout(defaultTimeout);

    if (typeof page.on === 'function') {
      page.on('console', (msg) => {
        if (msg.type?.() === 'error') {
          consoleErrors.push(msg.text?.() || String(msg));
        }
      });
      page.on('pageerror', (err) => {
        pageErrors.push(err?.message || String(err));
      });
      page.on('response', (res) => {
        const status = res.status?.();
        if (typeof status === 'number' && status >= 400) {
          failedRequests.push({ url: res.url?.(), status });
        }
      });
    }

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const stepStart = Date.now();
      const timeout = step.timeout ?? defaultTimeout;
      const entry = {
        index: i + 1,
        action: step.action,
        selector: step.selector || step.url || undefined,
        status: 'passed',
        durationMs: 0,
      };

      try {
        switch (step.action) {
          case 'goto':
            await page.goto(resolveUrl(step.url, baseUrl), { timeout });
            break;
          case 'click':
            await page.locator(step.selector).first().click({ timeout });
            break;
          case 'fill':
            await page.locator(step.selector).first().fill(String(step.value ?? ''), { timeout });
            break;
          case 'type':
            await page.locator(step.selector).first().pressSequentially(String(step.text ?? ''), {
              delay: step.delay ?? 0,
              timeout,
            });
            break;
          case 'select':
            await page.locator(step.selector).first().selectOption(String(step.value ?? ''), { timeout });
            break;
          case 'check':
            await page.locator(step.selector).first().check({ timeout });
            break;
          case 'uncheck':
            await page.locator(step.selector).first().uncheck({ timeout });
            break;
          case 'hover':
            await page.locator(step.selector).first().hover({ timeout });
            break;
          case 'press':
            if (step.selector) {
              await page.locator(step.selector).first().press(step.key, { timeout });
            } else {
              await page.keyboard.press(step.key);
            }
            break;
          case 'waitFor':
            if (typeof step.ms === 'number') {
              await page.waitForTimeout(step.ms);
            } else {
              await page.locator(step.selector).first().waitFor({
                state: step.state || 'visible',
                timeout,
              });
            }
            break;
          case 'assertVisible': {
            const visible = await page.locator(step.selector).first().isVisible({ timeout });
            if (!visible) throw new Error(`Expected selector to be visible: ${step.selector}`);
            break;
          }
          case 'assertHidden': {
            const visible = await page.locator(step.selector).first().isVisible({ timeout });
            if (visible) throw new Error(`Expected selector to be hidden: ${step.selector}`);
            break;
          }
          case 'assertText': {
            const actual = (await page.locator(step.selector).first().textContent({ timeout })) ?? '';
            if (!matchValue(actual, step.expected, step.mode)) {
              throw new Error(
                `Text mismatch for "${step.selector}": expected ${step.mode || 'contains'} "${step.expected}", got "${actual.trim().slice(0, 200)}"`
              );
            }
            entry.actual = actual.trim().slice(0, 200);
            break;
          }
          case 'assertValue': {
            const actual = await page.locator(step.selector).first().inputValue({ timeout });
            if (!matchValue(actual, step.expected, step.mode)) {
              throw new Error(
                `Value mismatch for "${step.selector}": expected ${step.mode || 'contains'} "${step.expected}", got "${actual}"`
              );
            }
            entry.actual = actual;
            break;
          }
          case 'assertUrl': {
            const actual = page.url();
            if (!matchValue(actual, step.expected, step.mode)) {
              throw new Error(
                `URL mismatch: expected ${step.mode || 'contains'} "${step.expected}", got "${actual}"`
              );
            }
            entry.actual = actual;
            break;
          }
          case 'assertCount': {
            const count = await page.locator(step.selector).count();
            if (count !== Number(step.expected)) {
              throw new Error(`Count mismatch for "${step.selector}": expected ${step.expected}, got ${count}`);
            }
            entry.actual = count;
            break;
          }
          case 'screenshot': {
            const targetPath = step.path
              ? path.resolve(screenshotDir || '.', step.path)
              : path.join(screenshotDir || '.', `ui-step-${i + 1}.png`);
            await fs.mkdir(path.dirname(targetPath), { recursive: true });
            await page.screenshot({ path: targetPath, fullPage: Boolean(step.fullPage) });
            entry.screenshotPath = targetPath;
            break;
          }
          case 'evaluate': {
            const value = await page.evaluate(step.expression);
            entry.value = value;
            break;
          }
          default:
            throw new Error(`Unsupported UI action: ${step.action}`);
        }
      } catch (err) {
        entry.status = 'failed';
        entry.error = err?.message || String(err);
        if (screenshotDir && !failureScreenshot) {
          try {
            await fs.mkdir(screenshotDir, { recursive: true });
            const shotPath = path.join(screenshotDir, `failure-step-${i + 1}.png`);
            await page.screenshot({ path: shotPath, fullPage: true });
            failureScreenshot = shotPath;
          } catch {
            // Ignore screenshot failure
          }
        }
      }

      entry.durationMs = Date.now() - stepStart;
      results.push(entry);

      if (entry.status === 'failed' && stopOnError) break;
    }

    const passed = results.filter((r) => r.status === 'passed').length;
    const failed = results.filter((r) => r.status === 'failed').length;

    return {
      ok: failed === 0,
      summary: {
        totalSteps: steps.length,
        executedSteps: results.length,
        passed,
        failed,
        durationMs: Date.now() - startedAt,
        finalUrl: page.url(),
      },
      steps: results,
      consoleErrors,
      pageErrors,
      failedRequests,
      ...(failureScreenshot ? { failureScreenshot } : {}),
    };
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}
