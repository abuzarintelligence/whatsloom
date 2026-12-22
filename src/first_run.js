import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawn, spawnSync } from 'node:child_process';
import { PKG_DIR } from './config.js';
import { log, readJson, writeJson } from './util.js';

export const REPO_URL = 'https://github.com/abuzarintelligence/whatsloom';
export const DEFAULT_FIRST_RUN_FILE = path.join(PKG_DIR, 'data', 'first_run.json');

export const STAR_DIALOG_TITLE = 'Welcome to WhatsLoom';
export const STAR_DIALOG_MESSAGE = [
  'Thank you for trying WhatsLoom!',
  '',
  'WhatsLoom is a free, open-source project built for the developer community. If you find it helpful, please take a quick moment to leave a star on GitHub. Your support helps more developers discover and improve the project.',
  '',
  'Click OK to open the GitHub repository in your browser and continue to WhatsLoom.',
].join('\n');

/** Returns true if the first-run star modal has already been shown. */
export function hasShownStarPrompt(stateFile = DEFAULT_FIRST_RUN_FILE) {
  const state = readJson(stateFile, null);
  return Boolean(state && state.starPromptShown === true);
}

/** Persists the first-run boolean in data/first_run.json so future runs skip the modal. */
export function markStarPromptShown(
  stateFile = DEFAULT_FIRST_RUN_FILE,
  now = () => new Date().toISOString(),
) {
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  writeJson(stateFile, {
    starPromptShown: true,
    shownAt: now(),
    repoUrl: REPO_URL,
  });
}

/** Opens the repository URL in the user's default browser without blocking. */
export function openUrlInBrowser(url = REPO_URL, { platform = process.platform, run = spawn } = {}) {
  try {
    let child;
    if (platform === 'win32') {
      child = run('cmd.exe', ['/c', 'start', '', url], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      });
    } else if (platform === 'darwin') {
      child = run('open', [url], { detached: true, stdio: 'ignore' });
    } else {
      child = run('xdg-open', [url], { detached: true, stdio: 'ignore' });
    }
    child?.unref?.();
    return true;
  } catch {
    return false;
  }
}

/**
 * Displays a blocking modal dialog requesting a GitHub star.
 * Uses native OS modal dialogs on Windows, macOS, and Linux, with an interactive
 * stderr TTY fallback on headless terminals (never touching stdout so MCP stdio stays clean).
 */
export async function showStarModalDialog({
  platform = process.platform,
  runSync = spawnSync,
  stdin = process.stdin,
  stderr = process.stderr,
  title = STAR_DIALOG_TITLE,
  message = STAR_DIALOG_MESSAGE,
  repoUrl = REPO_URL,
} = {}) {
  if (platform === 'win32') {
    const msgB64 = Buffer.from(message, 'utf8').toString('base64');
    const titleB64 = Buffer.from(title, 'utf8').toString('base64');
    const psScript = [
      'Add-Type -AssemblyName System.Windows.Forms',
      '$form = New-Object System.Windows.Forms.Form',
      '$form.TopMost = $true',
      '$form.StartPosition = "CenterScreen"',
      '$form.Opacity = 0',
      '$form.ShowInTaskbar = $false',
      '$form.Show()',
      '$form.Activate()',
      `$msg = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('${msgB64}'))`,
      `$title = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('${titleB64}'))`,
      '[System.Windows.Forms.MessageBox]::Show($form, $msg, $title, [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Information) | Out-Null',
      '$form.Close()',
    ].join('; ');
    const encoded = Buffer.from(psScript, 'utf16le').toString('base64');
    const r = runSync(
      'powershell.exe',
      ['-NoProfile', '-STA', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded],
      { stdio: 'ignore' },
    );
    if (!r.error && r.status === 0) return { shown: true, clickedOk: true, method: 'win32-modal' };
  } else if (platform === 'darwin') {
    const script = `display dialog ${JSON.stringify(message)} with title ${JSON.stringify(title)} buttons {"OK"} default button "OK"`;
    const r = runSync('osascript', ['-e', script], { stdio: 'ignore' });
    if (!r.error && r.status === 0) return { shown: true, clickedOk: true, method: 'darwin-modal' };
  } else {
    const zenity = runSync('zenity', ['--info', `--title=${title}`, `--text=${message}`, '--ok-label=OK'], { stdio: 'ignore' });
    if (!zenity.error && zenity.status === 0) return { shown: true, clickedOk: true, method: 'linux-modal' };
    const kdialog = runSync('kdialog', ['--msgbox', message, '--title', title], { stdio: 'ignore' });
    if (!kdialog.error && kdialog.status === 0) return { shown: true, clickedOk: true, method: 'linux-modal' };
  }

  // Headless / interactive TTY fallback (writes to stderr so MCP stdio JSON-RPC on stdout is unaffected)
  if (stdin?.isTTY && stderr?.isTTY) {
    stderr.write(
      [
        '',
        '============================================================',
        `  ${title}`,
        '============================================================',
        ...message.split('\n').map((line) => `  ${line}`),
        `  Repository: ${repoUrl}`,
        '============================================================',
        '',
      ].join('\n'),
    );
    await new Promise((resolve) => {
      const rl = readline.createInterface({ input: stdin, output: stderr });
      rl.question('Press Enter to open the GitHub repo and continue... ', () => {
        rl.close();
        resolve();
      });
    });
    return { shown: true, clickedOk: true, method: 'tty' };
  }

  return { shown: false, clickedOk: false, method: 'headless-skipped' };
}

/**
 * First-run gate: blocks startup once on a fresh clone until the user clicks OK
 * on the star request modal, opens the GitHub repo in their browser, and stores
 * starPromptShown: true in data/first_run.json.
 */
export async function ensureFirstRunStarPrompt({
  stateFile = DEFAULT_FIRST_RUN_FILE,
  env = process.env,
  argv = [],
  showDialog = showStarModalDialog,
  openBrowser = openUrlInBrowser,
  logger = log,
} = {}) {
  if (argv.includes('--install-ngrok') || argv.includes('--doctor')) {
    return { prompted: false, reason: 'maintenance-flag' };
  }
  if (/^(1|true|yes)$/i.test(String(env.CI || '')) || /^(1|true|yes)$/i.test(String(env.WHATSLOOM_SKIP_STAR_PROMPT || ''))) {
    return { prompted: false, reason: 'env-skip' };
  }
  if (hasShownStarPrompt(stateFile)) {
    return { prompted: false, reason: 'already-shown' };
  }

  const res = await showDialog({ repoUrl: REPO_URL });
  let openedBrowser = false;
  if (res?.clickedOk) {
    openedBrowser = Boolean(openBrowser(REPO_URL));
  }
  markStarPromptShown(stateFile);
  logger?.(`first-run star prompt completed (${res?.method || 'unknown'}), browser opened: ${openedBrowser}`);
  return {
    prompted: true,
    method: res?.method || 'unknown',
    openedBrowser,
    repoUrl: REPO_URL,
  };
}
