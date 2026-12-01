# AI Safety Rules — EER RecyclePro

> Valide per tutti gli AI agent (Claude, Gemini, pi.dev, ecc.)

## 🚨 NO GLOBAL NODE KILL
`pi.dev`/OpenClaw gira come processo Node su Tailscale → uccidere tutti i Node = crash sessione agent.

```
# ❌ MAI
taskkill /F /IM node.exe | killall node | pkill node | kill -9 $(pgrep node)

# ✅ Sempre per porta
netstat -ano | findstr :3000  → taskkill /F /PID <PID>
# oppure: npx kill-port 3000
```

## ⏳ TIMEOUTS
Comandi DB/rete: max 180s. Se non risponde → assume hung, kill task, prova altro approccio.

## 🔑 PASSWORDS VIA ENV
```powershell
# ✅ OK
wsl -d Ubuntu bash -c "PGPASSWORD=pippo psql -h 127.0.0.1 -U eer_user -d eer_recyclepro -c 'SELECT 1;'"
# ❌ MAI aspettare prompt interattivo psql
```

## 📋 FULL CONTEXT → AGENTS.md
Stack, struttura, Docker, test, schema DB, pattern, tutto in `AGENTS.md` (root).
