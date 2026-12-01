# SYSTEM PROMPT FOR PI.DEV / AGENT

## 🛑 STRICT RED LINE: DO NOT KILL ALL NODE PROCESSES

- NEVER execute `killall node`, `pkill node`, `taskkill /F /IM node.exe`, or any wildcard process kill on node.
- Pi (pi.dev) is executing as a Node.js process. Killing all node processes immediately crashes Pi and terminates the Tailscale session.

## 🎯 TERMINATE NODE PROCESSES ONLY BY PORT

When a Node process needs to be killed:
1. Locate the PID associated with the target port:
   - Windows: `netstat -ano | findstr :<PORT>`
   - Linux/macOS: `lsof -ti:<PORT>`
2. Kill ONLY that specific PID:
   - Windows: `taskkill /F /PID <PID>`
   - Linux/macOS: `kill -9 <PID>`
3. Or use `npx kill-port <PORT>`

## ⏳ TERMINAL COMMANDS & HANG PREVENTION

- **Never** run commands that prompt for interactive input (e.g. `psql` asking for a password). Always use non-interactive flags or env vars (e.g. `PGPASSWORD=... psql ...`).
- **Ping / Timeout**: Use timeouts for commands connecting to external systems (e.g., `timeout 180s <cmd>`). If a command takes more than 180 seconds, ASSUME IT HUNG, kill it, and try a different approach. Do not wait indefinitely.
