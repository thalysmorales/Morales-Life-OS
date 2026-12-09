# Morales Life OS 2.0 — pacote integrado

## Conteúdo
Planner pessoal com Meu dia/timeline, agenda, calendário mensal, rotina semanal, hábitos, projetos, acadêmico, financeiro, pessoal, assistente local, exportação/importação e PWA.

## Instalação
1. Faça backup/commit da pasta atual.
2. Substitua `index.html`, `app.js`, `style.css`, `manifest.webmanifest` e `sw.js` pelos deste pacote.
3. Copie a pasta `icons` (inclui `icon-192.svg`).
4. Mantenha `firestore.rules` existente: a estrutura continua em `users/{uid}/records/{recordId}` e todos os registros incluem `owner`.
5. Execute `python -m http.server 8000` e abra `http://localhost:8000`.
6. Entre com a conta existente. Não crie outra conta se já possui uma.
7. Verifique o módulo Financeiro e a rotina Academia antes de publicar.

## Importação financeira inicial (idempotente)
Na primeira leitura dos dados da conta, o app cria registros com IDs fixos somente se ainda não existirem. Isso evita duplicação e preserva alterações posteriores.
Foram importados:
- Cofrinho iPhone: R$ 1.355,19 (105% CDI, composição informada R$900 + R$454,90 + R$0,29).
- Reserva de emergência: R$178,62.
- Investimento: R$50,00.
- Compra iPhone 17 256 GB: R$5.448,87, registrada como planejada.
- Reembolso à mãe: 10 parcelas de R$454,90, início em janeiro/2027, duas parcelas em setembro/2027.
- Computador/setup: R$273,08, 2 parcelas (valor informado; confirmar se é parcela ou total).
- Luz R$172,19; academia R$36; cabelo R$45; internet R$77,90.
- Diana Modas e Yara Braids: R$200,00 combinados por cliente (R$400,00 no total); sinais de R$50,00 por cliente (R$100,00 recebidos); saldo restante de R$150,00 por cliente (R$300,00 no total).
Nenhuma data de vencimento foi inventada para contas sem data. Água, cujo valor não foi informado, não foi cadastrada. A renda mensal e o salário não foram pré-cadastrados por não haver valor confirmado nesta atualização.

## Regras de segurança
Mantenha suas regras Firestore existentes. Elas exigem autenticação e `owner == uid` na criação/atualização. Nunca coloque chave privada de Admin SDK no navegador. A configuração Web Firebase já está no `app.js`; ela não é uma chave administrativa.

## Gratuidade e limites
Usa Firebase Authentication, Firestore e cache local do SDK. Não usa APIs pagas ou IA externa. O plano Spark tem cotas; não vincule faturamento/Blaze se quiser manter sem cobrança.

## Observações importantes
- Tarefas não concluídas ficam no dia anterior; a transferência é manual.
- Timeline é a visualização principal.
- A ordenação é por horário.
- Rotina semanal é cadastrada separadamente e aparece nos dias definidos.
- Conclusões das ocorrências de rotina são armazenadas separadamente do modelo.
- Antes de usar dados financeiros para decisões, confira os registros importados e complete vencimentos/status que não foram informados.
