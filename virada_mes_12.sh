#!/usr/bin/env bash
# ==============================================================================
# SCRIPT DE VIRADA OPERACIONAL — MÊS 12 (DEZEMBRO/2026)
# Cadastro Único — Recepção & Atendimento
# ==============================================================================
set -e

DIR_PROJETO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR_PROJETO"

echo "================================================================="
echo "   VIRADA OPERACIONAL — ATIVAÇÃO DO MÊS 12 (DEZEMBRO/2026)"
echo "================================================================="
echo ""
echo "📋 LEMBRETE DAS AÇÕES MANUAIS NA PLANILHA ONLINE:"
echo "   Planilha: https://docs.google.com/spreadsheets/d/1eBpcnjNpZDRpZayIWa_VyLL2_E7Jwp5BapBBzg6mcTg/edit"
echo "   1. Linha 'central'      -> Coluna B: https://script.google.com/macros/s/AKfycbzJawXGGhuVFJdtzhhz1KkPmKFvY-n0l07tP61kw8bSHYI8CSGJNraejjE1sFtCmofWZg/exec"
echo "   2. Linha 'teotonio'     -> Coluna B: https://script.google.com/macros/s/AKfycbxmvFjoIMMBMTc-JsFimGZaNx741-fq8e7jra0UTMEAuGlOPlXNVYsU_jlzWGeAMG2C2g/exec"
echo "   3. Linha 'rosa_modelli' -> Coluna B: https://script.google.com/macros/s/AKfycby9G_qgC_afJxwKbphp6TAegJJmUzHxspLBrw4yMnpw7-Olm01xSWvkyKKwCZMV3mxS/exec"
echo "   4. Deixar apenas essas 3 linhas preenchidas (apague linhas extras abaixo)."
echo ""
read -p "Você já atualizou a planilha online com os 3 links acima? (s/N): " CONFIRMA
if [[ "$CONFIRMA" != "s" && "$CONFIRMA" != "S" ]]; then
  echo ""
  echo "⏸️ Operação cancelada. Atualize a planilha online primeiro e execute novamente este script."
  exit 0
fi
echo ""

# 1. Validar branch feature
if ! git rev-parse --verify feature/mes-12-dezembro >/dev/null 2>&1; then
  echo "❌ ERRO: Branch 'feature/mes-12-dezembro' não encontrada."
  exit 1
fi

echo "1/4. Mesclando as melhorias do Mês 12 para a branch main..."
git checkout main
git merge feature/mes-12-dezembro -m "feat: ativacao oficial do mes 12 (dezembro/2026) com suporte a casos especiais e otimizacoes de fila"

echo ""
echo "2/4. Testando sintaxe do JavaScript no index.html..."
node -e '
const fs = require("fs");
const html = fs.readFileSync("index.html", "utf8");
const match = html.match(/<script[\s\S]*?>([\s\S]*?)<\/script>/i);
if (!match) throw new Error("Tag script não encontrada");
new Function(match[1]);
console.log("   -> Sintaxe do index.html 100% OK!");
'

echo ""
echo "3/4. Publicando no repositório GitHub e disparando Deploy Pages..."
git push origin main

echo ""
echo "4/4. Testando endpoints remotos dos 3 postos..."
python3 -c "
import urllib.request, json

urls = {
    'central': 'https://script.google.com/macros/s/AKfycbzJawXGGhuVFJdtzhhz1KkPmKFvY-n0l07tP61kw8bSHYI8CSGJNraejjE1sFtCmofWZg/exec',
    'teotonio': 'https://script.google.com/macros/s/AKfycbxmvFjoIMMBMTc-JsFimGZaNx741-fq8e7jra0UTMEAuGlOPlXNVYsU_jlzWGeAMG2C2g/exec',
    'rosa_modelli': 'https://script.google.com/macros/s/AKfycby9G_qgC_afJxwKbphp6TAegJJmUzHxspLBrw4yMnpw7-Olm01xSWvkyKKwCZMV3mxS/exec'
}

for posto, url in urls.items():
    try:
        req = urllib.request.urlopen(url + '?action=listar&token=CADUNICO_FILA_2026', timeout=8)
        data = json.loads(req.read().decode())
        print(f'   -> {posto.upper()}: OK (fila conectada, {len(data.get(\"fila\", []))} aguardando)')
    except Exception as e:
        print(f'   -> {posto.upper()}: ALERTA ({e})')
"

echo ""
echo "================================================================="
echo "✅ VIRADA AUTOMÁTICA CONCLUÍDA COM SUCESSO!"
echo "Painel atualizado em: https://viniciusulpicio.github.io/cadunico_recepcao/"
echo "================================================================="
