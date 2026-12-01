---
name: kill-node-by-port
description: Safely terminate Node.js processes filtering by port without killing all node processes or crashing pi.dev session.
---

# Safe Node Process Termination Skill

## Rule
NEVER run global `killall node`, `pkill node`, or `taskkill /F /IM node.exe`.
Doing so kills the pi.dev host process running over Tailscale and crashes the agent session.

## Usage Procedure

To free a port or restart a Node service running on `<PORT>`:

1. Find the Process ID (PID):
   - **Windows (PowerShell / CMD)**:
     ```cmd
     netstat -ano | findstr :<PORT>
     ```
   - **Linux / macOS**:
     ```bash
     lsof -ti:<PORT>
     ```

2. Terminate ONLY the targeted PID:
   - **Windows**:
     ```cmd
     taskkill /F /PID <PID>
     ```
   - **Linux / macOS**:
     ```bash
     kill -9 <PID>
     ```

3. Alternatively:
   ```bash
   npx kill-port <PORT>
   ```
