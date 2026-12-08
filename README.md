# Morales Life OS — versão 1.0

Sistema pessoal responsivo em HTML, CSS e JavaScript puros. Esta versão parte da Fase 1 criada anteriormente e amplia a estrutura com Firebase Authentication, Cloud Firestore, cache offline, módulos pessoais, assistente local, backup e PWA.

## O que está implementado

- Login e criação de conta por e-mail e senha (Firebase Authentication).
- Cloud Firestore como fonte oficial, com documentos separados por usuário.
- Cache persistente do Firestore no navegador e sincronização automática de gravações quando a conexão retorna.
- Painel com resumo financeiro, compromissos do dia, prazos atrasados e contas pendentes.
- Agenda e rotina: tarefas, compromissos, hábitos, prioridade, status, repetição configurável e observações.
- Financeiro: receitas, despesas, reservas, dívidas, investimentos, parcelas informativas, recorrência informativa e orçamento por categoria.
- Acadêmico, profissional, saúde e social/pessoal.
- Assistente interno baseado em regras e cálculos locais (não é um LLM e não usa API externa).
- Exportação JSON e CSV, restauração/mesclagem de JSON e impressão para PDF.
- PWA instalável, navegação responsiva e cache do app shell.

## 1. Criar o projeto Firebase (plano Spark)

1. Acesse https://console.firebase.google.com/ e crie um projeto.
2. Mantenha o projeto no plano **Spark**. Não vincule uma conta de faturamento/Blaze.
3. Em **Authentication → Sign-in method**, habilite **E-mail/senha**.
4. Em **Firestore Database**, crie um banco de dados em modo de produção.
5. Abra **Firestore Database → Rules** e publique o conteúdo de `firestore.rules` deste projeto.
6. Em **Configurações do projeto → Geral → Seus apps**, registre um app Web e copie o objeto de configuração.
7. Abra `app.js` e substitua os valores de `FIREBASE_CONFIG` no início do arquivo:

```js

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAlFwIoBZo0nPJ5xluwRSBajS9f_RFuXLc",
  authDomain: "morales-life-os.firebaseapp.com",
  projectId: "morales-life-os",
  storageBucket: "morales-life-os.firebasestorage.app",
  messagingSenderId: "540371507005",
  appId: "1:540371507005:web:01c9518524e09b7510d754"
};

```

Use exatamente os valores mostrados no console Firebase. A configuração do Firebase para Web identifica o projeto; ela não substitui as regras de segurança. Nunca coloque chaves privadas de Admin SDK no navegador.

8. Em Authentication → Settings → Authorized domains, confirme que o domínio local de teste e o domínio final do Cloudflare Pages estão autorizados.

## 2. Executar localmente

Não abra `index.html` com duplo clique (`file://`), pois módulos ES e service worker precisam de um servidor HTTP/HTTPS.

Com Python instalado, dentro da pasta do projeto execute:

```bash
python -m http.server 8000
```

Abra `http://localhost:8000`. Crie sua conta e teste login, gravação, atualização, exclusão, exportação e restauração.

## 3. Publicar no Cloudflare Pages

1. Envie todos os arquivos desta pasta para um repositório GitHub.
2. No Cloudflare, abra **Workers & Pages → Create → Pages → Connect to Git**.
3. Selecione o repositório.
4. Como é um site estático sem build, deixe o comando de build vazio e use `.` como diretório de saída (raiz do repositório).
5. Publique. Adicione o domínio final em Firebase Authentication → Authorized domains.
6. Acesse o endereço HTTPS, crie sua conta e teste o PWA.

## 4. Instalar no iPhone

Abra o endereço HTTPS no Safari → Compartilhar → Adicionar à Tela de Início. O comportamento de instalação e notificações em segundo plano pode variar no iOS; esta versão não promete notificações confiáveis em segundo plano.

## 5. Como o offline funciona

O Firestore Web SDK usa `persistentLocalCache` com gerenciamento de múltiplas abas. Os documentos consultados são mantidos em cache e as gravações feitas offline ficam pendentes até a conexão voltar. O app shell e os módulos Firebase já carregados também são armazenados em cache pelo service worker.

A primeira abertura exige internet para carregar os módulos do Firebase e autenticar. Para uso offline, entre na conta e abra os módulos/dados enquanto estiver online antes de ficar sem conexão. O cache não é um backup. Faça exportações JSON periódicas.

Em alterações concorrentes no mesmo documento, o Firestore usa a política de última gravação prevalece. Esta versão não implementa uma tela própria de resolução de conflitos.

## 6. Limites e transparência da versão 1.0

- O campo de repetição da Agenda guarda a regra escolhida, mas ainda não cria automaticamente ocorrências futuras nem exceções individuais por dia.
- Parcelamentos e recorrência financeira são registrados como metadados; esta versão não gera automaticamente lançamentos futuros nem cronograma de parcelas.
- O orçamento permite cadastrar limites mensais, mas ainda não calcula automaticamente o consumo por categoria.
- O assistente interno responde a consultas predefinidas por palavras-chave; não interpreta linguagem livre com inteligência generativa.
- Não há notificações push/segundo plano implementadas.
- A sincronização offline é gerenciada pelo SDK Firestore; o app não implementa uma fila/conflict resolver próprio.
- Os dados são privados pelas regras por UID. Não compartilhe sua senha nem use aparelhos públicos com cache persistente.

## 7. Gratuidade

O projeto foi estruturado para usar Firebase Authentication por e-mail/senha e Cloud Firestore no plano Spark, sem API paga, Cloud Functions, Storage ou serviço de IA pago. O Spark tem cotas gratuitas, não uso ilimitado. Se uma cota de um produto pago por uso for excedida, o Firebase pode interromper esse produto até o próximo ciclo; não faça upgrade para Blaze nem vincule faturamento se a regra for manter o projeto sem cartão e sem cobrança.

Consulte as condições atuais:
- https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
- https://firebase.google.com/docs/firestore/manage-data/enable-offline
- https://firebase.google.com/docs/web/setup

## Estrutura

```text
morales-life-os/
├── index.html
├── style.css
├── app.js
├── sw.js
├── manifest.webmanifest
├── firestore.rules
├── README.md
└── icons/
    ├── icon-192.png / icon-192.svg
    ├── icon-512.png / icon-512.svg
    └── apple-touch-icon.png
```
