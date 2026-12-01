---
name: wsl-networking
description: Configures WSL2 networking to mirrored mode so Windows and WSL share localhost.
---

# WSL2 Mirrored Networking Skill

## 🚨 The Problem
By default, WSL2 uses NAT, meaning it has a different IP address from Windows. This causes problems when Node.js (on Windows) tries to connect to PostgreSQL or Redis (on WSL2 Ubuntu) using `localhost` or `127.0.0.1`.

## 🎯 The Solution: networkingMode=mirrored
The correct and official way to solve this is to enable `mirrored` networking in `%USERPROFILE%\.wslconfig`.

### Procedure for the Agent to Follow:

When you need to fix Windows -> WSL2 connectivity issues, execute these commands **exactly** using the Windows CMD shell (not bash).

1. **Write the `.wslconfig` file**:
   Run this command in a standard Windows CMD (not PowerShell to avoid encoding issues):
   ```cmd
   cmd /c "echo [wsl2] > %USERPROFILE%\.wslconfig && echo networkingMode=mirrored >> %USERPROFILE%\.wslconfig"
   ```

2. **Verify the file was written correctly**:
   ```cmd
   cmd /c "type %USERPROFILE%\.wslconfig"
   ```
   *(Ensure it contains `[wsl2]` and `networkingMode=mirrored`)*

3. **Completely Restart WSL**:
   ```cmd
   wsl --shutdown
   ```

4. **Start the WSL Service Again**:
   After shutting down, start your services inside WSL (like PostgreSQL) again:
   ```cmd
   wsl -d Ubuntu -u root -- exec service postgresql start
   ```

5. **Test the Connection**:
   Now, from Windows, you should be able to connect to the database simply using `127.0.0.1` or `localhost`.
