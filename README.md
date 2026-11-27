# 123 — Shopify App

Aplicação Shopify desenvolvida com React Router, Shopify App React Router e Prisma. Integra funcionalidades de gestão de produtos, exportação de dados, processamento de webhooks, descontos automáticos e uma extensão de tema.

## 1. Tecnologias utilizadas

- **Node.js:** >= 22.12
- **React Router:** 7.18.2
- **React:** 18.3.1
- **Shopify App React Router:** 3.0.1
- **Prisma:** 6.19.0
- **Base de dados:** SQLite
- **TypeScript:** 5.9.3
- **Shopify CLI:** para desenvolvimento e deployment

## 2. Pré-requisitos

Antes de executar a aplicação, é necessário ter instalado:

- Node.js (versão 22.12 ou superior)
- npm
- Uma conta Shopify Partner
- Uma loja Shopify de desenvolvimento
- Shopify CLI

Verificar as versões instaladas:

```bash
node -v
npm -v
shopify version
```

## 3. Instalação

Clonar o repositório e entrar na pasta do projeto:

```bash
git clone <URL_DO_REPOSITORIO>
cd 123
```

Instalar as dependências:

```bash
npm install
```

## 4. Configuração da Shopify

A aplicação utiliza a Shopify CLI para estabelecer a ligação à loja de desenvolvimento.

Se necessário, autenticar:

```bash
shopify auth login
```

Associar o projeto a uma aplicação Shopify existente:

```bash
npm run config:link
```

Para selecionar uma configuração existente:

```bash
npm run config:use
```

As configurações da aplicação encontram-se no ficheiro:

```text
shopify.app.toml
```

Este ficheiro define, entre outros elementos:

- Identificação da aplicação;
- Permissões de acesso (scopes);
- URLs de redirecionamento;
- Webhooks subscritos;
- Configuração de eventos.

A aplicação utiliza atualmente os seguintes scopes:

- `write_products`
- `write_discounts`
- `read_orders`

As permissões devem corresponder às funcionalidades efetivamente utilizadas pela aplicação.

## 5. Base de dados

A aplicação utiliza Prisma com SQLite para persistência de dados.

O schema encontra-se em:

```text
prisma/schema.prisma
```

Preparar a base de dados e gerar o Prisma Client:

```bash
npm run setup
```

Este comando executa:

```bash
prisma generate
prisma migrate deploy
```

## 6. Executar em desenvolvimento

Para iniciar a aplicação:

```bash
npm run dev
```

A Shopify CLI trata do ambiente de desenvolvimento, incluindo a ligação à loja e a disponibilização da aplicação.

Depois de iniciar, seguir o endereço apresentado no terminal para abrir a aplicação no Shopify Admin.

### Variáveis de ambiente

A aplicação utiliza a configuração de ambiente disponibilizada pela Shopify CLI.

Para consultar ou sincronizar as variáveis de ambiente:

```bash
npm run env
```

Não devem ser adicionados tokens, passwords ou outras credenciais diretamente ao repositório Git.

## 7. Funcionalidades implementadas

### 7.1 Gestão de produtos

- Listagem de produtos da loja;
- Paginação dos resultados;
- Edição do título dos produtos;
- Gestão de metafields;
- Notificações Toast para feedback das operações;
- GraphiQL para consulta e exploração da Shopify Admin API.

### 7.2 Webhooks

A aplicação recebe e processa os seguintes eventos:

- `orders/create` — criação de encomendas;
- `products/update` — atualização de produtos;
- `app/uninstalled` — desinstalação da aplicação;
- `app/scopes_update` — alteração das permissões;
- `customers/data_request` — pedido de dados de clientes;
- `customers/redact` — pedido de eliminação de dados de clientes;
- `shop/redact` — pedido de eliminação de dados da loja.

Os webhooks são autenticados através dos mecanismos disponibilizados pela Shopify App React Router.

A aplicação utiliza o identificador do webhook para evitar o registo repetido do mesmo evento.

### 7.3 Bulk Export

A aplicação disponibiliza a exportação de produtos e variantes através de Shopify Bulk Operations.

O processo inclui:

1. Iniciar uma operação de exportação;
2. Consultar o estado da operação;
3. Obter os dados disponibilizados pela Shopify;
4. Converter os resultados para CSV;
5. Descarregar o ficheiro.

Os campos exportados incluem:

- Product ID;
- Title;
- Status;
- Variant ID;
- SKU;
- Price;
- Stock.

### 7.4 Desconto automático

A aplicação inclui uma Shopify Function para aplicar descontos por quantidade.

A regra implementada aplica um desconto de 10% quando a quantidade do produto atinge pelo menos 3 unidades.

A extensão encontra-se em:

```text
extensions/quantity-discount
```

### 7.5 Theme App Extension

A aplicação inclui uma extensão de tema que permite apresentar uma mensagem promocional associada ao produto.

A extensão encontra-se em:

```text
extensions/promotion-message
```

O bloco permite:

- Apresentar uma mensagem promocional através de um metafield;
- Configurar a cor do texto;
- Configurar a cor de fundo;
- Integrar o bloco no editor de temas Shopify.

## 8. Estrutura do projeto

```text
123/
├── app/
│   ├── routes/
│   │   ├── webhooks.*
│   │   ├── app.export-products.tsx
│   │   ├── app.export-download.tsx
│   │   └── ...
│   ├── shopify.server.ts
│   └── ...
├── extensions/
│   ├── quantity-discount/
│   ├── promotion-message/
│   └── discount-app-action-link/
├── prisma/
│   └── schema.prisma
├── shopify.app.toml
├── package.json
└── README.md
```

## 9. Comandos disponíveis

| Comando | Descrição |
|---|---|
| `npm run dev` | Inicia o ambiente de desenvolvimento Shopify |
| `npm run build` | Cria a build de produção |
| `npm run start` | Inicia o servidor de produção |
| `npm run setup` | Gera o Prisma Client e aplica migrações |
| `npm run typecheck` | Executa a verificação TypeScript |
| `npm run lint` | Executa o ESLint |
| `npm run deploy` | Publica a aplicação através da Shopify CLI |
| `npm run config:link` | Liga o projeto a uma aplicação Shopify |
| `npm run config:use` | Seleciona uma configuração Shopify |

## 10. Build e validação

Antes de publicar alterações, executar:

```bash
npm run typecheck
npm run lint
npm run build
```

Para publicar a aplicação:

```bash
npm run deploy
```

A publicação das extensões deve ser efetuada através do processo de deployment da Shopify CLI.

## 11. Considerações de segurança

- Os pedidos administrativos são autenticados através dos mecanismos da Shopify.
- Os webhooks utilizam a autenticação disponibilizada pela Shopify App React Router.
- As permissões solicitadas devem limitar-se às necessárias para as funcionalidades implementadas.
- As credenciais e tokens de acesso não devem ser guardados no repositório.
- Os pedidos de privacidade Shopify devem ser tratados de acordo com os requisitos de proteção de dados aplicáveis.

## 12. Notas de desenvolvimento

A aplicação foi desenvolvida e testada numa loja Shopify de desenvolvimento.

Para testar alterações, recomenda-se utilizar uma loja de desenvolvimento e verificar:

- Operações de leitura e edição de produtos;
- Criação e atualização de encomendas e produtos;
- Exportação de produtos e variantes;
- Aplicação do desconto por quantidade;
- Apresentação e configuração do bloco no editor de temas;
- Receção dos webhooks.

---

**Projeto:** 123  
**Plataforma:** Shopify  
**Framework:** React Router  
**Base de dados:** SQLite com Prisma