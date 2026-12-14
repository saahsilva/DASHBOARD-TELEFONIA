# Ateky Internet — Dashboard Telefonia

Plataforma com autenticação por senha, leitura de planilhas Google e indicadores DETRAF, incidentes e PIP.

## Estrutura
- `index.html`: interface completa, temas claro e escuro, indicadores e exportação PNG.
- `api/metrics.js`: API protegida para consultar Google Sheets.
- `package.json`: identificação do projeto.

## Configuração na Vercel
Cadastre **somente no painel da Vercel**, nunca no GitHub, as variáveis:
- `DASHBOARD_PASSWORD`: senha de acesso ao dashboard.
- `GOOGLE_SERVICE_ACCOUNT_JSON`: JSON integral da conta de serviço autorizada a ler as planilhas.

Faça o deploy do repositório como projeto **Other** (sem framework obrigatório), com a raiz do projeto como Root Directory. A API utiliza apenas módulos nativos do Node.js.

## Regras
- DETRAF: seleciona o ano da aba, o mês da coluna A e soma D (a receber), E (a pagar).
- Incidentes: ciclo do dia 26 do mês anterior ao dia 25 do mês selecionado. Data de agrupamento na coluna A; IDs numéricos diretamente na coluna K. Aba `Samara ` (com espaço final) a partir da linha 1189; aba `Henrique` desde o início. Cada ID é contado uma única vez por pessoa. Títulos e células sem ID são ignorados.
- PIP: média aritmética de TIP, TEP e TAP. Entradas salvas **somente no navegador**, por competência, sem sincronização multiusuário.

## Privacidade
Este repositório é público. Nunca adicione senhas, tokens ou a chave privada da conta de serviço aos arquivos.
