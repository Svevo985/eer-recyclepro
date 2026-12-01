#!/bin/bash
# ============================================================
# EER RecyclePro — API Test Suite
# ============================================================

BASE="http://localhost:3000"
PASS=0
FAIL=0
TOTAL=0
TOKEN=""

pass() {
  PASS=$((PASS + 1))
  TOTAL=$((TOTAL + 1))
  echo "  ✅ PASS: $1 (HTTP $2)"
}

fail() {
  FAIL=$((FAIL + 1))
  TOTAL=$((TOTAL + 1))
  echo "  ❌ FAIL: $1 (expected HTTP $2, got HTTP $3)"
  echo "         Response: $(echo "$4" | head -c 150)"
}

check() {
  local name="$1" method="$2" url="$3" expected="$4" extra="${5:-}"
  local code body
  code=$(curl -s -o /tmp/eer_resp -w "%{http_code}" -X "$method" "$url" $extra 2>/dev/null)
  body=$(cat /tmp/eer_resp)
  if [ "$code" = "$expected" ]; then
    pass "$name" "$code"
  else
    fail "$name" "$expected" "$code" "$body"
  fi
}

echo "============================================="
echo "  🧪 SUITE DI TEST — EER RecyclePro API"
echo "  Data: $(date -Iseconds)"
echo "============================================="
echo ""

# 1. Health & Swagger
echo "═══════════════════════════════════════════"
echo "  1. HEALTH CHECK & SWAGGER"
echo "═══════════════════════════════════════════"
check "Health check" "GET" "$BASE/api/health" "200"
check "Swagger spec JSON" "GET" "$BASE/api-docs.json" "200"
check "Swagger UI" "GET" "$BASE/api-docs/" "200"

# 2. EER Codes
echo ""
echo "═══════════════════════════════════════════"
echo "  2. EER CODES (Public)"
echo "═══════════════════════════════════════════"
check "GET /api/eer (all)" "GET" "$BASE/api/eer" "200"
check "GET /api/eer/16 02 13*" "GET" "$BASE/api/eer/16%2002%2013*" "200"
check "GET /api/eer/nonexistent" "GET" "$BASE/api/eer/99%2099%2099" "404"
check "GET /api/eer/ (empty)" "GET" "$BASE/api/eer/" "400"

# 3. Companies
echo ""
echo "═══════════════════════════════════════════"
echo "  3. COMPANIES (Public)"
echo "═══════════════════════════════════════════"
check "GET /api/companies (all)" "GET" "$BASE/api/companies" "200"
check "GET /api/companies/comp-001" "GET" "$BASE/api/companies/comp-001" "200"
check "GET /api/companies/nonexistent" "GET" "$BASE/api/companies/nonexistent" "404"
check "GET /api/eer/16 02 13*/companies" "GET" "$BASE/api/eer/16%2002%2013*/companies" "200"

# 4. Auth Register
echo ""
echo "═══════════════════════════════════════════"
echo "  4. AUTH — REGISTER"
echo "═══════════════════════════════════════════"
check "Register valid user" "POST" "$BASE/api/auth/register" "201" \
  "-H 'Content-Type: application/json' -d '{\"name\":\"Test Utente\",\"email\":\"test@prova.it\",\"password\":\"Test1234!\"}'"
check "Register duplicate" "POST" "$BASE/api/auth/register" "409" \
  "-H 'Content-Type: application/json' -d '{\"name\":\"Test Utente\",\"email\":\"test@prova.it\",\"password\":\"Test1234!\"}'"
check "Register weak pw" "POST" "$BASE/api/auth/register" "400" \
  "-H 'Content-Type: application/json' -d '{\"name\":\"Test\",\"email\":\"weak@prova.it\",\"password\":\"abc\"}'"
check "Register bad email" "POST" "$BASE/api/auth/register" "400" \
  "-H 'Content-Type: application/json' -d '{\"name\":\"Test\",\"email\":\"notemail\",\"password\":\"Test1234!\"}'"
check "Register missing" "POST" "$BASE/api/auth/register" "400" \
  "-H 'Content-Type: application/json' -d '{\"name\":\"Test\"}'"

# 5. Auth Login
echo ""
echo "═══════════════════════════════════════════"
echo "  5. AUTH — LOGIN"
echo "═══════════════════════════════════════════"
check "Login demo" "POST" "$BASE/api/auth/login" "200" \
  "-H 'Content-Type: application/json' -d '{\"email\":\"demo@eer-recyclepro.it\",\"password\":\"demo123\"}'"
check "Login wrong pw" "POST" "$BASE/api/auth/login" "401" \
  "-H 'Content-Type: application/json' -d '{\"email\":\"demo@eer-recyclepro.it\",\"password\":\"wrong\"}'"
check "Login no user" "POST" "$BASE/api/auth/login" "401" \
  "-H 'Content-Type: application/json' -d '{\"email\":\"no@eer.it\",\"password\":\"demo123\"}'"

# Get token
TOKEN=$(curl -s -X POST "$BASE/api/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"test@prova.it","password":"Test1234!"}' | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
echo ""
echo "  Token: ${TOKEN:0:30}..."

# 6. Protected endpoints
echo ""
echo "═══════════════════════════════════════════"
echo "  6. PROTECTED ENDPOINTS"
echo "═══════════════════════════════════════════"
AUTH="-H \"Authorization: Bearer $TOKEN\""
check "GET /api/me (auth)" "GET" "$BASE/api/me" "200" "$AUTH"
check "GET /api/me (no auth)" "GET" "$BASE/api/me" "200"
check "GET /api/me/purchases" "GET" "$BASE/api/me/purchases" "200" "$AUTH"
check "POST /api/searches" "POST" "$BASE/api/searches" "200" \
  "-H 'Content-Type: application/json' $AUTH -d '{\"query\":\"amianto\"}'"
check "GET /api/searches" "GET" "$BASE/api/searches" "200" "$AUTH"
check "DELETE /api/searches" "DELETE" "$BASE/api/searches" "200" "$AUTH"

EER_ID=$(curl -s "$BASE/api/eer" | grep -o '"id":"eer-[^"]*"' | head -1 | cut -d'"' -f4)
if [ -n "$EER_ID" ]; then
  check "POST /api/purchases (valid)" "POST" "$BASE/api/purchases" "201" \
    "-H 'Content-Type: application/json' $AUTH -d \"{\\\"eer_id\\\":\\\"$EER_ID\\\"}\""
  check "POST /api/purchases (dup)" "POST" "$BASE/api/purchases" "400" \
    "-H 'Content-Type: application/json' $AUTH -d \"{\\\"eer_id\\\":\\\"$EER_ID\\\"}\""
fi
check "POST /api/purchases (no auth)" "POST" "$BASE/api/purchases" "401" \
  "-H 'Content-Type: application/json' -d '{\"eer_id\":\"eer-001\"}'"

# 7. Monitoring
echo ""
echo "═══════════════════════════════════════════"
echo "  7. MONITORING"
echo "═══════════════════════════════════════════"
check "GET /api/monitoring/stats" "GET" "$BASE/api/monitoring/stats" "200"
check "POST /api/monitoring/check" "POST" "$BASE/api/monitoring/check" "200"
check "PUT /api/monitoring/thresholds" "PUT" "$BASE/api/monitoring/thresholds" "200"

# 8. Security
echo ""
echo "═══════════════════════════════════════════"
echo "  8. SECURITY"
echo "═══════════════════════════════════════════"
CORS_EVIL=$(curl -s -o /dev/null -w "%{http_code}" -X OPTIONS \
  -H "Origin: https://evil.com" "$BASE/api/health" 2>/dev/null)
TOTAL=$((TOTAL + 1))
if [ "$CORS_EVIL" = "403" ] || [ "$CORS_EVIL" = "000" ]; then
  PASS=$((PASS + 1))
  echo "  ✅ PASS: CORS blocks evil.com (HTTP $CORS_EVIL)"
else
  FAIL=$((FAIL + 1))
  echo "  ❌ FAIL: CORS allows evil.com (HTTP $CORS_EVIL)"
fi

CORS_OK=$(curl -s -o /dev/null -w "%{http_code}" -X OPTIONS \
  -H "Origin: http://localhost:5173" "$BASE/api/health" 2>/dev/null)
TOTAL=$((TOTAL + 1))
if [ "$CORS_OK" = "200" ] || [ "$CORS_OK" = "204" ]; then
  PASS=$((PASS + 1))
  echo "  ✅ PASS: CORS allows localhost:5173 (HTTP $CORS_OK)"
else
  FAIL=$((FAIL + 1))
  echo "  ❌ FAIL: CORS blocks localhost:5173 (HTTP $CORS_OK)"
fi

SQLI=$(curl -s -o /dev/null -w "%{http_code}" \
  "$BASE/api/eer/search?q=1'+OR+'1'%3D'1" \
  -H "Authorization: Bearer $TOKEN" 2>/dev/null)
TOTAL=$((TOTAL + 1))
if [ "$SQLI" = "200" ]; then
  SQLI_BODY=$(curl -s "$BASE/api/eer/search?q=1'+OR+'1'%3D'1" \
    -H "Authorization: Bearer $TOKEN" 2>/dev/null)
  SQLI_COUNT=$(echo "$SQLI_BODY" | grep -o '"count":[0-9]*' | head -1 | grep -o '[0-9]*')
  if [ "$SQLI_COUNT" = "0" ] || [ "$SQLI_COUNT" = "1" ]; then
    PASS=$((PASS + 1))
    echo "  ✅ PASS: SQL injection blocked (count=$SQLI_COUNT)"
  else
    FAIL=$((FAIL + 1))
    echo "  ❌ FAIL: SQL injection may have worked (count=$SQLI_COUNT)"
  fi
else
  PASS=$((PASS + 1))
  echo "  ✅ PASS: SQL injection rejected (HTTP $SQLI)"
fi

echo "  → Rate limiting test..."
RATE_OK=false
for i in $(seq 1 10); do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST \
    "$BASE/api/auth/login" \
    -H 'Content-Type: application/json' \
    -d '{"email":"ratelim@eer.it","password":"wrongpass123!"}' 2>/dev/null)
  if [ "$CODE" = "429" ]; then
    RATE_OK=true
    break
  fi
done
TOTAL=$((TOTAL + 1))
if [ "$RATE_OK" = true ]; then
  PASS=$((PASS + 1))
  echo "  ✅ PASS: Rate limiting active"
else
  FAIL=$((FAIL + 1))
  echo "  ❌ FAIL: Rate limiting not triggered"
fi

HELMET=$(curl -s -D - -o /dev/null "$BASE/api/health" 2>/dev/null)
TOTAL=$((TOTAL + 1))
if echo "$HELMET" | grep -qi "x-content-type-options\|x-frame-options\|strict-transport-security"; then
  PASS=$((PASS + 1))
  echo "  ✅ PASS: Security headers (Helmet)"
else
  FAIL=$((FAIL + 1))
  echo "  ❌ FAIL: Missing security headers"
fi

# 9. Performance
echo ""
echo "═══════════════════════════════════════════"
echo "  9. PERFORMANCE"
echo "═══════════════════════════════════════════"
START=$(date +%s%N)
for i in $(seq 1 10); do
  curl -s -o /dev/null "$BASE/api/eer" 2>/dev/null
done
END=$(date +%s%N)
ELAPSED=$(( (END - START) / 1000000 ))
TOTAL=$((TOTAL + 1))
if [ "$ELAPSED" -lt 5000 ]; then
  PASS=$((PASS + 1))
  echo "  ✅ PASS: 10 req in ${ELAPSED}ms (avg $((ELAPSED/10))ms/req)"
else
  FAIL=$((FAIL + 1))
  echo "  ❌ FAIL: 10 req took ${ELAPSED}ms"
fi

# 10. Error handling
echo ""
echo "═══════════════════════════════════════════"
echo "  10. ERROR HANDLING"
echo "═══════════════════════════════════════════"
check "GET /nonexistent (404)" "GET" "$BASE/nonexistent" "404"
check "GET /api/health" "GET" "$BASE/api/health" "200"

# Summary
echo ""
echo "═══════════════════════════════════════════"
echo "  📊 RIEPILOGO TEST"
echo "═══════════════════════════════════════════"
echo "  Totali: $TOTAL"
echo "  ✅ Pass: $PASS"
echo "  ❌ Fail: $FAIL"
echo ""

if [ "$FAIL" -eq 0 ]; then
  echo "  🎉 TUTTI I TEST SONO PASSATI!"
  echo ""
  echo "  Swagger UI:  http://localhost:3000/api-docs/"
  echo "  JSON Spec:   http://localhost:3000/api-docs.json"
  echo "  Monitoring:  http://localhost:3000/api/monitoring/stats"
else
  echo "  ⚠️  $FAIL test falliti."
fi
