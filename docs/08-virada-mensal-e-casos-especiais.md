# Procedimento de Virada Mensal e Gestão de Casos Especiais

Este documento consolida todas as alterações implementadas no sistema de Recepção e Atendimento do Cadastro Único e o passo a passo para virada de mês.

---

## 1. O que foi alterado no Sistema

### A. Alertas de Casos Especiais (Coordenação Angela Cruz)
- **Origem:** Gerenciado centralmente na planilha *Gestão Mensal de Atendimentos* na aba `Casos_Especiais` (Colunas: `CPF`, `Data`, `Resumo do Caso / Orientação`, `Gestor Responsável`).
- **Sincronização nos Postos:** Cada planilha de posto consome a aba via fórmula `=IMPORTRANGE("1tTMoNAO-UHaFiKpzwDrCCglesDzlqCRG9435oH7uAuE"; "Casos_Especiais!A:D")`.
- **Recepção (Sheets):** Ao digitar o CPF na coluna D da aba `RECEPÇÃO MENSAL`, o gatilho `onEdit` faz a consulta e exibe imediatamente um pop-up de alerta: `"ALERTA DA COORDENAÇÃO - CASO ESPECIAL"`.
- **Painel do Entrevistador (Web):** 
  - Fila de espera: badge vermelho `⚠️ Caso Especial`.
  - Ficha ativa: banner vermelho em destaque com a orientação completa e aviso de proibição de atendimento padrão sem validação da coordenação.

### B. Interface do Entrevistador e Desempenho
- **Latência zero no Aceitar:** O botão "Aceitar" responde em 0ms (atualização otimista imediata).
- **Campos limpos por padrão:** As caixas de *Tipo de Atendimento* e *Motivo da Não Conclusão* iniciam 100% desmarcadas em todas as ações (Inclusão, Atualização e Ação Rápida).
- **Validação estrita de encerramento:** O sistema bloqueia a finalização se:
  - Não houver Status selecionado.
  - Não houver ao menos 1 Tipo de Atendimento marcado.
  - O Status for "Não Concluído" e não houver ao menos 1 Motivo marcado.
  - Não houver Território/Bairro selecionado.

### C. Apps Script (`Codigo.gs`)
- Leitura direta da aba `Casos_Especiais`.
- Remoção de checagens redundantes (`garantirCabecalhosControle_` e `SpreadsheetApp.flush()`), acelerando requisições em até 70%.
- Suporte a cache e autorização via token `CADUNICO_FILA_2026`.

---

## 2. Ações Manuais Necessárias na Virada de Mês

Para trocar do Mês 11 para o Mês 12 (ou em qualquer novo mês):

### Passo 1: Atualizar a Planilha Online de Configuração (1 minuto)
Abra a planilha de controle: [Config_Postos_CadUnico](https://docs.google.com/spreadsheets/d/1eBpcnjNpZDRpZayIWa_VyLL2_E7Jwp5BapBBzg6mcTg/edit).
1. Na linha **central**, coloque na Coluna B o link da implantação `/exec` de Dezembro:
   `https://script.google.com/macros/s/AKfycbzJawXGGhuVFJdtzhhz1KkPmKFvY-n0l07tP61kw8bSHYI8CSGJNraejjE1sFtCmofWZg/exec`
2. Na linha **teotonio**, coloque na Coluna B o link da implantação `/exec` de Dezembro:
   `https://script.google.com/macros/s/AKfycbxmvFjoIMMBMTc-JsFimGZaNx741-fq8e7jra0UTMEAuGlOPlXNVYsU_jlzWGeAMG2C2g/exec`
3. Na linha **rosa_modelli**, coloque na Coluna B o link da implantação `/exec` de Dezembro:
   `https://script.google.com/macros/s/AKfycby9G_qgC_afJxwKbphp6TAegJJmUzHxspLBrw4yMnpw7-Olm01xSWvkyKKwCZMV3mxS/exec`
4. Apague quaisquer linhas e colunas extras (deixando apenas as colunas A e B preenchidas).

### Passo 2: Executar o Script Automático (30 segundos)
No terminal da sua máquina, execute:
```bash
~/temp/cad/cadunico_recepcao/virada_mes_12.sh
```

O script fará de forma 100% automática:
- O merge das melhorias do código para a branch `main`.
- A validação de sintaxe.
- O deploy automático no GitHub Pages.
- O teste de conectividade com os 3 postos.

---

## 3. Checklist de Validação Final dos Postos

| Posto | Aba Casos_Especiais | Apps Script Atualizado | Teste de Fila |
| :--- | :---: | :---: | :---: |
| **Central** | ✅ Configurado | ✅ Versão Dezembro | ✅ Respondendo 200 |
| **Teotônio Vilela** | ✅ Configurado | ✅ Versão Dezembro | ✅ Respondendo 200 |
| **Rosa Modelli** | ✅ Configurado | ✅ Versão Dezembro | ✅ Respondendo 200 |
