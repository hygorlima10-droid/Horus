# Injeta cliente/pergunte.js e os demais módulos dentro de cliente/index.fonte.html (entre marcadores; é o arquivo legível, onde se edita) e depois gera public/index.html minificado (cliente/minificar.mjs) e liga os ganchos. Pode rodar de novo sem duplicar.
import re
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'  # raiz do projeto, onde quer que ele esteja
s = open(R + 'cliente/index.fonte.html', encoding='utf-8').read()
mod = open(R + 'cliente/pergunte.js', encoding='utf-8').read()
bloco = '/*PA-INICIO*/\n' + mod + '\n/*PA-FIM*/\n'
if '/*PA-INICIO*/' in s:
    s = re.sub(r'/\*PA-INICIO\*/.*?/\*PA-FIM\*/\n', lambda m: bloco, s, flags=re.S)
else:
    assert s.count('function obraAbrirGasto(id, pagarId){') == 1
    s = s.replace('function obraAbrirGasto(id, pagarId){', bloco + 'function obraAbrirGasto(id, pagarId){')
nt = open(R + 'cliente/notificacoes.js', encoding='utf-8').read()
bloco_nt = '/*NT-INICIO*/\n' + nt + '\n/*NT-FIM*/\n'
if '/*NT-INICIO*/' in s:
    s = re.sub(r'/\*NT-INICIO\*/.*?/\*NT-FIM\*/\n', lambda m: bloco_nt, s, flags=re.S)
else:
    assert s.count('/*PA-FIM*/\n') == 1
    s = s.replace('/*PA-FIM*/\n', '/*PA-FIM*/\n' + bloco_nt)
ob = open(R + 'cliente/obra7.js', encoding='utf-8').read()
bloco_ob = '/*OB7-INICIO*/\n' + ob + '\n/*OB7-FIM*/\n'
if '/*OB7-INICIO*/' in s:
    s = re.sub(r'/\*OB7-INICIO\*/.*?/\*OB7-FIM\*/\n', lambda m: bloco_ob, s, flags=re.S)
else:
    assert s.count('/*NT-FIM*/\n') == 1
    s = s.replace('/*NT-FIM*/\n', '/*NT-FIM*/\n' + bloco_ob)
ct = open(R + 'cliente/categorias.js', encoding='utf-8').read()
bloco_ct = '/*CT-INICIO*/\n' + ct + '\n/*CT-FIM*/\n'
if '/*CT-INICIO*/' in s:
    s = re.sub(r'/\*CT-INICIO\*/.*?/\*CT-FIM\*/\n', lambda m: bloco_ct, s, flags=re.S)
else:
    assert s.count('/*OB7-FIM*/\n') == 1
    s = s.replace('/*OB7-FIM*/\n', '/*OB7-FIM*/\n' + bloco_ct)
pb = open(R + 'cliente/publicacoes.js', encoding='utf-8').read()
bloco_pb = '/*PB-INICIO*/\n' + pb + '\n/*PB-FIM*/\n'
if '/*PB-INICIO*/' in s:
    s = re.sub(r'/\*PB-INICIO\*/.*?/\*PB-FIM\*/\n', lambda m: bloco_pb, s, flags=re.S)
else:
    assert s.count('/*CT-FIM*/\n') == 1
    s = s.replace('/*CT-FIM*/\n', '/*CT-FIM*/\n' + bloco_pb)
ag = open(R + 'cliente/agenda.js', encoding='utf-8').read()
bloco_ag = '/*AG-INICIO*/\n' + ag + '\n/*AG-FIM*/\n'
if '/*AG-INICIO*/' in s:
    s = re.sub(r'/\*AG-INICIO\*/.*?/\*AG-FIM\*/\n', lambda m: bloco_ag, s, flags=re.S)
else:
    assert s.count('/*PB-FIM*/\n') == 1
    s = s.replace('/*PB-FIM*/\n', '/*PB-FIM*/\n' + bloco_ag)
pr = open(R + 'cliente/processos.js', encoding='utf-8').read()
bloco_pr = '/*PR-INICIO*/\n' + pr + '\n/*PR-FIM*/\n'
if '/*PR-INICIO*/' in s:
    s = re.sub(r'/\*PR-INICIO\*/.*?/\*PR-FIM\*/\n', lambda m: bloco_pr, s, flags=re.S)
else:
    assert s.count('/*AG-FIM*/\n') == 1
    s = s.replace('/*AG-FIM*/\n', '/*AG-FIM*/\n' + bloco_pr)
rl = open(R + 'cliente/relatorios.js', encoding='utf-8').read()
bloco_rl = '/*RL-INICIO*/\n' + rl + '\n/*RL-FIM*/\n'
if '/*RL-INICIO*/' in s:
    s = re.sub(r'/\*RL-INICIO\*/.*?/\*RL-FIM\*/\n', lambda m: bloco_rl, s, flags=re.S)
else:
    assert s.count('/*PR-FIM*/\n') == 1
    s = s.replace('/*PR-FIM*/\n', '/*PR-FIM*/\n' + bloco_rl)
an = open(R + 'cliente/analises.js', encoding='utf-8').read()
bloco_an = '/*AN-INICIO*/\n' + an + '\n/*AN-FIM*/\n'
if '/*AN-INICIO*/' in s:
    s = re.sub(r'/\*AN-INICIO\*/.*?/\*AN-FIM\*/\n', lambda m: bloco_an, s, flags=re.S)
else:
    assert s.count('/*RL-FIM*/\n') == 1
    s = s.replace('/*RL-FIM*/\n', '/*RL-FIM*/\n' + bloco_an)
pcs = open(R + 'src/pecas.js', encoding='utf-8').read().replace('export var ', 'var ').replace('export function ', 'function ')
bloco_pc = '/*PC-INICIO*/\n' + pcs + '\n/*PC-FIM*/\n'
if '/*PC-INICIO*/' in s:
    s = re.sub(r'/\*PC-INICIO\*/.*?/\*PC-FIM\*/\n', lambda m: bloco_pc, s, flags=re.S)
else:
    assert s.count('/*RL-FIM*/\n') == 1
    s = s.replace('/*RL-FIM*/\n', '/*RL-FIM*/\n' + bloco_pc)
imp = open(R + 'cliente/importacao.js', encoding='utf-8').read()
bloco_im = '/*IM-INICIO*/\n' + imp + '\n/*IM-FIM*/\n'
if '/*IM-INICIO*/' in s:
    s = re.sub(r'/\*IM-INICIO\*/.*?/\*IM-FIM\*/\n', lambda m: bloco_im, s, flags=re.S)
else:
    assert s.count('/*PC-FIM*/\n') == 1
    s = s.replace('/*PC-FIM*/\n', '/*PC-FIM*/\n' + bloco_im)
bk = open(R + 'cliente/backup.js', encoding='utf-8').read()
bloco_bk = '/*BK-INICIO*/\n' + bk + '\n/*BK-FIM*/\n'
if '/*BK-INICIO*/' in s:
    s = re.sub(r'/\*BK-INICIO\*/.*?/\*BK-FIM\*/\n', lambda m: bloco_bk, s, flags=re.S)
else:
    assert s.count('/*IM-FIM*/\n') == 1
    s = s.replace('/*IM-FIM*/\n', '/*IM-FIM*/\n' + bloco_bk)
cf = open(R + 'cliente/configuracoes.js', encoding='utf-8').read()
bloco_cf = '/*CF-INICIO*/\n' + cf + '\n/*CF-FIM*/\n'
if '/*CF-INICIO*/' in s:
    s = re.sub(r'/\*CF-INICIO\*/.*?/\*CF-FIM\*/\n', lambda m: bloco_cf, s, flags=re.S)
else:
    assert s.count('/*BK-FIM*/\n') == 1
    s = s.replace('/*BK-FIM*/\n', '/*BK-FIM*/\n' + bloco_cf)
sg = open(R + 'cliente/seguranca.js', encoding='utf-8').read()
bloco_sg = '/*SG-INICIO*/\n' + sg + '\n/*SG-FIM*/\n'
if '/*SG-INICIO*/' in s:
    s = re.sub(r'/\*SG-INICIO\*/.*?/\*SG-FIM\*/\n', lambda m: bloco_sg, s, flags=re.S)
else:
    assert s.count('/*CF-FIM*/\n') == 1
    s = s.replace('/*CF-FIM*/\n', '/*CF-FIM*/\n' + bloco_sg)
us = open(R + 'cliente/usuarios.js', encoding='utf-8').read()
bloco_us = '/*US-INICIO*/\n' + us + '\n/*US-FIM*/\n'
if '/*US-INICIO*/' in s:
    s = re.sub(r'/\*US-INICIO\*/.*?/\*US-FIM\*/\n', lambda m: bloco_us, s, flags=re.S)
else:
    assert s.count('/*SG-FIM*/\n') == 1
    s = s.replace('/*SG-FIM*/\n', '/*SG-FIM*/\n' + bloco_us)
es = open(R + 'cliente/responsaveis.js', encoding='utf-8').read()
es = es + '\n' + open(R + 'cliente/pendencias.js', encoding='utf-8').read()
es = es + '\n' + open(R + 'cliente/fichas.js', encoding='utf-8').read()
es = es + '\n' + open(R + 'cliente/duplicidade.js', encoding='utf-8').read()   # aviso de tarefa/prazo parecido já existente
es = es + '\n' + open(R + 'cliente/delegadas.js', encoding='utf-8').read()
es = es + '\n' + open(R + 'cliente/quadros.js', encoding='utf-8').read()
es = es + '\n' + open(R + 'cliente/peticoes.js', encoding='utf-8').read()
es = es + '\n' + open(R + 'cliente/familiar.js', encoding='utf-8').read()   # conta do familiar (Minha conta: exportar os dados)
es = es + '\n' + open(R + 'cliente/familiar-fin.js', encoding='utf-8').read()   # finanças do familiar (só PF: divisão do salário, menu e sub-abas)
es = es + '\n' + open(R + 'cliente/leitor-geral.js', encoding='utf-8').read()   # leitor geral de documentos (boleto, Pix, extrato PDF de qualquer banco)
es = es + '\n' + open(R + 'cliente/documentos.js', encoding='utf-8').read()   # "Enviar documentos": boleto, Pix copia e cola e comprovante
es = es + '\n' + open(R + 'cliente/contracheque.js', encoding='utf-8').read()   # contracheque de servidor (familiar com Finanças)
es = es + '\n' + open(R + 'cliente/fatura.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/terceiros.js', encoding='utf-8').read()   # fatura do cartão (CSV/PDF): aba Cartão de crédito em Extratos
es = es + '\n' + open(R + 'cliente/despesas.js', encoding='utf-8').read()   # sub-aba Despesas (lançamento de despesas + conta e cartão)
es = es + '\n' + open(R + 'cliente/entradas.js', encoding='utf-8').read()   # sub-aba Entradas (receitas à mão, honorários cadastrados e transferências PJ/PF)
es = es + '\n' + open(R + 'cliente/notas-fiscais.js', encoding='utf-8').read()   # notas fiscais (NFS-e), fase 1: só o proprietário
es = es + '\n' + open(R + 'cliente/familiar-inicio.js', encoding='utf-8').read()   # Início do familiar: saudação e central de atenção
es = es + '\n' + open(R + 'cliente/atalho.js', encoding='utf-8').read()   # Configurações › Atalho do iPhone (código e caixa de entrada por pessoa)
es = es + '\n' + open(R + 'cliente/peticoes-leitor.js', encoding='utf-8').read()   # leitor do texto da petição e comentários no trecho (nível 2)   # petição para correção/revisão (R2): precisa vir depois de quadros.js e delegadas.js
es = es + '\n' + open(R + 'cliente/catalogo.js', encoding='utf-8').read()   # catálogo único de categorias de despesa (precisa vir depois de todos os módulos acima: no fim ele refaz a lista)
bloco_es = '/*ES-INICIO*/\n' + es + '\n/*ES-FIM*/\n'
if '/*ES-INICIO*/' in s:
    s = re.sub(r'/\*ES-INICIO\*/.*?/\*ES-FIM\*/\n', lambda m: bloco_es, s, flags=re.S)
else:
    assert s.count('/*US-FIM*/\n') == 1
    s = s.replace('/*US-FIM*/\n', '/*US-FIM*/\n' + bloco_es)
lg = open(R + 'cliente/ligacoes.js', encoding='utf-8').read()
bloco_lg = '/*LG-INICIO*/\n' + lg + '\n/*LG-FIM*/\n'
if '/*LG-INICIO*/' in s:
    s = re.sub(r'/\*LG-INICIO\*/.*?/\*LG-FIM\*/\n', lambda m: bloco_lg, s, flags=re.S)
else:
    assert s.count('/*ES-FIM*/\n') == 1
    s = s.replace('/*ES-FIM*/\n', '/*ES-FIM*/\n' + bloco_lg)
rc = open(R + 'cliente/repasses.js', encoding='utf-8').read()
bloco_rc = '/*RC-INICIO*/\n' + rc + '\n/*RC-FIM*/\n'
if '/*RC-INICIO*/' in s:
    s = re.sub(r'/\*RC-INICIO\*/.*?/\*RC-FIM\*/\n', lambda m: bloco_rc, s, flags=re.S)
else:
    assert s.count('/*LG-FIM*/\n') == 1
    s = s.replace('/*LG-FIM*/\n', '/*LG-FIM*/\n' + bloco_rc)
pp = open(R + 'cliente/papel.js', encoding='utf-8').read()
bloco_pp = '/*PP-INICIO*/\n' + pp + '\n/*PP-FIM*/\n'
if '/*PP-INICIO*/' in s:
    s = re.sub(r'/\*PP-INICIO\*/.*?/\*PP-FIM\*/\n', lambda m: bloco_pp, s, flags=re.S)
else:
    assert s.count('/*RC-FIM*/\n') == 1
    s = s.replace('/*RC-FIM*/\n', '/*RC-FIM*/\n' + bloco_pp)
# importação do Control Jus retirada (15/12): se o bloco AGI ainda estiver na fonte, sai aqui
s = re.sub(r'/\*AGI-INICIO\*/.*?/\*AGI-FIM\*/\n', '', s, flags=re.S)
agd = open(R + 'cliente/agenda-detalhe.js', encoding='utf-8').read()
agd = agd + '\n' + open(R + 'cliente/prazos.js', encoding='utf-8').read()
agd = agd + '\n' + open(R + 'cliente/repetir.js', encoding='utf-8').read()
agd = agd + '\n' + open(R + 'cliente/lote-agenda.js', encoding='utf-8').read()
agd = agd + '\n' + open(R + 'cliente/calendario.js', encoding='utf-8').read()
bloco_agd = '/*AGD-INICIO*/\n' + agd + '\n/*AGD-FIM*/\n'
if '/*AGD-INICIO*/' in s:
    s = re.sub(r'/\*AGD-INICIO\*/.*?/\*AGD-FIM\*/\n', lambda m: bloco_agd, s, flags=re.S)
else:
    assert s.count('/*AGI-FIM*/\n') == 1
    s = s.replace('/*AGI-FIM*/\n', '/*AGI-FIM*/\n' + bloco_agd)
ic_dados = open(R + 'cliente/icones-dados.js', encoding='utf-8').read(); ic_js = open(R + 'cliente/icones.js', encoding='utf-8').read()
bloco_ic = '/*IC-INICIO*/\n' + ic_dados + '\n' + ic_js + '\n/*IC-FIM*/\n'
if '/*IC-INICIO*/' in s:
    s = re.sub(r'/\*IC-INICIO\*/.*?/\*IC-FIM\*/\n', lambda m: bloco_ic, s, flags=re.S)
else:
    assert s.count('/*AGD-FIM*/\n') == 1
    s = s.replace('/*AGD-FIM*/\n', '/*AGD-FIM*/\n' + bloco_ic)
md_js = open(R + 'cliente/modulo.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/modulo-juridico.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/modulo-financeiro.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/orcamento.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/simulador.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/futuro.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/extratos-contas.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/conflito.js', encoding='utf-8').read()
bloco_md = '/*MD-INICIO*/\n' + md_js + '\n/*MD-FIM*/\n'
if '/*MD-INICIO*/' in s:
    s = re.sub(r'/\*MD-INICIO\*/.*?/\*MD-FIM\*/\n', lambda m: bloco_md, s, flags=re.S)
else:
    assert s.count('/*IC-FIM*/\n') == 1
    s = s.replace('/*IC-FIM*/\n', '/*IC-FIM*/\n' + bloco_md)
pd_js = open(R + 'cliente/pagamento-direto.js', encoding='utf-8').read()
bloco_pd = '/*PD-INICIO*/\n' + pd_js + '\n/*PD-FIM*/\n'
if '/*PD-INICIO*/' in s:
    s = re.sub(r'/\*PD-INICIO\*/.*?/\*PD-FIM\*/\n', lambda m: bloco_pd, s, flags=re.S)
else:
    assert s.count('/*MD-FIM*/\n') == 1
    s = s.replace('/*MD-FIM*/\n', '/*MD-FIM*/\n' + bloco_pd)
rs_js = open(R + 'cliente/redistribuir.js', encoding='utf-8').read()
bloco_rs = '/*RS-INICIO*/\n' + rs_js + '\n/*RS-FIM*/\n'
if '/*RS-INICIO*/' in s:
    s = re.sub(r'/\*RS-INICIO\*/.*?/\*RS-FIM\*/\n', lambda m: bloco_rs, s, flags=re.S)
else:
    assert s.count('/*PD-FIM*/\n') == 1
    s = s.replace('/*PD-FIM*/\n', '/*PD-FIM*/\n' + bloco_rs)
dp_js = open(R + 'cliente/delegada-pub.js', encoding='utf-8').read()
bloco_dp = '/*DP-INICIO*/\n' + dp_js + '\n/*DP-FIM*/\n'
if '/*DP-INICIO*/' in s:
    s = re.sub(r'/\*DP-INICIO\*/.*?/\*DP-FIM\*/\n', lambda m: bloco_dp, s, flags=re.S)
else:
    assert s.count('/*RS-FIM*/\n') == 1
    s = s.replace('/*RS-FIM*/\n', '/*RS-FIM*/\n' + bloco_dp)
da_js = open(R + 'cliente/delegada-agenda.js', encoding='utf-8').read()   # criar tarefa delegada de dentro de uma tarefa da Agenda
bloco_da = '/*DA-INICIO*/\n' + da_js + '\n/*DA-FIM*/\n'
if '/*DA-INICIO*/' in s:
    s = re.sub(r'/\*DA-INICIO\*/.*?/\*DA-FIM\*/\n', lambda m: bloco_da, s, flags=re.S)
else:
    assert s.count('/*DP-FIM*/\n') == 1
    s = s.replace('/*DP-FIM*/\n', '/*DP-FIM*/\n' + bloco_da)
dx_js = open(R + 'cliente/delegada-pecas.js', encoding='utf-8').read()   # sugestões de peças e prazos nas tarefas delegadas
bloco_dx = '/*DX-INICIO*/\n' + dx_js + '\n/*DX-FIM*/\n'
if '/*DX-INICIO*/' in s:
    s = re.sub(r'/\*DX-INICIO\*/.*?/\*DX-FIM\*/\n', lambda m: bloco_dx, s, flags=re.S)
else:
    assert s.count('/*DA-FIM*/\n') == 1
    s = s.replace('/*DA-FIM*/\n', '/*DA-FIM*/\n' + bloco_dx)
cq_js = open(R + 'cliente/qualificacao.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/cliente-ficha.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/cliente-pj.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/escritorio.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/minutas.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/acordo-ficha.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/acordo-vinculo.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/acordo-credito.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/minutas-aba.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/arquivos.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/visualizador.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/scanner.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/extrator-pessoa.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/ler-documento.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/revisoes.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/proximos-passos.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/conversa.js', encoding='utf-8').read()   # ficha ampliada do cliente (qualificação para minutas)
bloco_cq = '/*CQ-INICIO*/\n' + cq_js + '\n/*CQ-FIM*/\n'
if '/*CQ-INICIO*/' in s:
    s = re.sub(r'/\*CQ-INICIO\*/.*?/\*CQ-FIM\*/\n', lambda m: bloco_cq, s, flags=re.S)
else:
    assert s.count('/*DX-FIM*/\n') == 1
    s = s.replace('/*DX-FIM*/\n', '/*DX-FIM*/\n' + bloco_cq)
sd_js = open(R + 'cliente/saude.js', encoding='utf-8').read()   # Configurações › Saúde dos dados (14 checagens, só leitura)
bloco_sd = '/*SD-INICIO*/\n' + sd_js + '\n/*SD-FIM*/\n'
if '/*SD-INICIO*/' in s:
    s = re.sub(r'/\*SD-INICIO\*/.*?/\*SD-FIM\*/\n', lambda m: bloco_sd, s, flags=re.S)
else:
    assert s.count('/*DA-FIM*/\n') == 1
    s = s.replace('/*DA-FIM*/\n', '/*DA-FIM*/\n' + bloco_sd)
cx_js = open(R + 'cliente/conferencia.js', encoding='utf-8').read()   # Conferir com o extrato (o caminho de volta da leitura de extratos)
bloco_cx = '/*CX-INICIO*/\n' + cx_js + '\n/*CX-FIM*/\n'
if '/*CX-INICIO*/' in s:
    s = re.sub(r'/\*CX-INICIO\*/.*?/\*CX-FIM\*/\n', lambda m: bloco_cx, s, flags=re.S)
else:
    assert s.count('/*SD-FIM*/\n') == 1
    s = s.replace('/*SD-FIM*/\n', '/*SD-FIM*/\n' + bloco_cx)
ap_js = open(R + 'cliente/aplicacoes.js', encoding='utf-8').read()   # Conferir com o extrato, etapa 2: tipos de aplicação por pessoa e reserva x extrato
bloco_ap = '/*AP-INICIO*/\n' + ap_js + '\n/*AP-FIM*/\n'
if '/*AP-INICIO*/' in s:
    s = re.sub(r'/\*AP-INICIO\*/.*?/\*AP-FIM\*/\n', lambda m: bloco_ap, s, flags=re.S)
else:
    assert s.count('/*CX-FIM*/\n') == 1
    s = s.replace('/*CX-FIM*/\n', '/*CX-FIM*/\n' + bloco_ap)
lc_js = open(R + 'cliente/linha-cliente.js', encoding='utf-8').read()   # Linha do tempo do cliente (tudo numa tela só) + registrar contato + copiar resumo
bloco_lc = '/*LC-INICIO*/\n' + lc_js + '\n/*LC-FIM*/\n'
if '/*LC-INICIO*/' in s:
    s = re.sub(r'/\*LC-INICIO\*/.*?/\*LC-FIM\*/\n', lambda m: bloco_lc, s, flags=re.S)
else:
    assert s.count('/*AP-FIM*/\n') == 1
    s = s.replace('/*AP-FIM*/\n', '/*AP-FIM*/\n' + bloco_lc)
at_js = open(R + 'cliente/atendimentos.js', encoding='utf-8').read()   # Atendimentos: gravar, transcrever, ficha de atendimento
bloco_at = '/*AT-INICIO*/\n' + at_js + '\n/*AT-FIM*/\n'
if '/*AT-INICIO*/' in s:
    s = re.sub(r'/\*AT-INICIO\*/.*?/\*AT-FIM\*/\n', lambda m: bloco_at, s, flags=re.S)
else:
    assert s.count('/*LC-FIM*/\n') == 1
    s = s.replace('/*LC-FIM*/\n', '/*LC-FIM*/\n' + bloco_at)
vs_js = open(R + 'cliente/visitas.js', encoding='utf-8').read()   # Visitas ao escritório e relatório do dia (sub-abas de Atendimentos)
bloco_vs = '/*VS-INICIO*/\n' + vs_js + '\n/*VS-FIM*/\n'
if '/*VS-INICIO*/' in s:
    s = re.sub(r'/\*VS-INICIO\*/.*?/\*VS-FIM\*/\n', lambda m: bloco_vs, s, flags=re.S)
else:
    assert s.count('/*AT-FIM*/\n') == 1
    s = s.replace('/*AT-FIM*/\n', '/*AT-FIM*/\n' + bloco_vs)
au_js = open(R + 'cliente/atualizacao-motor.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/pdf-simples.js', encoding='utf-8').read() + '\n' + open(R + 'cliente/atualizacao.js', encoding='utf-8').read()   # Atualização monetária: motor, PDF e tela
bloco_au = '/*AU-INICIO*/\n' + au_js + '\n/*AU-FIM*/\n'
if '/*AU-INICIO*/' in s:
    s = re.sub(r'/\*AU-INICIO\*/.*?/\*AU-FIM\*/\n', lambda m: bloco_au, s, flags=re.S)
else:
    assert s.count('/*AT-FIM*/\n') == 1
    s = s.replace('/*AT-FIM*/\n', '/*AT-FIM*/\n' + bloco_au)
ai_js = open(R + 'cliente/arquivar-iniciais.js', encoding='utf-8').read()
bloco_ai = '/*AI-INICIO*/\n' + ai_js + '\n/*AI-FIM*/\n'
if '/*AI-INICIO*/' in s:
    s = re.sub(r'/\*AI-INICIO\*/.*?/\*AI-FIM\*/\n', lambda m: bloco_ai, s, flags=re.S)
else:
    assert s.count('/*DP-FIM*/\n') == 1
    s = s.replace('/*DP-FIM*/\n', '/*DP-FIM*/\n' + bloco_ai)
rv_js = open(R + 'cliente/revisao-diario.js', encoding='utf-8').read()
bloco_rv = '/*RV-INICIO*/\n' + rv_js + '\n/*RV-FIM*/\n'
if '/*RV-INICIO*/' in s:
    s = re.sub(r'/\*RV-INICIO\*/.*?/\*RV-FIM\*/\n', lambda m: bloco_rv, s, flags=re.S)
else:
    assert s.count('/*AI-FIM*/\n') == 1
    s = s.replace('/*AI-FIM*/\n', '/*AI-FIM*/\n' + bloco_rv)
fb_js = open(R + 'cliente/financas-botoes.js', encoding='utf-8').read()
bloco_fb = '/*FB-INICIO*/\n' + fb_js + '\n/*FB-FIM*/\n'
if '/*FB-INICIO*/' in s:
    s = re.sub(r'/\*FB-INICIO\*/.*?/\*FB-FIM\*/\n', lambda m: bloco_fb, s, flags=re.S)
else:
    assert s.count('/*RV-FIM*/\n') == 1
    s = s.replace('/*RV-FIM*/\n', '/*RV-FIM*/\n' + bloco_fb)
pv_js = open(R + 'cliente/padrao-visual.js', encoding='utf-8').read()
bloco_pv = '/*PV-INICIO*/\n' + pv_js + '\n/*PV-FIM*/\n'
if '/*PV-INICIO*/' in s:
    s = re.sub(r'/\*PV-INICIO\*/.*?/\*PV-FIM\*/\n', lambda m: bloco_pv, s, flags=re.S)
else:
    assert s.count('/*FB-FIM*/\n') == 1
    s = s.replace('/*FB-FIM*/\n', '/*FB-FIM*/\n' + bloco_pv)
bp_js = open(R + 'cliente/botoes-padrao.js', encoding='utf-8').read()
bloco_bp = '/*BP-INICIO*/\n' + bp_js + '\n/*BP-FIM*/\n'
if '/*BP-INICIO*/' in s:
    s = re.sub(r'/\*BP-INICIO\*/.*?/\*BP-FIM\*/\n', lambda m: bloco_bp, s, flags=re.S)
else:
    assert s.count('/*PV-FIM*/\n') == 1
    s = s.replace('/*PV-FIM*/\n', '/*PV-FIM*/\n' + bloco_bp)
fp_js = open(R + 'cliente/fichas-padrao.js', encoding='utf-8').read()
bloco_fp = '/*FP-INICIO*/\n' + fp_js + '\n/*FP-FIM*/\n'
if '/*FP-INICIO*/' in s:
    s = re.sub(r'/\*FP-INICIO\*/.*?/\*FP-FIM\*/\n', lambda m: bloco_fp, s, flags=re.S)
else:
    assert s.count('/*BP-FIM*/\n') == 1
    s = s.replace('/*BP-FIM*/\n', '/*BP-FIM*/\n' + bloco_fp)
ii_js = open(R + 'cliente/info.js', encoding='utf-8').read()
bloco_ii = '/*II-INICIO*/\n' + ii_js + '\n/*II-FIM*/\n'
if '/*II-INICIO*/' in s:
    s = re.sub(r'/\*II-INICIO\*/.*?/\*II-FIM\*/\n', lambda m: bloco_ii, s, flags=re.S)
else:
    assert s.count('/*BP-FIM*/\n') == 1
    s = s.replace('/*BP-FIM*/\n', '/*BP-FIM*/\n' + bloco_ii)
def repm(marcador, old, new):
    if marcador in s: return
    rep(old, new)
def rep(old, new):
    # Os ajustes são feitos uma vez no index.html; depois outros ajustes mudam o mesmo trecho. Se o trecho antigo já não existe, o ajuste já foi aplicado.
    global s
    if new in s or s.count(old) == 0: return
    assert s.count(old) == 1, (s.count(old), old[:70]); s = s.replace(old, new)
rep('<svg><use href="#ic-delegadas"/></svg><span class="lab">Delegadas</span></button>', '<svg><use href="#ic-delegadas"/></svg><span class="lab">Delegadas</span><span class="dr-n red" id="menuNDelegadas"></span></button>')
rep('  <div id="bodyInicio">\n    <div class="ini-grid sem-extr">', '  <div id="bodyInicio">\n    <div id="iniSauda" class="ini-sauda"></div>\n    <div class="ini-grid sem-extr">')   # frase de boas-vindas (cliente/quadros.js)\nrep('<button type="button" class="bt-it" id="btMais"><svg><use href="#ic-menu"/></svg><span>Mais</span></button>', '<button type="button" class="bt-it" id="btMais"><svg><use href="#ic-menu"/></svg><span>Mais</span><span class="bt-n" id="btBadgeMais"></span></button>')   # número vermelho das minhas tarefas delegadas atrasadas (a aba Delegadas fica dentro do "Mais")
rep("    alvaras.forEach(function(al){\n      var alvo = ((al.partes||'')+' '+(al.numeroProcesso||'')).toLowerCase();\n      if (alvo.indexOf(q) !== -1) resultados.push({ tipo:'alvara', id:al.id, titulo:al.partes||'Sem nome', sub:'Alvará' + (al.arquivado ? ' · arquivado' : '') });\n    });\n    return resultados;",
    "    alvaras.forEach(function(al){\n      var alvo = ((al.partes||'')+' '+(al.numeroProcesso||'')).toLowerCase();\n      if (alvo.indexOf(q) !== -1) resultados.push({ tipo:'alvara', id:al.id, titulo:al.partes||'Sem nome', sub:'Alvará' + (al.arquivado ? ' · arquivado' : '') });\n    });\n    try{ resultados = resultados.concat(paBuscarExtra(query.trim())); }catch(e){ console.error('busca', e); }\n    return resultados;")
rep("  function irParaRelacionado(tipo, id){\n    if (tipo === 'cliente')", "  function irParaRelacionado(tipo, id){\n    if (paBuscaExtra[tipo]){ paIrExtra(tipo, id); return; }\n    if (tipo === 'cliente')")
if "var TAB_LABEL = { peticao:'Inicial'" not in s:
    rep("var TAB_LABEL = { peticao:'Petição', acordo:'Termo de acordo', alvara:'Alvará', cliente:'Cliente' };", "var TAB_LABEL = { peticao:'Inicial', acordo:'Termo de acordo', alvara:'Alvará', cliente:'Cliente', despesa:'Despesa', receita:'Receita', meta:'Meta', obra:'Obra', extrato:'Extrato' };")
rep("    var resultados = buscarGlobal(q).slice(0, 10);", "    var resultados = buscarGlobal(q).slice(0, 14);")
rep("    if (!resultados.length){ box.innerHTML = '<div class=\"bg-vazio\">Nenhum resultado encontrado.</div>'; return; }",
    "    if (!resultados.length){ box.innerHTML = '<div class=\"bg-vazio\">Nenhum resultado encontrado.</div>' + (paTemSample() && q.trim().length >= 8 ? '<div class=\"bg-item\" data-pa-abrir=\"' + escapeHtml(q.trim()) + '\"><div class=\"bg-info\"><strong>Perguntar ao app</strong><span>' + escapeHtml(q.trim()) + '</span></div><span class=\"bg-tag\">IA</span></div>' : ''); return; }")
rep("else info += '<div class=\"saldo-data\">Prazo: ' + fmtData(m.prazo) + (falta > 0 ? ' · \\u2248 ' + fmtMoeda(falta / meses) + ' por mês' : '') + '</div>';",
    "else info += '<div class=\"saldo-data\">Prazo: ' + fmtData(m.prazo) + (falta > 0 ? ' · \\u2248 ' + fmtMoeda(falta / meses) + ' por mês' : '') + '</div>' + paMetaPlanoHtml(m, falta, meses);")

# ---- aba Publicações (Diário Oficial) ----
repm('id="bodyPublicacoes"', '  <div id="bodyAnalises" style="display:none;">', '  <div id="bodyPublicacoes" style="display:none;">\n    <div class="ob-wrap" id="pbWrap"></div>\n  </div>\n\n  <div id="bodyAnalises" style="display:none;">')
rep('      <button type="button" class="dr-it" data-tab="clientes" title="Clientes">', '      <button type="button" class="dr-it" data-tab="publicacoes" title="Publicações do Diário Oficial"><svg><use href="#ic-lc-newspaper"/></svg><span class="lab">Publicações</span><span class="dr-n red" id="menuNPub"></span></button>\n      <button type="button" class="dr-it" data-tab="clientes" title="Clientes">')
rep('<symbol id="ic-bell" ', '<symbol id="ic-news" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h13v14a2 2 0 002 2H6a2 2 0 01-2-2z"/><path d="M17 9h3v10a2 2 0 01-2 2"/><path d="M7 9h7M7 13h7M7 17h4"/></symbol>\n<symbol id="ic-bell" ')
rep("    qs('bodyObra').style.display = (tab === 'obra') ? '' : 'none';\n", "    qs('bodyObra').style.display = (tab === 'obra') ? '' : 'none';\n    qs('bodyPublicacoes').style.display = (tab === 'publicacoes') ? '' : 'none';\n")
rep("qs('mesNav').style.display = (tab === 'analises' || tab === 'extratos' || tab === 'obra') ? 'none' : '';", "qs('mesNav').style.display = (tab === 'analises' || tab === 'extratos' || tab === 'obra' || tab === 'publicacoes') ? 'none' : '';")
rep("qs('fabNew').style.display = (tab === 'arquivados' || tab === 'inicio' || tab === 'extratos' || tab === 'analises' || tab === 'obra') ? 'none' : '';", "qs('fabNew').style.display = (tab === 'arquivados' || tab === 'inicio' || tab === 'extratos' || tab === 'analises' || tab === 'obra' || tab === 'publicacoes') ? 'none' : '';")
rep("    else if (tab === 'obra') renderObra();\n    else renderFinanceiro();", "    else if (tab === 'obra') renderObra();\n    else if (tab === 'publicacoes') pbRender();\n    else renderFinanceiro();")
rep("analises:'Análises', obra:'Construção', financeiro:'Financeiro' };", "analises:'Análises', obra:'Construção', publicacoes:'Publicações', financeiro:'Financeiro' };")
rep("    else if (activeTab === 'extratos') qs('subtitle').textContent = 'Leitura dos extratos do Drive · você confere antes de lançar';", "    else if (activeTab === 'extratos') qs('subtitle').textContent = 'Leitura dos extratos do Drive · você confere antes de lançar';\n    else if (activeTab === 'publicacoes') qs('subtitle').textContent = 'Diário Oficial (DJEN) · leitura automática todo dia às 10:00';")

# ---- Agenda, cartão de prazos no Início, "Iniciais" e menu lateral ----
repm('id="bodyAgenda"', '  <div id="bodyAnalises" style="display:none;">', '  <div id="bodyAgenda" style="display:none;">\n    <div class="ob-wrap" id="agWrap"></div>\n  </div>\n\n  <div id="bodyAnalises" style="display:none;">')
repm('data-tab="agenda"', '      <button type="button" class="dr-it" data-tab="publicacoes" title="Publicações do Diário Oficial">', '      <button type="button" class="dr-it" data-tab="agenda" title="Agenda de prazos"><svg><use href="#ic-lc-calendar-clock"/></svg><span class="lab">Agenda</span><span class="dr-n red" id="menuNAgenda"></span></button>\n      <button type="button" class="dr-it" data-tab="publicacoes" title="Publicações do Diário Oficial">')
rep('<symbol id="ic-news" ', '<symbol id="ic-agenda" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h3M8 17h6"/></symbol>\n<symbol id="ic-news" ')
rep("    qs('bodyPublicacoes').style.display = (tab === 'publicacoes') ? '' : 'none';\n", "    qs('bodyPublicacoes').style.display = (tab === 'publicacoes') ? '' : 'none';\n    qs('bodyAgenda').style.display = (tab === 'agenda') ? '' : 'none';\n")
rep("qs('mesNav').style.display = (tab === 'analises' || tab === 'extratos' || tab === 'obra' || tab === 'publicacoes') ? 'none' : '';", "qs('mesNav').style.display = (tab === 'analises' || tab === 'extratos' || tab === 'obra' || tab === 'publicacoes' || tab === 'agenda') ? 'none' : '';")
rep("tab === 'analises' || tab === 'obra' || tab === 'publicacoes') ? 'none' : '';", "tab === 'analises' || tab === 'obra' || tab === 'publicacoes' || tab === 'agenda') ? 'none' : '';")
rep("    else if (tab === 'publicacoes') pbRender();\n", "    else if (tab === 'publicacoes') pbRender();\n    else if (tab === 'agenda') agRender();\n")
rep("obra:'Construção', publicacoes:'Publicações',", "obra:'Construção', publicacoes:'Publicações', agenda:'Agenda',")
rep("    else if (activeTab === 'publicacoes') qs('subtitle').textContent = 'Diário Oficial (DJEN) · leitura automática todo dia às 10:00';", "    else if (activeTab === 'publicacoes') qs('subtitle').textContent = 'Diário Oficial (DJEN) · leitura automática todo dia às 10:00';\n    else if (activeTab === 'agenda') qs('subtitle').textContent = 'Prazos, audiências e tarefas · feriados do TJGO';")
# cartão de prazos no Início (nova área do grid)
repm('id="inicioPrazos"', '      <div class="ini-atencao">\n  <section class="upcoming"', '      <div class="ini-prazos" id="inicioPrazos"></div>\n      <div class="ini-atencao">\n  <section class="upcoming"')
rep('.ini-grid.sem-extr{grid-template-areas:"busca" "acoes" "hero" "kpi" "atencao" "divisao";}', '.ini-grid.sem-extr{grid-template-areas:"busca" "acoes" "hero" "kpi" "prazos" "atencao" "divisao";}')
rep('.ini-grid.sem-extr{grid-template-areas:"busca busca" "acoes acoes" "hero atencao" "kpi atencao" "divisao atencao";grid-template-rows:auto auto auto auto minmax(0,1fr);}', '.ini-grid.sem-extr{grid-template-areas:"busca busca" "acoes acoes" "hero atencao" "kpi atencao" "prazos atencao" "divisao atencao";grid-template-rows:auto auto auto auto auto minmax(0,1fr);}')
rep('grid-template-areas:"busca" "acoes" "hero" "kpi" "atencao" "extratos" "divisao";padding-top:12px;}', 'grid-template-areas:"busca" "acoes" "hero" "kpi" "prazos" "atencao" "extratos" "divisao";padding-top:12px;}')
rep('grid-template-areas:"busca busca" "acoes acoes" "hero atencao" "kpi atencao" "extratos atencao" "divisao atencao";grid-template-rows:auto auto auto auto auto minmax(0,1fr);align-items:start;}', 'grid-template-areas:"busca busca" "acoes acoes" "hero atencao" "kpi atencao" "prazos atencao" "extratos atencao" "divisao atencao";grid-template-rows:auto auto auto auto auto auto minmax(0,1fr);align-items:start;}')
rep('  .ini-atencao{grid-area:atencao;}', '  .ini-atencao{grid-area:atencao;}\n  .ini-prazos{grid-area:prazos;}')
# nomes: Petições -> Iniciais
for a, b in [
  ('data-tab="peticoes" title="Petições"><svg><use href="#ic-file"/></svg><span class="lab">Petições</span>', 'data-tab="peticoes" title="Iniciais"><svg><use href="#ic-lc-file-pen-line"/></svg><span class="lab">Iniciais</span>'),
  ('data-tab="peticoes"><svg><use href="#ic-file"/></svg><span>Petições</span>', 'data-tab="peticoes"><svg><use href="#ic-lc-file-pen-line"/></svg><span>Iniciais</span>'),
  ('<option value="caso">Petições</option>', '<option value="caso">Iniciais</option>'),
  ('placeholder="Buscar em petições, acordos, alvarás e clientes…"', 'placeholder="Buscar em iniciais, acordos, alvarás e clientes…"'),
  ("peticoes:'Petições', acordos:'Acordos'", "peticoes:'Iniciais', acordos:'Acordos'"),
  ("toast('Abra Petições, Termos de Acordo,", "toast('Abra Iniciais, Termos de Acordo,"),
  ('(Petições, Termos de Acordo e Alvarás com previsão', '(Iniciais, Termos de Acordo e Alvarás com previsão'),
  ('entradas previstas em Petições, Termos de Acordo', 'entradas previstas em Iniciais, Termos de Acordo'),
  ("['  Petições', fmtMoeda(sp.recebido)]", "['  Iniciais', fmtMoeda(sp.recebido)]"),
  ("['  Petições', fmtMoeda(sp.pendente)]", "['  Iniciais', fmtMoeda(sp.pendente)]"),
  ("titulo: 'Colunas do quadro de Petições'", "titulo: 'Colunas do quadro de Iniciais'"),
  ("peticao:'Petição', acordo:'Termo de acordo'", "peticao:'Inicial', acordo:'Termo de acordo'"),
  ("Nova petição", "Nova inicial"), ("Editar petição", "Editar inicial"),
]:
    assert a in s or b in s, a[:60]
    s = s.replace(a, b)

ti_js = open(R + 'cliente/tela-iphone.js', encoding='utf-8').read()
bloco_ti = '/*TI-INICIO*/\n' + ti_js + '\n/*TI-FIM*/\n'
if '/*TI-INICIO*/' in s:
    s = re.sub(r'/\*TI-INICIO\*/.*?/\*TI-FIM\*/\n', lambda m: bloco_ti, s, flags=re.S)
else:
    assert s.count('/*BP-FIM*/\n') == 1
    s = s.replace('/*BP-FIM*/\n', '/*BP-FIM*/\n' + bloco_ti)
# ---- ícones e botões no padrão da tela inicial (Publicações e Agenda) ----
rep('<symbol id="ic-agenda" ', '<symbol id="ic-sync" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 01-15.5 6.2M3 12A9 9 0 0118.5 5.8M18.5 2v4h-4M5.5 22v-4h4"/></symbol>\n<symbol id="ic-mes" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/></symbol>\n<symbol id="ic-lista" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></symbol>\n<symbol id="ic-agenda" ')
rep('  .ini-acoes .acao.acao-ouro{background:var(--gold-btn);color:var(--gold-ink);border-color:transparent;}', '  .ini-acoes .acao.acao-ouro{background:var(--gold-btn);color:var(--gold-ink);border-color:transparent;}\n  .ini-acoes .acao.on{background:var(--ink);color:var(--bg);border-color:var(--ink);}\n  .ini-acoes .acao:disabled{opacity:.6;cursor:default;}')

# ---- aba Processos ----
repm('id="bodyProcessos"', '  <div id="bodyAnalises" style="display:none;">', '  <div id="bodyProcessos" style="display:none;">\n    <div class="ob-wrap" id="prWrap"></div>\n  </div>\n\n  <div id="bodyAnalises" style="display:none;">')
repm('data-tab="processos"', '      <button type="button" class="dr-it" data-tab="publicacoes" title="Publicações do Diário Oficial">', '      <button type="button" class="dr-it" data-tab="processos" title="Processos"><svg><use href="#ic-lc-folders"/></svg><span class="lab">Processos</span></button>\n      <button type="button" class="dr-it" data-tab="publicacoes" title="Publicações do Diário Oficial">')
repm('id="ic-proc"', '<symbol id="ic-sync" ', '<symbol id="ic-proc" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></symbol>\n<symbol id="ic-sync" ')
rep("    qs('bodyAgenda').style.display = (tab === 'agenda') ? '' : 'none';\n", "    qs('bodyAgenda').style.display = (tab === 'agenda') ? '' : 'none';\n    qs('bodyProcessos').style.display = (tab === 'processos') ? '' : 'none';\n")
s = s.replace("tab === 'publicacoes' || tab === 'agenda') ? 'none'", "tab === 'publicacoes' || tab === 'agenda' || tab === 'processos') ? 'none'")
rep("    else if (tab === 'agenda') agRender();\n", "    else if (tab === 'agenda') agRender();\n    else if (tab === 'processos') prRender();\n")
rep("agenda:'Agenda',", "agenda:'Agenda', processos:'Processos',")
rep("    else if (activeTab === 'agenda') qs('subtitle').textContent = 'Prazos, audiências e tarefas · feriados do TJGO';", "    else if (activeTab === 'agenda') qs('subtitle').textContent = 'Prazos, audiências e tarefas · feriados do TJGO';\n    else if (activeTab === 'processos') qs('subtitle').textContent = 'Todos os processos, com ou sem honorários';")
rep("cliente:'Cliente', despesa:'Despesa',", "cliente:'Cliente', processo:'Processo', publicacao:'Publicação', despesa:'Despesa',")
rep("var TIPO_DOC_LABEL = { caso:'Petição', acordo:'Acordo', alvara:'Alvará' };", "var TIPO_DOC_LABEL = { caso:'Inicial', acordo:'Acordo', alvara:'Alvará' };")
rep('          <option value="alvara">Alvarás</option>\n        </select>\n          <select class="filter-select" id="filtroArqSit">', '          <option value="alvara">Alvarás</option>\n          <option value="processo">Processos</option>\n        </select>\n          <select class="filter-select" id="filtroArqSit">')
rep("    return resultados;\n  }\n\n  function irParaRelacionado(tipo, id){\n    if (paBuscaExtra[tipo]){ paIrExtra(tipo, id); return; }", "    try{ resultados = resultados.concat(prRelacionados(num, tipoAtual, true)); }catch(e){ console.error('processos', e); }\n    return resultados;\n  }\n\n  function irParaRelacionado(tipo, id){\n    if (tipo === 'processo'){ prAbrir(id); return; }\n    if (paBuscaExtra[tipo]){ paIrExtra(tipo, id); return; }")
rep("    var matches = buscarRelacionados(numero, tipoAtual, idAtual);\n    var el = qs(sugestaoElId);", "    var matches = buscarRelacionados(numero, tipoAtual, idAtual);\n    if (!matches.length){ try{ matches = prRelacionados(normalizarProcesso(numero), tipoAtual, false); }catch(e){} }\n    var el = qs(sugestaoElId);")

# ---- honorários do processo: casos com doProcesso ficam fora do quadro/lista de Iniciais, mas entram nas contas ----
rep("  function passaFiltro(c){\n    if (c.arquivado) return false;", "  function passaFiltro(c){\n    if (c.arquivado || c.doProcesso) return false;   /* honorários de processo ficam na aba Processos */")
rep("    if (!casos.some(function(c){ return !c.concluido && !c.arquivado; })){\n      el.innerHTML = '<div class=\"empty\"><strong>Nenhuma petição em andamento</strong>", "    if (!casos.some(function(c){ return !c.concluido && !c.arquivado && !c.doProcesso; })){\n      el.innerHTML = '<div class=\"empty\"><strong>Nenhuma petição em andamento</strong>")
rep("  function casoAtivos(){ return casos.filter(function(c){ return !c.concluido && !c.arquivado; }); }", "  function casoAtivos(){ return casos.filter(function(c){ return !c.concluido && !c.arquivado && !c.doProcesso; }); }")
rep("  function getExitoParado(){\n    var items = [];\n    casoAtivos().forEach(function(c){", "  function getExitoParado(){\n    var items = [];\n    casos.filter(function(c){ return !c.concluido && !c.arquivado; }).forEach(function(c){")
rep("  function computeStats(){\n    var total = 0, recebido = 0, pendente = 0, vencido = 0;", "  function computeStats(soIniciais){\n    var total = 0, recebido = 0, pendente = 0, vencido = 0;")
rep("casos.forEach(function(c){ if (!c.concluido && !c.arquivado) total += ((Number(c.valorHonorarios) || 0)", "casos.forEach(function(c){ if (!c.concluido && !c.arquivado && !(soIniciais && c.doProcesso)) total += ((Number(c.valorHonorarios) || 0)")
rep("    listarUnidades().forEach(function(u){\n      if (u.docTipo !== 'caso') return;\n      recebido += recebidoMesMeu(u, mesSelecionado);", "    listarUnidades().forEach(function(u){\n      if (u.docTipo !== 'caso') return;\n      if (soIniciais && u.grupo === 'processo') return;\n      recebido += recebidoMesMeu(u, mesSelecionado);")
rep("      var stats = computeStats();\n      qs('subtitle').textContent = stats.count", "      var stats = computeStats(true);\n      qs('subtitle').textContent = stats.count")
rep("    var s = computeStats();\n    rsResumo('stats',", "    var s = computeStats(true);\n    rsResumo('stats',")
rep("grupo: c.tipo === 'extrajudicial' ? 'extrajudicial' : 'inicial', clienteIds: c.clienteIds || [], arquivado: !!c.arquivado };\n      var fb", "grupo: c.doProcesso ? 'processo' : (c.tipo === 'extrajudicial' ? 'extrajudicial' : 'inicial'), clienteIds: c.clienteIds || [], arquivado: !!c.arquivado };\n      var fb")
rep("var REL_TIPO_TXT = { inicial:'Petição inicial', extrajudicial:'Procedimento extrajudicial', acordo:'Termo de acordo', alvara:'Alvará' };", "var REL_TIPO_TXT = { inicial:'Petição inicial', extrajudicial:'Procedimento extrajudicial', processo:'Honorários de processo', acordo:'Termo de acordo', alvara:'Alvará' };")
rep("function tipo(it){ return it.grupo === 'inicial' ? 'Petição inicial' : it.grupo === 'extrajudicial'", "function tipo(it){ return it.grupo === 'processo' ? 'Honorários de processo' : it.grupo === 'inicial' ? 'Petição inicial' : it.grupo === 'extrajudicial'")
rep("    if (casoAntAt && casoAntAt.atipica) dados.atipica = true;\n", "    if (casoAntAt && casoAntAt.atipica) dados.atipica = true;\n    if ((casoAntAt && casoAntAt.doProcesso) || prModoHon) dados.doProcesso = true;   /* honorários cadastrados pela ficha do processo */\n")
# ---- backup e restauração também levam os Processos e a Agenda ----
rep("['obraMov', 'lançamentos da obra']];", "['obraMov', 'lançamentos da obra'], ['processos', 'processos'], ['agenda', 'itens da agenda']];")
rep("      obraMov: obraMov,\n      config: config\n    };", "      obraMov: obraMov,\n      processos: prDocs,\n      agenda: agDocs,\n      config: config\n    };")
rep("[metasRef, metas, dados.metas], [extratosRef, extratos, dados.extratos], [obraMovRef, obraMov, dados.obraMov]\n      ].filter(", "[metasRef, metas, dados.metas], [extratosRef, extratos, dados.extratos], [obraMovRef, obraMov, dados.obraMov],\n        [pbRefColecao('processos'), prDocs, dados.processos], [pbRefColecao('agenda'), agDocs, dados.agenda]\n      ].filter(")
rep("      return cadeia.then(function(){ return restaurarConfig(dados.config); });", "      return cadeia.then(function(){ return restaurarConfig(dados.config); }).then(function(){ try{ prCarregar(); agCarregar(); }catch(e){} });")
rep("(dados.receitasManuais||[]).length + ' receitas manuais.';", "(dados.receitasManuais||[]).length + ' receitas manuais, ' + (dados.processos||[]).length + ' processos e ' + (dados.agenda||[]).length + ' itens da agenda.';")

rep("[db.collection('processos'), prDocs, dados.processos], [db.collection('agenda'), agDocs, dados.agenda]", "[pbRefColecao('processos'), prDocs, dados.processos], [pbRefColecao('agenda'), agDocs, dados.agenda]")   # db não existe fora do início do app
rep("['agenda', 'itens da agenda']];", "['agenda', 'itens da agenda'], ['pecasAprendidas', 'peças aprendidas']];")
rep("      agenda: agDocs,\n      config: config", "      agenda: agDocs,\n      pecasAprendidas: pbAprend,\n      config: config")
rep("[pbRefColecao('agenda'), agDocs, dados.agenda]\n      ].filter(", "[pbRefColecao('agenda'), agDocs, dados.agenda], [pbRefColecao('pecasAprendidas'), pbAprend, dados.pecasAprendidas]\n      ].filter(")
rep("try{ prCarregar(); agCarregar(); }catch(e){}", "try{ prCarregar(); agCarregar(); pbCarregarAprend(); }catch(e){}")
# ---- Inicial sem processo: caixa no cadastro (só aí) e gravação do campo semProcesso ----
rep("""        <div class="processo-sugestao" id="processoSugestao" style="display:none;"></div>
      </div>
""", """        <div class="processo-sugestao" id="processoSugestao" style="display:none;"></div>
      </div>

      <div class="field">
        <label class="ad-it" style="border:0;padding:0;"><input type="checkbox" id="semProcessoInput"><span class="ad-t">Esta inicial não tem processo (extrajudicial ou não ajuizada)</span></label>
      </div>
""")
rep("    if ((casoAntAt && casoAntAt.doProcesso) || prModoHon) dados.doProcesso = true;   /* honorários cadastrados pela ficha do processo */\n", "    if ((casoAntAt && casoAntAt.doProcesso) || prModoHon) dados.doProcesso = true;   /* honorários cadastrados pela ficha do processo */\n    if (!numeroProcesso && qs('semProcessoInput') && qs('semProcessoInput').checked) dados.semProcesso = true;   /* sai da lista de Iniciais a vincular */\n")
rep("  function irParaCaso(id){\n    var ccArq = casos.filter(function(x){ return x.id === id; })[0];\n", "  function irParaCaso(id){\n    var ccArq = casos.filter(function(x){ return x.id === id; })[0];\n    if (ccArq && ccArq.doProcesso){ prIrParaHonorario(ccArq); return; }\n")
rep("  function irParaRelacionado(tipo, id){\n    if (tipo === 'processo'){ prAbrir(id); return; }", "  function irParaRelacionado(tipo, id){\n    if (tipo === 'processo'){ prAbrir(id); return; }\n    if (tipo === 'peticao'){ var ddp = docDe('caso', id); if (ddp && ddp.doProcesso){ prIrParaHonorario(ddp); return; } }")
repm('id="ic-quadro"', '<symbol id="ic-proc" ', '<symbol id="ic-quadro" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/></symbol>\n<symbol id="ic-proc" ')

# ---- cliente: "outros nomes" (como aparece nas publicações) ----
repm('id="cliApelidosInput"', '        <textarea id="cliObsInput" rows="3" placeholder="Ex.: prefere contato à tarde; combinado pagar todo dia 10…"></textarea>\n      </div>\n', '        <textarea id="cliObsInput" rows="3" placeholder="Ex.: prefere contato à tarde; combinado pagar todo dia 10…"></textarea>\n      </div>\n      <div class="field">\n        <label class="field-label" for="cliApelidosInput">Outros nomes (como aparece nas publicações)</label>\n        <input type="text" id="cliApelidosInput" maxlength="300" placeholder="Ex.: Cooperativa Mista dos Produtores de Leite de Morrinhos - Complem">\n        <div class="saldo-data">Separe por ponto e vírgula. O app usa para reconhecer o cliente nas publicações do Diário Oficial.</div>\n      </div>\n')
repm("cliApelidosInput').value", "    qs('cliObsInput').value = c ? (c.obs || '') : '';\n", "    qs('cliObsInput').value = c ? (c.obs || '') : '';\n    qs('cliApelidosInput').value = c ? (c.apelidos || []).join('; ') : '';\n")
repm("obj.apelidos = qs", "    obj.obs = qs('cliObsInput').value.trim();\n", "    obj.obs = qs('cliObsInput').value.trim();\n    obj.apelidos = qs('cliApelidosInput').value.split(';').map(function(x){ return x.trim(); }).filter(Boolean);\n")
# ---- cliente: vincular automaticamente os processos importados / novos das publicações ----
repm('id="cliVincAutoInput"', '      <label class="chip-toggle" id="cliArquivadoWrap" style="display:none;">', '      <label class="chip-toggle"><input type="checkbox" id="cliVincAutoInput"> Vincular automaticamente os processos novos deste cliente (importação e publicações), sem passar pela revisão</label>\n      <label class="chip-toggle" id="cliArquivadoWrap" style="display:none;">')
repm("cliVincAutoInput').checked", "    qs('cliArquivadoInput').checked = !!(c && c.arquivado);\n", "    qs('cliArquivadoInput').checked = !!(c && c.arquivado);\n    qs('cliVincAutoInput').checked = !!(c && c.vinculoAuto === true);\n")
repm("obj.vinculoAuto", "    if (atual) obj.arquivado = qs('cliArquivadoInput').checked;\n", "    if (atual) obj.arquivado = qs('cliArquivadoInput').checked;\n    if (qs('cliVincAutoInput').checked) obj.vinculoAuto = true; else if (obj.vinculoAuto === true) obj.vinculoAuto = false;\n")
# ---- backup: com o servidor, a restauração é conferida e trocada de uma vez pelo servidor (cliente/backup.js) ----
rep("        backupImportadoPendente = dados;\n        var resumo = (dados.exportadoEm", "        backupImportadoPendente = dados;\n        if (window.__SERVIDOR && typeof bkConferir === 'function'){ bkConferir(dados); return; }\n        var resumo = (dados.exportadoEm")
rep("    var dados = backupImportadoPendente;\n    var btn = qs('confirmarImportarBackup');\n    btn.disabled = true;", "    var dados = backupImportadoPendente;\n    if (window.__SERVIDOR && typeof bkAplicar === 'function'){ bkAplicar(dados); return; }\n    var btn = qs('confirmarImportarBackup');\n    btn.disabled = true;")
# ---- menu lateral enxuto e aba Configurações ----
MENU_NOVO = """      <button type="button" class="dr-it" id="abrirCobrancaMenuBtn" title="Cobrar clientes inadimplentes"><svg><use href="#ic-lc-receipt-text"/></svg><span class="lab">Cobrança de clientes</span></button>
      <div class="dr-grp">Financeiro</div>
      <button type="button" class="dr-it" data-tab="financeiro" data-fin="geral" title="Divisão do mês"><svg><use href="#ic-lc-chart-pie"/></svg><span class="lab">Divisão do mês</span></button>
      <button type="button" class="dr-it" data-tab="financeiro" data-fin="pj" title="Hygor (PJ)"><svg><use href="#ic-lc-briefcase-business"/></svg><span class="lab">Hygor (PJ)</span></button>
      <button type="button" class="dr-it" data-tab="financeiro" data-fin="pf" title="Pessoa física"><svg><use href="#ic-lc-wallet"/></svg><span class="lab">Pessoa física</span></button>
      <button type="button" class="dr-it" data-tab="financeiro" data-fin="patrimonio" title="Patrimônio e metas"><svg><use href="#ic-lc-trending-up"/></svg><span class="lab">Patrimônio e metas</span></button>
      <button type="button" class="dr-it" data-tab="analises" title="Análises e projeção"><svg><use href="#ic-lc-chart-line"/></svg><span class="lab">Análises</span></button>
      <button type="button" class="dr-it" data-tab="obra" title="Construção da casa"><svg><use href="#ic-lc-hammer"/></svg><span class="lab">Construção</span></button>
      <button type="button" class="dr-it" data-tab="extratos" title="Extratos do banco"><svg><use href="#ic-lc-landmark"/></svg><span class="lab">Extratos do banco</span><span class="dr-n red" id="menuNExtratos"></span></button>
      <button type="button" class="dr-it" id="abrirLerDocBtn" style="display:none;" title="Cadastrar por foto ou PDF"><svg><use href="#ic-lc-scan-text"/></svg><span class="lab">Ler foto ou PDF</span></button>
      <button type="button" class="dr-it" id="abrirRecebiBtn" title="Recebi R$ (registrar recebimento)"><svg><use href="#ic-lc-hand-coins"/></svg><span class="lab">Recebi R$</span></button>
      <button type="button" class="dr-it" id="abrirFechamentoBtn" title="Fechamento do mês"><svg><use href="#ic-lc-calendar-check"/></svg><span class="lab">Fechamento do mês</span></button>
      <button type="button" class="dr-it" id="abrirRelMuriloBtn" title="Relatório do Murilo"><svg><use href="#ic-send"/></svg><span class="lab">Relatório do Murilo</span></button>
      <div class="dr-grp">Sistema</div>
      <button type="button" class="dr-it" data-tab="configuracoes" title="Configurações"><svg><use href="#ic-lc-settings"/></svg><span class="lab">Configurações</span></button>
      <button type="button" class="dr-it" id="sairBtn" title="Sair (pede a senha de novo)" onclick="location.href='/sair'"><svg><use href="#ic-out"/></svg><span class="lab">Sair</span></button>
      <button type="button" class="dr-it" id="backupBtn" title="Backup e restauração"><svg><use href="#ic-dl"/></svg><span class="lab">Backup e restauração</span></button>
      <button type="button" class="dr-it" id="exportBtn" title="Exportar lista (CSV)"><svg><use href="#ic-table"/></svg><span class="lab">Exportar lista (CSV)</span></button>"""
if 'id="abrirCobrancaMenuBtn"' not in s:
    i = s.index('      <div class="dr-grp">Financeiro</div>'); j = s.index('id="exportBtn"'); j = s.index('</button>', j) + len('</button>')
    s = s[:i] + MENU_NOVO + s[j:]
SAIR_L = '      <button type="button" class="dr-it" id="sairBtn" title="Sair (pede a senha de novo)" onclick="location.href=\'/sair\'"><svg><use href="#ic-out"/></svg><span class="lab">Sair</span></button>\n'
BK_L = '      <button type="button" class="dr-it" id="backupBtn" title="Backup e restauração"><svg><use href="#ic-dl"/></svg><span class="lab">Backup e restauração</span></button>\n'
EX_L = '      <button type="button" class="dr-it" id="exportBtn" title="Exportar lista (CSV)"><svg><use href="#ic-table"/></svg><span class="lab">Exportar lista (CSV)</span></button>\n'
rep(SAIR_L + BK_L + EX_L, BK_L + EX_L + SAIR_L)   # Sair por último; "Desfazer última ação" (que entra antes do botão de backup) fica logo depois de Configurações
repm('id="bodyConfig"', '  <div id="bodyAnalises" style="display:none;">', '  <div id="bodyConfig" style="display:none;">\n    <div class="ob-wrap" id="cfWrap"></div>\n  </div>\n\n  <div id="bodyAnalises" style="display:none;">')
rep('<symbol id="ic-sync" ', '<symbol id="ic-gear" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></symbol>\n<symbol id="ic-sync" ')
rep("    qs('bodyProcessos').style.display = (tab === 'processos') ? '' : 'none';\n", "    qs('bodyProcessos').style.display = (tab === 'processos') ? '' : 'none';\n    qs('bodyConfig').style.display = (tab === 'configuracoes') ? '' : 'none';\n")
s = s.replace("|| tab === 'processos') ? 'none'", "|| tab === 'processos' || tab === 'configuracoes') ? 'none'")
rep("    else if (tab === 'processos') prRender();\n", "    else if (tab === 'processos') prRender();\n    else if (tab === 'configuracoes') cfRender();\n")
rep("processos:'Processos', financeiro:'Financeiro' };", "processos:'Processos', configuracoes:'Configurações', financeiro:'Financeiro' };")
rep("    else if (activeTab === 'processos') qs('subtitle').textContent = 'Todos os processos, com ou sem honorários';", "    else if (activeTab === 'processos') qs('subtitle').textContent = 'Todos os processos, com ou sem honorários';\n    else if (activeTab === 'configuracoes') qs('subtitle').textContent = 'Notificações, backup e exportações';")
rep("h += secPerfil('atos', 'Atos e processos', docs.length, atos);", "h += secPerfil('atos', 'Processos e atos', docs.length, atos);")

# Transferência PJ/PF atômica (Fase 1, item 5): despesa + receita gravadas e excluídas juntas, numa só transação do servidor (/api/lote)
rep("  function persistNovaReceita(data){\n    data.criadoEm = new Date().toISOString();",
"""  /* transferência PJ/PF = uma receita + uma despesa ligadas por transferenciaId: gravadas juntas, tudo ou nada (queda de conexão no meio não deixa só uma) */
  function persistNovaTransferencia(receita, despesa){
    if (storageMode !== 'db' || !window.__horusLote) return Promise.all([persistNovaReceita(receita), persistNovaDespesa(despesa)]);
    var agora = new Date().toISOString(); receita.criadoEm = agora; despesa.criadoEm = agora; despesa.atualizadoEm = agora;
    return window.__horusLote.gravar([
      { colecao: 'receitasManuais', id: window.__horusLote.novoId(), dados: receita },
      { colecao: 'despesas', id: window.__horusLote.novoId(), dados: despesa }
    ]);
  }
  function persistExcluiJunto(idsReceitas, idsDespesas){
    if (storageMode !== 'db' || !window.__horusLote) return Promise.all(idsReceitas.map(persistExcluiReceitaSimples).concat(idsDespesas.map(persistExcluiDespesaSimples)));
    receitasManuais = receitasManuais.filter(function(r){ return idsReceitas.indexOf(r.id) < 0; });
    despesas = despesas.filter(function(d){ return idsDespesas.indexOf(d.id) < 0; });
    renderFinanceiro();
    return window.__horusLote.gravar(idsReceitas.map(function(id){ return { colecao: 'receitasManuais', id: id, apagar: true }; }).concat(idsDespesas.map(function(id){ return { colecao: 'despesas', id: id, apagar: true }; })));
  }
  function persistNovaReceita(data){
    data.criadoEm = new Date().toISOString();""")
rep("""    var r = receitasManuais.find(function(x){ return x.id === id; });
    var promessas = [];
    if (r && r.transferenciaId){
      despesas.filter(function(d){ return d.transferenciaId === r.transferenciaId; }).forEach(function(d){ promessas.push(persistExcluiDespesaSimples(d.id)); });
    }
    promessas.push(persistExcluiReceitaSimples(id));
    return Promise.all(promessas);""",
"""    var r = receitasManuais.find(function(x){ return x.id === id; });
    var pares = (r && r.transferenciaId) ? despesas.filter(function(d){ return d.transferenciaId === r.transferenciaId; }).map(function(d){ return d.id; }) : [];
    return persistExcluiJunto([id], pares);""")
rep("""    var d = despesas.find(function(x){ return x.id === id; });
    var promessas = [];
    if (d && d.transferenciaId){
      receitasManuais.filter(function(r){ return r.transferenciaId === d.transferenciaId; }).forEach(function(r){ promessas.push(persistExcluiReceitaSimples(r.id)); });
    }
    promessas.push(persistExcluiDespesaSimples(id));
    return Promise.all(promessas);""",
"""    var d = despesas.find(function(x){ return x.id === id; });
    var pares = (d && d.transferenciaId) ? receitasManuais.filter(function(r){ return r.transferenciaId === d.transferenciaId; }).map(function(r){ return r.id; }) : [];
    return persistExcluiJunto(pares, [id]);""")
rep("    Promise.all([persistNovaReceita(receita), persistNovaDespesa(despesa)]).then(function(){\n      qs('saveBtnTransf').disabled = false;", "    persistNovaTransferencia(receita, despesa).then(function(){\n      qs('saveBtnTransf').disabled = false;")
rep("    return Promise.all([persistNovaReceita(receita), persistNovaDespesa(despesa)]);\n  }\n  function grupoRecebiDaLinha(o){", "    return persistNovaTransferencia(receita, despesa);\n  }\n  function grupoRecebiDaLinha(o){")
rep("  return Promise.all([persistNovaReceita(receita), persistNovaDespesa(despesa)]);\n}\nfunction extPagarDespesa(", "  return persistNovaTransferencia(receita, despesa);\n}\nfunction extPagarDespesa(")


# Item 6 (parte da configuração): a tela lê até 50 documentos de config; o Início voltou a somar honorários + outras receitas da PJ (decisão de 09/11)
rep("configRef.limit(10).onSnapshot(", "configRef.limit(50).onSnapshot(")

# Fase 2, etapa 2.2: peça padrão do módulo (sub-abas, Resumo com gráficos, Recebimentos) em Iniciais, Acordos e Alvarás
rep("  function render(){\n    renderStats();", "  function render(){\n    mdAplicar('peticoes');\n    renderStats();")
rep("  function renderAcordos(){\n    renderStatsAcordos();", "  function renderAcordos(){\n    mdAplicar('acordos');\n    renderStatsAcordos();")
rep("  function renderAlvaras(){\n    renderStatsAlvaras();", "  function renderAlvaras(){\n    mdAplicar('alvaras');\n    renderStatsAlvaras();")
rep("    peticaoView = 'lista';\n    if (activeTab !== 'peticoes') setActiveTab('peticoes');", "    peticaoView = 'lista'; mdS.sub.peticoes = 'lista';\n    if (activeTab !== 'peticoes') setActiveTab('peticoes');")

# Fase 2, etapa 2.3: Resumo e sub-abas em Clientes (Processos, Publicações e Agenda mudam nos próprios arquivos de cliente/)
rep("    var semCli = docsSemCliente().length;\n    qs('clientesAviso').innerHTML = semCli", "    mjClientes({ lista: lista, ativos: ativos, tot: tot });\n    var semCli = docsSemCliente().length;\n    qs('clientesAviso').innerHTML = semCli")
rep("  qs('filtroClienteTipo').addEventListener('change', function(){ clientesFiltro.tipo = this.value; renderClientes(); });", "  qs('filtroClienteTipo').addEventListener('change', function(){ clientesFiltro.tipo = this.value; mjS.cli = 'lista'; renderClientes(); });")

# Fase 2, etapa 2.4: Financeiro (Visão geral + sub-abas) e Construção (Resumo + sub-abas)
rep("  function aplicarFinTab(){\n    setSegValue('segFinTab', finTab);", "  function aplicarFinTab(){\n    mfAplicar();\n    setSegValue('segFinTab', finTab);")
s = re.sub(r"localStorage\.setItem\('controlePeticoes\.finTab\.v1', finTab\); \}catch\(e\)\{\}(?! mfLembrar\(\);)", "localStorage.setItem('controlePeticoes.finTab.v1', finTab); }catch(e){} mfLembrar();", s)
rep("  h += '</div>';\n  el.innerHTML = h;\n  mfObra(el, r, cfg);\n}\n(function(){\n  var wrap = qs('obraWrap');", "  h += '</div>';\n  el.innerHTML = h;\n}\n(function(){\n  var wrap = qs('obraWrap');")   # a Construção é separada em sub-abas por cliente/modulo-financeiro.js, que embrulha renderObra depois do obra7
rep("function renderAnalises(){\n  var el = qs('anWrap');\n  if (!el) return;", "function renderAnalises(){\n  mfBarraAnalises();\n  var el = qs('anWrap');\n  if (!el) return;")
rep('<button type="button" class="bt-it" data-tab="financeiro" data-fin="geral"><svg><use href="#ic-lc-chart-pie"/></svg><span>Finanças</span></button>', '<button type="button" class="bt-it" data-tab="financeiro"><svg><use href="#ic-lc-chart-pie"/></svg><span>Finanças</span></button>')
rep('      <button type="button" class="dr-it" data-tab="financeiro" data-fin="geral" title="Divisão do mês">', '      <button type="button" class="dr-it" data-tab="financeiro" data-fin="resumo" title="Resumo das finanças: saldos, divisão do mês e o que precisa de atenção"><svg><use href="#ic-lc-layout-dashboard"/></svg><span class="lab">Resumo</span></button>\n      <button type="button" class="dr-it" data-tab="financeiro" data-fin="geral" title="Divisão do mês">')
rep("  var FIN_NOMES = { geral:'Finanças', pj:'Hygor (PJ)', pf:'Minha PF', patrimonio:'Patrimônio' };", "  var FIN_NOMES = { resumo:'Finanças', geral:'Divisão do mês', pj:'Hygor (PJ)', pf:'Minha PF', patrimonio:'Patrimônio' };")

# limpeza: um ajuste antigo repetia os desenhos ic-proc e ic-gear a cada montagem; fica só o primeiro de cada
for _id in ('ic-proc', 'ic-gear'):
    _ms = list(re.finditer(r'<symbol id="' + _id + r'"[^>]*>.*?</symbol>', s, flags=re.S))
    for _m in reversed(_ms[1:]): s = s[:_m.start()] + s[_m.end():]


repm('id="esResp_casos"', '<div class="form-error" id="formError"></div>', '<div class="field" id="esResp_casos"></div>\n      <div class="form-error" id="formError"></div>')
repm('id="esResp_termosAcordo"', '<div class="form-error" id="formErrorAcordo"></div>', '<div class="field" id="esResp_termosAcordo"></div>\n      <div class="form-error" id="formErrorAcordo"></div>')
repm('id="esResp_alvaras"', '<div class="form-error" id="formErrorAlvara"></div>', '<div class="field" id="esResp_alvaras"></div>\n      <div class="form-error" id="formErrorAlvara"></div>')
rep("    qs('modalTitle').textContent = 'Nova inicial';\n", "    qs('modalTitle').textContent = 'Nova inicial';\n    esRespIniciar('casos', null);\n")
rep("    qs('modalTitle').textContent = 'Editar inicial';\n", "    qs('modalTitle').textContent = 'Editar inicial';\n    esRespIniciar('casos', c);\n")
rep("    qs('modalAcordoTitle').textContent = 'Novo termo de acordo';\n", "    qs('modalAcordoTitle').textContent = 'Novo termo de acordo';\n    esRespIniciar('termosAcordo', null);\n")
rep("    qs('modalAcordoTitle').textContent = 'Editar termo de acordo';\n", "    qs('modalAcordoTitle').textContent = 'Editar termo de acordo';\n    esRespIniciar('termosAcordo', a);\n")
rep("    qs('modalAlvaraTitle').textContent = 'Novo alvará';\n", "    qs('modalAlvaraTitle').textContent = 'Novo alvará';\n    esRespIniciar('alvaras', null);\n")
rep("    qs('modalAlvaraTitle').textContent = 'Editar alvará';\n", "    qs('modalAlvaraTitle').textContent = 'Editar alvará';\n    esRespIniciar('alvaras', a);\n")
repm("esRespAplicar('casos'", "    qs('saveBtn').disabled = true;\n    var casoAntAt =", "    if (!esRespAplicar('casos', dados, qs('formError'))) return;\n    qs('saveBtn').disabled = true;\n    var casoAntAt =")
repm("esRespAplicar('termosAcordo'", "    qs('saveBtnAcordo').disabled = true;\n    if (acordoAnterior && acordoAnterior.atipica)", "    if (!esRespAplicar('termosAcordo', dados, qs('formErrorAcordo'))) return;\n    qs('saveBtnAcordo').disabled = true;\n    if (acordoAnterior && acordoAnterior.atipica)")
repm("esRespAplicar('alvaras'", "    qs('saveBtnAlvara').disabled = true;\n    if (alvaraAnterior && alvaraAnterior.atipica)", "    if (!esRespAplicar('alvaras', dados, qs('formErrorAlvara'))) return;\n    qs('saveBtnAlvara').disabled = true;\n    if (alvaraAnterior && alvaraAnterior.atipica)")
rep("    try{ window.scrollTo(0, 0); }catch(e){}\n    if (tab === 'inicio'){ renderResumoGeral();", "    try{ window.scrollTo(0, 0); }catch(e){}\n    try{ esBarra(); }catch(e){}\n    if (tab === 'inicio'){ renderResumoGeral();")

rep("    if (!c || statusDe(c) === status || STATUS_ORDEM.indexOf(status) < 0) return;\n    persistPatch(c, { status: status, statusDesde: new Date().toISOString() });", "    if (!c || statusDe(c) === status || STATUS_ORDEM.indexOf(status) < 0) return;\n    if (lgPedeNumero(c, status)) return;   /* protocolar pede o número do processo */\n    persistPatch(c, { status: status, statusDesde: new Date().toISOString() });")
rep("        if (!c || statusDe(c) === novoStatus) return;\n        persistPatch(c, { status: novoStatus, statusDesde: new Date().toISOString() });", "        if (!c || statusDe(c) === novoStatus) return;\n        if (lgPedeNumero(c, novoStatus)) return;   /* protocolar pede o número do processo */\n        persistPatch(c, { status: novoStatus, statusDesde: new Date().toISOString() });")
rep("    if (erro){ qs('formError').textContent = erro; return; }\n\n    var casoAnterior = editingId", "    if (!erro && formState.status === 'protocolado' && formState.tipo === 'inicial' && !numeroProcesso && !(qs('semProcessoInput') && qs('semProcessoInput').checked)){   /* protocolar pede o número (ou a marcação de que não há processo) */\n      var antP = editingId ? casos.filter(function(x){ return x.id === editingId; })[0] : null;\n      if (!antP || statusDe(antP) !== 'protocolado') erro = 'Informe o número do processo gerado no protocolo (ou marque que esta inicial não tem processo).';\n    }\n    if (erro){ qs('formError').textContent = erro; return; }\n\n    var casoAnterior = editingId")

rep("function repasseDoc(doc){\n  var r = doc && doc.repasse;", "function repasseDoc(doc){\n  var rd = rcRepasseDeDivisao(doc); if (rd !== undefined) return rd;   /* divisão entre advogados (5.6) */\n  var r = doc && doc.repasse;")
rep("    u.parceiro = r ? String(r.parceiro || '').trim() : '';\n  });", "    u.parceiro = r ? String(r.parceiro || '').trim() : '';\n    rcAjustarUnidade(u, doc);   /* pagamento já feito: vale a divisão e a conta daquele momento */\n  });")
rep("        if (!pagoV) n.recebidoEm = agora;\n        else if (v && v.recebidoEm) n.recebidoEm = v.recebidoEm;\n      } else if ('recebidoEm' in n){\n        delete n.recebidoEm;\n      }", "        if (!pagoV){ n.recebidoEm = agora; rcCarimbarDivisao(n, novo, agora); }\n        else if (v && v.recebidoEm) n.recebidoEm = v.recebidoEm;\n      } else if ('recebidoEm' in n){\n        delete n.recebidoEm; delete n.divisaoRec;\n      }")
rep("    if (!esRespAplicar('casos', dados, qs('formError'))) return;\n", "    if (!esRespAplicar('casos', dados, qs('formError'))) return;\n    if (!rcDivAplicar('casos', dados, qs('formError'))) return;\n")
rep("    if (!esRespAplicar('termosAcordo', dados, qs('formErrorAcordo'))) return;\n", "    if (!esRespAplicar('termosAcordo', dados, qs('formErrorAcordo'))) return;\n    if (!rcDivAplicar('termosAcordo', dados, qs('formErrorAcordo'))) return;\n")
rep("    if (!esRespAplicar('alvaras', dados, qs('formErrorAlvara'))) return;\n", "    if (!esRespAplicar('alvaras', dados, qs('formErrorAlvara'))) return;\n    if (!rcDivAplicar('alvaras', dados, qs('formErrorAlvara'))) return;\n")
rep("    try{ esBarra(); }catch(e){}\n    if (tab === 'inicio'){ renderResumoGeral();", "    try{ esBarra(); }catch(e){}\n    try{ rcDesenharInicio(); }catch(e){}\n    if (tab === 'inicio'){ renderResumoGeral();")
repm('id="rcInicio"', '      <div class="ini-atencao">\n', '      <div class="ini-atencao">\n  <div id="rcInicio"></div>\n')
# ---------- Fase 5, etapa 5.7: o app por papel (ganchos; cliente/papel.js tem a lógica) ----------
rep('<div class="dr-grp">Financeiro</div>', '<div class="dr-grp" id="drGrpFin">Financeiro</div>')
rep('    <button type="button" class="bt-it" data-tab="alvaras"><svg><use href="#ic-lc-stamp"/></svg><span>Alvarás</span></button>\n',
    '    <button type="button" class="bt-it" data-tab="alvaras"><svg><use href="#ic-lc-stamp"/></svg><span>Alvarás</span></button>\n    <button type="button" class="bt-it bt-so" data-tab="agenda"><svg><use href="#ic-lc-calendar-clock"/></svg><span>Agenda</span></button>\n')
rep("  function setActiveTab(tab){\n    if (!TITULOS_TELA[tab]) tab = 'inicio';\n", "  function setActiveTab(tab){\n    if (!TITULOS_TELA[tab]) tab = 'inicio';\n    try{ tab = ppAbaValida(tab); }catch(e){}\n")
rep("    itens.sort(function(a,b){\n      if (a.ordem !== b.ordem) return a.ordem - b.ordem;\n      if (a.ordem === 1) return String(a.dataOrdenacao).localeCompare(String(b.dataOrdenacao));",
    "    try{ itens = itens.filter(ppItemAtencaoOk); }catch(e){}\n    itens.sort(function(a,b){\n      if (a.ordem !== b.ordem) return a.ordem - b.ordem;\n      if (a.ordem === 1) return String(a.dataOrdenacao).localeCompare(String(b.dataOrdenacao));")
rep("  function abrirRelMurilo(mes, modo, cliente){\n", "  function abrirRelMurilo(mes, modo, cliente){\n    if (!ppDono()){ if (ppPapel() !== 'advogado') return; if (!(modo === 'murilo' && document.documentElement.classList.contains('pd-murilo'))) modo = 'proprio'; }   /* o advogado abre o relatório do Murilo só se tem parcelas em pagamento separado */\n")
rep("  function atualizarAvisosSistema(){\n    var el = qs('avisoSistema');\n    if (!el) return;\n", "  function atualizarAvisosSistema(){\n    var el = qs('avisoSistema');\n    if (!el || !ppDono()) return;\n")
def so_dono(nome, assinatura, corpo_inicio):
    """a função passa a esperar o servidor dizer quem é a pessoa e só roda para o proprietário (outros não pedem o que é dele)"""
    if 'function ' + nome + '0(' in s: return
    rep(assinatura, 'function ' + nome + '(' + corpo_inicio + '){ var a = arguments; return ppDonoP().then(function(ok){ return ok ? ' + nome + '0.apply(null, a) : null; }); }\n' + assinatura.replace('function ' + nome, 'function ' + nome + '0'))

so_dono('impVerRecebidos', 'function impVerRecebidos(){', '')
so_dono('prCarregarCorte', 'function prCarregarCorte(){', '')
so_dono('impCarregarCfg', 'function impCarregarCfg(){', '')
so_dono('impAutoLer', 'function impAutoLer(n){', 'n')
rep("function impTalvezAuto(){\n  if (!window.__SERVIDOR || impS.autoRodando) return;\n", "function impTalvezAuto(){\n  if (!window.__SERVIDOR || impS.autoRodando) return;\n  if (window.__horusEu && window.__horusEu.pronto && window.__horusEu.papel !== 'proprietario') return;   /* o cadastro automático de processos é do proprietário */\n")
repm('id="ppHon"', '      <div class="ini-atencao">\n  <div id="rcInicio"></div>\n', '      <div class="ini-atencao">\n  <div id="ppHon"></div>\n  <div id="rcInicio"></div>\n')
rep("stats.count + (stats.count === 1 ? ' caso ativo' : ' casos ativos') + ' · ' + fmtMoeda(stats.total) + ' em honorários';", "stats.count + (stats.count === 1 ? ' caso ativo' : ' casos ativos') + (ppVerTotais() ? ' · ' + fmtMoeda(stats.total) + ' em honorários' : '');")
rep("s.count + (s.count===1?' termo de acordo':' termos de acordo') + ' · ' + fmtMoeda(s.total) + ' em honorários';", "s.count + (s.count===1?' termo de acordo':' termos de acordo') + (ppVerTotais() ? ' · ' + fmtMoeda(s.total) + ' em honorários' : '');")
rep("s.count + (s.count===1?' alvará':' alvarás') + ' · ' + fmtMoeda(s.total) + ' em honorários';", "s.count + (s.count===1?' alvará':' alvarás') + (ppVerTotais() ? ' · ' + fmtMoeda(s.total) + ' em honorários' : '');")
rep("Pagamento à vista — '+fmtData(c.avista.data)+'</label><span class=\"p-info\">'+fmtMoeda(c.valorHonorarios)+'</span></div>';", "Pagamento à vista — '+fmtData(c.avista.data)+'</label><span class=\"p-info\">'+fmtMoeda(c.valorHonorarios)+ppPor(c.avista)+'</span></div>';")
rep("(!p.pago && parcP > 0 ? ' (falta '+fmtMoeda(Math.max(0, p.valor - parcP))+')' : '')+'</span></div>';", "(!p.pago && parcP > 0 ? ' (falta '+fmtMoeda(Math.max(0, p.valor - parcP))+')' : '')+ppPor(p)+'</span></div>';")
rep("qs('subtitle').textContent = 'Notificações, backup e exportações';", "qs('subtitle').textContent = ppDono() ? 'Notificações, backup e exportações' : 'Senha, aparelhos e avisos neste celular';")
rep("qs('subtitle').textContent = ativos.length + (ativos.length === 1 ? ' cliente' : ' clientes') + ' · ' + fmtMoeda(tot.receber) + ' a receber';", "qs('subtitle').textContent = ativos.length + (ativos.length === 1 ? ' cliente' : ' clientes') + (ppVerTotais() ? ' · ' + fmtMoeda(tot.receber) + ' a receber' : '');")
rep("(r.receber > 0.004 && !c.arquivado ? '<button type=\"button\" class=\"btn btn-ghost\" style=\"padding:6px 12px;font-size:var(--t3);\" data-cli-cobrar=\"'", "(r.receber > 0.004 && !c.arquivado && ppPodeCobrar() ? '<button type=\"button\" class=\"btn btn-ghost\" style=\"padding:6px 12px;font-size:var(--t3);\" data-cli-cobrar=\"'")
rep("'<button type=\"button\" class=\"btn btn-ghost\" data-pf=\"cobrar\">' + (c.pagador === 'murilo' ? 'Relatório do Murilo' : 'Cobrar') + '</button>' +", "(ppPodeCobrar() ? '<button type=\"button\" class=\"btn btn-ghost\" data-pf=\"cobrar\">' + (c.pagador === 'murilo' ? 'Relatório do Murilo' : 'Cobrar') + '</button>' : '') +")
rep("  function abrirBaixa(opts){\n", "  function abrirBaixa(opts){\n    if (!ppPodeReceber()) return;   /* o estagiário não registra recebimento */\n")
rep("""<span class="badge origem-'+c.origem+'">'+ORIGEM_LABEL[c.origem]+'</span><span class="badge">'+TIPO_LABEL[c.tipo]+'</span>'""", """<span class="badge origem-'+(c.origem||'murilo')+'">'+(ORIGEM_LABEL[c.origem]||'—')+'</span><span class="badge">'+(TIPO_LABEL[c.tipo]||'—')+'</span>'""")
rep("""<div class="prio-tag"><span class="prio-dot p-'+c.prioridade+'"></span>'+PRIO_LABEL[c.prioridade]+'</div>'""", """<div class="prio-tag"><span class="prio-dot p-'+(c.prioridade||'normal')+'"></span>'+(PRIO_LABEL[c.prioridade]||PRIO_LABEL.normal||'')+'</div>'""")
rep("  if (storageMode === 'db' && configRef) return Promise.resolve(configRef.doc('obra').set(dados));", "  if (storageMode === 'db' && configRef) return Promise.resolve(configRef.doc('obra').set(patch, { mesclar: true }));   /* só o que mudou: o servidor junta ao que está gravado (F-05) */")
rep("  if (storageMode === 'db' && configRef) return Promise.resolve(configRef.doc('extratos').set(dados));", "  if (storageMode === 'db' && configRef) return Promise.resolve(configRef.doc('extratos').set(patch, { mesclar: true }));   /* só o que mudou (F-05) */")

# ---------- Delegadas: a "planilha" de tarefas delegadas da equipe (cliente/delegadas.js tem a lógica) ----------
repm('id="bodyDelegadas"', '  <div id="bodyAnalises" style="display:none;">', '  <div id="bodyDelegadas" style="display:none;">\n    <div class="ob-wrap" id="dgWrap"></div>\n  </div>\n\n  <div id="bodyAnalises" style="display:none;">')
repm('data-tab="delegadas"', '      <button type="button" class="dr-it" data-tab="publicacoes" title="Publicações do Diário Oficial">', '      <button type="button" class="dr-it" data-tab="delegadas" title="Tarefas delegadas da equipe"><svg><use href="#ic-lc-list-checks"/></svg><span class="lab">Delegadas</span><span class="dr-n red" id="menuNDelegadas"></span></button>\n      <button type="button" class="dr-it" data-tab="publicacoes" title="Publicações do Diário Oficial">')
rep('<symbol id="ic-news" ', '<symbol id="ic-delegadas" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1.5 1.5L7 5M3.5 12l1.5 1.5L7 11M3.5 18l1.5 1.5L7 17"/></symbol>\n<symbol id="ic-news" ')
rep("    qs('bodyAgenda').style.display = (tab === 'agenda') ? '' : 'none';\n", "    qs('bodyAgenda').style.display = (tab === 'agenda') ? '' : 'none';\n    qs('bodyDelegadas').style.display = (tab === 'delegadas') ? '' : 'none';\n")
if "tab === 'delegadas') ? 'none'" not in s:
    s = s.replace("tab === 'publicacoes' || tab === 'agenda' || tab === 'processos'", "tab === 'publicacoes' || tab === 'agenda' || tab === 'delegadas' || tab === 'processos'")
rep("    else if (tab === 'agenda') agRender();\n", "    else if (tab === 'agenda') agRender();\n    else if (tab === 'delegadas') dgAbrir();\n")
rep("agenda:'Agenda',", "agenda:'Agenda', delegadas:'Delegadas',")
rep("    else if (activeTab === 'agenda') qs('subtitle').textContent = 'Prazos, audiências e tarefas · feriados do TJGO';", "    else if (activeTab === 'agenda') qs('subtitle').textContent = 'Prazos, audiências e tarefas · feriados do TJGO';\n    else if (activeTab === 'delegadas') qs('subtitle').textContent = 'Tarefas delegadas da equipe · todos veem, lançam e concluem';")


# ---------- Delegadas (etapa 2): contas fixas do escritório na Central de atenção ----------
repm("dgFixasAtencao().forEach(function(it){ itens.push", "    try{ itens = itens.filter(ppItemAtencaoOk); }catch(e){}\n    itens.sort(function(a,b){", "    try{ if (typeof dgFixasAtencao === 'function') dgFixasAtencao().forEach(function(it){ itens.push({ origem:'fixa', ordem:1, dataOrdenacao: it.data, atrasado: it.data < hoje, it: it }); }); }catch(e){ console.error('contas fixas', e); }\n    try{ itens = itens.filter(ppItemAtencaoOk); }catch(e){}\n    itens.sort(function(a,b){")
rep("      if (x.origem === 'obra') return ob7LinhaAviso(x.a);\n", "      if (x.origem === 'fixa') return dgFixaChip(x.it, x.atrasado);\n      if (x.origem === 'obra') return ob7LinhaAviso(x.a);\n")


repm("dgTFixasAtencao().forEach(function(it){ itens.push", "    try{ itens = itens.filter(ppItemAtencaoOk); }catch(e){}\n    itens.sort(function(a,b){", "    try{ if (typeof dgTFixasAtencao === 'function') dgTFixasAtencao().forEach(function(it){ itens.push({ origem:'tfixa', ordem:1, dataOrdenacao: it.data, atrasado: it.atrasada, it: it }); }); }catch(e){ console.error('tarefas fixas', e); }\n    try{ itens = itens.filter(ppItemAtencaoOk); }catch(e){}\n    itens.sort(function(a,b){")
rep("      if (x.origem === 'fixa') return dgFixaChip(x.it, x.atrasado);\n", "      if (x.origem === 'fixa') return dgFixaChip(x.it, x.atrasado);\n      if (x.origem === 'tfixa') return dgTFixaCentralChip(x.it);\n")
repm("ptAtencao().forEach(function(p){ itens.push", "    try{ itens = itens.filter(ppItemAtencaoOk); }catch(e){}\n    itens.sort(function(a,b){", "    try{ if (typeof ptAtencao === 'function'){ ptAtencao().forEach(function(p){ itens.push({ origem:'pet', ordem:0, dataOrdenacao:0, p: p }); }); var ua = ptUsoAlerta(); if (ua) itens.push({ origem:'petuso', ordem:0, dataOrdenacao:0, u: ua }); } }catch(e){ console.error('petições', e); }\n    try{ itens = itens.filter(ppItemAtencaoOk); }catch(e){}\n    itens.sort(function(a,b){")
rep("      if (x.origem === 'tfixa') return dgTFixaCentralChip(x.it);\n", "      if (x.origem === 'tfixa') return dgTFixaCentralChip(x.it);\n      if (x.origem === 'pet') return ptCentralChip(x.p);\n      if (x.origem === 'petuso') return ptUsoChip(x.u);\n")

# Ícones (<symbol>): as regras que inserem ic-agenda, ic-sync e ic-delegadas antes de outro símbolo se atrapalham entre si e a cada montagem repetiam o símbolo (ids repetidos na página).
# Aqui fica só a primeira ocorrência de cada id, então rodar de novo nunca multiplica.
_vistos = set()
def _unico(m):
    if m.group(1) in _vistos: return ''
    _vistos.add(m.group(1)); return m.group(0)
s = re.sub(r'<symbol id="([^"]+)"[^>]*>.*?</symbol>\n?', _unico, s, flags=re.S)
# os ajustes "rep" que se sobrepõem se reaplicam a cada montagem e acumulam cópias idênticas (inofensivas, mas incham o arquivo): normaliza
s = re.sub(r"(processos:'Processos', delegadas:'Delegadas', )+", "processos:'Processos', delegadas:'Delegadas', ", s)
_PRE = ('try{', 'qs(', 'else if', 'if (tab', 'if (activeTab')
_l = s.split('\n'); _mudou = True
while _mudou:   # blocos de 1 a 4 linhas repetidos em seguida viram um só
    _mudou = False
    for _k in (1, 2, 3, 4):
        _i = 0
        while _i + 2 * _k <= len(_l):
            _b = _l[_i:_i + _k]
            if all(x.strip().startswith(_PRE) for x in _b) and _b == _l[_i + _k:_i + 2 * _k]:
                del _l[_i + _k:_i + 2 * _k]; _mudou = True
            else: _i += 1
s = '\n'.join(_l)
s = re.sub(r'\n{4,}', '\n\n\n', s)   # cada montagem deixava uma linha em branco a mais onde tirava um ícone repetido: limita a 2 linhas em branco seguidas, então rodar de novo não muda mais nada
open(R + 'cliente/index.fonte.html', 'w', encoding='utf-8').write(s)
print('montado')

# (o rcDiv_* das fichas de Inicial, Acordo e Alvará agora faz parte do HTML fixo, no bloco Responsáveis)
# ---------- Fase 5, etapa 5.4: advogados responsáveis e escopo "Meus | Escritório" (ganchos; cliente/responsaveis.js tem a lógica) ----------

# ---------- Familiar: a barra de baixo do celular ganha "Construção" (só aparece para o familiar com o módulo; ver cliente/papel.js) ----------
rep('<button type="button" class="bt-it" id="btMais">', '<button type="button" class="bt-it bt-fam" data-tab="obra"><svg><use href="#ic-lc-hammer"/></svg><span>Construção</span></button>\n    <button type="button" class="bt-it" id="btMais">')
open(R + 'cliente/index.fonte.html', 'w', encoding='utf-8').write(s)

# ---------- gera public/index.html (o que vai para o ar) a partir do arquivo legível: sem comentários nem espaços ----------
import subprocess
subprocess.run(['node', R + 'cliente/minificar.mjs'], check=True)

# mapa curto do código para consulta barata (docs/MAPA-CODIGO.md)
subprocess.run(['python3', R + 'cliente/mapa.py'], check=True)
