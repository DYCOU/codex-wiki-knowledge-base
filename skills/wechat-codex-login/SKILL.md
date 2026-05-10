---
name: wechat-codex-login
description: Use when the WeChat-Codex bridge has gone stale, the phone disconnected, the user asks for 微信登陆/微信登录/微信接入 Codex/生成微信二维码, or a fresh QR code is needed to reconnect WeChat and Codex.
---

# WeChat Codex Login

Use this skill to relaunch the WeChat-Codex bridge and force a fresh login flow when the current session is disconnected or stuck on an old token.

## Quick Start

Run the bundled script from this skill directory:

```bash
python3 scripts/reconnect_wechat_codex.py --bridge-root <repo>/bridge --knowledge-root <workspace>/个人知识库
```

It will:

1. Stop any existing bridge process for this project.
2. Clear the cached OpenClaw WeChat login state.
3. Start the bridge.
4. Print a new QR code in the terminal.

## When to Use

- Phone disconnected and the bridge is still alive with a stale session.
- The user says `微信登陆`, `微信登录`, `重新微信登陆`, `微信接入 Codex`, or `生成微信二维码`.
- The previous login page no longer works.
- The user wants a new QR code instead of reusing cached WeChat state.
- The bridge needs recovery after a local restart.

## Required Paths

- `--bridge-root`: path to the repository's `bridge/` directory.
- `--knowledge-root`: path to the user's `个人知识库/` directory.
- `--openclaw-dir`: optional; defaults to `~/.openclaw/openclaw-weixin`.

If `CODEX_BIN` is not set, the bridge uses:

```text
/Applications/Codex.app/Contents/Resources/codex
```

## Notes

- QR login still requires the user to scan with their phone.
- The bridge uses `WECHAT_CODEX_KB_CWD` to route knowledge-ingest requests into the knowledge base workspace.
- If a WeChat message contains `入库`, `记录一下`, or `存到知识库`, the bridge should route it to `knowledge-ingest` instead of normal chat.
