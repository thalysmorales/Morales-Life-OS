"""Aplica as mudanças do Financeiro 2.1 em app.js e sw.js. Rode na pasta do projeto: python aplicar_patch_financeiro.py"""
import re, shutil, sys

def patch(path, steps):
    src = open(path, encoding='utf-8').read(); out = src; falhas = []
    for nome, pat, rep, regex in steps:
        novo, n = (re.subn(pat, rep, out, flags=re.M) if regex else (out.replace(pat, rep), int(pat in out)))
        if n == 0: falhas.append(nome)
        out = novo
    if falhas:
        print(f'ERRO em {path}: não encontrei {falhas}. Nada foi alterado.'); sys.exit(1)
    shutil.copy(path, path + '.bak'); open(path, 'w', encoding='utf-8').write(out); print(f'{path} atualizado (backup em {path}.bak)')

patch('app.js', [
 ('import', "'use strict';\n", "'use strict';\nimport * as FIN from './financeiro.js';\n", False),
 ('financeData', r'^function financeData\(\).*$', 'const financeData = () => FIN.data();', True),
 ('financeSummary', r'^function financeSummary\(\).*$', 'const financeSummary = () => FIN.summary();', True),
 ('financePage', r'^function financePage\(\).*$', 'const financePage = () => FIN.page();', True),
 ('schema', r'^\s*financeiro: \[.*\],?\s*$', '    financeiro: FIN.SCHEMA,', True),
 ('seeds antigos', r"^\s*\['fin-.*\n", '', True),
 ('seed novo', "await saveSilent(id, data) }\n", "await saveSilent(id, data) }\n    await FIN.seed();\n", False),
 ('exclusao', 'deleted: false', 'deleted: data.deleted === true', False),
 ('valor vazio', "if (name === 'amount' && r) val", "if (name === 'amount' && r && r.amount != null) val", False),
 ('versao', 'else data.module = editingModule;', "else { data.module = editingModule; if (editingModule === 'financeiro') data.v = 2; }", False),
 ('init', "$('#auth-toggle').onclick =", "FIN.init({ active, esc, money, today, dateBR, toast, openForm, save, saveSilent, render, getRecords: () => records });\n$('#view').addEventListener('click', FIN.onClick);\n$('#view').addEventListener('input', FIN.onInput);\n$('#auth-toggle').onclick =", False),
])
patch('sw.js', [
 ('cache', 'morales-life-os-v2.2', 'morales-life-os-v2.3', False),
 ('arquivo', "'./style.css',", "'./style.css',\n  './financeiro.js',", False),
])
