# Consulta CNPJ · dados públicos da Receita Federal

Aplicação web estática para consultar CNPJs, um a um ou em lote, e classificar a procedência de cada um. Ela devolve situação cadastral, CNAE, razão social, telefone e e-mail cadastrados e sócio-administrador.

Não precisa de servidor nem de instalação: abra o `index.html` no Chrome ou no Edge.

## Estrutura

```
consulta-cnpj/
├── index.html          Página (marcação)
├── README.md           Este arquivo
├── css/
│   └── styles.css      Estilos
└── js/
    ├── util.js         $(), normalização e validação de CNPJ, formatação de CNAE e telefone, escape de HTML
    ├── cache.js        Cache das consultas no localStorage
    ├── providers.js    Fontes de dados (BrasilAPI, OpenCNPJ, CNPJ.ws) e ordem de tentativa
    ├── classify.js     Regras de procedência e escolha do sócio-administrador
    ├── zip.js          Leitura e gravação de ZIP (base do .xlsx)
    ├── xlsx-reader.js  Leitor de .xlsx
    ├── xlsx-writer.js  Gravador de .xlsx
    ├── csv.js          Leitor de CSV (separador e codificação)
    ├── batch.js        Estado da aplicação e execução do lote
    ├── table.js        Tabela de resultados, detalhes, indicadores e filtros
    ├── export.js       Exportação para Excel e CSV
    ├── base.js         Carga da base (.xlsx/.csv), filtro e arrastar e soltar
    └── app.js          Botões e inicialização (sempre o último)
```

## Ordem dos scripts

Os arquivos são scripts comuns, não módulos ES. Assim a página funciona aberta direto do disco (`file://`), onde o navegador bloqueia módulos. Todos dividem o mesmo escopo global. Por isso a ordem no `index.html` importa:

1. **Definições** (não mexem na página ao carregar): `util`, `cache`, `providers`, `classify`, `zip`, `xlsx-reader`, `xlsx-writer`, `csv`, `batch`.
2. **Ligações com a página** (registram eventos): `table`, `export`, `base`.
3. **`app.js` por último:** liga os botões e desenha o estado inicial.

Um arquivo novo entra antes do `app.js`. Se ele só define funções, vai no grupo 1.

## Como usar

1. **Carregar a base:** arraste a planilha (.xlsx ou .csv) para a página. A coluna CNPJ é encontrada sozinha. Se houver a coluna "Cliente", o filtro "Não cadastrado" já vem marcado.
2. **Preparar o lote:** clique em **Usar estes CNPJs no lote** e depois em **Iniciar lote**. Dá para pausar, cancelar e retomar: o cache guarda o que já foi consultado.
3. **Exportar:** use **Exportar Excel**. O CNPJ sai como texto com 14 dígitos, as colunas da base vão junto e há uma aba de resumo por município.

## Fontes e limites

| Fonte | Endereço | Limite informado |
| --- | --- | --- |
| BrasilAPI | `brasilapi.com.br/api/cnpj/v1/{cnpj}` | não publicado; responde 429 quando excede |
| OpenCNPJ | `kitana.opencnpj.com/cnpj/{cnpj}` | 100 por minuto |
| CNPJ.ws (pública) | `publica.cnpj.ws/cnpj/{cnpj}` | 3 por minuto por IP |

- **Modo automático:** tenta as fontes nessa ordem. Quando uma recusa por excesso de consultas, passa para a seguinte.
- **Rede corporativa:** se ela bloquear esses domínios, as consultas terminam como "Erro".
- **Contatos:** a base pública traz o telefone e o e-mail cadastrados da empresa, não os do sócio. O CPF do sócio vem mascarado.

## Regras de procedência

Ficam em `js/classify.js`. Na tela dá para mudar a UF esperada e a lista de CNAEs.

- **Procedente:** situação ATIVA, CNAE principal no perfil e endereço na UF esperada.
- **Verificar:** ativa, mas o CNAE do perfil só aparece como secundário, o CNAE está fora do perfil ou a UF é outra.
- **Descartar:** situação baixada, inapta, suspensa ou nula, CNPJ não encontrado ou dígito verificador inválido.
- **Erro:** fonte indisponível. Use **Repetir os com erro**.

## Publicar em um servidor

Basta copiar a pasta inteira para qualquer hospedagem de arquivos estáticos (IIS, Apache, Nginx, SharePoint, GitHub Pages). Não há etapa de build nem dependências.
