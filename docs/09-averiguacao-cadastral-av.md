# 09 - Sistema de Averiguação Cadastral (AV)

O módulo de **Averiguação Cadastral (AV)** padroniza o registro, a triagem inicial e o encaminhamento sigiloso de casos com indícios de inconsistência cadastral no Cadastro Único (composição familiar, renda, endereço/moradia, documentação, escolaridade e vínculos entre duas famílias no mesmo endereço).

O sistema opera com **duas planilhas separadas** para garantir sigilo (a Técnica vê apenas os casos encaminhados para averiguação), **concatenação automática de PDFs e imagens via `pdf-lib`** em um único dossiê A4 e **pedido de complementação em 1 clique via WhatsApp**.

---

## 1. Identificadores no Google Drive (`cadunico.marilia.sp@gmail.com`)

| Recurso | ID Google Drive | Descrição / Acesso |
| :--- | :--- | :--- |
| **Pasta Raiz (`averiguacao`)** | `1fG7guJCmFh8TYRFiBNZmQioIsIahfhPS` | Pasta principal do módulo (**Restrita** à Triagem/Coordenação) |
| **Documento Mestre AV (Google Docs)** | `1yEskDb9H9HtUuYfEM-UwkY6oUaWwREiPLK6LuARFLRw` | Modelo executivo limpo (2 páginas, 42 tags `{{...}}`, timbre de Marília) |
| **Pasta de PDFs Gerados (`PDFs Averiguação`)** | `15_1eh-l_HPxxs_Svo62FzoZS4xyOmcxY` | PDFs finais concatenados (`AV-YYYY-NNNN - NOME.pdf`) — Técnica como **Leitor** |
| **Pasta de Uploads do Forms (`File responses`)** | `1PlTgdVuvludHCCq4tYw_zBwMbFtv_C4lNRS-cae2taQlSZClIRJtmvC14-KakQ2itNYyIplr` | Folhas Resumo, RGs e Outros Documentos enviados — Técnica como **Leitor** |
| **Google Forms (`Solicitação de Averiguação`)** | `1IPqa1RuyzZYV8hWrv_JtqUMogWY0fccnUq6B-KZoDqg` | Formulário oficial de 10 seções (coleta e-mail verificado do servidor) |
| **Planilha 1 — Triagem (`GERAL solicitação AV`)** | `1cK0wG0IBPSOvxewIaA4g9jbo2DrK4j8JrZjL8mIxbSs` | Acesso **restrito** à Triagem/Coordenação (abas `Respostas ao formulário 1`, `Triagem`, `Listas`, `Painel`) |
| **Planilha 2 — Técnica (`TECNICA - Averiguação Cadastral`)** | `1fKH1VyU-H6rZM2xGdKB4NqkwNM0iYXeKI-OaBtk04IA` | Planilha **exclusiva da Técnica** (compartilhada como **Editor**; abas `Averiguação Técnica`, `Listas`, `Painel Técnica`) |

---

## 2. Arquitetura de Sigilo e Isolamento de Acesso (LGPD)

Para cumprir o caráter de **USO INTERNO – DOCUMENTO DE CIRCULAÇÃO RESTRITA** e impedir que a Técnica visualize casos filtrados ou arquivados na triagem:

1. **Planilha 1 (`GERAL solicitação AV`)** permanece **sem compartilhamento com a Técnica**. Recebe 100% das solicitações do Google Forms na aba `Triagem`.
2. **Planilha 2 (`TECNICA - Averiguação Cadastral`)** recebe **somente** as linhas cuja `DECISÃO DA TRIAGEM` (coluna `BC`) for alterada para **`Enviar para Averiguação / Visita Técnica`**.
3. **Sem acesso cruzado:** O script da Planilha 2 (`Codigo_Tecnica.gs`) **não acessa** a Planilha 1. O retorno de status ocorre por um gatilho temporal (a cada 15 minutos) executado na conta proprietária da Planilha 1 (`sincronizarStatusDaTecnica`), preenchendo a coluna espelho `STATUS NA AVERIGUAÇÃO (ESPELHO)` (`BH`).

| Recurso | Triagem / Coordenação | Técnica | Entrevistadores |
| :--- | :---: | :---: | :---: |
| Google Forms (preenchimento) | Acesso | — | Link de resposta |
| Planilha 1 (`GERAL solicitação AV`) | **Editor** | **Sem acesso** | Sem acesso |
| Planilha 2 (`TECNICA - Averiguação Cadastral`) | **Editor** | **Editor** | Sem acesso |
| Pasta `PDFs Averiguação` e `(File responses)` | **Editor** | **Leitor** | Sem acesso |

---

## 3. Estrutura do Google Forms (10 Seções + 2ª Família + Anexos)

O formulário cobre integralmente as 9 seções do documento oficial de solicitação, com coleta automática do e-mail da conta Google logada (`Verificado`) e validação de WhatsApp (`^\(\d{2}\)\s\d{5}-\d{4}$`):

1. **Seção 1 (Capa):** Registro automático do e-mail institucional/Google do servidor.
2. **Seção 2 (1. Identificação do Solicitante):** Unidade (`Centro`, `Teotônio Vilela`, `Rosa dos Santos Modelli`), Nome, **WhatsApp / Telefone do Servidor Solicitante** e Cargo/Função.
3. **Seção 3 (2. Identificação da 1ª Família):**
   - Uploads: `Folha Resumo da 1ª Família`, `RG / Documento de Identificação`, `Outro Documento 1 (opcional)`, `Outro Documento 2 (opcional)`.
   - Dados: RUF, CPF, NIS, RL, Telefone, Endereço completo, Bairro, Região, Referência, Município/UF (padrão `Marília / SP`), Pessoas cadastradas/residentes e Data da última atualização.
   - **Ramificação automática:** Pergunta *"O caso envolve uma 2ª família / outro cadastro vinculado?"* — se **`NÃO`**, pula direto para a Seção 5; se **`SIM`**, abre a Seção 4 (`2B`).
4. **Seção 4 (2B. 2ª Família / Cadastro Vinculado — opcional):** Uploads (`Folha Resumo da 2ª Família`, `RG / Documento de Identificação (2ª Família)`, `Outro Documento 1/2 (2ª Família)`), RUF 2, CPF/NIS 2, Vínculo/Relação, Endereço/Bairro 2, Quantidade de pessoas e Observações entre os cadastros.
5. **Seções 5 a 10 (Oficiais 3 a 9):** Situação Cadastral, Programa Bolsa Família, Outros Programas Sociais, Origem e Motivação, Indícios (`7.1` Composição, `7.2` Renda, `7.3` Endereço/Moradia, `7.4` Identificação/Escolaridade), Relato Circunstanciado (Seção 8) e Orientações Prévias ao RUF/RL (Seção 9).

---

## 4. Documento Mestre Executivo e Concatenação de PDFs (`pdf-lib`)

Ao receber uma resposta, `Codigo_Averiguacao.gs` gera o protocolo sequencial (`AV-YYYY-NNNN`), preenche o Google Docs mestre e concatena automaticamente todos os anexos em **um único arquivo PDF A4**:

- **Páginas 1 e 2 (Formulário Oficial Limpo):** Layout executivo sem caixas `[ ]` vazias — exibe faixa-resumo no topo (`Protocolo`, `Data/Hora`, `Região` em destaque âmbar, `Envolve 2ª Família?` em índigo) e imprime **apenas os itens efetivamente marcados** em lista de tópicos (`• ...`), mantendo integralmente os dados das 9 seções, 2ª família e timbre oficial da Prefeitura de Marília.
- **Páginas seguintes (Anexos Concatenados):** Usa `pdf-lib@1.17.1` em tempo de execução no V8 do Apps Script para anexar, na ordem:
  1. `Folha Resumo (1ª Família)`
  2. `RG / Doc. Identificação (1ª Família)`
  3. `Outro Documento 1` e `Outro Documento 2` (1ª Família)
  4. `Folha Resumo (2ª Família)`
  5. `RG / Doc. Identificação (2ª Família)` e `Outros Documentos (2ª Família)`
- **Compatibilidade de arquivos:** Aceita **PDFs** (copia todas as páginas), **imagens JPG/PNG** (ajusta automaticamente em A4 retrato ou paisagem com faixa azul identificando o anexo e o protocolo) e documentos convertíveis do Drive.
- **Links sem erro de idioma:** Todos os links gravados nas planilhas usam `RichTextValue` (`setLinkUrl`), eliminando erros `#ERROR!` da fórmula `=HYPERLINK` em planilhas `pt-BR`.

---

## 5. Fluxo Operacional em 2 Etapas (Triagem → Técnica)

### Etapa 1 — Filtro na Planilha 1 (`Triagem`, 65 colunas `A`–`BM`)
1. Cada envio entra automaticamente com `STATUS COMPLEMENTAÇÃO = Sem Pendência` e `DECISÃO DA TRIAGEM = Aguardando Triagem`.
2. Após análise do PDF concatenado e dos sistemas, a equipe escolhe em `DECISÃO DA TRIAGEM` (`BC`):
   - `Finalizado na Triagem (Sem Visita)` — encerra o caso ali mesmo (sem ir para a Técnica), registrando o motivo na coluna `BD`.
   - `Aguardando Complementação do Solicitante` — caso falte documento ou informação.
   - `Enviar para Averiguação / Visita Técnica` — **dispara cópia automática e única** (sem duplicidade por protocolo) para a Planilha 2 (`TECNICA - Averiguação Cadastral`), carimbando `Sim (dd/MM/yyyy HH:mm)` em `BG`.
   - `Cancelado / Duplicado`.

### Etapa 2 — Execução Livre na Planilha 2 (`Averiguação Técnica`, 28 colunas `A`–`AB`)
1. Recebe somente os casos encaminhados pela Triagem com resumo completo (`Protocolo`, `Unidade`, `Solicitante + WhatsApp/E-mail`, `RUF`, `CPF/NIS`, `Endereço + Região`, `2ª Família`, `Indícios/Relato`, `LINK DO PDF` e links diretos de todos os anexos).
2. A Técnica gerencia livremente `PRIORIDADE`, `PREVISÃO / DATA VISITA`, `TENTATIVAS DE VISITA`, `ESTRATÉGIA`, `SITUAÇÃO IDENTIFICADA`, `STATUS AVERIGUAÇÃO TÉCNICA`, `TÉCNICA RESPONSÁVEL` e `PARECER / RELATÓRIO`.
3. Ao selecionar um status de conclusão (`Concluída – Regularizada`, `Concluída – Inconsistência Confirmada` ou `Não Localizado / Encerrada`), o script simples `onEdit` preenche `DATA DA CONCLUSÃO` (`U`) automaticamente e o gatilho de 15 minutos espelha o status de volta na Planilha 1.

---

## 6. Pedido Rápido de Complementação (WhatsApp 1-Clique)

Tanto na **Planilha 1 (`Averiguação Cadastral`)** quanto na **Planilha 2 (`Averiguação Técnica`)**, o operador pode cobrar documentos ou esclarecimentos do servidor solicitante em poucos segundos:

1. Clique em qualquer célula da linha do protocolo desejado.
2. Abra o menu **Pedir Mais Informação / Documento ao Solicitante** (`Modal_Complementacao.html`).
3. Marque os itens faltantes (Folha Resumo 1ª/2ª, Dados da 2ª Família, Comprovante de Endereço, RG/CPF/CNIS, Esclarecimentos), adicione detalhe ou prazo opcional e clique em **Registrar Pendência e Gerar WhatsApp**.
4. O sistema registra automaticamente o log com data/hora na planilha, altera o status para `Aguardando Complementação do Solicitante` e libera o botão verde **`Abrir WhatsApp do Solicitante (Pronto para Enviar)`** (`https://wa.me/5514...` com o texto já preenchido). O envio por e-mail permanece disponível como opção desmarcada por padrão.
5. Ao receber o retorno, use **Marcar Complementação como Recebida** no mesmo menu.

---

## 7. Menus Personalizados, Gatilhos e Manutenção

### Menu da Planilha 1 (`Averiguação Cadastral` — `Codigo_Averiguacao.gs`)
- **Pedir Mais Informação / Documento ao Solicitante:** Abre o modal de WhatsApp/E-mail.
- **Marcar Complementação como Recebida:** Registra o recebimento e retorna o caso para análise.
- **Enviar linha selecionada para Planilha da Técnica:** Aciona manualmente o envio do protocolo selecionado.
- **Sincronizar status da Planilha da Técnica agora:** Força a atualização imediata do espelho sem aguardar o ciclo de 15 minutos.
- **Gerar / Regerar PDF (com anexos juntos) da linha selecionada:** Regera o PDF concatenado de uma linha específica.
- **Gerar todos os PDFs pendentes:** Processa em lote qualquer linha sem link de PDF.
- **Reaplicar menus suspensos e cores:** Restaura todas as validações (`Listas`) e cores de status.
- **Instalar gatilhos automáticos (Formulário + Triagem + Sync):** Cria/recria os 3 gatilhos instaláveis (`aoEnviarFormulario`, `aoEditarPlanilha` e `sincronizarStatusDaTecnica` a cada 15 min).

### Menu da Planilha 2 (`Averiguação Técnica` — `Codigo_Tecnica.gs`)
- **Pedir Mais Informação / Documento ao Solicitante**
- **Marcar Complementação como Recebida**
- **Reaplicar menus suspensos e cores**
*(O preenchimento automático de `DATA DA CONCLUSÃO` usa `onEdit` simples e não exige instalação de gatilho).*

### Solução de Problemas Rápida
- **Formulário parou de gravar na aba `Triagem` ou gerar PDF:** Na Planilha 1, execute **Averiguação Cadastral → Instalar gatilhos automáticos** e autorize as permissões (`Drive`, `Docs`, `Sheets`, `UrlFetchApp` e `MailApp`).
- **Erro ao enviar caso para a Planilha da Técnica:** Verifique se `CONFIG.ID_PLANILHA_TECNICA` em `Codigo_Averiguacao.gs` confere com `1fKH1VyU-H6rZM2xGdKB4NqkwNM0iYXeKI-OaBtk04IA` e se a conta proprietária (`cadunico.marilia.sp@gmail.com`) tem acesso de Editor à Planilha 2.
- **PDF saiu sem anexos concatenados:** Confirme a autorização de `UrlFetchApp` (usada para baixar `pdf-lib`) e use **Gerar / Regerar PDF** na linha desejada.
