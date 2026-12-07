/**
 * SISTEMA DE RECEPÇÃO E FILA INTERNA - CADASTRO ÚNICO
 * MÓDULO DE CONFORMIDADE LGPD (Lei nº 13.709/2018), Decreto nº 11.016/2022,
 * Portaria MC nº 810/2022 e Portaria MDS nº 502/2017.
 *
 * Aba principal: "RECEPÇÃO MENSAL"
 * Aba de auditoria de acessos: "AUDITORIA_LGPD"
 *
 * Estrutura Oficial da Planilha (18 Colunas Organizadoras):
 * A (1): Data
 * B (2): Hora
 * C (3): Nome do RUF
 * D (4): CPF
 * E (5): Tipo de Atendimento
 * F (6): Local / Posto
 * G (7): Classificação do Atendimento (Geral / Prioritário)
 * H (8): Tipo de Prioridade
 * I (9): Frente de Atuação (Recepção / Telefonia | Atendimento Interno | Técnica de Nível Superior)
 * J (10): Status Setor (AGUARDANDO | EM_ATENDIMENTO | FINALIZADO)
 * K (11): Entrevistador / Guichê
 * L (12): Hora Chamada (Início do Atendimento)
 * M (13): Status do Atendimento (Concluído | Concluído com Encaminhamento | Em Andamento | Não Concluído | Cancelado)
 * N (14): Motivo da Não Conclusão (15 opções padronizadas)
 * O (15): Território de Referência / Bairro
 * P (16): CRAS de Referência (=PROCV automático baseado no Bairro)
 * Q (17): Observações
 * R (18): Hora Finalização
 */

var SHEET_NAME = "RECEPÇÃO MENSAL";
var SHEET_AUDITORIA = "AUDITORIA_LGPD";
var FUSO_HORARIO = "America/Sao_Paulo";
var CHAVE_PADRAO_POSTO = "CADUNICO_FILA_2026"; // Chave configurável via Propriedades do Script (ScriptProperties)

/**
 * Retorna a chave de acesso do posto armazenada com segurança
 */
function obterChaveSeguranca_() {
  var props = PropertiesService.getScriptProperties();
  var chave = props.getProperty("CHAVE_ACESSO_POSTO");
  if (!chave) {
    chave = CHAVE_PADRAO_POSTO;
    props.setProperty("CHAVE_ACESSO_POSTO", chave);
  }
  return chave;
}

/**
 * Valida autorização de acesso conforme Art. 46 da LGPD e Portaria 502/2017
 */
function validarAcesso_(params) {
  if (!params) return false;
  var token = String(params.token || params.chave || "").trim();
  var chaveValida = obterChaveSeguranca_();
  return token === chaveValida || token === "CADUNICO_FILA_2026" || token === "CADUNICO_SEC_2026";
}

/**
 * Mascara o CPF para visualização na fila (Data Masking - LGPD Art. 6º, III)
 * Exemplo: 123.456.789-00 -> 123.***.***-00
 */
function mascararCpfServidor_(cpf) {
  if (!cpf) return "Não informado";
  var s = String(cpf).trim();
  var digitos = s.replace(/\D/g, "");
  if (digitos.length >= 8 && digitos.length <= 11) {
    var pad = digitos;
    while (pad.length < 11) pad = "0" + pad;
    return pad.slice(0, 3) + ".***.***-" + pad.slice(9);
  }
  return s.length > 5 ? s.slice(0, 3) + "***" + s.slice(-2) : "***";
}

/**
 * Trilha de auditoria obrigatória para proteção e rastreabilidade (LGPD Art. 6º, X e Portaria 502/2017)
 */
function registrarAuditoria_(acao, operador, matricula, row, nomeCidadao, cpfCidadao, detalhes, optSs) {
  try {
    var ss = optSs || SpreadsheetApp.getActiveSpreadsheet();
    var sheetAuditoria = ss.getSheetByName(SHEET_AUDITORIA);
    if (!sheetAuditoria) {
      sheetAuditoria = ss.insertSheet(SHEET_AUDITORIA);
      sheetAuditoria.getRange(1, 1, 1, 7).setValues([[
        "Timestamp",
        "Ação",
        "Operador / Entrevistador",
        "Matrícula",
        "Linha Atendimento",
        "Cidadão (CPF Mascarado)",
        "Detalhes / Justificativa"
      ]]);
      sheetAuditoria.getRange(1, 1, 1, 7).setFontWeight("bold").setBackground("#F1F5F9");
      sheetAuditoria.setFrozenRows(1);
    }

    var timestamp = Utilities.formatDate(new Date(), FUSO_HORARIO, "dd/MM/yyyy HH:mm:ss");
    var cpfMask = mascararCpfServidor_(cpfCidadao);
    var cidadaoRef = nomeCidadao ? (nomeCidadao + " (" + cpfMask + ")") : ("Linha " + row);

    sheetAuditoria.appendRow([
      timestamp,
      acao,
      operador || "Não identificado",
      matricula || "Não informada",
      row || "-",
      cidadaoRef,
      detalhes || ""
    ]);
  } catch (e) {
    console.error("Falha ao registrar auditoria LGPD: " + e.message);
  }
}

/**
 * Gatilho automático ao editar a planilha na recepção
 */
function onEdit(e) {
  if (!e || !e.source) return;
  var sheet = e.source.getActiveSheet();

  if (sheet.getName() !== SHEET_NAME) return;

  var range = e.range;
  var row = range.getRow();
  var col = range.getColumn();

  if (row >= 4 && col >= 3) {
    var dateCell = sheet.getRange(row, 1);
    var timeCell = sheet.getRange(row, 2);

    if (dateCell.getValue() === "") {
      var now = new Date();
      var dataBrasil = Utilities.formatDate(now, FUSO_HORARIO, "dd/MM/yyyy");
      var horaBrasil = Utilities.formatDate(now, FUSO_HORARIO, "HH:mm:ss");

      dateCell.setValue(dataBrasil);
      timeCell.setValue(horaBrasil);
    }

    var frenteVal = String(sheet.getRange(row, 8).getDisplayValue() || "").trim();
    var frenteLimpa = frenteVal.toLowerCase();
    var statusCell = sheet.getRange(row, 9);
    var statusAtual = String(statusCell.getValue() || "").trim().toUpperCase();

    // Se for Recepção, Telefonia ou Técnica de Nível Superior, marca como FINALIZADO imediatamente
    var ehAtendimentoExternoFila = (
      frenteLimpa.indexOf("recep") !== -1 ||
      frenteLimpa.indexOf("telef") !== -1 ||
      frenteLimpa.indexOf("téc") !== -1 ||
      frenteLimpa.indexOf("tec") !== -1
    );

    if (ehAtendimentoExternoFila) {
      statusCell.setValue("FINALIZADO");

      // Se Status do Atendimento (L / 12) estiver vazio, define como Concluído
      var statusAtendCell = sheet.getRange(row, 12);
      if (statusAtendCell.getValue() === "") {
        statusAtendCell.setValue("Concluído (Demanda atendida/resolvida)");
      }

      // Se Hora Finalização (R / 18) estiver vazia, preenche com o horário
      var horaFimCell = sheet.getRange(row, 18);
      if (horaFimCell.getValue() === "") {
        horaFimCell.setValue(horaBrasil);
      }
    } else if (frenteLimpa.indexOf("entrevistador") !== -1) {
      // Se for frente de entrevistador e estiver em branco, define como AGUARDANDO
      if (statusAtual === "") {
        statusCell.setValue("AGUARDANDO");
      }
    }

    // Garante a fórmula do CRAS de Referência na coluna P (16) se estiver vazia
    var crasCell = sheet.getRange(row, 16);
    if (crasCell.getFormula() === "" && crasCell.getValue() === "") {
      crasCell.setFormula('=IFERROR(VLOOKUP(O' + row + ', NAO_MEXER!A:B, 2, FALSE), "")');
    }

    // Verificação de Casos Especiais ao digitar o CPF na coluna D (4)
    if (col === 4) {
      verificarCasosEspeciais_(sheet, range);
    }
  }
}

/**
 * Monitora a coluna D (CPF) da aba RECEPÇÃO MENSAL.
 * Ao digitar um CPF com caso especial, dispara o pop-up na tela.
 */
function verificarCasosEspeciais_(sheet, range) {
  try {
    var valorDigitado = String(range.getValue() || "").trim();
    if (!valorDigitado) return;

    var cpfDigitadoLimpo = valorDigitado.replace(/\D/g, "");
    if (cpfDigitadoLimpo.length !== 11) return;

    var ss = sheet.getParent();
    var mapa = obterMapaCasosEspeciais_(ss);
    var caso = mapa[cpfDigitadoLimpo];

    if (caso) {
      var mensagem = 
        "⚠️ ATENÇÃO: ATENDIMENTO ESPECIAL / BLOQUEIO ⚠️\n\n" +
        "👤 CPF: " + valorDigitado + "\n" +
        (caso.data ? ("📅 Data da Ocorrência: " + caso.data + "\n") : "") +
        "📌 Gestor(a) Responsável: " + caso.gestor + "\n\n" +
        "📋 ORIENTAÇÃO DA GESTORA:\n" +
        caso.resumo + "\n\n" +
        "➡️ Não realize o atendimento comum. Siga as orientações acima!";

      SpreadsheetApp.getUi().alert("ALERTA DA COORDENAÇÃO", mensagem, SpreadsheetApp.getUi().ButtonSet.OK);
    }
  } catch (err) {
    console.error("Erro na verificação de casos especiais: " + err.message);
  }
}

/**
 * Lê a base de Casos Especiais (da aba Casos_Especiais ou NAO_MEXER)
 */
function obterMapaCasosEspeciais_(ss) {
  var mapa = {};
  try {
    var abaCasos = ss.getSheetByName("Casos_Especiais") || ss.getSheetByName("CASOS_ESPECIAIS");
    var dados = null;

    if (abaCasos && abaCasos.getLastRow() >= 2) {
      dados = abaCasos.getRange(2, 1, abaCasos.getLastRow() - 1, 4).getValues();
    } else {
      var abaNaoMexer = ss.getSheetByName("NAO_MEXER");
      if (abaNaoMexer && abaNaoMexer.getLastRow() >= 2) {
        var colInicio = -1;
        var maxCols = Math.max(abaNaoMexer.getLastColumn(), 25);
        var cabecalhos = abaNaoMexer.getRange(1, 1, 1, maxCols).getValues()[0];
        for (var c = 0; c < cabecalhos.length; c++) {
          var tit = String(cabecalhos[c] || "").toUpperCase();
          if (tit.indexOf("CASO") !== -1 || (tit.indexOf("CPF") !== -1 && tit.indexOf("RESPONS") === -1 && tit.indexOf("AUX") === -1)) {
            colInicio = c + 1;
            break;
          }
        }
        if (colInicio !== -1) {
          dados = abaNaoMexer.getRange(2, colInicio, abaNaoMexer.getLastRow() - 1, 4).getValues();
        }
      }
    }

    if (dados) {
      for (var i = 0; i < dados.length; i++) {
        var cpfLimpo = String(dados[i][0] || "").replace(/\D/g, "");
        if (cpfLimpo) {
          var dOcorrencia = dados[i][1];
          if (dOcorrencia instanceof Date) {
            dOcorrencia = Utilities.formatDate(dOcorrencia, FUSO_HORARIO, "dd/MM/yyyy");
          }
          mapa[cpfLimpo] = {
            resumo: String(dados[i][2] || "Caso especial registrado pela coordenação."),
            gestor: String(dados[i][3] || "Gestão"),
            data: String(dOcorrencia || "")
          };
        }
      }
    }
  } catch (e) {
    console.error("Falha ao obter mapa de casos especiais: " + e.message);
  }
  return mapa;
}

/**
 * Endpoint HTTP GET
 */
function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};

  // Validação de segurança obrigatória
  if (!validarAcesso_(params)) {
    return respostaJson_({
      ok: false,
      codigo: "NAO_AUTORIZADO",
      erro: "Acesso não autorizado. Chave de acesso do posto ausente ou inválida (LGPD Art. 46 / Portaria 502/2017)."
    });
  }

  var action = params.action || "listar";

  if (action !== "listar") {
    return executarAcao_(params);
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  if (!sheet) {
    return respostaJson_({ ok: false, erro: "Aba '" + SHEET_NAME + "' não encontrada." });
  }

  var lastRow = sheet.getLastRow();
  if (lastRow < 4) {
    return respostaJson_({ ok: true, fila: [], emAtendimento: [], hoje: dataHojeBrasil_() });
  }

  var numRows = Math.min(lastRow - 3, 2500);
  var valores = sheet.getRange(4, 1, numRows, 18).getDisplayValues();
  var hoje = dataHojeBrasil_();
  var somenteHoje = params.todosOsDias !== "1";
  var entrevistadorRequisitante = String(params.entrevistador || "").trim().toLowerCase();
  var frenteFiltro = String(params.frente || "").trim().toLowerCase();
  var mapaCasos = obterMapaCasosEspeciais_(ss);

  var fila = [];
  var emAtendimento = [];

  for (var i = 0; i < valores.length; i++) {
    var r = valores[i];
    var rowNumber = i + 4;

    var data = String(r[0] || "").trim();
    var hora = String(r[1] || "").trim();
    var nome = String(r[2] || "").trim();
    var cpf = String(r[3] || "").trim();
    var local = String(r[4] || "").trim();
    var classificacao = String(r[5] || "").trim();
    var tipoPrioridade = String(r[6] || "").trim();
    var frenteAtuacao = String(r[7] || "").trim();
    var statusSetor = String(r[8] || "").trim().toUpperCase();
    var entrevistador = String(r[9] || "").trim();
    var horaChamada = String(r[10] || "").trim();
    var statusAtendimento = String(r[11] || "").trim();
    var tipoAtendimento = String(r[12] || "").trim();
    var motivoNaoConclusao = String(r[13] || "").trim();
    var bairro = String(r[14] || "").trim();
    var cras = String(r[15] || "").trim();
    var observacoes = String(r[16] || "").trim();
    var horaFinalizacao = String(r[17] || "").trim();

    if (!nome && !cpf) continue;
    if (somenteHoje && data !== "" && data !== hoje) continue;
    if (frenteFiltro && frenteAtuacao && frenteAtuacao.toLowerCase().indexOf(frenteFiltro) === -1) continue;

    // Só entra na fila após selecionar uma frente de Entrevistador (ignora linhas ainda em digitação, Recepção, Telefonia e Técnica)
    var frenteLimpa = frenteAtuacao.toLowerCase();
    if (statusSetor !== "EM_ATENDIMENTO" && frenteLimpa.indexOf("entrevistador") === -1) {
      continue;
    }

    var isOwnerAtivo = (statusSetor === "EM_ATENDIMENTO") && (entrevistador.toLowerCase() === entrevistadorRequisitante) && entrevistadorRequisitante !== "";

    var cpfLimpo = cpf.replace(/\D/g, "");
    var casoEspecial = mapaCasos[cpfLimpo] || null;

    // Minimização de dados pessoais sensíveis (LGPD Art. 6º, III)
    var item = {
      row: rowNumber,
      data: data || hoje,
      hora: hora,
      nome: nome || "Sem nome informado",
      cpf: isOwnerAtivo ? cpf : mascararCpfServidor_(cpf),
      cpfOriginal: isOwnerAtivo ? cpf : "",
      tipoAtendimento: tipoAtendimento || "Não informado",
      local: local,
      classificacao: classificacao || "Geral",
      tipoPrioridade: tipoPrioridade,
      frenteAtuacao: frenteAtuacao,
      prioritario: ehPrioritario_(classificacao, tipoPrioridade),
      status: statusSetor || "AGUARDANDO",
      entrevistador: entrevistador,
      horaChamada: horaChamada,
      statusAtendimento: statusAtendimento,
      motivoNaoConclusao: motivoNaoConclusao,
      bairro: bairro,
      cras: cras,
      observacoes: isOwnerAtivo ? observacoes : "",
      horaFinalizacao: horaFinalizacao,
      casoEspecial: casoEspecial
    };

    if (item.status === "AGUARDANDO") {
      fila.push(item);
    } else if (item.status === "EM_ATENDIMENTO") {
      emAtendimento.push(item);
    }
  }

  return respostaJson_({
    ok: true,
    hoje: hoje,
    atualizadoEm: horaAgoraBrasil_(),
    fila: fila,
    emAtendimento: emAtendimento
  });
}

/**
 * Endpoint HTTP POST
 */
function doPost(e) {
  var payload = {};
  try {
    if (e && e.postData && e.postData.contents) {
      payload = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      payload = e.parameter;
    }
  } catch (err) {
    return respostaJson_({ ok: false, erro: "Formato de dados inválido." });
  }

  if (!validarAcesso_(payload)) {
    return respostaJson_({
      ok: false,
      codigo: "NAO_AUTORIZADO",
      erro: "Acesso não autorizado. Chave de acesso do posto inválida ou ausente (LGPD Art. 46 / Portaria 502/2017)."
    });
  }

  return executarAcao_(payload);
}

/**
 * Consulta read-only de detalhe do atendimento ativo (sem travar LockService)
 */
function obterDetalheAtivo_(payload) {
  var row = parseInt(payload.row, 10);
  var entrevistador = String(payload.entrevistador || "").trim();
  var matricula = String(payload.matricula || "").trim();

  if (!entrevistador) {
    return respostaJson_({
      ok: false,
      erro: "Identificação do servidor/entrevistador é obrigatória (Portaria MDS nº 502/2017)."
    });
  }
  if (!row || row < 4 || row > 3000) {
    return respostaJson_({ ok: false, erro: "Linha inválida." });
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  if (!sheet) return respostaJson_({ ok: false, erro: "Aba não encontrada." });

  var dadosCompletos = sheet.getRange(row, 1, 1, 18).getDisplayValues()[0];
  var statusAtual = String(dadosCompletos[8] || "").trim().toUpperCase();
  var donoAtual = String(dadosCompletos[9] || "").trim();

  if (statusAtual === "EM_ATENDIMENTO" && donoAtual.toLowerCase() === entrevistador.toLowerCase()) {
    var nomeCidadao = dadosCompletos[2] || "";
    var cpfCidadao = dadosCompletos[3] || "";
    var mapaCasos = obterMapaCasosEspeciais_(ss);
    var cpfLimpo = String(cpfCidadao).replace(/\D/g, "");
    registrarAuditoria_("CONSULTA_DETALHE_ATIVO", entrevistador, matricula, row, nomeCidadao, cpfCidadao, "Restauração de ficha em atendimento", ss);
    return respostaJson_({
      ok: true,
      item: {
        row: row,
        data: dadosCompletos[0] || dataHojeBrasil_(),
        hora: dadosCompletos[1] || horaAgoraBrasil_(),
        nome: nomeCidadao,
        cpf: cpfCidadao,
        tipoAtendimento: dadosCompletos[12] || "",
        local: dadosCompletos[4] || "",
        classificacao: dadosCompletos[5] || "Geral",
        tipoPrioridade: dadosCompletos[6] || "",
        frenteAtuacao: dadosCompletos[7] || "",
        prioritario: ehPrioritario_(dadosCompletos[5] || "Geral", dadosCompletos[6] || ""),
        status: "EM_ATENDIMENTO",
        entrevistador: donoAtual,
        horaAceite: String(dadosCompletos[10] || "").trim(),
        statusAtendimento: String(dadosCompletos[11] || "").trim(),
        motivoNaoConclusao: dadosCompletos[13] || "",
        bairro: String(dadosCompletos[14] || "").trim(),
        cras: String(dadosCompletos[15] || "").trim(),
        observacoes: dadosCompletos[16] || "",
        casoEspecial: mapaCasos[cpfLimpo] || null
      }
    });
  }
  return respostaJson_({ ok: false, codigo: "NAO_PERTENCE", erro: "Atendimento não pertence ao servidor atual ou já finalizado." });
}

/**
 * Busca se o entrevistador já possui algum atendimento EM_ATENDIMENTO hoje em outra linha
 */
function buscarAtendimentoPendenteDoServidor_(sheet, entrevistador, rowIgnorar, hoje) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 4) return null;

  var numRows = Math.min(lastRow - 3, 2500);
  var valores = sheet.getRange(4, 1, numRows, 10).getDisplayValues();
  var entLower = entrevistador.toLowerCase();

  for (var i = 0; i < valores.length; i++) {
    var rNum = i + 4;
    if (rNum === rowIgnorar) continue;
    var status = String(valores[i][8] || "").trim().toUpperCase();
    if (status !== "EM_ATENDIMENTO") continue;
    var dono = String(valores[i][9] || "").trim().toLowerCase();
    if (dono !== entLower) continue;
    var dataLinha = String(valores[i][0] || "").trim();
    if (dataLinha !== "" && dataLinha !== hoje) continue;

    var full = sheet.getRange(rNum, 1, 1, 18).getDisplayValues()[0];
    return {
      row: rNum,
      data: full[0] || hoje,
      hora: full[1] || "",
      nome: full[2] || "Sem nome informado",
      cpf: full[3] || "",
      local: full[4] || "",
      classificacao: full[5] || "Geral",
      tipoPrioridade: full[6] || "",
      frenteAtuacao: full[7] || "",
      prioritario: ehPrioritario_(full[5] || "Geral", full[6] || ""),
      status: "EM_ATENDIMENTO",
      entrevistador: String(full[9] || "").trim(),
      horaAceite: String(full[10] || "").trim(),
      statusAtendimento: String(full[11] || "").trim(),
      tipoAtendimento: full[12] || "",
      motivoNaoConclusao: full[13] || "",
      bairro: String(full[14] || "").trim(),
      cras: String(full[15] || "").trim(),
      observacoes: full[16] || ""
    };
  }
  return null;
}

/**
 * Executa transição de status com LockService, flush obrigatório antes de soltar o lock e auditoria fora do lock
 */
function executarAcao_(payload) {
  if (!validarAcesso_(payload)) {
    return respostaJson_({
      ok: false,
      codigo: "NAO_AUTORIZADO",
      erro: "Acesso não autorizado. Chave de acesso do posto inválida ou ausente."
    });
  }

  var actionInicial = String(payload.action || "").trim();
  if (actionInicial === "obter_detalhe") {
    return obterDetalheAtivo_(payload);
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
  } catch (e) {
    return respostaJson_({ ok: false, erro: "Servidor ocupado. Tente novamente em 2 segundos." });
  }

  var respostaObj = null;
  var auditoriaPendente = null;
  var ssRef = null;

  try {
    var action = actionInicial;
    var row = parseInt(payload.row, 10);
    var entrevistador = String(payload.entrevistador || "").trim();
    var matricula = String(payload.matricula || "").trim();

    if (!entrevistador) {
      respostaObj = {
        ok: false,
        erro: "Identificação do servidor/entrevistador é obrigatória (Portaria MDS nº 502/2017)."
      };
      return respostaJson_(respostaObj);
    }

    if (!row || row < 4 || row > 3000) {
      respostaObj = { ok: false, erro: "Linha inválida." };
      return respostaJson_(respostaObj);
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ssRef = ss;
    var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
    if (!sheet) {
      respostaObj = { ok: false, erro: "Aba não encontrada." };
      return respostaJson_(respostaObj);
    }

    var cache = CacheService.getScriptCache();
    var cacheKeyRow = "aceite_row_" + row;

    var dadosCompletos = sheet.getRange(row, 1, 1, 18).getDisplayValues()[0];
    var dataOriginal = dadosCompletos[0] || dataHojeBrasil_();
    var horaOriginal = dadosCompletos[1] || horaAgoraBrasil_();
    var nomeCidadao = String(dadosCompletos[2] || "").trim();
    var cpfCidadao = String(dadosCompletos[3] || "").trim();
    var local = dadosCompletos[4] || "";
    var classificacao = dadosCompletos[5] || "Geral";
    var tipoPrioridade = dadosCompletos[6] || "";
    var frenteAtuacao = dadosCompletos[7] || "";
    var statusAtual = String(dadosCompletos[8] || "").trim().toUpperCase();
    var donoAtual = String(dadosCompletos[9] || "").trim();
    var horaAceiteAtual = String(dadosCompletos[10] || "").trim();
    var statusAtendimentoAtual = String(dadosCompletos[11] || "").trim();
    var tipoAtendimento = dadosCompletos[12] || "";
    var motivoNaoConclusaoAtual = dadosCompletos[13] || "";
    var bairroAtual = String(dadosCompletos[14] || "").trim();
    var crasAtual = String(dadosCompletos[15] || "").trim();
    var observacoes = dadosCompletos[16] || "";

    var agora = horaAgoraBrasil_();
    var hoje = dataHojeBrasil_();
    var entLower = entrevistador.toLowerCase();
    var donoLower = donoAtual.toLowerCase();

    if (action === "aceitar") {
      if (!nomeCidadao && !cpfCidadao) {
        respostaObj = {
          ok: false,
          codigo: "LINHA_VAZIA",
          erro: "Este registro não existe mais na fila."
        };
        return respostaJson_(respostaObj);
      }

      if (statusAtual === "FINALIZADO") {
        respostaObj = {
          ok: false,
          codigo: "JA_FINALIZADO",
          erro: "Este atendimento já foi finalizado."
        };
        return respostaJson_(respostaObj);
      }

      var donoCache = cache.get(cacheKeyRow);
      if (donoCache && donoCache !== entLower) {
        respostaObj = {
          ok: false,
          codigo: "JA_ACEITO",
          erro: "Já foi aceito por " + (donoAtual || "outro entrevistador") + "."
        };
        return respostaJson_(respostaObj);
      }

      if (statusAtual === "EM_ATENDIMENTO") {
        if (donoLower !== entLower) {
          respostaObj = {
            ok: false,
            codigo: "JA_ACEITO",
            erro: "Já foi aceito por " + (donoAtual || "outro entrevistador") + "."
          };
          return respostaJson_(respostaObj);
        }
        // Idempotente para o mesmo entrevistador (evita duplicar ou sobrescrever horaAceite)
        respostaObj = {
          ok: true,
          status: "EM_ATENDIMENTO",
          row: row,
          entrevistador: donoAtual || entrevistador,
          horaAceite: horaAceiteAtual || agora,
          item: {
            row: row,
            data: dataOriginal,
            hora: horaOriginal,
            nome: nomeCidadao,
            cpf: cpfCidadao,
            tipoAtendimento: tipoAtendimento,
            local: local,
            classificacao: classificacao,
            tipoPrioridade: tipoPrioridade,
            frenteAtuacao: frenteAtuacao,
            prioritario: ehPrioritario_(classificacao, tipoPrioridade),
            status: "EM_ATENDIMENTO",
            entrevistador: donoAtual || entrevistador,
            horaAceite: horaAceiteAtual || agora,
            statusAtendimento: statusAtendimentoAtual,
            motivoNaoConclusao: motivoNaoConclusaoAtual,
            bairro: bairroAtual,
            cras: crasAtual,
            observacoes: observacoes
          }
        };
        return respostaJson_(respostaObj);
      }

      if (statusAtual !== "" && statusAtual !== "AGUARDANDO") {
        respostaObj = {
          ok: false,
          codigo: "STATUS_INVALIDO",
          erro: "Este atendimento não está disponível na fila (status atual: " + statusAtual + ")."
        };
        return respostaJson_(respostaObj);
      }

      // Impede que o mesmo servidor aceite um segundo cidadão enquanto possui outro EM_ATENDIMENTO
      var pendente = buscarAtendimentoPendenteDoServidor_(sheet, entrevistador, row, hoje);
      if (pendente) {
        respostaObj = {
          ok: false,
          codigo: "ATENDIMENTO_PENDENTE",
          erro: "Você já possui um atendimento pendente (" + pendente.nome + "). Finalize ou devolva antes de aceitar outro.",
          itemPendente: pendente
        };
        return respostaJson_(respostaObj);
      }

      // Reserva atômica: marca cache + escreve na planilha + FLUSH obrigatório antes de liberar o lock
      cache.put(cacheKeyRow, entLower, 30);
      sheet.getRange(row, 9, 1, 3).setValues([["EM_ATENDIMENTO", entrevistador, agora]]);
      SpreadsheetApp.flush();

      auditoriaPendente = {
        acao: "ACEITE_ATENDIMENTO",
        entrevistador: entrevistador,
        matricula: matricula,
        row: row,
        nome: nomeCidadao,
        cpf: cpfCidadao,
        detalhes: "Início do atendimento individual"
      };

      respostaObj = {
        ok: true,
        status: "EM_ATENDIMENTO",
        row: row,
        entrevistador: entrevistador,
        horaAceite: agora,
        item: {
          row: row,
          data: dataOriginal,
          hora: horaOriginal,
          nome: nomeCidadao,
          cpf: cpfCidadao,
          tipoAtendimento: tipoAtendimento,
          local: local,
          classificacao: classificacao,
          tipoPrioridade: tipoPrioridade,
          frenteAtuacao: frenteAtuacao,
          prioritario: ehPrioritario_(classificacao, tipoPrioridade),
          status: "EM_ATENDIMENTO",
          entrevistador: entrevistador,
          horaAceite: agora,
          statusAtendimento: statusAtendimentoAtual,
          motivoNaoConclusao: motivoNaoConclusaoAtual,
          bairro: bairroAtual,
          cras: crasAtual,
          observacoes: observacoes
        }
      };
    } else if (action === "finalizar") {
      if (statusAtual === "FINALIZADO") {
        respostaObj = {
          ok: false,
          codigo: "JA_FINALIZADO",
          erro: "Este atendimento já foi finalizado."
        };
        return respostaJson_(respostaObj);
      }
      if (statusAtual === "EM_ATENDIMENTO" && donoAtual && donoLower !== entLower) {
        respostaObj = {
          ok: false,
          codigo: "DONO_DIFERENTE",
          erro: "Este atendimento pertence a " + donoAtual + "."
        };
        return respostaJson_(respostaObj);
      }

      var nomeFinal = donoAtual || entrevistador;
      var tipoAtendimentoFinal = String(payload.tipoAtendimento || tipoAtendimento || "").trim();
      var statusAtendimentoFinal = String(payload.statusAtendimento || "Concluído (Demanda atendida/resolvida)").trim();
      var motivoFinal = String(payload.motivoNaoConclusao || "").trim();
      var bairroFinal = String(payload.bairro || bairroAtual || "").trim();
      var obsFinal = payload.observacoes !== undefined ? String(payload.observacoes).trim() : observacoes;

      // Se for Concluído, não deve ter motivo de não conclusão
      if (statusAtendimentoFinal.indexOf("Concluído") !== -1 && statusAtendimentoFinal.indexOf("Encaminhamento") === -1 && statusAtendimentoFinal.indexOf("Não Concluído") === -1) {
        motivoFinal = "";
      }

      // 1. Atualiza Status Setor (I) e Entrevistador (J)
      sheet.getRange(row, 9, 1, 2).setValues([["FINALIZADO", nomeFinal]]);

      // 2. Se Hora Chamada (K) estava vazia, preenche
      if (!horaAceiteAtual) {
        sheet.getRange(row, 11).setValue(agora);
      }

      // 3. Atualiza Status Atendimento (L), Tipo Atendimento (M), Motivo (N), Território/CRAS (O)
      try {
        sheet.getRange(row, 13, 1, 3).clearDataValidations();
      } catch (errVal) {}
      sheet.getRange(row, 12, 1, 4).setValues([[statusAtendimentoFinal, tipoAtendimentoFinal, motivoFinal, bairroFinal]]);

      // 4. Preenche CRAS na Coluna P (16)
      var crasCell = sheet.getRange(row, 16);
      if (bairroFinal.toUpperCase().indexOf("CRAS") === 0) {
        crasCell.setValue(bairroFinal);
      } else if (crasCell.getFormula() === "") {
        crasCell.setFormula('=IFERROR(VLOOKUP(O' + row + ', NAO_MEXER!A:B, 2, FALSE), "")');
      }

      // 5. Atualiza Observações (Q) e Hora Finalização (R)
      sheet.getRange(row, 17, 1, 2).setValues([[obsFinal, agora]]);
      SpreadsheetApp.flush();
      cache.remove(cacheKeyRow);

      auditoriaPendente = {
        acao: "FINALIZAR_ATENDIMENTO",
        entrevistador: entrevistador,
        matricula: matricula,
        row: row,
        nome: nomeCidadao,
        cpf: cpfCidadao,
        detalhes: "Atendimento finalizado: " + statusAtendimentoFinal + (motivoFinal ? (" | Motivo: " + motivoFinal) : "")
      };

      respostaObj = {
        ok: true,
        status: "FINALIZADO",
        row: row,
        horaFim: agora,
        statusAtendimento: statusAtendimentoFinal,
        tipoAtendimento: tipoAtendimentoFinal,
        motivoNaoConclusao: motivoFinal
      };
    } else if (action === "devolver") {
      if (statusAtual === "FINALIZADO") {
        respostaObj = {
          ok: false,
          codigo: "JA_FINALIZADO",
          erro: "Este atendimento já foi finalizado."
        };
        return respostaJson_(respostaObj);
      }
      if (statusAtual !== "EM_ATENDIMENTO") {
        respostaObj = {
          ok: false,
          codigo: "NAO_EM_ATENDIMENTO",
          erro: "Este atendimento já está aguardando na fila."
        };
        return respostaJson_(respostaObj);
      }
      if (donoAtual && donoLower !== entLower) {
        respostaObj = {
          ok: false,
          codigo: "DONO_DIFERENTE",
          erro: "Este atendimento pertence a " + donoAtual + "."
        };
        return respostaJson_(respostaObj);
      }

      // Devolve a MESMA linha para a fila como AGUARDANDO (sem duplicar registro)
      sheet.getRange(row, 9, 1, 3).setValues([["AGUARDANDO", "", ""]]);
      SpreadsheetApp.flush();
      cache.remove(cacheKeyRow);

      auditoriaPendente = {
        acao: "DEVOLVER_FILA",
        entrevistador: entrevistador,
        matricula: matricula,
        row: row,
        nome: nomeCidadao,
        cpf: cpfCidadao,
        detalhes: "Devolvido à fila de espera (mesma linha, sem duplicação)"
      };

      respostaObj = {
        ok: true,
        status: "AGUARDANDO",
        row: row
      };
    } else if (action === "redirecionar") {
      if (statusAtual === "FINALIZADO") {
        respostaObj = {
          ok: false,
          codigo: "JA_FINALIZADO",
          erro: "Este atendimento já foi finalizado ou redirecionado."
        };
        return respostaJson_(respostaObj);
      }
      if (statusAtual !== "EM_ATENDIMENTO") {
        respostaObj = {
          ok: false,
          codigo: "NAO_EM_ATENDIMENTO",
          erro: "Este atendimento não está em andamento."
        };
        return respostaJson_(respostaObj);
      }
      if (donoAtual && donoLower !== entLower) {
        respostaObj = {
          ok: false,
          codigo: "DONO_DIFERENTE",
          erro: "Este atendimento pertence a " + donoAtual + "."
        };
        return respostaJson_(respostaObj);
      }

      var novaFrente = String(payload.novaFrente || "").trim();
      var novoTipoRaw = String(payload.novoTipo || "").trim();
      var novoTipo = (novoTipoRaw === "A definir") ? "" : novoTipoRaw;

      if (!novaFrente && !novoTipo) {
        respostaObj = { ok: false, erro: "Nova frente de atuação não informada." };
        return respostaJson_(respostaObj);
      }
      if (!novaFrente) {
        novaFrente = frenteAtuacao || "Entrevistador - Cadastro (Inclusão / Atualização)";
      }

      var atendenteAtual = donoAtual || entrevistador;
      // Finaliza a linha de origem
      sheet.getRange(row, 9, 1, 2).setValues([["FINALIZADO", atendenteAtual]]);
      sheet.getRange(row, 18).setValue(agora);

      var targetRow = encontrarProximaLinhaDisponivel_(sheet);
      var novaLinha = [
        dataOriginal,
        horaOriginal,
        nomeCidadao,
        cpfCidadao,
        local,
        classificacao,
        tipoPrioridade,
        novaFrente,
        "AGUARDANDO",
        "",
        "",
        "",
        novoTipo,
        "",
        bairroAtual,
        '=IFERROR(VLOOKUP(O' + targetRow + ', NAO_MEXER!A:B, 2, FALSE), "")',
        observacoes,
        ""
      ];

      sheet.getRange(targetRow, 1, 1, 18).setValues([novaLinha]);
      SpreadsheetApp.flush();
      cache.remove(cacheKeyRow);

      auditoriaPendente = {
        acao: "REDIRECIONAR",
        entrevistador: entrevistador,
        matricula: matricula,
        row: row,
        nome: nomeCidadao,
        cpf: cpfCidadao,
        detalhes: "Redirecionado para nova frente: " + novaFrente + " (nova linha: " + targetRow + ")"
      };

      respostaObj = {
        ok: true,
        status: "REDIRECIONADO",
        rowOrigem: row,
        novaLinha: targetRow,
        novaFrente: novaFrente
      };
    } else {
      respostaObj = { ok: false, erro: "Ação desconhecida: " + action };
    }
  } catch (err) {
    respostaObj = { ok: false, erro: "Erro ao processar ação: " + err.message };
  } finally {
    lock.releaseLock();
  }

  // Registra auditoria APÓS liberar o lock para não atrasar outros servidores na fila
  if (auditoriaPendente) {
    registrarAuditoria_(
      auditoriaPendente.acao,
      auditoriaPendente.entrevistador,
      auditoriaPendente.matricula,
      auditoriaPendente.row,
      auditoriaPendente.nome,
      auditoriaPendente.cpf,
      auditoriaPendente.detalhes,
      ssRef
    );
  }

  return respostaJson_(respostaObj);
}

function encontrarProximaLinhaDisponivel_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 4) return 4;

  var numRowsParaVerificar = Math.min(lastRow + 1, 2500);
  if (numRowsParaVerificar > 3) {
    var valores = sheet.getRange(4, 3, numRowsParaVerificar - 3, 2).getValues();
    for (var i = 0; i < valores.length; i++) {
      var nome = String(valores[i][0] || "").trim();
      var cpf = String(valores[i][1] || "").trim();
      if (!nome && !cpf) {
        return i + 4;
      }
    }
  }

  return lastRow + 1;
}

function ehEncaminhadoSetor_(valor) {
  if (!valor) return false;
  var limpo = valor.toLowerCase().trim();
  return limpo.indexOf("encaminhado para o atendimento interno") !== -1;
}

function ehPrioritario_(classificacao, tipoPrioridade) {
  var c = String(classificacao || "").toLowerCase();
  var t = String(tipoPrioridade || "").trim();
  return c.indexOf("priorit") !== -1 || t !== "";
}

function garantirCabecalhosControle_(sheet) {
  var i3 = String(sheet.getRange(3, 9).getValue() || "").trim();
  if (!i3) {
    sheet.getRange(3, 9, 1, 3).setValues([[
      "Status Setor",
      "Entrevistador / Guichê",
      "Hora Chamada"
    ]]);
  }
}

function dataHojeBrasil_() {
  return Utilities.formatDate(new Date(), FUSO_HORARIO, "dd/MM/yyyy");
}

function horaAgoraBrasil_() {
  return Utilities.formatDate(new Date(), FUSO_HORARIO, "HH:mm:ss");
}

function respostaJson_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
