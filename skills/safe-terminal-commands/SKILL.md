---
name: safe-terminal-commands
description: Rules for running safe terminal commands, preventing hangs, using timeouts, and passing passwords non-interactively.
---

# Safe Terminal Commands Skill

## 🚨 The Problem: Indefinite Hangs
AI agents often run terminal commands in the background without interactive terminal (TTY) capabilities. If a command prompts for interactive input (like a password prompt from `psql` or `ssh`), the agent will never see it, and the command will hang indefinitely.

## 🎯 Mandatory Rules

1. **Never wait forever.**
   - If a command takes more than **180 seconds** without producing output, assume it is stuck waiting for input or has failed.
   - **Action**: Kill the hanging command immediately. Rethink your approach.

2. **Always provide credentials via environment variables.**
   - Instead of: `psql -h localhost -U user -d db` (hangs waiting for password)
   - Do this: `PGPASSWORD=my_password psql -h localhost -U user -d db -c "SELECT 1;"`
   - Or this: `psql "postgresql://user:my_password@localhost/db"`

3. **Use the `timeout` command for external connections.**
   - If a command connects to a database, external API, or network resource, enforce a timeout.
   - Example (Linux/WSL): `timeout 180s psql ...`
   - If it times out, you will get control back quickly rather than waiting hours.

4. **Disable Interactive Prompts.**
   - Many CLI tools have flags to disable interactive prompts.
   - Example: `apt-get install -y` or `psql -w` (no-password flag).
