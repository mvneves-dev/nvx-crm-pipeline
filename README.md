# NVX CRM Pipeline

CRM B2B para gerir oportunidades, atividades e metas de uma operação comercial brasileira.

![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-estrito-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-build-646cff?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-0891b2?logo=tailwindcss&logoColor=white)

## Visão geral

O NVX CRM Pipeline organiza a operação comercial em dois funis de demonstração, Vendas B2B e Expansão & Upsell, e permite cadastrar outros pipelines. O fluxo é inspirado no Pipedrive, com etapas configuráveis, próxima atividade visível no card e movimentações registradas no histórico do negócio.

A aplicação roda inteiramente no cliente e persiste os registros no `localStorage` do navegador. A base de demonstração simula contas e negociações B2B brasileiras, com datas relativas à primeira abertura ou restauração. Use os seletores de perfil e usuário na barra lateral para explorar as permissões.

## Módulos

| Módulo | Recursos |
| --- | --- |
| Dashboard e previsão | KPIs comerciais, previsão mensal de fechamento em SVG, metas da equipe, negócios estagnados e atividades que exigem atenção. |
| Funil multi-pipeline | Kanban com arrastar e soltar nativo do HTML5, tabela ordenável, filtros por responsável, prioridade e status, indicador de próxima atividade e alerta de estagnação. |
| Painel 360° do negócio | Produtos recorrentes e pontuais, descontos, previsão ponderada, alterações de etapa, motivos de perda, reabertura, notas e atividades com registro automático na linha do tempo. |
| Central de atividades | Agenda agrupada por urgência, filtros, cadastro, conclusão, reabertura e exportação CSV. |
| Empresas e contatos | Diretório pesquisável, CRUD conforme o perfil, contatos vinculados, atalhos de e-mail e WhatsApp e abertura do painel 360° pela ficha da empresa. |
| Relatórios, metas e comissões | Conversão por etapa, motivos de perda, composição de receita em SVG e ranking de atingimento, com exportação de negócios e desempenho da equipe. |
| Configurações e backup | Workspace, etapas, metas, catálogo, motivos de perda e backup JSON com validação estrutural e de vínculos. |

## Destaques de engenharia

- **TypeScript estrito.** O domínio, o store, as interfaces e as exportações têm contratos tipados, sem `any`.
- **Métricas comerciais puras.** A receita ponderada aplica a probabilidade da etapa ao valor líquido do negócio. O ciclo médio considera o intervalo entre criação e ganho, e a estagnação considera o tempo excedido na etapa atual.
- **Conversão pelo histórico.** Cada negócio conta uma vez por transição entre etapas consecutivas. O relatório usa o valor atual dos negócios que avançaram e sinaliza quando os eventos disponíveis são insuficientes para calcular a taxa.
- **Gráficos SVG e exportação local.** Os gráficos dispensam bibliotecas de visualização. O CSV usa BOM UTF-8 e separador por ponto e vírgula para facilitar a abertura no Excel em português.
- **Estado e integridade.** O store separa o escopo de leitura das regras de escrita e valida referências entre empresas, contatos, negócios e demais registros antes de persistir alterações ou aceitar um backup.

## Perfis de acesso

| Área | Administrador | Gestor | Vendedor |
| --- | --- | --- | --- |
| Negócios e atividades | Gerencia toda a operação | Gerencia toda a operação | Gerencia os próprios registros |
| Empresas e contatos | Consulta e gerencia todo o diretório | Consulta e gerencia todo o diretório | Consulta todo o diretório e gerencia seus cadastros |
| Relatórios e metas | Desempenho e exportação da equipe | Desempenho e exportação da equipe | Desempenho, meta e comissão individuais |
| Configurações | Gerencia o workspace, a equipe e todos os recursos | Gerencia pipelines, catálogo, motivos de perda e metas | Consulta as configurações no seu escopo |
| Backup JSON | Exporta, importa e restaura os dados | Restrito ao administrador | Restrito ao administrador |

O RBAC faz parte da demonstração no cliente. Os seletores permitem simular perfis e usuários sem autenticação em servidor.

## Estrutura do projeto

```text
src/
├── App.tsx
├── main.ts
├── index.css
├── components/
│   ├── activities/
│   ├── dashboard/
│   ├── directory/
│   ├── layout/
│   ├── pipeline/
│   ├── reports/
│   ├── settings/
│   ├── shared/
│   └── crmUi.ts
├── data/
│   ├── crmAccess.ts
│   ├── seedData.ts
│   └── validateCrmState.ts
├── hooks/
│   └── useCrmStore.ts
├── types/
│   └── crm.ts
└── utils/
    ├── crmDates.ts
    ├── crmMetrics.ts
    ├── downloadFile.ts
    └── exportCsv.ts
```

## Como rodar localmente

```bash
git clone https://github.com/mvneves-dev/nvx-crm-pipeline.git
cd nvx-crm-pipeline
npm install
npm run dev
```

O build verifica os tipos e gera os arquivos de produção em `dist/`.

```bash
npm run build
```

## Autor

[Marcus Vinícius Neves](https://github.com/mvneves-dev)
