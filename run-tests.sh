#!/bin/bash
# ============================================================
# EER RecyclePro — Run Test Suite (Step 12)
# Lancia tutte le suite in ordine di dipendenza
# ============================================================
set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${GREEN}🧪 EER RecyclePro — Test Suite${NC}"
echo "========================================"
echo ""

# Precondizione: server in esecuzione?
echo "📋 Precondizioni..."
if ! curl -sf http://localhost:3000/api/health > /dev/null 2>&1; then
  echo -e "${YELLOW}⚠️  /api/health non risponde. Il server è in esecuzione?${NC}"
  echo "   Avvia: npm run start"
fi
echo ""

# 1. Smoke test
echo -e "${GREEN}[1/8] 🔥 Smoke Tests${NC}"
if npx tsx tests/smoke/index.test.ts 2>&1; then
  echo -e "${GREEN}✅ Smoke test passati${NC}"
else
  echo -e "${RED}❌ Smoke test falliti — stop${NC}"
  exit 1
fi
echo ""

# 2. TypeScript compilation
echo -e "${GREEN}[2/8] 🔵 TypeScript Type-Check${NC}"
if npx tsc --noEmit 2>&1; then
  echo -e "${GREEN}✅ Type-check passato${NC}"
else
  echo -e "${RED}❌ TypeScript compilation fallita${NC}"
  exit 1
fi
echo ""

# 3. API tests
echo -e "${GREEN}[3/8] 🔌 API Tests${NC}"
npx tsx tests/api/index.test.ts 2>&1
echo -e "${GREEN}✅ API test completati${NC}"
echo ""

# 4. Journey tests
echo -e "${GREEN}[4/8] 🚶 Journey Tests (E2E)${NC}"
npx tsx tests/e2e/index.test.ts 2>&1
echo -e "${GREEN}✅ Journey test completati${NC}"
echo ""

# 5. Regression suite
echo -e "${GREEN}[5/8] 🔄 Regression Suite${NC}"
if npx tsx tests/regression/index.test.ts 2>&1; then
  echo -e "${GREEN}✅ Regression test passati${NC}"
else
  echo -e "${RED}❌ Regression test falliti — STOP CRITICO${NC}"
  exit 1
fi
echo ""

# 6. Security tests
echo -e "${GREEN}[6/8] 🔒 Security Tests${NC}"
if npx tsx tests/security/index.test.ts 2>&1; then
  echo -e "${GREEN}✅ Security test passati${NC}"
else
  echo -e "${RED}❌ Security test falliti — STOP CRITICO${NC}"
  exit 1
fi
echo ""

# 7. Billing tests
echo -e "${GREEN}[7/8] 💳 Billing Tests (Stripe Test Mode)${NC}"
npx tsx tests/billing/index.test.ts 2>&1
echo -e "${GREEN}✅ Billing test completati${NC}"
echo ""

# 8. Load tests (non bloccante)
echo -e "${GREEN}[8/8] ⚡ Load / Abuse Tests${NC}"
npx tsx tests/load/auth-abuse.test.ts 2>&1 || echo -e "${YELLOW}⚠️  Load test fallito (non bloccante)${NC}"
echo -e "${GREEN}✅ Load test completati${NC}"
echo ""

echo "========================================"
echo -e "${GREEN}🎉 Tutti i test critici passati!${NC}"
echo ""
echo "Extra:"
echo "  🌊 Load avanzato:  k6 run tests/k6/load-test.js"
echo "  🕵️‍♂️ ZAP scan:      docker run -v \$(pwd)/zap-reports:/reports owasp/zap2docker-weekly zap-baseline.py -t http://localhost:3000 -r zap-reports/report.html -a"
